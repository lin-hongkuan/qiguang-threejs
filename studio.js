// 画架上的《山湖晨光》。用同一张画布绘制远山、湖面倒影和近景松林。
function landscape(T) {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff5dc";
  ctx.fillRect(0, 0, 640, 512);
  ctx.beginPath();
  ctx.rect(16, 16, 608, 480);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, 0, 0, 288);
  sky.addColorStop(0, "#93c5c8");
  sky.addColorStop(0.75, "#ffe1ad");
  sky.addColorStop(1, "#ffb678");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 640, 300);
  ctx.fillStyle = "#ef7140";
  ctx.beginPath();
  ctx.arc(413, 173, 72, 0, 2 * Math.PI);
  ctx.fill();
  const ridge = (color, path) => {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(path));
  };
  ridge("#cd987c", "M0 145L58 153 99 140 184 166 236 140 349 229 410 220 483 179 507 192 590 112 640 143V315H0Z");
  ridge("#729492", "M0 226L116 149 147 159 162 177 181 175 308 248 380 257 431 226 455 229 548 188 640 209V310H0Z");
  ridge("#397471", "M0 206Q157 218 243 267L333 280 451 261 640 211V309H0Z");
  ctx.fillStyle = "#6aafac";
  ctx.fillRect(0, 284, 640, 228);
  for (let i = 0; i < 82; i++) {
    const length = 15 + ((i * 11) % 57);
    const reflected = i % 3 !== 2;
    const x = reflected ? 413 + Math.sin(i * 3) * (34 + 0.47 * i) : (i * 43) % 640;
    ctx.fillStyle = reflected ? (i % 2 ? "#fff0c6" : "#ffc287") : "#9bcfc3";
    ctx.fillRect(x - length / 2, 286 + i * 2.5, length, 2 + i % 3);
  }
  ridge("#1c5256", "M0 312Q162 310 312 401L0 405ZM640 296L495 355 640 344ZM640 382Q526 436 340 469L111 512H640Z");
  for (let i = 0; i < 19; i++) {
    const x = i < 12 ? 28 + i * 18 : 535 + (i - 12) * 17;
    const y = i < 12 ? 317 + i * 6 : 344 - (i - 12) * 7;
    const h = (i < 12 ? 178 - 11 * i : 58 + (i - 12) * 16) * (0.8 + 0.2 * Math.cos(i * 4));
    ctx.fillRect(x - 2, y - h, 4, h + 6);
    for (let j = 0; j < 5; j++) {
      const w = h * (0.054 + j * 0.019), base = y - h * (0.75 - j * 0.15);
      ctx.beginPath();
      ctx.moveTo(x - w, base);
      ctx.lineTo(x, base - h * 0.32);
      ctx.lineTo(x + w, base);
      ctx.fill();
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshLambertMaterial({ map });
}

export function buildStudio({
  T, box, oval, cyl, rod, part, plant, front, roof,
  white, dark, oak, brass, glass, green,
}) {
  const maple = 0xd49b63, walnut = 0x744830, cream = 0xf8e6bd;
  const coral = 0xe05c39, teal = 0x237571, blue = 0x41709e;
  const graphite = 0x2c393e, rubber = 0x49555b, steel = 0xbacac9;
  const band = 0x52635d;
  part("艺体翼 · 基础");
  box(-12.2, -0.16, 0, 4, 0.32, 8.4, 0xd1c7af, 0.04);
  part("艺体翼 · 橡木地板");
  const tones = [0xdfb789, 0xe7c398, 0xe1b885, 0xeacaa8, 0xd9ad7d];
  for (let j = 0; j < 40; j++) {
    const seam = -13.5 + ((j * 7) % 15) * 0.2;
    for (const [a, b] of [[-14, seam], [seam, -10]])
      box((a + b) / 2, 0.012, -3.9 + j * 0.2, b - a - 0.004, 0.024,
          0.196, tones[(3 * j + (a === -14 ? 0 : 2)) % 5]);
  }

  part("艺体翼 · 采光窗与格栅");
  // 北面保留整面墙，其余上墙、窗框和遮阳格栅随剖面收起。
  function facade(x, z, width, side, window = false) {
    const segment = (offset, y, w, h, d, color, upper = false) =>
      box(side ? x : x + offset, y, side ? z + offset : z,
          side ? d : w, h, side ? w : d, color, 0, upper && z !== -4 ? front : undefined);
    const sill = window ? 0.61 : 1.08;
    segment(0, sill / 2, width, sill, 0.16, white);
    segment(0, sill + 0.01, width, 0.02, 0.174, band);
    if (!window) {
      segment(0, 1.9875, width, 1.775, 0.16, white, true);
      return;
    }
    segment(0, 2.7125, width, 0.325, 0.16, white, true);
    segment(0, 1.59, width - 0.06, 1.8, 0.025, glass, true);
    for (const y of [0.66, 2.52]) segment(0, y, width, 0.06, 0.193, dark, true);
    for (let i = 0; i <= 3; i++)
      segment((i / 3 - 0.5) * (width - 0.056), 1.59, 0.056, 1.8, 0.121, dark, true);
  }
  for (const z of [-4, 4]) {
    for (const x of [-13.78, -10.38]) facade(x, z, 0.6, false);
    facade(-12.08, z, 2.8, false, true);
  }
  facade(-14, 0, 0.16, true);
  for (const z of [-2, 2]) {
    for (const s of [-1, 1]) facade(-14, z + 1.61 * s, 0.62, true);
    facade(-14, z, 2.6, true, true);
    for (let i = -4; i <= 4; i++)
      box(-14.156, 1.45, z + 0.315 * i, 0.136, 2.85, 0.05, maple, 0, front)
        .rotation.y = 0.38;
  }
  part("艺体翼 · 双向通道");
  // 书房通道净宽 1.08 m，健身房通道净宽 1.20 m，地面连续。
  for (const [a, b] of [[-13.92, -12.06], [-10.74, -10.08]]) {
    const x = (a + b) / 2;
    box(x, 0.54, 0, b - a, 1.08, 0.14, white);
    box(x, 1.09, 0, b - a, 0.02, 0.15, band);
    box(x, 1.9875, 0, b - a, 1.775, 0.14, white, 0, front);
  }
  for (const [x, z, width, side] of [[-10, 1, 1.2, true], [-11.4, 0, 1.32, false]]) {
    for (const s of [-1, 1]) {
      const offset = s * (width / 2 - 0.03);
      const u = side ? x : x + offset, v = side ? z + offset : z;
      box(u, 0.562, v, side ? 0.204 : 0.06, 1.076, side ? 0.06 : 0.204, maple);
      box(u, 1.67, v, side ? 0.204 : 0.06, 1.14, side ? 0.06 : 0.204, maple, 0, front);
    }
    box(x, 2.275, z, side ? 0.204 : width, 0.07, side ? width : 0.204, maple, 0, front);
    box(x, 2.5925, z, side ? 0.16 : width, 0.565, side ? width : 0.14, white, 0, front);
  }

  part("健身房 · 减震跑步机");
  const tx = -13.12;
  box(tx, 0.036, -2.24, 1.22, 0.024, 2.41, 0x58676c);
  for (const s of [-1, 1]) {
    const x = tx + s * 0.374;
    for (const z of [-3.08, -1.38])
      box(x, 0.079, z, 0.102, 0.062, 0.186, graphite);
    box(x, 0.172, -2.24, 0.138, 0.126, 2.068, graphite, 0.024);
    box(x, 0.238, -2.24, 0.098, 0.006, 1.96, steel);
    box(x + s * 0.07, 0.185, -2.24, 0.005, 0.024, 1.922, coral);
    rod([x, 0.236, -2.9], [x, 1.16, -3.113], 0.048, graphite);
    rod([x, 1.104, -3.1], [x, 1.034, -2.739], 0.031, steel);
    rod([x, 1.034, -2.739], [x, 0.988, -2.5], 0.036, graphite);
  }
  box(tx, 0.173, -2.255, 0.61, 0.117, 1.98, rubber, 0.044);
  for (let i = 0; i < 20; i++)
    box(tx, 0.232, -1.34 - i * 0.08, 0.578, 0.002, 0.006, 0x59666b);
  box(tx, 0.275, -3.089, 0.62, 0.13, 0.334, graphite, 0.046);
  box(tx, 1.145, -3.108, 0.868, 0.102, 0.212, graphite, 0.031);
  box(tx, 1.296, -3.112, 0.519, 0.29, 0.076, rubber, 0.026);
  box(tx, 1.31, -3.072, 0.446, 0.206, 0.006, 0x143444);
  for (let i = 0; i < 16; i++) {
    const h = 0.052 + 0.046 * Math.sin(i * 0.63) + 0.003 * i;
    box(tx - 0.188 + 0.025 * i, 1.228 + h / 2, -3.068,
        0.018, h, 0.003, i < 10 ? 0x56e4bf : 0xffaf48);
  }
  for (const s of [-1, 1])
    box(tx + s * 0.095, 1.2, -3.033, 0.128, 0.01, 0.029, s === -1 ? coral : green);

  part("健身房 · 分级哑铃架");
  for (const z of [-3.56, -2.12]) {
    box(-10.414, 0.06, z, 0.576, 0.072, 0.074, graphite);
    rod([-10.414, 0.096, z], [-10.297, 0.943, z], 0.039, graphite);
  }
  for (let i = 0; i < 3; i++) {
    const x = -10.394 + 0.042 * i, y = 0.23 + i * 0.314;
    const radius = 0.093 - i * 0.012;
    box(x, y, -2.84, 0.389, 0.05, 1.51, rubber);
    for (let j = 0; j < 4; j++) {
      const z = -3.35 + 0.34 * j, center = y + 0.025 + radius;
      rod([x - 0.134, center, z], [x + 0.134, center, z], 0.022, steel);
      for (const s of [-1, 1]) {
        const u = x + s * 0.115;
        rod([u - 0.047, center, z], [u + 0.047, center, z], radius, graphite);
        cyl(u + s * 0.049, center, z, radius * 0.67, 0.005,
            [coral, teal, 0xe4aa45][i]).rotation.z = Math.PI / 2;
      }
    }
  }
  part("健身房 · 拉伸区");
  box(-11.864, 0.035, -2.445, 0.746, 0.022, 1.862, teal, 0.009);
  for (const z of [-3.275, -3.23, -1.641, -1.596])
    box(-11.864, 0.047, z, 0.735, 0.003, 0.016, 0x9ecfc1);
  for (const x of [-12.04, -11.7])
    box(x, 0.105, -3.04, 0.218, 0.118, 0.145, 0xdaa773, 0.014);
  oval(-10.574, 0.392, -1.426, 0.368, 0.368, 0.368, 0xe58251);
  plant(-13.472, 0.024, -0.532, 1.07);

  part("画室 · 榉木画架与山湖晨光");
  // 画面稍朝向南窗，沿局部坐标布置托板、夹具和后撑。
  const yaw = 1.15, cos = Math.cos(yaw), sin = Math.sin(yaw);
  const easel = (x, y, z) => [-13.17 + x * cos + z * sin, y, 1.61 - x * sin + z * cos];
  const board = (x, y, z, w, h, d, color) => {
    box(...easel(x, y, z), w, h, d, color).rotation.y = yaw;
  };
  for (const s of [-1, 1]) {
    rod(easel(0.477 * s, 0.03, 0), easel(0.056 * s, 1.84, 0), 0.029, maple);
    rod(easel(0.41 * s, 0.316, 0), easel(0, 0.316, -0.418), 0.011, brass);
  }
  rod(easel(0, 0.032, -0.49), easel(0, 1.85, -0.028), 0.035, walnut);
  board(0, 1.203, 0.013, 0.074, 1.603, 0.056, oak);
  board(0, 0.814, 0.079, 1.23, 0.064, 0.188, maple);
  board(0, 1.286, 0.07, 1.1, 0.88, 0.058, white);
  const canvas = box(...easel(0, 1.286, 0.101), 1.1, 0.88, 0.002, landscape(T));
  canvas.rotation.y = yaw;
  board(0, 1.756, 0.08, 0.179, 0.06, 0.113, maple);
  rod(easel(0, 1.756, 0.136), easel(0, 1.756, 0.172), 0.024, brass);

  part("画室 · 圆凳与调色台");
  for (const s of [-1, 1])
    for (const t of [-1, 1])
      rod([-12.08 + s * 0.188, 0.032, 1.67 + t * 0.188],
          [-12.08 + s * 0.118, 0.486, 1.67 + t * 0.118], 0.024, walnut);
  cyl(-12.08, 0.491, 1.67, 0.257, 0.06, maple);
  cyl(-12.08, 0.55, 1.67, 0.244, 0.058, coral);
  box(-12.036, 0.381, 3.497, 2.551, 0.714, 0.652, maple);
  box(-12.036, 0.773, 3.497, 2.65, 0.07, 0.738, cream, 0.016);
  for (const x of [-12.875, -12.036, -11.197]) {
    for (let j = 0; j < 3; j++) {
      const y = 0.181 + j * 0.214;
      box(x, y, 3.158, 0.808, 0.196, 0.026, white);
      box(x, y + 0.022, 3.13, 0.18, 0.025, 0.035, brass);
    }
  }
  const pigments = [0xefb431, coral, 0x963648, blue, teal, green];
  for (let j = 0; j < pigments.length; j++) {
    const x = -13.196 + 0.138 * j;
    cyl(x, 0.871, 3.569, 0.061, 0.126, pigments[j]);
    cyl(x, 0.944, 3.569, 0.064, 0.02, white);
    cyl(x, 0.956, 3.569, 0.038, 0.005, pigments[j]);
    const a = 0.9 * j;
    oval(-12.18 + 0.233 * Math.cos(a), 0.843, 3.427 + 0.138 * Math.sin(a),
         0.039, 0.013, 0.034, pigments[j]);
  }
  oval(-12.18, 0.823, 3.427, 0.307, 0.022, 0.196, walnut);
  box(-11.548, 0.823, 3.449, 0.46, 0.03, 0.36, teal);
  box(-11.548, 0.85, 3.449, 0.435, 0.024, 0.33, white);
  cyl(-11.109, 0.914, 3.522, 0.104, 0.212, blue, 0.084);
  cyl(-11.109, 1.021, 3.522, 0.092, 0.003, dark);
  for (let i = 0; i < 7; i++) {
    const x = -11.109 + 0.039 * (i - 3), y = 1.225 + 0.05 * Math.sin(i * 2);
    const z = 3.522 + 0.102 * Math.cos(i * 2);
    rod([-11.109, 0.838, 3.522], [x, y, z], 0.01, maple);
    cyl(x, y + 0.012, z, 0.014, 0.032, steel);
    cyl(x, y + 0.061, z, 0.004, 0.068, pigments[i % 6], 0.015);
  }
  plant(-10.436, 0.024, 3.32, 0.98);

  // 分段铺设屋面，两个 2.30 × 2.70 m 洞口允许日光从遮阳片间穿过。
  const skylightX = -12.217;
  function ring(x, y, z, width, height, depth, color) {
    const left = x - width / 2, right = x + width / 2;
    for (const [a, b] of [[left, skylightX - 1.15], [skylightX + 1.15, right]])
      box((a + b) / 2, y, z, b - a, height, depth, color, 0, roof);
    for (const s of [-1, 1])
      box(skylightX, y, z + s * (depth + 2.7) / 4, 2.3, height,
          (depth - 2.7) / 2, color, 0, roof);
  }
  box(-14.21, 3.188, 0, 0.154, 0.145, 8.266, 0xecede8, 0, roof);
  for (const s of [-1, 1]) {
    box(-12.295, 3.188, s * 4.21, 4, 0.145, 0.154, 0xecede8, 0, roof);
    const z = s * 2;
    ring(-12.3, 3, z, 4, 0.25, 4, white);
    box(-12.3, 3, 4.15 * s, 4, 0.25, 0.3, white, 0, roof);
    box(-14.31, 2.918, z, 0.022, 0.073, 4, dark, 0, roof);
    box(-12.321, 2.918, 4.31 * s, 4, 0.073, 0.022, dark, 0, roof);
    ring(skylightX, 3.143, z, 3.82, 0.036, 4, 0x647875);
    ring(skylightX, 3.225, z, 2.54, 0.128, 2.936, cream);
    box(skylightX, 3.298, z, 2.41, 0.018, 2.806, glass, 0, roof);
    for (const dx of [-1.19, 0, 1.19])
      box(skylightX + dx, 3.338, z, 0.056, 0.1, 2.812, dark, 0, roof);
    for (let i = -4; i <= 4; i++)
      box(skylightX, 3.436, z + 0.299 * i, 2.48, 0.036, 0.152, maple, 0, roof)
        .rotation.x = 0.44;
  }
}
