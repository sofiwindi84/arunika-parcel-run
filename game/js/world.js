// The Arunika archipelago: volcanic islands, parcel docks, a fuel barge,
// and the home water-lane. Pure data plus small geometry helpers.

export const WORLD = {
  start: { x: 0, z: -980, alt: 130, heading: 0 },
  lane: { x: 0, zNear: -820, zFar: -1240, halfWidth: 52 },
  fuelBarge: { x: 560, z: 240, alt: 78, name: "Fuel Barge Kala" },
  deliveries: [
    { x: -420, z: -260, alt: 105, name: "Pantai Sari Dock", cargo: "medicine crate" },
    { x: 380, z: 420, alt: 125, name: "Teluk Rami Dock", cargo: "radio batteries" },
    { x: -760, z: 760, alt: 145, name: "Bukit Asap Dock", cargo: "coffee sacks" },
    { x: 820, z: 1080, alt: 115, name: "Pulau Layar Dock", cargo: "sail canvas" },
    { x: -180, z: 1420, alt: 160, name: "Puncak Arun Dock", cargo: "birthday cake" },
  ],
  islands: [
    { x: -560, z: -420, r: 330, h: 120, hue: 0 },
    { x: 520, z: -560, r: 260, h: 84, hue: 1 },
    { x: 240, z: 60, r: 210, h: 66, hue: 2 },
    { x: -980, z: 240, r: 380, h: 150, hue: 1 },
    { x: 980, z: 300, r: 300, h: 96, hue: 0 },
    { x: -260, z: 560, r: 240, h: 78, hue: 2 },
    { x: 620, z: 820, r: 350, h: 132, hue: 1 },
    { x: -1120, z: 980, r: 420, h: 210, hue: 0, volcano: true },
    { x: 1180, z: 1240, r: 390, h: 160, hue: 2 },
    { x: -420, z: 1260, r: 300, h: 104, hue: 1 },
    { x: 260, z: 1620, r: 460, h: 240, hue: 0, volcano: true },
    { x: -1500, z: -200, r: 520, h: 190, hue: 2 },
    { x: 1560, z: -80, r: 480, h: 170, hue: 1 },
    { x: -900, z: 1900, r: 560, h: 260, hue: 1 },
    { x: 1100, z: 2050, r: 600, h: 290, hue: 0 },
    { x: 0, z: 2350, r: 700, h: 330, hue: 2, volcano: true },
  ],
};

// Deterministic scatter so clouds, wave caps and palms sit still in the world.
export function hash2(a, b) {
  let n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function islandHeightAt(x, z) {
  let best = 0;
  for (const isle of WORLD.islands) {
    const dx = x - isle.x;
    const dz = z - isle.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d < isle.r) {
      const t = 1 - d / isle.r;
      best = Math.max(best, isle.h * t * t * (3 - 2 * t));
    }
  }
  return best;
}

export function bearingTo(from, to) {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function compassLabel(headingRad) {
  const deg = ((headingRad * 180) / Math.PI % 360 + 360) % 360;
  const points = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return { deg: Math.round(deg), point: points[Math.round(deg / 45) % 8] };
}
