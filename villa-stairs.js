// 梯段与 walk.js 使用相同的起止位置。踏步、扶手和上层防护栏分别合批，便于剖切。
export const stair = Object.freeze({
  bottom: -4.55, top: -8.85, center: 3.275, depth: 1.25,
  first: 0.024, second: 3.2, count: 18,
});

export function buildStairs({ box, rod, part, dark, brass }) {
  const { bottom, top, center, first, second, count } = stair;
  const going = (bottom - top) / count, rise = (second - first) / count;
  const timber = 0xc48953, edge = 0xe5b279, walnut = 0x77472e;
  const beam = 0x324748;
  const stairs = part("楼梯 · 悬挑橡木踏板");
  for (let i = 0; i < count; i++) {
    const x = bottom - (i + 0.5) * going;
    const h = first + (i + 1) * rise;
    box(x, h - 0.039, center, going + 0.009, 0.078, 1.17, timber, 0.008);
    box(x + going / 2 + 0.004, h - 0.02, center, 0.012, 0.035, 1.168, edge);
    box(x + going / 2 - 0.045, h - 0.087, center, 0.049, 0.025, 1.098, walnut);
    if (i % 3 === 0)
      box(x + going / 2 - 0.018, h - 0.085, center, 0.009, 0.012, 0.91, 0xffdc92);
  }
  // 斜梁位于踏板内侧，梁底留出工作站净高。立柱端部不超出梯洞。
  const pitch = Math.atan2(second - first, bottom - top);
  for (const s of [-1, 1]) {
    const z = center + s * 0.41;
    const stringer = box((bottom + top) / 2 - 0.076, (first + second) / 2 - 0.062,
      z, Math.hypot(second - first, bottom - top) - 0.17, 0.17, 0.081, beam);
    stringer.rotation.z = -pitch;
    box(bottom - 0.089, first + 0.053, z, 0.162, 0.106, 0.115, beam);
    box(top + 0.059, second - 0.154, z, 0.121, 0.154, 0.13, beam);
  }
  const rail = part("楼梯 · 黄铜收边扶手");
  for (const s of [-1, 1]) {
    const z = center + s * 0.548;
    const x0 = bottom - going / 2, x1 = top + going / 2;
    for (let i = 0; i < count; i++) {
      const x = x0 - going * i, h = first + (i + 1) * rise;
      box(x, h + 0.445, z, 0.026, 0.89, 0.026, dark);
      box(x, h + 0.043, z, 0.049, 0.086, 0.049, brass);
    }
    for (const dh of [0.28, 0.57, 0.88, 0.931])
      rod([x0, first + rise + dh, z], [x1, second + dh, z],
        dh > 0.9 ? 0.04 : 0.014, dh > 0.9 ? walnut : dark);
  }
  const guard = part("二层 · 挑空书廊护栏");
  const railSpan = (x0, z0, x1, z1) => {
    const steps = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.205);
    for (let i = 0; i <= steps; i++) {
      const x = x0 + (x1 - x0) * i / steps, z = z0 + (z1 - z0) * i / steps;
      box(x, second + 0.478, z, 0.027, 0.956, 0.027, dark);
      if (i % 4 === 0 || i === steps) box(x, second + 0.04, z, 0.052, 0.08, 0.052, brass);
    }
    for (const dh of [0.1, 0.92, 0.971])
      rod([x0, second + dh, z0], [x1, second + dh, z1],
        dh > 0.95 ? 0.039 : 0.014, dh > 0.95 ? timber : dark);
  };
  railSpan(top, 2.59, bottom + 0.055, 2.59);
  railSpan(bottom + 0.055, 2.59, bottom + 0.055, 3.87);
  return { stairs, rail, guard };
}
