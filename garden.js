// 西南角的庭院。各分组沿用住宅的顶点色材质，构建后参与静态合批和拾取。
export function buildGarden({ T, box, cyl, rod, mesh, part, white, dark, brass, green }) {
  const tau = Math.PI * 2;
  const ground = -0.25, water = -0.118;
  const stone = 0x80877f, ash = 0xb6b6a5, bark = 0x704632;

  function facet(x, y, z, rx, ry, rz, color, turn = 0) {
    const m = mesh(new T.DodecahedronGeometry(1), color, x, y, z);
    m.rotation.y = turn;
    m.scale.set(rx, ry, rz);
    return m;
  }

  part("庭院 · 映枫池");
  // 同一条闭合曲线依次围出石岸、浅水和深水区。石岸落地，水面在地坪以上。
  const edge = new T.CatmullRomCurve3([
    [-14.75, 7.42], [-14.09, 6.53], [-13.25, 5.96], [-12.22, 6.18],
    [-11.83, 6.96], [-12.08, 7.74], [-11.92, 8.59], [-12.54, 9.39],
    [-13.57, 9.49], [-14.28, 9.06], [-14.77, 8.37],
  ].map(([x, z]) => new T.Vector3(x, 0, z)), true).getSpacedPoints(48);
  const cx = -13.25, cz = 7.74;
  function bank(a, y, b, h, color) {
    const points = [], indices = [], uv = [];
    for (const [index, p] of edge.entries()) {
      for (const [scale, elevation] of [[a, y], [b, h]]) {
        points.push((p.x - cx) * scale, elevation, (p.z - cz) * scale);
        uv.push(index / (edge.length - 1), scale);
      }
      const j = 2 * index;
      if (j) {
        indices.push(j - 2, j - 1, j);
        if (b) indices.push(j, j - 1, j + 1);
      }
    }
    const band = new T.BufferGeometry();
    band.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    band.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    band.setIndex(indices);
    band.computeVertexNormals();
    mesh(band, color, cx, 0, cz);
  }
  bank(1.09, ground, 1.075, -0.077, stone);
  bank(1.075, -0.077, 1, -0.077, 0xd6ceba);
  bank(1, -0.077, 1, water, dark);
  bank(1, water, 0.9, water, 0x71bcb3);
  bank(0.9, water, 0.72, water, 0x55a9a6);
  bank(0.72, water, 0, water, 0x398e93);

  // 池西的叠石、苔团和岸边草丛。
  for (const [x, z, r, height] of [
    [-14.29, 6.55, 0.49, 0.56], [-13.86, 6.26, 0.34, 0.27],
    [-14.63, 6.91, 0.37, 0.26], [-14.98, 7.49, 0.22, 0.16],
    [-14.77, 8.68, 0.32, 0.33], [-14.3, 9.14, 0.42, 0.28],
    [-13.78, 9.48, 0.21, 0.21], [-12.09, 8.95, 0.21, 0.19],
    [-12.05, 6.15, 0.3, 0.22],
  ]) {
    facet(x, -0.195, z, r, height, r * 0.91, height > 0.3 ? stone : ash, x);
    facet(x - 0.14, -0.182, z + r * 0.7, r * 0.69, r * 0.6, r * 0.72, 0x779241);
  }
  for (const [x, z] of [[-14.92, 6.63], [-13.77, 5.91], [-14.89, 8.19], [-14.2, 9.51]]) {
    for (let i = 0; i < 7; i++) {
      const angle = i * 2.4;
      const blade = mesh(new T.IcosahedronGeometry(1), i % 2 ? 0x9cbd50 : green,
        x + 0.1 * Math.sin(angle), -0.07, z + 0.1 * Math.cos(angle));
      blade.scale.set(0.04, 0.24 + 0.04 * (i % 3), 0.026);
      blade.rotation.set(0.22 + 0.07 * i, angle, 0, "YXZ");
    }
  }

  part("庭院 · 锦鲤与睡莲");
  // 鱼影与弧形波纹在水面上方几毫米处，避免与池面深度重合。
  for (const [x, z, angle, tint] of [
    [-13.54, 7.26, 0.84, 0xff9a45], [-13.16, 7.43, 0.31, 0xffecd0],
    [-12.78, 8.07, 2.77, 0xffbc4a],
  ]) {
    const sin = Math.sin(angle), cos = Math.cos(angle);
    function marking(offset, width, length, elevation, color, yaw = 0) {
      const fish = mesh(new T.CircleGeometry(1, 10), color,
        x + offset * sin, water + elevation, z + offset * cos);
      fish.scale.set(width, length, 1);
      fish.rotation.set(-Math.PI / 2, angle + yaw, 0, "YXZ");
    }
    marking(-0.095, 0.032, 0.072, 0.005, white, 0.56);
    marking(-0.11, 0.024, 0.074, 0.006, white, -0.56);
    marking(0, 0.052, 0.123, 0.008, tint);
    marking(0.062, 0.04, 0.035, 0.01, 0xea583c);
    for (const r of [0.17, 0.24]) {
      const wave = mesh(new T.RingGeometry(r, r + 0.011, 16, 1, -2.6, 2.1),
        0xa1e2d9, x, water + 0.006, z);
      wave.rotation.set(-Math.PI / 2, angle, 0, "YXZ");
    }
  }
  for (const [x, z, r, angle] of [
    [-13.15, 6.43, 0.22, 1], [-12.75, 6.43, 0.15, 3], [-12.52, 6.72, 0.18, 5],
    [-13.45, 6.71, 0.13, 2], [-13.86, 8.04, 0.23, 2], [-14.29, 8.08, 0.18, 4],
    [-14.03, 8.45, 0.19, 3], [-13.68, 8.49, 0.13, 4], [-12.72, 8.88, 0.2, 1],
    [-13.04, 9.02, 0.13, 2],
  ]) {
    const leaf = mesh(new T.CircleGeometry(r, 18, angle, tau - 0.46),
      angle % 2 ? 0x8fb64f : 0x488150, x, water + 0.013, z);
    leaf.rotation.x = -Math.PI / 2;
  }
  for (const [x, z, height, tint] of [
    [-13.02, 6.64, 0.22, 0xee8097], [-12.55, 6.47, 0.12, 0xffc0b8],
    [-14.13, 8.22, 0.18, 0xee8097], [-12.87, 8.97, 0.14, 0xffb6a7],
  ]) {
    const y = water + height;
    cyl(x, water + height / 2, z, 0.012, height, green);
    for (let i = 0; i < 13; i++) {
      const a = (i * tau) / (i < 8 ? 8 : 5);
      const d = i < 8 ? 0.065 : 0.041;
      const petal = mesh(new T.IcosahedronGeometry(1), i < 8 ? tint : 0xffdfd3,
        x + d * Math.sin(a), y + (i < 8 ? 0.03 : 0.05), z + d * Math.cos(a));
      petal.scale.set(0.042, 0.025, 0.085);
      petal.rotation.set(i < 8 ? -0.49 : -0.89, a, 0, "YXZ");
    }
    cyl(x, y + 0.043, z, 0.034, 0.075, 0xf2b741);
  }

  part("庭院 · 丹枫");
  const fork = [-14.39, 0.52, 5.66];
  rod([-14.52, ground, 5.73], fork, 0.091, bark);
  for (const [x, y, z, r] of [
    [-14.93, 1.08, 5.9, 0.46], [-14.71, 1.61, 5.27, 0.55],
    [-13.99, 1.65, 5.56, 0.65], [-14.54, 1.92, 5.72, 0.57],
    [-14.43, 1.32, 6.13, 0.54], [-13.59, 1.29, 5.62, 0.51],
  ]) {
    const joint = [(x + fork[0]) / 2, y * 0.72, (z + fork[2]) / 2];
    rod(fork, joint, 0.048, bark);
    rod(joint, [x, y, z], 0.032, bark);
    facet(x, y, z, r, r * 0.53, r * 0.81, y > 1.5 ? 0xd8542e : 0xaf4030, y);
    facet(x + 0.15, y + 0.09, z - 0.08, r * 0.8, r * 0.44, r * 0.8, 0xf28137, x);
  }

  part("庭院 · 汀步与石灯");
  for (const [i, [x, z]] of [
    [-11.36, 5.0], [-11.18, 5.66], [-11.27, 6.34], [-10.98, 7.0],
    [-11.16, 7.68], [-11.02, 8.36], [-11.26, 9.04], [-11.73, 9.61],
    [-12.43, 9.98], [-13.15, 10.21], [-13.91, 10.24], [-14.63, 10.09],
  ].entries()) {
    const step = cyl(x, -0.226, z, 0.35, 0.062, i % 2 ? 0xf0e4ca : 0xe1d9c4, 0.37);
    step.scale.z = 0.74;
    step.rotation.y = (i > 6 ? Math.PI / 2 : 0) + 0.17 * Math.sin(i);
  }
  const light = new T.MeshBasicMaterial({ color: 0xffd78b });
  for (const [x, z] of [[-11.95, 5.32], [-14.98, 9.39]]) {
    cyl(x, -0.203, z, 0.18, 0.095, stone, 0.24);
    cyl(x, 0.01, z, 0.083, 0.34, ash, 0.12);
    box(x, 0.212, z, 0.39, 0.07, 0.39, stone);
    box(x, 0.38, z, 0.23, 0.272, 0.23, light).castShadow = false;
    for (const dx of [-0.13, 0.13])
      for (const dz of [-0.13, 0.13])
        box(x + dx, 0.38, z + dz, 0.04, 0.272, 0.04, dark);
    const cap = mesh(new T.CylinderGeometry(0.086, 0.39, 0.15, 4), stone, x, 0.59, z);
    cap.rotation.y = Math.PI / 4;
    cyl(x, 0.687, z, 0.071, 0.054, brass);
    facet(x, 0.746, z, 0.068, 0.074, 0.068, stone);
  }
}
