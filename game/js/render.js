// Scene rendering: morning sky, sea, volcanic islands, docks, target rings,
// the home water-lane, particles, and the seaplane in chase or cockpit view.
import { WORLD, hash2 } from "./world.js";

const FOCAL = 760;

export function makeProjector(plane, w, h) {
  const sinH = Math.sin(plane.heading);
  const cosH = Math.cos(plane.heading);
  const horizon = h * 0.44 + plane.pitch * h * 0.42;
  const camAlt = plane.alt + 7;
  return {
    horizon,
    project(x, z, alt) {
      const dx = x - plane.x;
      const dz = z - plane.z;
      const fwd = dx * sinH + dz * cosH;
      if (fwd < 6) return null;
      const right = dx * cosH - dz * sinH;
      const s = FOCAL / fwd;
      return { x: w / 2 + right * s, y: horizon + (camAlt - alt) * s, s, fwd };
    },
  };
}

function drawSky(ctx, w, h, plane, horizon, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, Math.max(horizon, 1));
  sky.addColorStop(0, "#2e7fb8");
  sky.addColorStop(0.45, "#7ec3e8");
  sky.addColorStop(0.8, "#f6d9a8");
  sky.addColorStop(1, "#ffd9a0");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, Math.max(horizon, 0));

  // Morning sun, sliding across the sky as the heading turns.
  const sunAngle = 0.9 - plane.heading;
  const sunX = w / 2 + Math.sin(sunAngle) * w * 0.85;
  const sunY = horizon - h * 0.34 + Math.cos(sunAngle) * 30;
  if (sunX > -220 && sunX < w + 220) {
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 240);
    glow.addColorStop(0, "rgba(255,246,200,0.95)");
    glow.addColorStop(0.18, "rgba(255,214,130,0.55)");
    glow.addColorStop(1, "rgba(255,190,90,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 240, sunY - 240, 480, 480);
    ctx.fillStyle = "#fff3c4";
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  // Drifting birds, tiny flapping chevrons.
  ctx.strokeStyle = "rgba(20,50,70,0.65)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const bx = ((hash2(i, 7) * w + time * (14 + i * 3)) % (w + 80)) - 40;
    const by = 60 + hash2(i, 11) * 130 + Math.sin(time * 1.7 + i) * 6;
    const flap = Math.sin(time * 9 + i * 1.9) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 9, by + flap);
    ctx.quadraticCurveTo(bx, by - 3, bx, by);
    ctx.quadraticCurveTo(bx, by - 3, bx + 9, by + flap);
    ctx.stroke();
  }
}

function drawSea(ctx, w, h, plane, proj, time) {
  const horizon = Math.min(proj.horizon, h);
  const sea = ctx.createLinearGradient(0, horizon, 0, h);
  sea.addColorStop(0, "#3d9db8");
  sea.addColorStop(0.25, "#1f7fa3");
  sea.addColorStop(1, "#0b4a6e");
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizon, w, h - horizon);

  // Sun glitter path on the water.
  const sunAngle = 0.9 - plane.heading;
  const gx = w / 2 + Math.sin(sunAngle) * w * 0.7;
  if (gx > -200 && gx < w + 200) {
    const glitter = ctx.createLinearGradient(0, horizon, 0, h);
    glitter.addColorStop(0, "rgba(255,220,150,0.4)");
    glitter.addColorStop(1, "rgba(255,200,110,0.02)");
    ctx.fillStyle = glitter;
    ctx.beginPath();
    ctx.moveTo(gx - 26, horizon);
    ctx.lineTo(gx + 26, horizon);
    ctx.lineTo(gx + 190, h);
    ctx.lineTo(gx - 190, h);
    ctx.closePath();
    ctx.fill();
  }

  // Moving wave caps on a world grid around the plane.
  const step = 95;
  const range = 1500;
  const gx0 = Math.floor((plane.x - range) / step);
  const gz0 = Math.floor((plane.z - range) / step);
  ctx.lineCap = "round";
  for (let i = 0; i < 32; i++) {
    for (let j = 0; j < 32; j++) {
      const cx = gx0 + i;
      const cz = gz0 + j;
      const jx = (hash2(cx, cz) - 0.5) * step * 0.8;
      const jz = (hash2(cz, cx) - 0.5) * step * 0.8;
      const p = proj.project(cx * step + jx, cz * step + jz, 0);
      if (!p || p.x < -60 || p.x > w + 60 || p.y > h + 20) continue;
      const len = Math.min(46, 15 * p.s);
      if (len < 2.5) continue;
      const bob = Math.sin(time * 2.1 + hash2(cx * 3, cz) * 6.28) * 1.6 * p.s;
      ctx.strokeStyle = `rgba(220,245,255,${Math.min(0.75, 0.16 + p.s * 0.5)})`;
      ctx.lineWidth = Math.max(1, 1.7 * p.s);
      ctx.beginPath();
      ctx.moveTo(p.x - len / 2, p.y + bob);
      ctx.quadraticCurveTo(p.x, p.y - 3.2 * p.s + bob, p.x + len / 2, p.y + bob);
      ctx.stroke();
    }
  }
}

function drawClouds(ctx, w, plane, proj, time) {
  const step = 620;
  const gx0 = Math.floor((plane.x - 2600) / step);
  const gz0 = Math.floor((plane.z - 2600) / step);
  const puffs = [];
  for (let i = 0; i < 9; i++) {
    for (let j = 0; j < 9; j++) {
      const cx = gx0 + i;
      const cz = gz0 + j;
      if (hash2(cx * 5, cz * 9) < 0.42) continue;
      const x = cx * step + hash2(cx, cz) * 380 + time * 7; // slow drift east
      const z = cz * step + hash2(cz, cx) * 380;
      const alt = 300 + hash2(cx * 7, cz * 3) * 150;
      const p = proj.project(x, z, alt);
      if (p && p.x > -420 && p.x < w + 420) puffs.push({ p, seed: cx * 13 + cz });
    }
  }
  puffs.sort((a, b) => b.p.fwd - a.p.fwd);
  for (const { p, seed } of puffs) {
    const r = Math.min(150, 95 * p.s);
    if (r < 7) continue;
    ctx.fillStyle = "rgba(255,252,246,0.88)";
    for (let k = 0; k < 5; k++) {
      const ox = (k - 2) * r * 0.52;
      const oy = Math.sin(seed + k * 2.1) * r * 0.16;
      const rr = r * (0.62 - Math.abs(k - 2) * 0.13);
      ctx.beginPath();
      ctx.ellipse(p.x + ox, p.y + oy, rr, rr * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255,214,170,0.35)";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + r * 0.3, r * 1.25, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

const ISLE_GREENS = [
  ["#2e7d4f", "#46a35e", "#79c26a"],
  ["#276b57", "#3d9970", "#6fbc7d"],
  ["#35794a", "#55a854", "#93c95e"],
];

function drawIsland(ctx, isle, proj, time) {
  const base = proj.project(isle.x, isle.z, 0);
  if (!base) return;
  const halfW = isle.r * base.s;
  const peak = proj.project(isle.x, isle.z, isle.h);
  if (!peak || halfW < 3) return;
  const peakY = peak.y;

  // Sandy shore ellipse.
  ctx.fillStyle = "#ecd9a0";
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, halfW * 1.06, halfW * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(120,220,220,0.35)";
  ctx.beginPath();
  ctx.ellipse(base.x, base.y + halfW * 0.05, halfW * 1.22, halfW * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cone silhouette with a curved profile, lit from the morning side.
  const greens = ISLE_GREENS[isle.hue % 3];
  const profile = (t) => Math.pow(1 - Math.abs(t), 1.35);
  for (const [side, color] of [[-1, greens[0]], [1, greens[1]]]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    for (let i = 0; i <= 10; i++) {
      const t = (i / 10) * side;
      ctx.lineTo(base.x + t * halfW, base.y - profile(t) * (base.y - peakY));
    }
    ctx.lineTo(base.x, base.y);
    ctx.closePath();
    ctx.fill();
  }
  // Sunlit ridge highlight.
  ctx.fillStyle = greens[2];
  ctx.beginPath();
  ctx.moveTo(base.x, peakY);
  for (let i = 0; i <= 8; i++) {
    const t = (i / 8) * 0.55;
    ctx.lineTo(base.x + t * halfW, base.y - profile(t) * (base.y - peakY) * 0.985);
  }
  ctx.lineTo(base.x + halfW * 0.1, base.y - (base.y - peakY) * 0.42);
  ctx.closePath();
  ctx.fill();

  if (isle.volcano) {
    ctx.fillStyle = "#5d4a3a";
    ctx.beginPath();
    ctx.ellipse(base.x, peakY + 2, halfW * 0.14, Math.max(2, halfW * 0.035), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,120,50,0.8)";
    ctx.beginPath();
    ctx.ellipse(base.x, peakY + 2, halfW * 0.07, Math.max(1.2, halfW * 0.018), 0, 0, Math.PI * 2);
    ctx.fill();
    // Rising smoke puffs that swell and drift.
    for (let i = 0; i < 6; i++) {
      const ph = (time * 0.07 + i / 6) % 1;
      const sx = base.x + ph * halfW * 0.55;
      const sy = peakY - ph * (base.y - peakY) * 0.85;
      const sr = halfW * (0.05 + ph * 0.16);
      ctx.fillStyle = `rgba(240,238,235,${0.5 * (1 - ph)})`;
      ctx.beginPath();
      ctx.ellipse(sx, sy, sr, sr * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Palm dots along the shore when close enough to read.
  if (halfW > 90) {
    ctx.strokeStyle = "#1e5c38";
    ctx.lineWidth = Math.max(1.4, base.s * 1.6);
    for (let i = 0; i < 9; i++) {
      const t = -0.92 + i * 0.23 + hash2(isle.x + i, isle.z) * 0.08;
      const px = base.x + t * halfW;
      const py = base.y - profile(t) * (base.y - peakY) * 0.32;
      const ph2 = 15 * base.s;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(px + ph2 * 0.2, py - ph2 * 0.7, px + ph2 * 0.45, py - ph2);
      ctx.stroke();
      for (let f = 0; f < 4; f++) {
        const a = -0.4 - f * 0.55;
        ctx.beginPath();
        ctx.moveTo(px + ph2 * 0.45, py - ph2);
        ctx.quadraticCurveTo(
          px + ph2 * 0.45 + Math.cos(a) * ph2 * 0.55,
          py - ph2 + Math.sin(a) * ph2 * 0.4 - ph2 * 0.18,
          px + ph2 * 0.45 + Math.cos(a) * ph2 * 0.85,
          py - ph2 + Math.sin(a) * ph2 * 0.55 + ph2 * 0.22
        );
        ctx.stroke();
      }
    }
  }
}

function drawDock(ctx, spot, proj, time, opts = {}) {
  const p = proj.project(spot.x, spot.z, 0);
  if (!p) return;
  const s = p.s;
  if (s < 0.03) return;
  const wHalf = 46 * s;
  const deckY = p.y - 7 * s;

  // Reflection shimmer.
  ctx.fillStyle = "rgba(255,230,180,0.18)";
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 8 * s, wHalf * 1.25, 7 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Posts and deck.
  ctx.strokeStyle = "#6b4a2c";
  ctx.lineWidth = Math.max(1, 3.4 * s);
  for (const off of [-0.85, -0.3, 0.3, 0.85]) {
    ctx.beginPath();
    ctx.moveTo(p.x + off * wHalf, deckY);
    ctx.lineTo(p.x + off * wHalf, p.y + 9 * s);
    ctx.stroke();
  }
  ctx.fillStyle = opts.barge ? "#7a4a35" : "#96683c";
  ctx.beginPath();
  ctx.moveTo(p.x - wHalf, deckY + 5 * s);
  ctx.lineTo(p.x - wHalf * 0.82, deckY - 4 * s);
  ctx.lineTo(p.x + wHalf * 0.82, deckY - 4 * s);
  ctx.lineTo(p.x + wHalf, deckY + 5 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(70,45,20,0.55)";
  ctx.lineWidth = Math.max(0.7, 1.1 * s);
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(p.x + i * wHalf * 0.24, deckY - 4 * s);
    ctx.lineTo(p.x + i * wHalf * 0.29, deckY + 5 * s);
    ctx.stroke();
  }

  // Hut with a thatched roof, or fuel drums on the barge.
  if (opts.barge) {
    for (let i = 0; i < 4; i++) {
      const dx = p.x + (-0.55 + i * 0.36) * wHalf;
      ctx.fillStyle = i % 2 ? "#c8452c" : "#e8e2d4";
      ctx.fillRect(dx - 6 * s, deckY - 20 * s, 12 * s, 17 * s);
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.fillRect(dx - 6 * s, deckY - 13 * s, 12 * s, 3 * s);
    }
  } else {
    const hx = p.x - wHalf * 0.34;
    const hw = wHalf * 0.62;
    const hh = 30 * s;
    ctx.fillStyle = "#f2e3c2";
    ctx.fillRect(hx - hw / 2, deckY - hh, hw, hh);
    ctx.fillStyle = "#8a5a2b";
    ctx.beginPath();
    ctx.moveTo(hx - hw * 0.68, deckY - hh);
    ctx.lineTo(hx, deckY - hh - 20 * s);
    ctx.lineTo(hx + hw * 0.68, deckY - hh);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#4a3220";
    ctx.fillRect(hx - 5 * s, deckY - 17 * s, 10 * s, 17 * s);
    ctx.fillStyle = "#ffd977";
    ctx.fillRect(hx + hw * 0.18, deckY - hh + 8 * s, 9 * s, 9 * s);
  }

  // Crates waiting on the deck.
  ctx.fillStyle = "#b9834a";
  ctx.fillRect(p.x + wHalf * 0.38, deckY - 13 * s, 14 * s, 13 * s);
  ctx.fillRect(p.x + wHalf * 0.55, deckY - 10 * s, 11 * s, 10 * s);
  ctx.strokeStyle = "rgba(80,50,20,0.7)";
  ctx.lineWidth = Math.max(0.7, s);
  ctx.strokeRect(p.x + wHalf * 0.38, deckY - 13 * s, 14 * s, 13 * s);

  // Flag pole with a waving pennant and a lit lamp.
  const poleX = p.x + wHalf * 0.8;
  const poleTop = deckY - 52 * s;
  ctx.strokeStyle = "#54402a";
  ctx.lineWidth = Math.max(1, 2.2 * s);
  ctx.beginPath();
  ctx.moveTo(poleX, deckY);
  ctx.lineTo(poleX, poleTop);
  ctx.stroke();
  const wave = Math.sin(time * 6 + spot.x) * 3 * s;
  ctx.fillStyle = opts.barge ? "#ffb020" : "#ff5a47";
  ctx.beginPath();
  ctx.moveTo(poleX, poleTop);
  ctx.quadraticCurveTo(poleX + 13 * s, poleTop + 3 * s + wave, poleX + 24 * s, poleTop + 6 * s + wave);
  ctx.quadraticCurveTo(poleX + 12 * s, poleTop + 9 * s, poleX, poleTop + 12 * s);
  ctx.closePath();
  ctx.fill();
  const lampGlow = ctx.createRadialGradient(poleX, poleTop - 4 * s, 1, poleX, poleTop - 4 * s, 16 * s);
  lampGlow.addColorStop(0, "rgba(255,230,150,0.9)");
  lampGlow.addColorStop(1, "rgba(255,210,110,0)");
  ctx.fillStyle = lampGlow;
  ctx.beginPath();
  ctx.arc(poleX, poleTop - 4 * s, 16 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawRing(ctx, spot, proj, time, color, label) {
  const p = proj.project(spot.x, spot.z, spot.alt);
  if (!p) return;
  const r = 58 * p.s;
  if (r < 4) return;

  // Beacon column down to the water so the target reads from far away.
  const foot = proj.project(spot.x, spot.z, 0);
  if (foot) {
    const beam = ctx.createLinearGradient(0, p.y, 0, foot.y);
    beam.addColorStop(0, color + "55");
    beam.addColorStop(1, color + "00");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(p.x - r * 0.16, p.y);
    ctx.lineTo(p.x + r * 0.16, p.y);
    ctx.lineTo(foot.x + r * 0.5, foot.y);
    ctx.lineTo(foot.x - r * 0.5, foot.y);
    ctx.closePath();
    ctx.fill();
  }

  const pulse = 1 + Math.sin(time * 3.4) * 0.045;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(1, 0.92);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2.5, 7 * p.s);
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.arc(0, 0, r * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  // Rotating tick marks around the hoop.
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = Math.max(1.6, 3.4 * p.s);
  for (let i = 0; i < 8; i++) {
    const a = time * 0.9 + (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1);
    ctx.lineTo(Math.cos(a) * r * 1.26, Math.sin(a) * r * 1.26);
    ctx.stroke();
  }
  // Inner star glint.
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.6, 3.4 * p.s), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (label && p.fwd < 2400) {
    ctx.font = `700 ${Math.max(13, Math.min(24, 17 * p.s + 9))}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(6,36,54,0.72)";
    const tw = ctx.measureText(label).width;
    ctx.beginPath();
    ctx.roundRect(p.x - tw / 2 - 10, p.y - r - 40, tw + 20, 28, 9);
    ctx.fill();
    ctx.fillStyle = "#fff3d6";
    ctx.fillText(label, p.x, p.y - r - 20);
  }
}

function drawLane(ctx, proj, time, active) {
  const lane = WORLD.lane;
  const rows = 9;
  for (let i = 0; i <= rows; i++) {
    const z = lane.zFar + ((lane.zNear - lane.zFar) * i) / rows;
    for (const side of [-1, 1]) {
      const p = proj.project(lane.x + side * lane.halfWidth, z, 0);
      if (!p) continue;
      const bob = Math.sin(time * 2.4 + i * 1.3 + side) * 1.6 * p.s;
      const r = Math.max(1.6, 5.2 * p.s);
      ctx.fillStyle = i % 2 ? "#ff7a2f" : "#fff4e0";
      ctx.beginPath();
      ctx.arc(p.x, p.y - r * 0.6 + bob, r, 0, Math.PI * 2);
      ctx.fill();
      if (active) {
        ctx.fillStyle = `rgba(255,210,90,${0.35 + 0.3 * Math.sin(time * 5 - i)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y - r * 1.7 + bob, r * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Centre dashes guiding the touchdown.
    if (i < rows) {
      const a = proj.project(lane.x, z + 8, 0);
      const b = proj.project(lane.x, z + 30, 0);
      if (a && b) {
        ctx.strokeStyle = active ? "rgba(255,224,130,0.95)" : "rgba(255,255,255,0.55)";
        ctx.lineWidth = Math.max(1.2, 3.4 * a.s);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
  }
}

export function drawParticles(ctx, particles, proj) {
  for (const pt of particles) {
    const p = proj.project(pt.x, pt.z, pt.alt);
    if (!p) continue;
    const r = Math.max(1, pt.size * p.s * (1 + pt.age * 1.6));
    ctx.fillStyle = pt.color.replace("A", String(Math.max(0, pt.alpha * (1 - pt.age / pt.life))));
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawFallingParcels(ctx, parcels, proj) {
  for (const parcel of parcels) {
    const p = proj.project(parcel.x, parcel.z, parcel.alt);
    if (!p) continue;
    const s = Math.max(2, 9 * p.s);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(parcel.spin);
    ctx.fillStyle = "#c98d4b";
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.strokeStyle = "#7a4d1e";
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-s / 2, -s / 2, s, s);
    ctx.beginPath();
    ctx.moveTo(-s / 2, 0);
    ctx.lineTo(s / 2, 0);
    ctx.moveTo(0, -s / 2);
    ctx.lineTo(0, s / 2);
    ctx.stroke();
    ctx.restore();
    // Little parachute canopy.
    ctx.fillStyle = "rgba(255,90,71,0.92)";
    ctx.beginPath();
    ctx.arc(p.x, p.y - s * 1.15, s * 0.95, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawSeaplane(ctx, w, h, plane, time, carrying) {
  const cx = w / 2;
  const cy = h * 0.64 - plane.pitch * 46;
  const bob = Math.sin(time * 2.2) * 3;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.rotate(plane.bank * 0.92);
  const squash = 1 - Math.abs(plane.pitch) * 0.16;
  ctx.scale(1, squash);

  // Tailplane and fin, behind the fuselage.
  ctx.fillStyle = "#d94f35";
  ctx.beginPath();
  ctx.moveTo(-72, 26);
  ctx.lineTo(72, 26);
  ctx.lineTo(58, 40);
  ctx.lineTo(-58, 40);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-7, 34);
  ctx.quadraticCurveTo(0, -16, 9, 30);
  ctx.lineTo(16, 44);
  ctx.lineTo(-14, 44);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#fff3d6";
  ctx.font = "800 15px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("A", 1, 30);

  // Main wing with dihedral that flexes with bank load.
  const flex = Math.abs(plane.bank) * 16;
  for (const side of [-1, 1]) {
    const grad = ctx.createLinearGradient(0, 0, side * 235, 0);
    grad.addColorStop(0, "#f6e7c8");
    grad.addColorStop(0.75, "#f0c978");
    grad.addColorStop(1, "#d94f35");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(side * 16, -14);
    ctx.quadraticCurveTo(side * 140, -26 - flex, side * 238, -12 - flex * 1.5);
    ctx.lineTo(side * 232, 8 - flex * 1.4);
    ctx.quadraticCurveTo(side * 130, 12, side * 18, 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(120,70,25,0.5)";
    ctx.lineWidth = 2;
    ctx.stroke();
    // Aileron hinge line.
    ctx.strokeStyle = "rgba(120,70,25,0.35)";
    ctx.beginPath();
    ctx.moveTo(side * 150, -8 - flex * 1.1);
    ctx.lineTo(side * 228, -2 - flex * 1.45);
    ctx.stroke();
  }

  // Wing struts down to the floats.
  ctx.strokeStyle = "#7a5a34";
  ctx.lineWidth = 4;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 96, 2 - flex * 0.5);
    ctx.lineTo(side * 62, 66);
    ctx.moveTo(side * 40, 8);
    ctx.lineTo(side * 62, 66);
    ctx.stroke();
  }

  // Fuselage, seen from behind and slightly above.
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, "#c94a30");
  body.addColorStop(0.5, "#f4e3bd");
  body.addColorStop(1, "#c94a30");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -58);
  ctx.quadraticCurveTo(36, -44, 34, 2);
  ctx.quadraticCurveTo(30, 44, 10, 58);
  ctx.lineTo(-10, 58);
  ctx.quadraticCurveTo(-30, 44, -34, 2);
  ctx.quadraticCurveTo(-36, -44, 0, -58);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(110,55,25,0.55)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Canopy glass with a morning glint.
  const glass = ctx.createLinearGradient(-20, -46, 20, -8);
  glass.addColorStop(0, "#bfe9ff");
  glass.addColorStop(0.55, "#3d7fa8");
  glass.addColorStop(1, "#1d4e6e");
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -28, 21, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.beginPath();
  ctx.ellipse(-8, -38, 6, 11, -0.5, 0, Math.PI * 2);
  ctx.fill();
  // Pilot helmet inside the glass.
  ctx.fillStyle = "#f2c14e";
  ctx.beginPath();
  ctx.arc(0, -20, 8.5, 0, Math.PI * 2);
  ctx.fill();

  // Parcel crate slung under the belly while carrying.
  if (carrying) {
    ctx.fillStyle = "#c98d4b";
    ctx.fillRect(-17, 34, 34, 26);
    ctx.strokeStyle = "#7a4d1e";
    ctx.lineWidth = 2;
    ctx.strokeRect(-17, 34, 34, 26);
    ctx.beginPath();
    ctx.moveTo(-17, 47);
    ctx.lineTo(17, 47);
    ctx.moveTo(0, 34);
    ctx.lineTo(0, 60);
    ctx.stroke();
  }

  // Twin floats with spray rails.
  for (const side of [-1, 1]) {
    const fx = side * 62;
    const floatGrad = ctx.createLinearGradient(fx - 13, 0, fx + 13, 0);
    floatGrad.addColorStop(0, "#b03d27");
    floatGrad.addColorStop(0.5, "#f0c978");
    floatGrad.addColorStop(1, "#b03d27");
    ctx.fillStyle = floatGrad;
    ctx.beginPath();
    ctx.moveTo(fx, 44);
    ctx.quadraticCurveTo(fx + 14, 52, fx + 12, 78);
    ctx.quadraticCurveTo(fx + 8, 96, fx, 100);
    ctx.quadraticCurveTo(fx - 8, 96, fx - 12, 78);
    ctx.quadraticCurveTo(fx - 14, 52, fx, 44);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(110,55,25,0.5)";
    ctx.stroke();
  }

  // Propeller blur disc ahead of the nose, plus spinner.
  ctx.save();
  ctx.translate(0, -62);
  ctx.fillStyle = "rgba(240,240,235,0.16)";
  ctx.beginPath();
  ctx.ellipse(0, 0, 88, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(60,45,35,0.5)";
  ctx.lineWidth = 5;
  const spin = time * 46;
  for (let i = 0; i < 2; i++) {
    const a = spin + i * Math.PI;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * -84, Math.sin(a) * 13);
    ctx.lineTo(Math.cos(a) * 84, Math.sin(a) * -13);
    ctx.stroke();
  }
  ctx.fillStyle = "#d94f35";
  ctx.beginPath();
  ctx.ellipse(0, 0, 11, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Blinking navigation lights: red left, green right, white tail.
  const blink = (Math.sin(time * 5.2) > 0.25) ? 1 : 0.25;
  const lamp = (x, y, color, r) => {
    ctx.fillStyle = color;
    ctx.globalAlpha = blink;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  };
  lamp(-236, -4 - flex * 1.45, "#ff3b30", 6);
  lamp(236, -4 - flex * 1.45, "#2ee66b", 6);
  lamp(0, 58, "#ffffff", 4.5);

  ctx.restore();
}

export function drawCockpitFrame(ctx, w, h, plane, time) {
  // Nose and propeller arc low in the frame.
  ctx.save();
  ctx.translate(w / 2, h * 0.86);
  ctx.rotate(plane.bank * 0.25);
  ctx.fillStyle = "rgba(240,240,235,0.13)";
  ctx.beginPath();
  ctx.ellipse(0, -86, 210, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(60,45,35,0.45)";
  ctx.lineWidth = 7;
  const spin = time * 46;
  ctx.beginPath();
  ctx.moveTo(Math.cos(spin) * -200, -86 + Math.sin(spin) * 30);
  ctx.lineTo(Math.cos(spin) * 200, -86 - Math.sin(spin) * 30);
  ctx.stroke();
  const nose = ctx.createLinearGradient(-90, 0, 90, 0);
  nose.addColorStop(0, "#b03d27");
  nose.addColorStop(0.5, "#f4e3bd");
  nose.addColorStop(1, "#b03d27");
  ctx.fillStyle = nose;
  ctx.beginPath();
  ctx.moveTo(-96, 90);
  ctx.quadraticCurveTo(-70, -70, 0, -92);
  ctx.quadraticCurveTo(70, -70, 96, 90);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Dashboard silhouette with lit trim; gauges are drawn by the HUD.
  ctx.fillStyle = "#12242f";
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.84);
  ctx.quadraticCurveTo(w * 0.3, h * 0.76, w / 2, h * 0.78);
  ctx.quadraticCurveTo(w * 0.7, h * 0.76, w, h * 0.84);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255,205,120,0.65)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.84);
  ctx.quadraticCurveTo(w * 0.3, h * 0.76, w / 2, h * 0.78);
  ctx.quadraticCurveTo(w * 0.7, h * 0.76, w, h * 0.84);
  ctx.stroke();
  // Windscreen posts.
  ctx.strokeStyle = "rgba(18,36,47,0.9)";
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(w * 0.06, h * 0.86);
  ctx.lineTo(w * 0.16, 0);
  ctx.moveTo(w * 0.94, h * 0.86);
  ctx.lineTo(w * 0.84, 0);
  ctx.stroke();
}

export function drawScene(ctx, w, h, state, time) {
  const plane = state.plane;
  const proj = makeProjector(plane, w, h);

  // Backdrop gradient matching sky-to-sea, so the corners the rolled
  // world uncovers during a hard bank blend instead of showing bare canvas.
  const backdrop = ctx.createLinearGradient(0, 0, 0, h);
  backdrop.addColorStop(0, "#2e7fb8");
  backdrop.addColorStop(0.42, "#ffd9a0");
  backdrop.addColorStop(0.5, "#3d9db8");
  backdrop.addColorStop(1, "#0b4a6e");
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  // Roll the whole world against the bank so turns feel physical.
  ctx.translate(w / 2, h * 0.52);
  ctx.rotate(-plane.bank * 0.55);
  ctx.translate(-w / 2, -h * 0.52);
  // Overscan sky and sea sideways so the roll never bares an edge;
  // both painters centre on the width they are given, so shift back
  // by the pad to keep the sun, glitter and wave caps in world place.
  const pad = 320;
  ctx.translate(-pad, 0);
  drawSky(ctx, w + pad * 2, h, plane, proj.horizon, time);
  drawSea(ctx, w + pad * 2, h, plane, proj, time);
  ctx.translate(pad, 0);

  // Plane shadow racing over the water below.
  const shadow = proj.project(plane.x, plane.z + 26, 0);
  if (shadow && plane.alt < 320) {
    ctx.fillStyle = `rgba(4,40,60,${0.34 * (1 - plane.alt / 340)})`;
    ctx.beginPath();
    ctx.ellipse(shadow.x, shadow.y, 74 * shadow.s + 12, 13 * shadow.s + 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Everything solid, far to near.
  const items = [];
  for (const isle of WORLD.islands) {
    const p = proj.project(isle.x, isle.z, 0);
    if (p) items.push({ fwd: p.fwd, draw: () => drawIsland(ctx, isle, proj, time) });
  }
  WORLD.deliveries.forEach((spot, i) => {
    const p = proj.project(spot.x, spot.z, 0);
    if (p) items.push({ fwd: p.fwd, draw: () => drawDock(ctx, spot, proj, time) });
    if (i === state.deliveryIndex) {
      const rp = proj.project(spot.x, spot.z, spot.alt);
      if (rp) items.push({
        fwd: rp.fwd - 1,
        draw: () => drawRing(ctx, spot, proj, time, "#ffc93c", spot.name),
      });
    }
  });
  const barge = WORLD.fuelBarge;
  const bp = proj.project(barge.x, barge.z, 0);
  if (bp) items.push({ fwd: bp.fwd, draw: () => drawDock(ctx, barge, proj, time, { barge: true }) });
  if (state.fuel < 62) {
    const rp = proj.project(barge.x, barge.z, barge.alt);
    if (rp) items.push({
      fwd: rp.fwd - 1,
      draw: () => drawRing(ctx, barge, proj, time, "#39d0ff", "FUEL"),
    });
  }
  if (state.deliveryIndex >= WORLD.deliveries.length) {
    const laneMid = { x: WORLD.lane.x, z: (WORLD.lane.zNear + WORLD.lane.zFar) / 2, alt: 66 };
    const rp = proj.project(laneMid.x, laneMid.z, laneMid.alt);
    if (rp) items.push({
      fwd: rp.fwd - 1,
      draw: () => drawRing(ctx, laneMid, proj, time, "#7dff8a", "LAND HERE"),
    });
  }
  const laneP = proj.project(WORLD.lane.x, WORLD.lane.zNear, 0);
  if (laneP) items.push({
    fwd: laneP.fwd + 40,
    draw: () => drawLane(ctx, proj, time, state.deliveryIndex >= WORLD.deliveries.length),
  });
  items.sort((a, b) => b.fwd - a.fwd);
  for (const item of items) item.draw();

  drawFallingParcels(ctx, state.parcels, proj);
  drawParticles(ctx, state.particles, proj);
  drawClouds(ctx, w, plane, proj, time);
  ctx.restore();

  if (state.view === "cockpit") drawCockpitFrame(ctx, w, h, plane, time);
  else drawSeaplane(ctx, w, h, plane, time, state.deliveryIndex < WORLD.deliveries.length);
}
