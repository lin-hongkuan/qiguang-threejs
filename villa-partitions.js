import { stair } from "./villa-stairs.js";

// 在主场景合批前拆出内墙。全身镜头位于南立面之外，仍须能看进客厅。
export function buildPartitions({ T, group, front, box, mesh, batch, brass, dark, oak }) {
  const lower = group("一层 · 分间墙与移门");
  for (const m of [...front.children]) {
    if (m.position.z < 3.92) lower.add(m);
  }
  // 碰撞投影只遍历场景顶层的 Group。墙体保留原网格，贴面、画框和吊顶
  // 使用独立 Object3D，避免由饰面厚度额外占用门口的通行网格。
  function finish(name) {
    const layer = new T.Object3D();
    layer.name = name;
    front.parent.add(layer);
    return layer;
  }
  const ceiling1 = finish("一层 · 天花与木饰面");
  const upper = finish("二层 · 书廊画墙");
  const ceiling2 = finish("二层 · 书廊灯槽");
  const walnut = 0x724832, cream = 0xf4e7ce, parchment = 0xfff6e6;
  const block = (layer, x, y, z, w, h, d, c) => box(x, y, z, w, h, d, c, 0, layer);

  // 画芯由几层曲线纸片构成，远山和近岸各有不同的起伏，沿用建筑的顶点色。
  function print(layer, x, y, z, w, h, variant) {
    const cool = variant % 2;
    const palette = cool ? [0xb6c9c0, 0x709a90, 0x365e5a] : [0xe3bc92, 0xbd7551, 0x5b5146];
    block(layer, x, y, z + 0.016, w, h, 0.032, walnut);
    block(layer, x, y, z + 0.033, w - 0.021, h - 0.021, 0.004, brass);
    block(layer, x, y, z + 0.036, w - 0.033, h - 0.033, 0.004, parchment);
    const half = w * 0.401, base = -h * 0.382;
    mesh(new T.CircleGeometry(0.105 * Math.min(w, h), 32), cool ? 0xcb7045 : 0xe7ac51,
      x + (cool ? -0.42 : 0.42) * half, y + 0.181 * h, z + 0.04, layer);
    for (let i = 0; i < 3; i++) {
      const outline = new T.Shape();
      outline.moveTo(-half, base);
      for (let j = 0; j <= 44; j++) {
        const t = j / 44, a = t * 7 + 2.35 * i + variant;
        outline.lineTo((2 * t - 1) * half, h * (0.032 - i * 0.123 +
          0.07 * Math.sin(a) + 0.022 * Math.sin(2.6 * a) + 0.006 * Math.sin(6.1 * a)));
      }
      outline.lineTo(half, base);
      mesh(new T.ShapeGeometry(outline), palette[i], x, y, z + 0.042 + i * 0.002, layer);
    }
  }
  function flutes(layer, a, b, y0, y1, z) {
    const n = Math.round((b - a) / 0.051), step = (b - a) / n;
    const y = (y0 + y1) / 2;
    block(layer, (a + b) / 2, y, z + 0.005, b - a, y1 - y0, 0.01, walnut);
    for (let i = 0; i < n; i++)
      block(layer, a + step * (i + 0.5), y, z + 0.018, step * 0.66, y1 - y0, 0.019,
        [0xb87a50, 0xca9464, 0xbe8654, 0xc8925e][i % 4]);
  }

  // 玄关移门用原有青色嵌板，横向铜条和细木格随门扇收在洞口外。
  const one = (...args) => block(ceiling1, ...args);
  for (const [x, w] of [[0.52, 1.16], [3.8, 1.18]]) {
    for (const y of [0.281, 2.079]) one(x, y, 0.169, w - 0.141, 0.012, 0.008, brass);
    flutes(ceiling1, x + w / 2 - 0.293, x + w / 2 - 0.074, 0.29, 2.07, 0.167);
  }
  for (const [a, b] of [[-2.07, -1.19], [1.107, 2.06], [4.397, 5.92]]) {
    one((a + b) / 2, 0.086, 0.084, b - a, 0.124, 0.029, walnut);
    one((a + b) / 2, 1.12, 0.083, b - a, 0.058, 0.02, oak);
  }
  print(ceiling1, 5.098, 1.684, 0.071, 1.064, 0.729, 2);
  flutes(ceiling1, 5.704, 5.907, 0.152, 2.715, 0.095);

  // 床头画压在空调出风口下方；两侧格栅和台灯错开，中间保留软包。
  const headboard = new T.Object3D();
  print(headboard, -2.17, 1.622, 0.001, 1.55, 0.57, 3);
  for (const z of [-3.405, -0.548]) flutes(headboard, z - 0.274, z + 0.274, 0.59, 2.787, 0.001);
  headboard.position.x = 5.92;
  headboard.rotation.y = -Math.PI / 2;
  headboard.updateMatrix();
  for (const m of [...headboard.children]) {
    m.applyMatrix4(headboard.matrix);
    ceiling1.add(m);
  }

  // 楼板下口按楼梯实测边线留洞；比原楼板低 13 mm，漫游时不与楼板重面。
  const north = stair.center - stair.depth / 2, south = stair.center + stair.depth / 2;
  for (const [a, b, c, d] of [
    [-10, 6, -4, north], [-10, stair.top, north, south],
    [stair.bottom, 6, north, south], [-10, 6, south, 4],
  ]) one((a + b) / 2, 2.866, (c + d) / 2, b - a, 0.008, d - c, parchment);

  // 书廊四个门洞和轨道完整露出，仅在门套之间安装矮护墙与铜框小品。
  const two = (...args) => block(upper, ...args);
  // 水疗室沿浴缸两侧铺浅石材，铜条压住原墙截断线，留出镜柜和毛巾杆位置。
  for (const sign of [-1, 1]) {
    const x = -3.5 + sign * 1.423;
    for (let i = 0; i < 7; i++) {
      const z = -3.645 + i * 0.55;
      for (const [y, h] of [[3.645, 0.882], [4.606, 0.958], [5.565, 0.948]])
        two(x, y, z, 0.014, h, 0.544, [0xe7dbc6, 0xede2cd, 0xeadfce][i % 3]);
    }
    two(x - sign * 0.008, 4.106, -1.995, 0.021, 0.039, 3.85, brass);
  }
  for (let i = 0; i < 7; i++) {
    two(1.922, 3.643, -3.645 + i * 0.55, 0.016, 0.878, 0.543, 0xb7c8b6);
  }
  two(1.914, 4.099, -1.995, 0.037, 0.042, 3.85, oak);
  two(1.913, 3.25, -1.995, 0.029, 0.1, 3.85, walnut);

  for (const [a, b] of [
    [-9.92, -6.935], [-5.665, -4.135], [-2.865, -1.585], [-0.315, 2.415], [3.685, 5.92],
  ]) {
    const w = b - a, x = (a + b) / 2;
    two(x, 3.653, 0.084, w, 0.9, 0.028, 0x74978c);
    two(x, 3.26, 0.102, w, 0.12, 0.016, walnut);
    two(x, 4.096, 0.102, w, 0.046, 0.039, oak);
    two(x, 4.124, 0.1, w, 0.01, 0.03, brass);
    const n = Math.round(w / 0.46);
    for (let i = 1; i < n; i++)
      two(a + w * i / n, 3.697, 0.1, 0.022, 0.754, 0.008, 0x54756b);
    if (w > 2.2) {
      flutes(upper, a + 0.02, a + 0.325, 4.13, 5.97, 0.071);
      print(upper, x + 0.148, 4.898, 0.071, w * 0.59, 0.872, Math.round(b) + 9);
    } else {
      print(upper, x, 4.883, 0.071, 0.689, 0.94, a < -4 ? 1 : 2);
    }
  }
  // 墙顶收边与内凹灯带。二层主体屋顶由 villa-shell 控制。
  for (const [layer, x, w, top] of [[ceiling1, 1.925, 7.99, 2.862], [ceiling2, -2, 15.84, 6.04]]) {
    block(layer, x, top - 0.058, 0.171, w, 0.116, 0.204, cream);
    block(layer, x, top - 0.107, 0.277, w, 0.018, 0.012, walnut);
    block(layer, x, top - 0.119, 0.183, w, 0.006, 0.047, 0xffde96);
    const n = Math.round(w / 1.56);
    for (let j = 0; j < n; j++) {
      const u = x + (j + 0.5 - n / 2) * w / n;
      for (const [radius, y, c] of [[0.068, 0.009, dark], [0.052, 0.016, 0xffedc6]])
        mesh(new T.CylinderGeometry(radius, radius, 0.012, 16), c, u, top - y, 0.83, layer);
    }
  }
  for (const layer of [ceiling1, upper, ceiling2]) batch(layer);
  return { lower, upper, ceiling1, ceiling2 };
}
