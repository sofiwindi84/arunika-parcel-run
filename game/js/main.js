// Arunika Parcel Run — game state, flight model, input, missions, main loop.
// A dawn seaplane run: thread golden rings over island docks to drop five
// parcels, refuel at the barge if needed, then land on the home water-lane.
import { WORLD, islandHeightAt, wrapAngle } from "./world.js";
import { drawScene } from "./render.js";
import { drawHud, drawTitleScreen, drawEndScreen, drawPauseScreen, currentTarget } from "./hud.js";
import { FlightAudio } from "./audio.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const W = canvas.width;
const H = canvas.height;
const audio = new FlightAudio();

const state = {
  phase: "title", // title | flying | paused | won | lost
  view: "chase",
  plane: freshPlane(),
  deliveryIndex: 0,
  fuel: 100,
  hull: 100,
  score: 0,
  time: 0,
  windDir: 2.4,
  windSpeed: 4,
  stalling: false,
  message: "",
  messageTimer: 0,
  loseReason: "",
  particles: [],
  parcels: [],
  splashCooldown: 0,
  refuelCooldown: 0,
  alarmTimer: 0,
  shake: 0,
};

function freshPlane() {
  return {
    x: WORLD.start.x,
    z: WORLD.start.z,
    alt: WORLD.start.alt,
    heading: WORLD.start.heading,
    bank: 0,
    pitch: 0.04,
    speed: 56,
    throttle: 0.64,
  };
}

function resetSortie() {
  state.plane = freshPlane();
  state.deliveryIndex = 0;
  state.fuel = 100;
  state.hull = 100;
  state.score = 0;
  state.time = 0;
  state.stalling = false;
  state.loseReason = "";
  state.particles = [];
  state.parcels = [];
  state.splashCooldown = 0;
  state.refuelCooldown = 0;
  state.shake = 0;
  say("Parcel 1: Pantai Sari Dock — follow the arrow!", 3.4);
}

function say(text, seconds = 2.6) {
  state.message = text;
  state.messageTimer = seconds;
}

// ---------- input ----------
const keys = new Set();
const mouse = { x: 0, y: 0, active: false };

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  keys.add(key);
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
  audio.start();
  if (key === "enter") {
    if (state.phase === "title" || state.phase === "won" || state.phase === "lost") startSortie();
  } else if (key === "c") {
    state.view = state.view === "chase" ? "cockpit" : "chase";
    say(state.view === "cockpit" ? "Cockpit view" : "Chase view", 1.4);
  } else if (key === "p") {
    if (state.phase === "flying") state.phase = "paused";
    else if (state.phase === "paused") state.phase = "flying";
  } else if (key === "m") {
    say(audio.toggleMute() ? "Sound off" : "Sound on", 1.4);
  }
});
window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));

canvas.addEventListener("pointermove", (event) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
  mouse.active = true;
});
canvas.addEventListener("pointerdown", () => {
  audio.start();
  if (state.phase === "title" || state.phase === "won" || state.phase === "lost") startSortie();
});
canvas.addEventListener("wheel", (event) => {
  event.preventDefault();
  state.plane.throttle = clamp(state.plane.throttle - Math.sign(event.deltaY) * 0.06, 0, 1);
}, { passive: false });

function startSortie() {
  resetSortie();
  state.phase = "flying";
  audio.start();
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function steerTargets() {
  let bank = 0;
  let pitch = 0;
  let keyed = false;
  if (keys.has("arrowleft") || keys.has("a")) { bank -= 0.95; keyed = true; }
  if (keys.has("arrowright") || keys.has("d")) { bank += 0.95; keyed = true; }
  if (keys.has("arrowup") || keys.has("w")) { pitch += 0.42; keyed = true; }
  if (keys.has("arrowdown") || keys.has("s")) { pitch -= 0.42; keyed = true; }
  if (!keyed && mouse.active) {
    bank = clamp(mouse.x * 1.25, -1.05, 1.05);
    pitch = clamp(-mouse.y * 0.62, -0.52, 0.52);
    if (Math.abs(bank) < 0.06) bank = 0;
    if (Math.abs(pitch) < 0.04) pitch = 0.02;
  }
  return { bank, pitch };
}

// ---------- particles & parcels ----------
function spawnParticle(x, z, alt, color, size, life, drift = 0) {
  state.particles.push({
    x: x + (Math.random() - 0.5) * 6,
    z: z + (Math.random() - 0.5) * 6,
    alt: alt + (Math.random() - 0.5) * 3,
    vx: (Math.random() - 0.5) * drift,
    vz: (Math.random() - 0.5) * drift,
    valt: (Math.random() - 0.2) * drift * 0.7,
    color,
    size,
    life,
    age: 0,
    alpha: 0.85,
  });
  if (state.particles.length > 420) state.particles.splice(0, state.particles.length - 420);
}

function burst(x, z, alt, color, count, size, drift) {
  for (let i = 0; i < count; i++) spawnParticle(x, z, alt, color, size, 0.9 + Math.random() * 0.9, drift);
}

function updateParticles(dt) {
  for (const pt of state.particles) {
    pt.age += dt;
    pt.x += pt.vx * dt;
    pt.z += pt.vz * dt;
    pt.alt = Math.max(0.5, pt.alt + pt.valt * dt);
    pt.valt -= 14 * dt;
  }
  state.particles = state.particles.filter((pt) => pt.age < pt.life);

  for (const parcel of state.parcels) {
    parcel.fall = Math.min(17, parcel.fall + 26 * dt); // parachute caps the fall
    parcel.alt -= parcel.fall * dt;
    parcel.x += Math.sin(state.windDir) * state.windSpeed * 0.55 * dt;
    parcel.z += Math.cos(state.windDir) * state.windSpeed * 0.55 * dt;
    parcel.spin += dt * 1.4;
    if (parcel.alt <= 1) {
      parcel.done = true;
      burst(parcel.x, parcel.z, 2, "rgba(220,245,255,A)", 12, 4, 16);
    }
  }
  state.parcels = state.parcels.filter((parcel) => !parcel.done);
}

// ---------- flight model ----------
function updateFlight(dt, time) {
  const plane = state.plane;

  if (keys.has("shift")) plane.throttle = clamp(plane.throttle + dt * 0.55, 0, 1);
  if (keys.has("control")) plane.throttle = clamp(plane.throttle - dt * 0.55, 0, 1);
  const power = state.fuel > 0 ? plane.throttle : 0;

  const target = steerTargets();
  const bankRate = 2.6 * dt;
  const pitchRate = 2.1 * dt;
  plane.bank += clamp(target.bank - plane.bank, -bankRate, bankRate);
  plane.pitch += clamp(target.pitch - plane.pitch, -pitchRate, pitchRate);

  // Stall: slow and nose-high, the wing lets go and the nose drops.
  state.stalling = plane.speed < 35 && plane.pitch > 0.02;
  if (state.stalling) {
    plane.pitch -= dt * 0.85;
    state.shake = Math.max(state.shake, 0.5);
  }

  // Throttle, drag and gravity along the flight path trade speed for height.
  const accel = power * 23 - plane.speed * 0.155 - Math.sin(plane.pitch) * 27;
  plane.speed = clamp(plane.speed + accel * dt, 14, 118);

  // Banking turns the nose; faster flight turns wider.
  const turnRate = plane.bank * 0.62 * clamp(56 / Math.max(plane.speed, 30), 0.55, 1.5);
  plane.heading = wrapAngle(plane.heading + turnRate * dt);

  // Wind veers slowly and gusts through the morning.
  state.windDir += Math.sin(time * 0.05) * 0.02 * dt;
  state.windSpeed = 4.2 + Math.sin(time * 0.23) * 1.8 + Math.sin(time * 1.7) * 0.7;

  let climb = Math.sin(plane.pitch) * plane.speed * 0.66;
  if (state.stalling) climb -= 13;
  if (plane.alt > 470) climb -= (plane.alt - 470) * 0.12; // thin air ceiling
  plane.alt += climb * dt;

  plane.x += (Math.sin(plane.heading) * plane.speed + Math.sin(state.windDir) * state.windSpeed) * dt;
  plane.z += (Math.cos(plane.heading) * plane.speed + Math.cos(state.windDir) * state.windSpeed) * dt;

  // Fuel burn follows the throttle; the barge ring refills the tank.
  if (state.fuel > 0) state.fuel = Math.max(0, state.fuel - dt * (0.3 + plane.throttle * 0.78));
  state.time += dt;
  state.splashCooldown = Math.max(0, state.splashCooldown - dt);
  state.refuelCooldown = Math.max(0, state.refuelCooldown - dt);
  state.shake = Math.max(0, state.shake - dt * 1.6);

  if (state.fuel < 22 && state.fuel > 0) {
    state.alarmTimer -= dt;
    if (state.alarmTimer <= 0) {
      audio.alarm();
      state.alarmTimer = 4;
    }
  }

  // Exhaust puffs and low-level spray sell the speed.
  if (power > 0.08 && Math.random() < 0.75) {
    spawnParticle(
      plane.x - Math.sin(plane.heading) * 16,
      plane.z - Math.cos(plane.heading) * 16,
      plane.alt - 1,
      "rgba(245,240,230,A)", 2.6, 0.8, 3
    );
  }
  if (plane.alt < 26 && plane.speed > 30) {
    spawnParticle(plane.x, plane.z, 1.5, "rgba(225,248,255,A)", 3.6, 0.7, 22);
  }

  checkRings();
  checkGround();
}

function distance3d(spot) {
  const plane = state.plane;
  const dx = spot.x - plane.x;
  const dz = spot.z - plane.z;
  const da = spot.alt - plane.alt;
  return Math.sqrt(dx * dx + dz * dz + da * da);
}

function checkRings() {
  if (state.deliveryIndex < WORLD.deliveries.length) {
    const spot = WORLD.deliveries[state.deliveryIndex];
    const d = distance3d(spot);
    if (d < 64) {
      const perfect = d < 26;
      const gained = 300 + Math.round((64 - d) * 5) + (perfect ? 150 : 0);
      state.score += gained;
      state.parcels.push({
        x: state.plane.x, z: state.plane.z, alt: state.plane.alt - 4,
        fall: 2, spin: 0, done: false,
      });
      burst(spot.x, spot.z, spot.alt, "rgba(255,201,60,A)", 34, 4.5, 30);
      audio.chime(perfect);
      state.deliveryIndex += 1;
      if (state.deliveryIndex < WORLD.deliveries.length) {
        const next = WORLD.deliveries[state.deliveryIndex];
        say(`${perfect ? "Bullseye! " : "Delivered! "}+${gained} — next: ${next.name}`, 3.2);
      } else {
        say(`All parcels away! +${gained} — land on the green lane`, 3.8);
      }
    }
  }

  const barge = WORLD.fuelBarge;
  if (state.fuel < 92 && state.refuelCooldown <= 0 && distance3d(barge) < 64) {
    state.fuel = 100;
    state.refuelCooldown = 6;
    burst(barge.x, barge.z, barge.alt, "rgba(57,208,255,A)", 26, 4, 26);
    audio.refuel();
    say("Tank topped up at the barge!", 2.6);
  }
}

function damage(amount, reason) {
  state.hull -= amount;
  state.shake = Math.max(state.shake, 0.9);
  if (state.hull <= 0) lose(reason);
}

function lose(reason) {
  if (state.phase !== "flying") return;
  state.phase = "lost";
  state.loseReason = reason;
  audio.splash(true);
  burst(state.plane.x, state.plane.z, 3, "rgba(225,248,255,A)", 60, 6, 42);
}

function checkGround() {
  const plane = state.plane;
  const ground = islandHeightAt(plane.x, plane.z);

  if (ground > 5 && plane.alt <= ground + 1.5) {
    if (plane.speed > 50 || plane.pitch < -0.3) {
      lose("You clipped the island slope. The palms keep the parcel.");
    } else {
      plane.alt = ground + 20;
      plane.speed *= 0.62;
      plane.pitch = 0.16;
      audio.splash(false);
      damage(24, "The hull gave up on the beach.");
      if (state.phase === "flying") say("Beached brush! Hull hurt — climb away!", 2.6);
    }
    return;
  }

  if (plane.alt > 1.6) return;
  plane.alt = 1.6;

  const lane = WORLD.lane;
  const inLane = Math.abs(plane.x - lane.x) < lane.halfWidth &&
    plane.z > lane.zFar && plane.z < lane.zNear;
  const gentle = plane.speed <= 70 && plane.pitch >= -0.24 && Math.abs(plane.bank) < 0.48;
  const allDelivered = state.deliveryIndex >= WORLD.deliveries.length;

  if (allDelivered && inLane && gentle) {
    const bonus = Math.round(state.fuel * 4 + state.hull * 4 + Math.max(0, 260 - state.time) * 3);
    state.score += 500 + bonus;
    state.phase = "won";
    audio.splash(false);
    audio.fanfare();
    burst(plane.x, plane.z, 4, "rgba(255,224,130,A)", 46, 5, 36);
    return;
  }
  if (plane.speed > 86 || plane.pitch < -0.42 || Math.abs(plane.bank) > 0.85) {
    lose("A hard arrival — the floats folded into the swell.");
    return;
  }
  if (state.fuel <= 0 && !inLane) {
    lose("Out of fuel and adrift, short of the home lane.");
    return;
  }
  if (state.splashCooldown <= 0) {
    state.splashCooldown = 1.3;
    audio.splash(false);
    burst(plane.x, plane.z, 2, "rgba(225,248,255,A)", 38, 5, 34);
    damage(11, "One splash too many for the old hull.");
    if (state.phase === "flying") {
      say(allDelivered ? "Splash! Line up inside the buoys, slower." : "Splash and go! Floats kissed the sea.", 2.6);
    }
  }
  plane.alt = 11;
  plane.pitch = Math.max(plane.pitch, 0.14);
  plane.speed = Math.max(plane.speed * 0.74, 38);
}

// Title-screen autopilot: a lazy circuit over the home lane.
function updateTitleFlight(dt, time) {
  const plane = state.plane;
  plane.heading = wrapAngle(plane.heading + dt * 0.17);
  plane.bank += (0.44 - plane.bank) * dt * 1.6;
  plane.pitch = Math.sin(time * 0.5) * 0.07;
  plane.speed = 58;
  plane.throttle = 0.66;
  plane.alt += (158 + Math.sin(time * 0.4) * 22 - plane.alt) * dt * 0.8;
  plane.x += Math.sin(plane.heading) * plane.speed * dt;
  plane.z += Math.cos(plane.heading) * plane.speed * dt;
  // Keep the circuit near the home islands.
  const dx = plane.x - 0;
  const dz = plane.z - (-420);
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d > 620) {
    const home = Math.atan2(-dx, -dz);
    plane.heading = wrapAngle(plane.heading + wrapAngle(home - plane.heading) * dt * 0.7);
  }
  if (Math.random() < 0.6) {
    spawnParticle(plane.x - Math.sin(plane.heading) * 16, plane.z - Math.cos(plane.heading) * 16,
      plane.alt - 1, "rgba(245,240,230,A)", 2.6, 0.8, 3);
  }
}

// ---------- main loop ----------
let lastStamp = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - lastStamp) / 1000);
  lastStamp = now;
  const time = now / 1000;

  if (state.phase === "title") updateTitleFlight(dt, time);
  else if (state.phase === "flying") updateFlight(dt, time);
  if (state.phase !== "paused") updateParticles(dt);
  state.messageTimer = Math.max(0, state.messageTimer - dt);

  ctx.save();
  if (state.shake > 0.02) {
    ctx.translate((Math.random() - 0.5) * state.shake * 13, (Math.random() - 0.5) * state.shake * 10);
  }
  drawScene(ctx, W, H, state, time);
  ctx.restore();

  if (state.phase === "title") {
    drawHud(ctx, W, H, state, time);
    drawTitleScreen(ctx, W, H, time);
  } else {
    drawHud(ctx, W, H, state, time);
    if (state.phase === "paused") drawPauseScreen(ctx, W, H);
    if (state.phase === "won" || state.phase === "lost") drawEndScreen(ctx, W, H, state);
  }

  audio.update(state.plane.throttle, state.plane.speed, state.phase === "flying" || state.phase === "title");
  requestAnimationFrame(frame);
}

// Aim the title circuit at the sunrise islands, then lift off.
state.plane = { x: -260, z: -760, alt: 158, heading: 0.5, bank: 0.3, pitch: 0.03, speed: 58, throttle: 0.66 };
requestAnimationFrame(frame);
