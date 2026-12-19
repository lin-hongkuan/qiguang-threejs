// 南翼由西向东依次为长辈房、家庭厅。与主楼共用 z = 4 的隔墙、通口和屋面接缝。
export function buildWing({
  box, oval, cyl, rod, part, plant, front, roof,
  white, dark, oak, brass, glass, green,
}) {
  const cream = 0xf4dfbb, maple = 0xd29a64, walnut = 0x83563a;
  const terracotta = 0xc96c45, peach = 0xeaa981, moss = 0x75937c;
  const mint = 0xabc3a0, teal = 0x316460, amber = 0xffca68;
  const tau = 2 * Math.PI;
  const band = 0x52635d;

  part("南翼 · 基础");
  box(-6, -0.16, 6.7, 8.4, 0.32, 5, 0xd1c7af, 0.04);
  part("南翼 · 橡木地板");
  const tones = [0xdfb789, 0xe7c398, 0xe1b885, 0xeacaa8, 0xd9ad7d];
  for (let row = 0; row < 25; row++) {
    let start = -10;
    for (let i = 0; start < -2; i++) {
      const end = Math.min(-2, start + (i ? 2.4 : 0.56 + (row * 7 % 15) * 0.12));
      box((start + end) / 2, 0.012, 4.1 + row * 0.2,
          end - start - 0.004, 0.024, 0.196, tones[(3 * row + i) % 5]);
      start = end;
    }
  }

  part("南翼 · 保温外墙与落地窗");
  // 南、东两面采用同一组窗框。剖开时仅保留矮墙与窗台，不挡住家具。
  function facade(x, z, length, side, opening = false) {
    const segment = (delta, y, w, h, d, color, parent) =>
      side ? box(x, y, z + delta, d, h, w, color, 0, parent)
           : box(x + delta, y, z, w, h, d, color, 0, parent);
    const low = opening ? 0.37 : 1.08;
    segment(0, low / 2, length, low, 0.16, 0xf8f1df);
    segment(0, low + 0.01, length, 0.02, 0.17, band);
    if (!opening) {
      segment(0, 1.9875, length, 1.775, 0.16, white, front);
      return;
    }
    segment(0, 2.7125, length, 0.325, 0.16, white, front);
    segment(0, 1.47, length - 0.06, 2.04, 0.025, glass, front);
    for (const y of [0.42, 2.52]) segment(0, y, length, 0.06, 0.205, dark, front);
    for (let i = 0; i < 4; i++) {
      segment((i / 3 - 0.5) * (length - 0.055), 1.47,
              0.055, 2.04, 0.12, dark, front);
    }
  }
  facade(-10, 6.5, 4.84, true);
  // 西侧床头为完整隔声墙，外饰竖向木格栅与主楼南立面呼应。
  for (const start of [4.36, 7.83]) {
    for (let j = 0; j < 7; j++)
      box(-10.1165, 1.455, start + j * 0.146,
          0.073, 2.81, 0.074, j % 2 ? oak : maple, 0, front);
  }
  facade(-2, 4.56, 0.96, true);
  facade(-2, 6.61, 3.14, true, true);
  facade(-2, 8.55, 0.74, true);
  for (const x of [-8.04, -3.96]) {
    for (const s of [-1, 1]) facade(x + 1.76 * s, 9, 0.56, false);
    facade(x, 9, 2.96, false, true);
    // 帘轨和对开的亚麻帘随正立面收起。
    rod([x - 1.75, 2.63, 8.765], [x + 1.75, 2.63, 8.765], 0.018, brass, front);
    for (const s of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const u = x + s * (1.25 + i * 0.076);
        box(u, 1.37, 8.765, 0.101, 2.52, 0.036, i % 2 ? cream : white,
            0, front).rotation.y = i % 2 ? 0.64 : -0.64;
      }
  }

  // 双侧包边之间留出 1.32 m 的通道，门扇已沿长辈房侧的轨道收起。
  part("长辈房 · 无轨移门");
  for (const [z, depth] of [[4.23, 0.3], [7.37, 3.1]]) {
    box(-6, 0.54, z, 0.14, 1.08, depth, white);
    box(-6, 1.09, z, 0.15, 0.02, depth, band);
    box(-6, 1.9875, z, 0.14, 1.775, depth, white, 0, front);
  }
  box(-6, 2.5925, 5.1, 0.14, 0.565, 1.44, white, 0, front);
  for (const z of [4.41, 5.79])
    box(-6, 1.136, z, 0.2, 2.224, 0.06, maple, 0, front);
  box(-6, 2.279, 5.1, 0.2, 0.062, 1.44, maple, 0, front);
  box(-6.138, 2.259, 5.84, 0.071, 0.054, 2.86, dark, 0, front);
  box(-6.14, 1.142, 6.54, 0.06, 2.18, 1.4, maple, 0, front);
  box(-6.173, 1.142, 6.54, 0.008, 2.036, 1.24, cream, 0, front);
  box(-6.193, 1.09, 5.987, 0.038, 0.32, 0.039, dark, 0, front);

  part("长辈房 · 连续扶手与夜间导光带");
  for (const y of [0.694, 0.855]) {
    for (const x of [-9.57, -8.55, -7.53, -6.51])
      rod([x, y, 4.08], [x, y, 4.185], 0.022, brass);
    rod([-9.64, y, 4.185], [-6.44, y, 4.185], 0.025, maple);
  }
  box(-8.04, 0.185, 4.093, 3.37, 0.048, 0.026, walnut);
  box(-8.04, 0.185, 4.108, 3.29, 0.022, 0.006, 0xffdf8f);

  part("长辈房 · 护理床与起身扶手");
  // 坐高 0.48 m 左右，床头留有支撑扶手，床脚一侧保留通道。
  box(-8.61, 0.032, 6.71, 2.5, 0.016, 1.91, cream);
  for (const z of [5.82, 5.87, 7.55, 7.6])
    box(-8.61, 0.042, z, 2.48, 0.004, 0.022, terracotta);
  box(-8.713, 0.139, 6.71, 1.855, 0.198, 1.287, walnut);
  box(-8.713, 0.248, 6.71, 2.114, 0.13, 1.494, maple, 0.032);
  box(-9.815, 0.547, 6.71, 0.128, 1.01, 1.625, walnut, 0.035);
  for (let i = -2; i <= 2; i++)
    box(-9.71, 0.714, 6.71 + 0.308 * i, 0.1, 0.601, 0.298, terracotta, 0.044);
  box(-8.662, 0.399, 6.71, 2.017, 0.172, 1.453, white, 0.048);
  box(-8.37, 0.553, 6.71, 1.454, 0.136, 1.482, peach, 0.055);
  box(-9.007, 0.64, 6.71, 0.26, 0.045, 1.47, white, 0.02);
  for (const s of [-1, 1]) {
    box(-9.4, 0.59, 6.71 + 0.35 * s, 0.448, 0.219, 0.677, white, 0.099)
      .rotation.z = -0.21;
    box(-9.183, 0.709, 6.71 + 0.298 * s, 0.195, 0.282, 0.485, cream, 0.082)
      .rotation.z = 0.26;
  }
  box(-8.066, 0.642, 6.71, 0.465, 0.044, 1.482, terracotta, 0.02);
  for (const x of [-8.232, -8.18, -7.955, -7.902])
    box(x, 0.666, 6.71, 0.021, 0.004, 1.465, cream);
  for (const x of [-9.08, -8.64]) {
    rod([x, 0.253, 5.957], [x, 0.253, 5.9], 0.022, brass);
    rod([x, 0.253, 5.9], [x, 0.81, 5.9], 0.022, brass);
  }
  rod([-9.108, 0.81, 5.9], [-8.612, 0.81, 5.9], 0.031, walnut);

  part("长辈房 · 床头柜与阅读灯");
  for (const z of [5.441, 7.979]) {
    box(-9.554, 0.258, z, 0.566, 0.468, 0.57, maple, 0.021);
    for (const y of [0.156, 0.361]) {
      box(-9.26, y, z, 0.025, 0.19, 0.52, white, 0.008);
      box(-9.231, y, z, 0.035, 0.028, 0.136, brass);
    }
  }
  cyl(-9.52, 0.508, 5.441, 0.133, 0.032, green);
  cyl(-9.52, 0.692, 5.441, 0.015, 0.34, brass);
  cyl(-9.52, 0.906, 5.441, 0.109, 0.224, 0xffe6b4, 0.203);
  plant(-9.535, 0.492, 7.979, 0.546);

  // 床头轻质挂画，以弧形叶片和黄铜画框呼应床品。
  for (const s of [-1, 1]) {
    const z = 6.71 + s * 0.426;
    box(-9.896, 1.835, z, 0.048, 1.019, 0.745, maple, 0, front);
    box(-9.864, 1.835, z, 0.018, 0.959, 0.685, white, 0, front);
    cyl(-9.851, 2.03, z + 0.111 * s, 0.169, 0.01, s < 0 ? peach : amber,
        0.169, front).rotation.z = tau / 4;
    rod([-9.833, 1.46, z], [-9.833, 2.112, z - 0.097 * s], 0.009, walnut, front);
    for (let j = 0; j < 6; j++) {
      const dir = j % 2 ? 1 : -1;
      oval(-9.833, 1.59 + j * 0.097, z + 0.107 * dir - (j + 1) * 0.014 * s,
           0.007, 0.058, 0.132, [green, moss, teal][j % 3], front)
        .rotation.x = -dir * 0.545;
    }
  }

  part("长辈房 · 低位衣柜");
  box(-6.396, 0.859, 7.969, 0.566, 1.67, 1.218, maple);
  for (const s of [-1, 1]) {
    box(-6.698, 0.978, 7.969 + s * 0.293, 0.038, 1.357, 0.575, cream);
    box(-6.744, 0.984, 7.969 + s * 0.063, 0.058, 0.232, 0.023, brass);
  }
  box(-6.698, 0.163, 7.969, 0.038, 0.238, 1.163, white);
  box(-6.737, 0.206, 7.969, 0.045, 0.025, 0.317, brass);

  part("家庭厅 · 编织地毯与软包长椅");
  box(-4.067, 0.036, 7.34, 3.618, 0.024, 2.532, cream);
  for (let i = 0; i < 3; i++)
    for (const s of [-1, 1])
      box(-4.067, 0.05, 7.34 + s * (1.101 + i * 0.049),
          3.6, 0.004, 0.028, [teal, terracotta, teal][i]);
  for (const x of [-5.666, -5.084])
    for (const z of [6.441, 8.239])
      cyl(x, 0.122, z, 0.041, 0.148, walnut, 0.032);
  box(-5.375, 0.273, 7.34, 0.908, 0.175, 2.125, teal, 0.056);
  box(-5.74, 0.598, 7.34, 0.183, 0.772, 2.125, teal, 0.077);
  for (const s of [-1, 1]) {
    box(-5.375, 0.493, 7.34 + s * 0.976, 0.909, 0.38, 0.183, teal, 0.065);
    box(-5.28, 0.418, 7.34 + s * 0.44, 0.721, 0.131, 0.861, mint, 0.056);
    box(-5.558, 0.691, 7.34 + s * 0.44, 0.174, 0.504, 0.861, moss, 0.066)
      .rotation.z = 0.178;
    box(-5.388, 0.689, 7.34 + s * 0.648, 0.211, 0.43, 0.406,
        s < 0 ? amber : cream, 0.092).rotation.set(s * 0.2, -s * 0.17, 0.22);
  }

  part("家庭厅 · 围棋与茶席");
  const tx = -4.092, tz = 7.181;
  for (const x of [tx - 0.36, tx + 0.36])
    for (const z of [tz - 0.52, tz + 0.52])
      cyl(x, 0.222, z, 0.048, 0.348, walnut, 0.032);
  box(tx, 0.426, tz, 0.94, 0.068, 1.297, walnut, 0.031);
  const board = tz - 0.17;
  box(tx, 0.487, board, 0.72, 0.054, 0.726, 0xe4b677, 0.009);
  for (let i = -6; i <= 6; i++) {
    box(tx, 0.515, board + i * 0.054, 0.651, 0.002, 0.004, walnut);
    box(tx + i * 0.054, 0.515, board, 0.004, 0.002, 0.651, walnut);
  }
  const stones = [[-3,-2], [4,3], [2,-3], [-3,3], [3,3], [3,4], [3,2],
                  [4,2], [-3,2], [-2,2], [-4,3], [-2,3], [-2,1], [0,-2]];
  stones.forEach(([i, j], k) =>
    oval(tx + i * 0.054, 0.528, board + j * 0.054,
         0.025, 0.012, 0.025, k % 2 ? white : dark));
  for (const s of [-1, 1]) {
    cyl(tx + 0.273 * s, 0.505, tz + 0.418, 0.086, 0.09, teal, 0.054);
    cyl(tx + 0.273 * s, 0.551, tz + 0.418, 0.071, 0.002, walnut);
  }
  cyl(tx, 0.537, tz + 0.418, 0.111, 0.154, terracotta, 0.135);
  cyl(tx, 0.625, tz + 0.418, 0.075, 0.022, walnut, 0.114);
  cyl(tx, 0.649, tz + 0.418, 0.025, 0.028, brass);
  rod([tx, 0.513, tz + 0.352], [tx, 0.617, tz + 0.232], 0.029, terracotta);

  part("家庭厅 · 休闲椅与绿植");
  for (const z of [7.01, 7.67]) {
    for (const x of [-3.136, -2.625]) cyl(x, 0.348, z, 0.028, 0.6, maple);
    box(-2.853, 0.65, z, 0.684, 0.054, 0.066, maple, 0.021);
  }
  box(-2.886, 0.364, 7.34, 0.682, 0.087, 0.643, maple, 0.024);
  box(-2.912, 0.45, 7.34, 0.61, 0.116, 0.593, terracotta, 0.052);
  box(-2.586, 0.687, 7.34, 0.149, 0.622, 0.589, peach, 0.071).rotation.z = -0.14;
  plant(-2.642, 0.048, 8.212, 0.93);
  plant(-5.6, 0.024, 5.937, 0.625);

  // 暖色日轮与层叠山景。装饰挂在隔断上，剖开时随上墙隐藏。
  box(-5.899, 1.786, 7.34, 0.052, 1.025, 1.753, walnut, 0, front);
  box(-5.865, 1.786, 7.34, 0.02, 0.953, 1.681, cream, 0, front);
  cyl(-5.851, 1.975, 7.7, 0.195, 0.013, terracotta, 0.195, front)
    .rotation.z = tau / 4;
  for (let i = 0; i < 40; i++) {
    const height = 0.246 + Math.sin(0.22 * i) * 0.131 + Math.cos(0.098 * i) * 0.082;
    box(-5.841, 1.31 + height / 2, 6.521 + 0.042 * i,
        0.01, height, 0.04, i % 2 ? green : moss, 0, front);
  }

  // 既有屋檐外沿 z=4.321。三侧女儿墙围合轻型种植屋面，中间留检修带。
  const end = 9.3, start = 4.322;
  const half = (end - start) / 2, center = start + half;
  box(-6, 3, center, 8.6, 0.25, 2 * half, white, 0, roof);
  box(-6, 2.918, center, 8.642, 0.073, 2 * half + 0.034, dark, 0, roof);
  box(-10.21, 3.188, center, 0.154, 0.145, 2 * half, 0xecede8, 0, roof);
  // 东侧女儿墙预留 28 cm 的排水口，接入雨水回用系统。
  for (const [a, b] of [[start, 8.78], [9.06, end]])
    box(-1.79, 3.188, (a + b) / 2, 0.154, 0.145, b - a, 0xecede8, 0, roof);
  box(-6, 3.188, 9.21, 8.266, 0.145, 0.154, 0xecede8, 0, roof);
  box(-6, 3.14, 6.727, 8.26, 0.06, 4.81, 0x647875, 0, roof);
  for (let row = 0; row < 6; row++) {
    const z = 4.8 + 0.774 * row;
    box(-6, 3.193, z, 0.738, 0.046, 0.716, 0xe0dbc3, 0, roof);
    for (const x of [-8.223, -3.777]) {
      box(x, 3.197, z, 3.516, 0.054, 0.726, walnut, 0, roof);
      for (let j = 0; j < 8; j++) {
        const n = (row * 3 + j * 7 + (x < -6 ? 0 : 1)) % 5;
        box(x + (j - 3.5) * 0.432, 3.236, z, 0.429, 0.062 + 0.01 * n,
            0.694, [0x87ae57, 0x759f51, 0x9abb6b, 0x6d9250, 0x83a755][n], 0, roof);
      }
    }
  }
}
