import { buildCanopy } from "./villa-canopy.js";
// 主楼二层。轴线单位为米，+z 朝南。所有静态实体沿用主场景的顶点色合批。
export function buildVillaShell(kit) {
  const { T, part, box, cyl, rod, mesh, plant, white, dark, oak, brass, glass } = kit;
  const core = [], front = [], roof = [], balcony = [];
  const start = (list, name) => list.push(part("二层 · " + name));
  const floor = 3.2, ceiling = 6.04, seam = 4.322;
  const chalk = 0xf5efdf, stone = 0xe5dac2, graphite = 0x314741;
  const bronze = 0x88623d, walnut = 0x72442f, honey = 0xd4985b, glow = 0xffdb8b;

  // 用边界描述互相拼接的构件，铺装与结构共用同一个梯洞。
  function block(x0, x1, y0, y1, z0, z1, color) {
    return box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2,
      x1 - x0, y1 - y0, z1 - z0, color);
  }
  function slab(x0, x1, z0, z1, y0, y1, color) {
    block(x0, x1, y0, y1, z0, z1, color);
  }
  const west = -8.85, east = -4.55, north = 2.65, south = 3.90;
  function notched(x0, x1, z0, z1, y0, y1, color) {
    slab(x0, x1, z0, north, y0, y1, color);
    slab(x0, west, north, south, y0, y1, color);
    slab(east, x1, north, south, y0, y1, color);
    slab(x0, x1, south, z1, y0, y1, color);
  }

  start(core, "挑空楼板与石材檐带");
  // 西侧接艺体翼，南侧与种植屋面及阳台分别齐缝。楼梯口不铺隐藏底板。
  notched(-10.3, 6.3, -4.3, 4.08, 2.875, 3.145, chalk);
  notched(-10.3, 6.3, -4.3, 4.08, 3.145, 3.191, graphite);
  for (const [a, b] of [[-10.3, 0], [6, 6.3]]) {
    block(a, b, 2.875, 3.145, 4.08, seam, chalk);
    block(a, b, 3.145, 3.191, 4.08, seam, graphite);
  }
  block(6.3, 6.323, 2.881, 2.956, -4.32, seam, dark);
  block(-10.3, 6.3, 2.881, 2.956, -4.32, -4.3, dark);
  block(-1.679, 0, 2.881, 2.956, seam, seam + 0.019, dark);
  block(6, 6.3, 2.881, 2.956, seam, seam + 0.019, dark);

  start(core, "橡木拼板与洞石地坪");
  function pave(x0, x1, z0, z1, length, rows, colors, stagger = true) {
    const dz = (z1 - z0) / rows;
    for (let i = 0; i < rows; i++) {
      const a = z0 + i * dz, b = a + dz;
      let u = x0;
      for (let j = 0; u < x1 - 0.001; j++) {
        const v = Math.min(x1, u + length * (j || !stagger ? 1 : [1, 0.35, 0.69][i % 3]));
        const color = colors[(i * 7 + j * 3 + Math.floor(i / 3)) % colors.length];
        // 拼板切在洞口边缘，保留横向板缝的连续性。
        const strip = (x, end, z, back) => {
          if (end - x > 0.004 && back - z > 0.004)
            slab(x + 0.0016, end - 0.0016, z + 0.0016, back - 0.0016, 3.191, floor, color);
        };
        if (b <= north || a >= south || v <= west || u >= east) strip(u, v, a, b);
        else {
          strip(u, v, a, north);
          strip(u, v, south, b);
          strip(u, west, Math.max(a, north), Math.min(b, south));
          strip(east, v, Math.max(a, north), Math.min(b, south));
        }
        u = v;
      }
    }
  }
  pave(-10.08, -5, -4.08, 0, 1.27, 4, [0x777570, 0x797771, 0x817d75, 0x75736f], false);
  pave(-5, -2, -4.08, 0, 0.75, 6, [0xcacabb, 0xd6d1bf, 0xe2ddcc, 0xd1cdc1], false);
  pave(-2, 2, -4.08, 0, 1.83, 17, [0xc7976e, 0xd2a47d, 0xdbb488, 0xd0a078]);
  pave(2, 6.08, -4.08, 0, 2.03, 18, [0xb98459, 0xb47b52, 0xca9567, 0xc98e5e]);
  pave(-10.08, 6.08, 0, 1.6, 1.01, 2, [0xe4d9bf, 0xebdfc8, 0xe9ddc7, 0xe7d9c0], false);
  pave(-10.08, 6.08, 1.6, 4.08, 2.15, 11, [0xdeaf7c, 0xe2be90, 0xdbad7b, 0xe1b883]);
  for (const z of [0.175, 1.56]) block(-9.92, 5.92, floor, 3.202, z, z + 0.018, bronze);

  // 用单面几何和主程序的双面玻璃材质，避免透明长方体的前后表面重复混色。
  function pane(a, b, low, high, axis, side = false) {
    const mid = (a + b) / 2;
    const m = mesh(new T.PlaneGeometry(b - a, high - low), glass,
      side ? axis : mid, (low + high) / 2, side ? mid : axis);
    if (side) m.rotation.y = Math.PI / 2;
    return m;
  }
  // 用同一套尺寸绘制北、东、南三向的窗框，所有分格共用一片玻璃。
  function windowAt(axis, side, a, b, low, high, count) {
    const frame = (u, v, y0, y1, d) => side
      ? block(axis - d, axis + d, y0, y1, u, v, dark)
      : block(u, v, y0, y1, axis - d, axis + d, dark);
    pane(a + 0.04, b - 0.04, low + 0.05, high - 0.05, axis, side);
    frame(a, b, low, low + 0.05, 0.088);
    frame(a, b, high - 0.05, high, 0.085);
    for (let i = 0; i <= count; i++) {
      const p = a + 0.023 + (b - a - 0.046) * i / count;
      frame(p - 0.023, p + 0.023, low + 0.05, high - 0.05, 0.056);
    }
  }

  start(core, "北墙与茶室景窗");
  let edge = -10.08;
  for (const [a, b, sill, count] of [
    [-4.65, -2.35, 4.94, 2], [-1.72, -0.52, 3.63, 1], [2.35, 5.65, 3.64, 3],
  ]) {
    block(edge, a, floor, ceiling, -4.08, -3.92, white);
    block(a, b, floor, sill, -4.08, -3.92, white);
    block(a, b, 5.73, ceiling, -4.08, -3.92, white);
    windowAt(-4, false, a, b, sill, 5.73, count);
    block(a - 0.052, b + 0.052, sill - 0.048, sill, -4.19, -4.08, stone);
    edge = b;
  }
  block(edge, 6.08, floor, ceiling, -4.08, -3.92, white);
  // 卫浴高窗外的水平遮挡片。
  for (let i = 0; i < 5; i++)
    box(-3.5, 5.04 + 0.145 * i, -4.124, 2.37, 0.032, 0.135, honey).rotation.x = -0.36;
  for (const x of [-4.68, -2.32]) box(x, 5.32, -4.139, 0.052, 0.83, 0.118, dark);

  // 剖开时保留墙脚、门套下段、窗台和深色压顶。全高墙由同一组边界补齐。
  const doors = [-6.3, -3.5, -0.95, 3.05];
  const cut = 4.10, opening = 0.58, jamb = 0.055;
  const eastPiers = [[-3.92, -3.62], [-0.58, 1.85], [3.72, 3.92]];
  for (const top of [false, true]) {
    start(top ? front : core, top ? "分间墙与移门上轨" : "分间矮墙与门套");
    const low = top ? cut : floor, high = top ? ceiling : cut - 0.022;
    function wall(a, b, axis, width, side) {
      const fill = (y, h, c) => side
        ? block(axis - width / 2, axis + width / 2, y, h, a, b, c)
        : block(a, b, y, h, axis - width / 2, axis + width / 2, c);
      fill(low, high, white);
      if (!top) fill(high, cut, graphite);
    }
    wall(-3.92, 3.92, -10, 0.16, true);
    for (const [a, b] of eastPiers) wall(a, b, 6, 0.16, true);
    for (const x of [-5, -2, 2]) wall(-3.92, -0.07, x, 0.14, true);
    let cursor = -9.92;
    for (const x of doors) {
      const a = x - opening, b = x + opening;
      wall(cursor, a - jamb, 0, 0.14, false);
      for (const u of [a - jamb, b])
        block(u, u + jamb, low, top ? 5.53 : cut, -0.089, 0.089, walnut);
      if (top) {
        block(a - jamb, b + jamb, 5.53, 5.59, -0.089, 0.089, walnut);
        block(a - jamb, b + jamb, 5.59, ceiling, -0.07, 0.07, white);
        block(a - jamb, b + jamb, 5.51, 5.54, 0.089, 0.11, bronze);
        block(a + 0.055, b - 0.055, 5.51, 5.523, 0.11, 0.114, glow);
      }
      cursor = b + jamb;
    }
    wall(cursor, 5.92, 0, 0.14, false);
  }

  start(core, "转角窗下沿与石墙基座");
  block(5.92, 6.08, floor, 3.64, -3.62, -0.58, chalk);
  block(5.92, 6.08, floor, 3.30, 1.85, 3.72, chalk);
  const southPiers = [[-10.08, -9.17], [-4.48, -2], [5.82, 6.08]];
  const windows = [[-9.17, -4.48, 4], [-2, 0.8, 2], [2.2, 5.82, 3]];
  for (const [a, b] of southPiers) {
    block(a, b, floor, 3.59, 3.92, 4.08, chalk);
    block(a, b, 3.59, 3.615, 3.92, 4.08, graphite);
  }
  for (const [a, b] of windows) block(a, b, floor, 3.255, 3.92, 4.08, dark);

  start(front, "南向玻璃幕墙与阳台移门");
  for (const [a, b] of southPiers) block(a, b, 3.615, ceiling, 3.92, 4.08, chalk);
  for (const [a, b, n] of windows) windowAt(4, false, a, b, 3.255, 5.9, n);
  for (const [a, b] of [[-9.17, -4.48], [-2, 5.82]])
    block(a, b, 5.9, ceiling, 3.92, 4.08, dark);
  // 移门收在右侧固定扇外，门口地轨与铺装齐平，净通行宽 1.4 m。
  block(0.8, 2.2, floor, 3.205, 3.96, 4.08, bronze);
  block(0.8, 2.2, 5.85, 5.9, 3.92, 4.08, dark);
  pane(2.23, 3.62, 3.26, 5.84, 4.11);
  for (const x of [2.23, 3.62]) box(x, 4.55, 4.11, 0.054, 2.64, 0.047, graphite);
  for (const y of [3.245, 5.855]) box(2.925, y, 4.11, 1.44, 0.03, 0.05, graphite);
  box(2.244, 4.26, 4.164, 0.036, 0.4, 0.065, brass);
  for (const [a, b, sill, lintel, n] of [
    [-3.62, -0.58, 3.64, 5.73, 3], [1.85, 3.72, 3.3, 5.9, 2],
  ]) {
    block(5.92, 6.08, lintel, ceiling, a, b, white);
    windowAt(6, true, a, b, sill, lintel, n);
  }

  // 外侧洞石挂板刻意错缝，格栅与窗之间留出阴影和反射的层次。
  start(front, "洞石门廊与悬挑木格栅");
  const travertine = [0xe6d6b9, 0xf4e9d1, 0xeedec2, 0xeadcc4];
  for (const [a, b, depth] of [[-10.19, -9.18, 4.265], [-4.48, -2.14, 4.38]]) {
    block(a, b, 3.191, ceiling, 4.08, depth - 0.046, 0xac997a);
    for (let i = 0; i < 4; i++) {
      const split = a + (b - a) * (i % 2 ? 0.38 : 0.62);
      const y = 3.2 + 0.71 * i;
      for (const [j, u, v] of [[0, a, split], [1, split, b]])
        block(u + 0.005, v - 0.005, y, y + 0.701, depth - 0.046, depth, travertine[(i + j) % 4]);
    }
  }
  block(-2.14, -2, floor, ceiling, 4.08, 4.215, dark);
  block(-2.12, -2.09, 3.5, 5.79, 4.215, 4.224, glow);
  block(-3.17, -3.045, 4.10, 5.34, 4.38, 4.46, dark);
  block(-3.14, -3.075, 4.155, 5.285, 4.46, 4.477, glow);
  for (const y of [3.263, 5.945]) {
    box(-8.08, y, 4.158, 2.25, 0.069, 0.186, dark);
    box(6.166, y, 0.78, 0.17, 0.069, 2.73, dark);
  }
  for (let i = 0; i < 14; i++) {
    const color = [oak, honey, 0xa86c42, 0xc38956][i % 4];
    box(-9.08 + 0.16 * i, 4.604, 4.208, 0.069, 2.625, 0.209, color).rotation.y = -0.39;
    box(6.19, 4.604, -0.46 + 0.19 * i, 0.216, 2.625, 0.075, color).rotation.y = 0.48;
  }

  start(front, "转角挑檐与遮阳百叶");
  // 东侧挑檐转至阳台，前沿留出一排透光的斜百叶。
  block(-2.32, 6.55, 5.94, 6.04, 4.38, 4.96, graphite);
  block(-2.14, 6.08, 5.94, 6.04, 4.215, 4.38, graphite);
  block(-2, 6.08, 5.94, 6.04, 4.08, 4.215, graphite);
  block(6.08, 6.55, 5.94, 6.04, -0.66, 4.38, graphite);
  block(-2.32, 6.55, 5.89, 6.065, 4.96, 5.035, dark);
  block(-2.32, 6.55, 5.91, 5.94, 4.39, 4.96, oak);
  block(-1.97, 6.22, 5.9, 5.91, 4.81, 4.844, glow);
  for (const x of [2.68, 6.49]) box(x, 5.964, 5.36, 0.12, 0.154, 0.65, dark);
  box(4.585, 5.964, 5.727, 3.93, 0.154, 0.085, dark);
  for (let i = 0; i < 16; i++)
    box(2.87 + i * 0.228, 5.97, 5.36, 0.121, 0.044, 0.65, honey).rotation.z = -0.48;

  start(roof, "平屋顶与金属压顶");
  block(-10.3, 6.3, ceiling, 6.117, -4.3, 4.3, dark);
  block(-10.3, 6.3, 6.117, 6.295, -4.3, 4.3, chalk);
  block(-10.3, 6.3, 6.295, 6.32, -4.3, 4.3, 0x657873);
  for (const sign of [-1, 1]) {
    for (const [y, h, d, c] of [[6.40, 0.16, 0.14, chalk], [6.494, 0.028, 0.17, graphite]]) {
      box(-2, y, 4.215 * sign, 16.6, h, d, c);
      box(-2 + sign * 8.215, y, 0, d, h, 8.43 - d, c);
    }
  }

  buildBalcony();
  return { core, front, roof, balcony };

  function buildBalcony() {
    start(balcony, "悬挑观景阳台与玻璃栏板");
    block(0, 6, 2.875, 2.95, 4.08, 5.8, dark);
    block(0, 6, 2.95, 3.156, 4.08, 5.8, chalk);
    block(0, 6, 3.156, 3.177, 4.08, 5.8, graphite);
    for (let i = 0; i < 12; i++) {
      const z = 4.08 + i * 1.72 / 12;
      block(0, 6, 3.177, floor, z, z + 1.72 / 12 - 0.006, [oak, honey, 0xc38751][i % 3]);
    }
    for (const x of [0.055, 5.945]) {
      pane(4.145, 5.74, 3.28, 4.284, x, true);
      box(x, 3.242, 4.925, 0.083, 0.084, 1.665, graphite);
      box(x, 4.305, 4.925, 0.065, 0.045, 1.665, dark);
      for (const z of [4.121, 5.745]) box(x, 3.784, z, 0.041, 1.006, 0.041, dark);
    }
    pane(0.055, 5.945, 3.28, 4.284, 5.745);
    box(3, 3.242, 5.745, 5.82, 0.084, 0.083, graphite);
    box(3, 4.305, 5.745, 5.84, 0.045, 0.065, dark);
    for (const x of [1.53, 3, 4.47]) box(x, 3.784, 5.745, 0.032, 1.006, 0.035, bronze);
    box(3, 2.955, 5.805, 5.74, 0.021, 0.015, glow);

    start(balcony, "露天茶座与花池");
    // 低靠背木椅微向内转，留出从推拉门直达栏杆的通路。
    for (const sign of [-1, 1]) {
      const x = 3.95 + sign * 0.768, angle = -sign * 0.31;
      const place = (u, y, v, w, h, d, color, radius = 0) => {
        const m = box(x + u * Math.cos(angle) + v * Math.sin(angle), floor + y,
          4.77 + v * Math.cos(angle) - u * Math.sin(angle), w, h, d, color, radius);
        m.rotation.order = "YXZ";
        m.rotation.y = angle;
        return m;
      };
      for (const s of [-1, 1]) {
        for (const t of [-1, 1]) place(s * 0.338, 0.272, t * 0.261, 0.052, 0.544, 0.052, walnut);
        place(s * 0.338, 0.56, 0, 0.076, 0.048, 0.69, honey);
      }
      place(0, 0.295, 0, 0.636, 0.075, 0.663, walnut);
      place(0, 0.38, 0.027, 0.626, 0.118, 0.59, chalk, 0.045);
      place(0, 0.593, -0.284, 0.616, 0.505, 0.131, 0x48786c, 0.054).rotation.x = -0.15;
    }
    cyl(3.95, 3.218, 5.05, 0.183, 0.036, dark);
    cyl(3.95, 3.419, 5.05, 0.043, 0.371, bronze);
    cyl(3.95, 3.627, 5.05, 0.311, 0.046, stone);
    for (const x of [3.834, 4.066]) {
      cyl(x, 3.662, 5.05, 0.082, 0.024, honey);
      cyl(x, 3.713, 5.05, 0.055, 0.078, white, 0.038);
      cyl(x, 3.753, 5.05, 0.047, 0.002, walnut);
    }
    for (const [x, z, size] of [[0.405, 4.59, 1.02], [0.385, 5.31, 0.74]])
      plant(x, floor, z, size);
    // 东端高盆内的分枝小乔木，与下层露台和低矮草本形成错层树冠。
    cyl(5.55, 3.451, 4.595, 0.28, 0.502, stone, 0.194);
    cyl(5.55, 3.703, 4.595, 0.254, 0.008, walnut);
    buildCanopy(kit, "balcony");
    block(5.25, 5.824, floor, 3.58, 5.04, 5.598, graphite);
    block(5.277, 5.797, 3.58, 3.59, 5.066, 5.572, walnut);
    // 共用一组低面数叶丛，作为主视角的前景绿化。
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4, dx = Math.sin(a), dz = Math.cos(a);
      const tip = [5.54 + 0.238 * dx, 3.84 + 0.109 * (i % 4), 5.32 + 0.216 * dz];
      rod([5.54, 3.584, 5.32], tip, 0.008, 0x41694c);
      const leaf = mesh(new T.IcosahedronGeometry(1, 0), [0x41735c, 0x779b5d, 0x91af55][i % 3], ...tip);
      leaf.scale.set(0.102, 0.196, 0.063);
      leaf.rotation.set(0.86, a, 0, "YXZ");
    }
  }
}
