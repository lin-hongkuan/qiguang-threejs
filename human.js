// 以米为单位的成年住户。对各水平截面插值，分别塑造头面、衣褶、四肢和鞋履。
// 方向为 +Z。静态几何以顶点色合批，躯干、头部、肩肘关节和眼睛可独立动画。
export function resident(T, distant = false) {
  const root = new T.Group(),
    upper = new T.Group(),
    head = new T.Group(),
    eyes = new T.Group();
  root.name = "住户 · 林女士";
  root.add(upper);
  upper.add(head);
  head.add(eyes);
  const skin = 0xe1a37c,
    blush = 0xce7959,
    lip = 0xa3453b,
    hair = 0x302123,
    lock = 0x4f3530;
  const shirt = 0xe47340,
    hem = 0xb94f29,
    jean = 0x2f475e,
    fold = 0x203446,
    cream = 0xfff6e4,
    gold = 0xf0bf70;
  const vec = (a) => new T.Vector3(...a);
  const mat = distant ? new T.MeshLambertMaterial({ vertexColors: true }) : new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.8,
  });
  let pos = [],
    normal = [],
    colors = [];
  function add(g, c) {
    if (g.index) g = g.toNonIndexed();
    const col = new T.Color(c);
    for (let i = 0; i < g.attributes.position.count; i++)
      colors.push(col.r, col.g, col.b);
    pos.push(...g.attributes.position.array);
    normal.push(...g.attributes.normal.array);
  }
  function finish(group, pivot) {
    const g = new T.BufferGeometry();
    for (const [k, arr] of [
      ["position", pos],
      ["normal", normal],
      ["color", colors],
    ])
      g.setAttribute(k, new T.Float32BufferAttribute(arr, 3));
    g.translate(-pivot[0], -pivot[1], -pivot[2]);
    const m = new T.Mesh(g, mat);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
    pos = [];
    normal = [];
    colors = [];
  }
  function ball(c, x, y, z, a, b, d, rot = 0, n = 12) {
    if (distant) {
      if (Math.max(a, b, d) < 0.018) return;
      n = 6;
    }
    add(
      new T.SphereGeometry(1, n, distant ? 4 : Math.max(6, ((n * 2) / 3) | 0))
        .scale(a, b, d)
        .rotateZ(rot)
        .translate(x, y, z),
      c,
    );
  }
  function line(c, r, ...path) {
    if (distant && r < 0.006) return;
    const curve = new T.CatmullRomCurve3(path.map(vec));
    add(new T.TubeGeometry(curve, path.length * (distant ? 1 : 2), r, distant ? 3 : 6, false), c);
  }
  // 每行：高度、横半径、纵深半径、横向偏移、纵深偏移。
  function loft(c, rows, n = 16, shape = () => 0) {
    if (distant) n = 7;
    const p = [],
      idx = [];
    rows.forEach(([y, w, d, x = 0, z = 0], j) => {
      for (let i = 0; i < n; i++) {
        const t = (i * 2 * Math.PI) / n,
          k = n * j + i,
          l = n * j + ((i + 1) % n);
        const s = 1 + shape(t, y);
        p.push(x + Math.sin(t) * w * s, y, z + Math.cos(t) * d * s);
        if (j) idx.push(k - n, l - n, k, k, l - n, l);
      }
    });
    const end = (rows.length - 1) * n;
    // 封口单独建点，避免端面法线影响侧壁。
    const cap = end + n;
    p.push(...p.slice(0, 3 * n), ...p.slice(end * 3, cap * 3));
    for (let i = 1; i < n - 1; i++)
      idx.push(
        cap,
        cap + i + 1,
        cap + i,
        cap + n,
        cap + n + i,
        cap + n + i + 1,
      );
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    add(g, c);
  }
  for (const s of [-1, 1]) {
    // 前后错步的运动鞋和有折痕的阔腿裤
    const x = s * 0.122,
      z = s * 0.075;
    loft(0xe4d9c4, [
      [0, 0.05, 0.118, x, z + 0.045],
      [0.012, 0.056, 0.13, x, z + 0.047],
      [0.03, 0.056, 0.13, x, z + 0.047],
    ]);
    loft(cream, [
      [0.03, 0.056, 0.13, x, z + 0.047],
      [0.055, 0.053, 0.124, x, z + 0.046],
      [0.072, 0.051, 0.11, x, z + 0.033],
      [0.106, 0.047, 0.073, x, z - 0.007],
      [0.122, 0.046, 0.063, x, z - 0.01],
    ]);
    for (let j = 0; j < 4; j++)
      line(
        0xd0bda6,
        0.003,
        [x - 0.028, 0.079 + j * 0.008, z + 0.1 - 0.016 * j],
        [x, 0.085 + j * 0.008, z + 0.1 - 0.016 * j],
        [x + 0.028, 0.079 + j * 0.008, z + 0.1 - 0.016 * j],
      );
    const pant = [
      [0.114, 0.071, 0.08, x, z],
      [0.144, 0.073, 0.082, x, z],
      [0.2, 0.068, 0.074, x, z],
      [0.44, 0.072, 0.082, s * 0.11, z * 0.61 + 0.012],
      [0.5, 0.071, 0.085, s * 0.11, z * 0.6 + 0.018],
      [0.57, 0.073, 0.085, s * 0.105, z * 0.55 + 0.007],
      [0.76, 0.09, 0.102, s * 0.096, z * 0.29],
      [0.86, 0.097, 0.109, s * 0.09, -0.005],
      [0.94, 0.092, 0.105, s * 0.083, -0.01],
      [1, 0.076, 0.095, s * 0.076, 0],
    ];
    loft(jean, pant, 20, (t, y) => 0.029 * Math.sin(7 * t + 1.4 * y));
    line(fold, 0.003, ...pant.map(([h, w, d, u, v]) => [u + s * w, h, v]));
    loft(
      fold,
      pant
        .slice(0, 2)
        .map(([h, w, d, u, v]) => [h, w + 0.003, d + 0.003, u, v]),
    );
  }
  loft(jean, [
    [0.836, 0.053, 0.042, 0, -0.016],
    [0.864, 0.137, 0.077, 0, -0.016],
    [0.925, 0.16, 0.108, 0, -0.016],
    [1.025, 0.146, 0.095],
  ]);
  finish(root, [0, 0, 0]);
  // 衬衣下摆、颈部与项链
  loft(
    shirt,
    [
      [0.967, 0.176, 0.126],
      [0.987, 0.181, 0.127],
      [1.012, 0.17, 0.115],
      [1.044, 0.176, 0.122],
      [1.106, 0.153, 0.111],
      [1.175, 0.15, 0.107, 0, 0.005],
      [1.26, 0.169, 0.126, 0, 0.015],
      [1.315, 0.17, 0.119, 0, 0.011],
      [1.366, 0.19, 0.093],
      [1.39, 0.17, 0.087],
      [1.414, 0.087, 0.07],
      [1.417, 0.065, 0.061],
    ],
    32,
    (a, y) => 0.022 * Math.sin(9 * a + 4 * y),
  );
  loft(hem, [
    [0.962, 0.18, 0.128],
    [0.98, 0.186, 0.132],
  ]);
  loft(skin, [
    [1.386, 0.071, 0.065],
    [1.445, 0.048, 0.047, 0, -0.006],
    [1.526, 0.05, 0.053, 0, -0.006],
  ]);
  line(
    gold,
    0.002,
    [-0.064, 1.414, 0.033],
    [-0.054, 1.37, 0.092],
    [0, 1.292, 0.145],
    [0.054, 1.37, 0.092],
    [0.064, 1.414, 0.033],
  );
  ball(gold, 0, 1.285, 0.145, 0.011, 0.014, 0.004);
  // 撞色圆领滚边和玉石吊坠。
  loft(
    hem,
    [
      [1.408, 0.095, 0.075],
      [1.416, 0.089, 0.071],
      [1.421, 0.067, 0.062],
      [1.4215, 0.05, 0.047],
    ],
    28,
  );
  ball(0x327b65, 0, 1.285, 0.148, 0.008, 0.01, 0.003);
  line(
    0xec9c65,
    0.0016,
    [-0.125, 0.976, 0.097],
    [0, 0.976, 0.131],
    [0.125, 0.976, 0.097],
  );
  finish(upper, [0, 0.97, 0]);
  upper.position.y = 0.97;

  const arms = [];
  for (let s of [-1, 1]) {
    const shoulder = new T.Group(),
      elbow = new T.Group();
    upper.add(shoulder);
    shoulder.add(elbow);
    shoulder.position.set(s * 0.175, 0.36, 0);
    elbow.position.set(s * 0.054, -0.268, 0);
    arms.push({ shoulder, elbow });
    // 不对称垂臂，腕部前移
    const x = 0.222 * s,
      z = s < 0 ? 0.093 : 0.048;
    loft(shirt, [
      [1.151, 0.055, 0.068, x, -0.007],
      [1.19, 0.06, 0.069, x, -0.009],
      [1.29, 0.061, 0.078, s * 0.198],
      [1.345, 0.055, 0.072, s * 0.176],
      [1.38, 0.039, 0.05, s * 0.163],
      [1.394, 0.019, 0.02, s * 0.147],
    ]);
    loft(hem, [
      [1.143, 0.06, 0.07, x, -0.007],
      [1.18, 0.064, 0.073, x, -0.009],
    ]);
    loft(skin, [
      [1.062, 0.042, 0.05, x + s * 0.007, 0],
      [1.106, 0.039, 0.044, x, -0.012],
      [1.18, 0.047, 0.052, x, -0.012],
    ]);
    ball(skin, s * 0.229, 1.062, 0, 0.043, 0.045, 0.05, 0, 12);
    // 在袖管上做细条缝线。肩与肘的旋转中心位于各自的截面内部。
    loft(0xdf703d, [
      [1.149, 0.062, 0.071, x, -0.007],
      [1.152, 0.062, 0.071, x, -0.007],
    ]);
    finish(shoulder, [s * 0.175, 1.33, 0]);
    loft(skin, [
      [0.827, 0.024, 0.032, x, z],
      [0.88, 0.025, 0.033, x, z * 0.93],
      [1, 0.039, 0.047, x + s * 0.007, z * 0.38],
      [1.045, 0.042, 0.048, x + s * 0.007, 0.005],
      [1.062, 0.038, 0.046, x + s * 0.007, 0],
    ]);
    if (s < 0) {
      loft(fold, [
        [0.866, 0.028, 0.036, x, z * 0.93],
        [0.895, 0.03, 0.038, x, z * 0.9],
      ]);
      ball(gold, x - 0.026, 0.88, z * 0.92, 0.009, 0.023, 0.024);
      ball(0x15202e, x - 0.029, 0.88, z * 0.92, 0.009, 0.021, 0.022);
      line(
        0x81ffe1,
        0.0016,
        [x - 0.037, 0.894, z * 0.92],
        [x - 0.038, 0.88, z * 0.92],
        [x - 0.037, 0.88, z * 0.92 + 0.01],
      );
    }
    loft(skin, [
      [0.753, 0.016, 0.033, x - 0.006 * s, z + 0.012],
      [0.786, 0.023, 0.04, x, z + 0.007],
      [0.825, 0.021, 0.031, x, z],
      [0.849, 0.023, 0.03, x, z * 0.98],
    ]);
    for (let i = 0; i < 4; i++) {
      const v = z + 0.037 - 0.017 * i,
        h = 0.696 + Math.abs(i - 1) * 0.01;
      line(
        skin,
        0.008,
        [x, 0.767, v],
        [x - 0.009 * s, 0.73, v],
        [x - 0.021 * s, h, v - 0.006],
      );
      ball(skin, x - 0.021 * s, h, v - 0.006, 0.008, 0.008, 0.008);
    }
    line(
      skin,
      0.011,
      [x, 0.808, z + 0.021],
      [x - 0.016 * s, 0.786, z + 0.045],
      [x - 0.027 * s, 0.754, z + 0.05],
    );
    finish(elbow, [s * 0.229, 1.062, 0]);
  }
  // 颌、颧骨、额头及鼻梁
  loft(
    skin,
    [
      [1.463, 0.019, 0.021, 0, 0.054],
      [1.47, 0.036, 0.044, 0, 0.037],
      [1.492, 0.055, 0.064, 0, 0.019],
      [1.516, 0.067, 0.077, 0, 0.01],
      [1.541, 0.073, 0.083, 0, 0.004],
      [1.559, 0.075, 0.083],
      [1.593, 0.076, 0.087],
      [1.62, 0.074, 0.084],
      [1.655, 0.061, 0.069],
      [1.675, 0.031, 0.037],
    ],
    32,
  );
  loft(skin, [
    [1.519, 0.009, 0.005, 0, 0.087],
    [1.527, 0.012, 0.012, 0, 0.09],
    [1.537, 0.008, 0.009, 0, 0.086],
    [1.555, 0.006, 0.005, 0, 0.081],
    [1.574, 0.008, 0.002, 0, 0.082],
  ]);
  for (const s of [-1, 1]) {
    ball(skin, s * 0.074, 1.533, 0, 0.011, 0.023, 0.015);
    ball(gold, s * 0.078, 1.51, 0.005, 0.005, 0.006, 0.005);

    line(
      hair,
      0.0028,
      [s * 0.011, 1.573, 0.084],
      [s * 0.031, 1.579, 0.078],
      [s * 0.05, 1.573, 0.064],
    );
    ball(blush, s * 0.007, 1.523, 0.096, 0.003, 0.002, 0.002);
    // 雀斑直接贴合颧骨表面。
    for (let j = 0; j < 4; j++) {
      const x = 0.031 + j * 0.004,
        y = 1.535 + 0.002 * Math.sin(8 * j + s);
      const z = 0.005 + 0.0815 * Math.sqrt(1 - (x / 0.071) ** 2);
      ball(0xb57b58, s * x, y, z, 0.0011, 0.00085, 0.001, 0, 6);
    }
  }
  const lipStart = pos.length;
  line(
    lip,
    0.0027,
    [-0.018, 1.504, 0.082],
    [0, 1.5, 0.086],
    [0.018, 1.504, 0.082],
  );
  ball(0xd0725a, 0, 1.496, 0.085, 0.012, 0.003, 0.002);
  const lipEnd = pos.length;
  // 低发髻、斜刘海、鬓发
  ball(hair, 0, 1.59, -0.028, 0.084, 0.105, 0.083, 0, 24);
  ball(hair, 0, 1.637, -0.002, 0.081, 0.063, 0.088, 0, 24);
  ball(hair, 0, 1.536, -0.11, 0.061, 0.056, 0.049);
  ball(hair, 0.033, 1.631, 0.058, 0.056, 0.038, 0.034, -0.55, 20);
  ball(hair, -0.049, 1.627, 0.046, 0.031, 0.053, 0.029, -0.65, 20);
  for (const s of [-1, 1]) {
    ball(hair, s * 0.071, 1.588, 0.02, 0.011, 0.05, 0.031, s * 0.05);
    line(
      hair,
      0.004,
      [s * 0.065, 1.623, 0.052],
      [s * 0.072, 1.569, 0.035],
      [s * 0.066, 1.505, 0.041],
    );
    for (let j = 0; j < 4; j++) {
      line(
        lock,
        0.0016,
        [s * (0.01 + j * 0.008), 1.693 - 0.002 * j, 0.033],
        [s * (0.064 + 0.004 * j), 1.655 - 0.006 * j, 0.017],
        [s * 0.078, 1.605 - 0.006 * j, -0.032],
        [s * 0.043, 1.562 - 0.006 * j, -0.085],
      );
    }
  }
  finish(head, [0, 1.45, 0]);
  head.position.y = 0.48;
  const face = head.children.find((child) => child.isMesh).geometry.attributes
    .position;
  const lips = face.array.slice(lipStart, lipEnd);
  let previousRaise = 0;

  for (const s of [-1, 1]) {
    ball(cream, s * 0.03, 1.552, 0.076, 0.014, 0.006, 0.004);
    ball(hair, s * 0.032, 1.552, 0.08, 0.0057, 0.006, 0.0026);
    ball(cream, s * 0.032 + 0.002, 1.554, 0.0825, 0.0014, 0.0014, 0.001);
    line(
      hair,
      0.0019,
      [s * 0.017, 1.552, 0.082],
      [s * 0.03, 1.558, 0.08],
      [s * 0.047, 1.554, 0.069],
    );
  }
  if (!distant) finish(eyes, [0, 1.552, 0]);
  eyes.position.y = 0.102;
  // 接收离散告警状态。使用秒作为时间基准，重复设置同一状态不会重启动画。
  let alarm = false,
    phase = 0,
    last = 0;
  root.userData.signal = (enabled) => {
    alarm = !!enabled;
  };
  root.userData.animate = (t) => {
    const dt = Math.max(0, t - last);
    last = t;
    phase = T.MathUtils.clamp(phase + (alarm ? 1.55 : -1.25) * dt, 0, 1);
    const raise = phase * phase * (3 - 2 * phase);
    // 由微笑转为抿嘴求助，仍沿用同一个面部网格。
    if (!distant && raise !== previousRaise) {
      for (let i = 0; i < lips.length; i += 3) {
        const u = lips[i] / 0.018;
        face.array[lipStart + i + 1] = lips[i + 1] - 0.006 * raise * u * u;
      }
      face.clearUpdateRanges();
      face.addUpdateRange(lipStart, lips.length);
      face.needsUpdate = true;
      previousRaise = raise;
    }
    const wave = Math.sin(5.6 * t) * raise;
    arms[0].shoulder.rotation.set(-0.03, 0, -0.061 + 0.025 * Math.sin(t * 1.1));
    arms[0].elbow.rotation.set(-0.24 - 0.16 * raise, -0.37, 0.14);
    arms[1].shoulder.rotation.set(
      -0.135 - 0.2 * raise,
      0,
      0.04 + 1.53 * raise + 0.075 * wave,
    );
    arms[1].elbow.rotation.set(
      -0.11 + 0.24 * raise,
      0.35 + 0.9 * raise,
      -0.035 + 1.61 * raise + 0.38 * wave,
      "ZYX",
    );

    upper.scale.y = 1 + 0.004 * Math.sin(t * 1.65);
    upper.rotation.z = -0.024 + 0.04 * raise + 0.012 * Math.sin(0.78 * t);
    upper.rotation.y = 0.058 * Math.sin(0.71 * t) - 0.08 * raise;
    head.rotation.y = 0.18 * Math.sin(0.57 * t);
    head.rotation.x = 0.044 + 0.04 * Math.sin(t * 0.92) - 0.29 * raise;
    head.rotation.z = 0.03 * Math.sin(0.52 * t) - 0.045 * raise;
    eyes.scale.y = Math.min(1, 0.05 + Math.abs((t % 4.7) - 2.7) * 13);
  };
  return root;
}
