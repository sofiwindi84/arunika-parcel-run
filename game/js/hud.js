// HUD and screens: compass tape, lit round gauges, artificial horizon,
// throttle/fuel/hull bars, target panel, and title / win / lose overlays.
import { WORLD, compassLabel, wrapAngle } from "./world.js";

const FONT = "'Trebuchet MS', 'Segoe UI', sans-serif";

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = "rgba(7,34,52,0.68)";
  ctx.strokeStyle = "rgba(255,214,150,0.45)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.stroke();
}

export function drawCompassTape(ctx, w, heading) {
  const cx = w / 2;
  const y = 16;
  const tapeW = 430;
  panel(ctx, cx - tapeW / 2, y, tapeW, 44, 12);
  const deg = ((heading * 180) / Math.PI % 360 + 360) % 360;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx - tapeW / 2 + 4, y + 3, tapeW - 8, 38, 10);
  ctx.clip();
  ctx.textAlign = "center";
  for (let d = -70; d <= 70; d += 5) {
    const world = ((Math.round(deg / 5) * 5 + d) % 360 + 360) % 360;
    const x = cx + (world - deg + (world - deg > 180 ? -360 : world - deg < -180 ? 360 : 0)) * 3.1;
    if (x < cx - tapeW / 2 + 8 || x > cx + tapeW / 2 - 8) continue;
    const major = world % 45 === 0;
    ctx.strokeStyle = major ? "#ffd977" : "rgba(255,255,255,0.55)";
    ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y + 30);
    ctx.lineTo(x, y + (major ? 16 : 23));
    ctx.stroke();
    if (major) {
      const label = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][world / 45];
      ctx.fillStyle = world === 0 ? "#ff8a5c" : "#fff3d6";
      ctx.font = `800 16px ${FONT}`;
      ctx.fillText(label, x, y + 15);
    } else if (world % 30 === 0) {
      ctx.fillStyle = "rgba(255,243,214,0.8)";
      ctx.font = `700 11px ${FONT}`;
      ctx.fillText(String(world / 10).padStart(2, "0"), x, y + 15);
    }
  }
  ctx.restore();
  // Lubber line and digital readout.
  ctx.fillStyle = "#ff5a47";
  ctx.beginPath();
  ctx.moveTo(cx - 7, y + 44);
  ctx.lineTo(cx + 7, y + 44);
  ctx.lineTo(cx, y + 34);
  ctx.closePath();
  ctx.fill();
  const label = compassLabel(heading);
  ctx.fillStyle = "#fff3d6";
  ctx.font = `800 15px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText(`${String(label.deg).padStart(3, "0")}° ${label.point}`, cx, y + 62);
}

function drawGauge(ctx, cx, cy, r, value, min, max, label, unit, ticks, dangerAbove) {
  ctx.save();
  ctx.translate(cx, cy);
  const rim = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
  rim.addColorStop(0, "#3c5a6b");
  rim.addColorStop(1, "#0d222f");
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,214,150,0.8)";
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = "#102b3a";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
  ctx.fill();

  const a0 = Math.PI * 0.75;
  const a1 = Math.PI * 2.25;
  const frac = Math.max(0, Math.min(1, (value - min) / (max - min)));
  if (dangerAbove !== undefined) {
    const dFrac = (dangerAbove - min) / (max - min);
    ctx.strokeStyle = "#ff5a47";
    ctx.lineWidth = r * 0.09;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, a0 + dFrac * (a1 - a0), a1);
    ctx.stroke();
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i <= ticks; i++) {
    const f = i / ticks;
    const a = a0 + f * (a1 - a0);
    const inner = r * 0.68;
    const outer = r * 0.8;
    ctx.strokeStyle = "#ffe9bd";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
    ctx.stroke();
    const tickVal = Math.round(min + f * (max - min));
    ctx.fillStyle = "#fff3d6";
    ctx.font = `700 ${Math.max(10, r * 0.2)}px ${FONT}`;
    ctx.fillText(String(tickVal), Math.cos(a) * r * 0.53, Math.sin(a) * r * 0.53);
  }
  // Needle with a glowing tip.
  const na = a0 + frac * (a1 - a0);
  ctx.strokeStyle = "#ffb020";
  ctx.lineWidth = 3.4;
  ctx.lineCap = "round";
  ctx.shadowColor = "#ffb020";
  ctx.shadowBlur = 7;
  ctx.beginPath();
  ctx.moveTo(Math.cos(na) * -r * 0.16, Math.sin(na) * -r * 0.16);
  ctx.lineTo(Math.cos(na) * r * 0.72, Math.sin(na) * r * 0.72);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#e8e2d4";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffd977";
  ctx.font = `800 ${Math.max(10, r * 0.19)}px ${FONT}`;
  ctx.fillText(label, 0, r * 0.42);
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 ${Math.max(12, r * 0.27)}px ${FONT}`;
  ctx.fillText(`${Math.round(value)} ${unit}`, 0, r * 0.66);
  ctx.restore();
}

function drawHorizon(ctx, cx, cy, r, bank, pitch) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.rotate(-bank);
  const pitchPx = pitch * r * 1.15;
  ctx.fillStyle = "#57a8d8";
  ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = "#8a6a42";
  ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r * 1.6, pitchPx);
  ctx.lineTo(r * 1.6, pitchPx);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 1.6;
  for (const off of [-0.45, -0.22, 0.22, 0.45]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.34, pitchPx + off * r);
    ctx.lineTo(r * 0.34, pitchPx + off * r);
    ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = "rgba(255,214,150,0.85)";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = "#ffd23c";
  ctx.lineWidth = 3.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-r * 0.62, 0);
  ctx.lineTo(-r * 0.2, 0);
  ctx.lineTo(0, r * 0.14);
  ctx.lineTo(r * 0.2, 0);
  ctx.lineTo(r * 0.62, 0);
  ctx.stroke();
  ctx.fillStyle = "#ffd23c";
  ctx.beginPath();
  ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBar(ctx, x, y, w, h, frac, color, label, warn) {
  ctx.fillStyle = "rgba(7,34,52,0.68)";
  ctx.strokeStyle = "rgba(255,214,150,0.4)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 7);
  ctx.fill();
  ctx.stroke();
  const fill = Math.max(0, Math.min(1, frac));
  ctx.fillStyle = warn ? "#ff5a47" : color;
  if (fill > 0.01) {
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, (w - 4) * fill, h - 4, 5);
    ctx.fill();
  }
  ctx.fillStyle = "#fff3d6";
  ctx.font = `800 12px ${FONT}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
}

export function currentTarget(state) {
  if (state.deliveryIndex < WORLD.deliveries.length) {
    const spot = WORLD.deliveries[state.deliveryIndex];
    return { ...spot, kind: "delivery" };
  }
  return {
    x: WORLD.lane.x,
    z: (WORLD.lane.zNear + WORLD.lane.zFar) / 2,
    alt: 40,
    name: "Home Water-Lane",
    cargo: "land slow, wings level",
    kind: "landing",
  };
}

export function drawHud(ctx, w, h, state, time) {
  const plane = state.plane;
  drawCompassTape(ctx, w, plane.heading);

  // Target panel, top-left, with a bearing arrow.
  const target = currentTarget(state);
  const dx = target.x - plane.x;
  const dz = target.z - plane.z;
  const dist = Math.sqrt(dx * dx + dz * dz);
  const relBearing = wrapAngle(Math.atan2(dx, dz) - plane.heading);
  panel(ctx, 18, 18, 292, 104);
  ctx.save();
  ctx.translate(58, 64);
  ctx.rotate(relBearing);
  ctx.fillStyle = target.kind === "landing" ? "#7dff8a" : "#ffc93c";
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(13, 12);
  ctx.lineTo(0, 4);
  ctx.lineTo(-13, 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#ffd977";
  ctx.font = `800 13px ${FONT}`;
  ctx.fillText(target.kind === "landing" ? "FINAL APPROACH" : `PARCEL ${state.deliveryIndex + 1} OF ${WORLD.deliveries.length}`, 96, 44);
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 20px ${FONT}`;
  ctx.fillText(target.name, 96, 70);
  ctx.fillStyle = "#cfe9f5";
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText(`${target.cargo} · ${Math.round(dist)} m`, 96, 94);

  // Score and parcel pips, top-right.
  panel(ctx, w - 250, 18, 232, 104);
  ctx.textAlign = "right";
  ctx.fillStyle = "#ffd977";
  ctx.font = `800 13px ${FONT}`;
  ctx.fillText("SCORE", w - 38, 44);
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText(String(state.score), w - 38, 76);
  for (let i = 0; i < WORLD.deliveries.length; i++) {
    const px = w - 52 - i * 34;
    const done = i < state.deliveryIndex;
    ctx.fillStyle = done ? "#7dff8a" : "rgba(255,255,255,0.28)";
    ctx.beginPath();
    ctx.roundRect(px - 12, 88, 24, 18, 4);
    ctx.fill();
    ctx.strokeStyle = "rgba(60,40,15,0.65)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(px - 12, 97);
    ctx.lineTo(px + 12, 97);
    ctx.moveTo(px, 88);
    ctx.lineTo(px, 106);
    ctx.stroke();
  }

  // Round gauges: airspeed left, altimeter right, horizon centre.
  const gaugeY = h - 104;
  drawGauge(ctx, 112, gaugeY, 82, plane.speed * 1.94, 0, 220, "AIRSPEED", "kt", 11, 190);
  drawGauge(ctx, w - 112, gaugeY, 82, plane.alt * 3.28, 0, 1600, "ALTITUDE", "ft", 8, undefined);
  drawHorizon(ctx, w / 2, h - 92, 58, plane.bank, plane.pitch);

  // Throttle / fuel / hull bars stacked at the right edge.
  const barX = w - 196;
  drawBar(ctx, barX, h - 300, 178, 24, plane.throttle, "#ffb020", `THROTTLE ${Math.round(plane.throttle * 100)}%`, false);
  drawBar(ctx, barX, h - 268, 178, 24, state.fuel / 100, "#39d0ff", `FUEL ${Math.round(state.fuel)}%`, state.fuel < 22);
  drawBar(ctx, barX, h - 236, 178, 24, state.hull / 100, "#7dff8a", `HULL ${Math.round(state.hull)}%`, state.hull < 35);

  // Wind readout, bottom-left above the gauge.
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(255,243,214,0.92)";
  ctx.font = `700 14px ${FONT}`;
  const windDeg = Math.round(((state.windDir * 180) / Math.PI % 360 + 360) % 360);
  ctx.fillText(`Wind ${String(windDeg).padStart(3, "0")}° at ${Math.round(state.windSpeed * 1.94)} kt`, 26, h - 206);
  ctx.fillText(`Time ${formatTime(state.time)}`, 26, h - 184);

  // Warnings and the centre message ribbon.
  const warnings = [];
  if (state.stalling) warnings.push("STALL — nose down, add power");
  if (state.fuel < 22 && state.fuel > 0) warnings.push("LOW FUEL — blue ring refuels");
  if (state.fuel <= 0) warnings.push("ENGINE OUT — glide to the lane");
  if (plane.alt < 42 && plane.pitch < -0.18) warnings.push("PULL UP");
  if (warnings.length && Math.sin(time * 7) > -0.35) {
    ctx.textAlign = "center";
    ctx.font = `800 21px ${FONT}`;
    const text = warnings[0];
    const tw = ctx.measureText(text).width;
    ctx.fillStyle = "rgba(150,26,16,0.82)";
    ctx.beginPath();
    ctx.roundRect(w / 2 - tw / 2 - 18, 96, tw + 36, 38, 11);
    ctx.fill();
    ctx.fillStyle = "#fff3d6";
    ctx.fillText(text, w / 2, 122);
  }
  if (state.message && state.messageTimer > 0) {
    const alpha = Math.min(1, state.messageTimer);
    ctx.globalAlpha = alpha;
    ctx.textAlign = "center";
    ctx.font = `800 30px ${FONT}`;
    const tw = ctx.measureText(state.message).width;
    panel(ctx, w / 2 - tw / 2 - 24, h * 0.24, tw + 48, 52, 14);
    ctx.fillStyle = "#fff3d6";
    ctx.fillText(state.message, w / 2, h * 0.24 + 36);
    ctx.globalAlpha = 1;
  }
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function overlayCard(ctx, w, h, title, lines, footer, accent) {
  ctx.fillStyle = "rgba(4,26,42,0.42)";
  ctx.fillRect(0, 0, w, h);
  const cardW = 640;
  const cardH = 118 + lines.length * 30 + 74;
  const x = w / 2 - cardW / 2;
  const y = h / 2 - cardH / 2;
  ctx.fillStyle = "rgba(8,38,58,0.9)";
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(x, y, cardW, cardH, 22);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = accent;
  ctx.font = `800 46px ${FONT}`;
  ctx.fillText(title, w / 2, y + 66);
  ctx.fillStyle = "#fff7e8";
  ctx.font = `600 19px ${FONT}`;
  lines.forEach((line, i) => ctx.fillText(line, w / 2, y + 112 + i * 30));
  ctx.fillStyle = "#ffd977";
  ctx.font = `800 20px ${FONT}`;
  ctx.fillText(footer, w / 2, y + cardH - 30);
}

export function drawTitleScreen(ctx, w, h, time) {
  const pulse = 0.75 + Math.sin(time * 3) * 0.25;
  overlayCard(ctx, w, h, "ARUNIKA PARCEL RUN", [
    "Dawn patrol in a little seaplane: thread the golden ring",
    "over each island dock to drop its parcel — five deliveries,",
    "then bring her home to the buoyed water-lane.",
    "",
    "Mouse or arrow keys steer · Shift / Ctrl throttle (or wheel)",
    "Bank to turn, mind the stall, splash gently, watch fuel:",
    "the blue ring over the barge tops the tank up.",
    "C switches chase / cockpit · P pauses · M mutes",
  ], "CLICK OR PRESS ENTER TO TAKE OFF", `rgba(255,201,60,${pulse})`);
}

export function drawEndScreen(ctx, w, h, state) {
  if (state.phase === "won") {
    overlayCard(ctx, w, h, "DELIVERED & HOME!", [
      `All ${WORLD.deliveries.length} parcels dropped, floats kissing the lane.`,
      `Score ${state.score} · Time ${formatTime(state.time)} · Hull ${Math.round(state.hull)}%`,
      `Fuel left ${Math.round(state.fuel)}% — the dock crew cheers.`,
    ], "PRESS ENTER TO FLY AGAIN", "#7dff8a");
  } else {
    overlayCard(ctx, w, h, "SORTIE OVER", [
      state.loseReason || "The seaplane rests on the swell.",
      `Parcels delivered ${state.deliveryIndex} of ${WORLD.deliveries.length} · Score ${state.score}`,
      `Time ${formatTime(state.time)} · Hull ${Math.round(Math.max(0, state.hull))}%`,
    ], "PRESS ENTER TO TRY AGAIN", "#ff8a5c");
  }
}

export function drawPauseScreen(ctx, w, h) {
  overlayCard(ctx, w, h, "PAUSED", [
    "The engine idles over the morning sea.",
  ], "PRESS P TO KEEP FLYING", "#39d0ff");
}
