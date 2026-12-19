// 种植点沿用建筑的米制坐标。每个庭院独立合批，楼层切换时阳台树随花盆一起移动。
const planting = {
  grounds: [[-15.18, 2.1, 0.94], [-10.76, -5.3, 1.03], [-15.33, -3.6, 1.22],
    [-5, -5.44, 1.05], [2, -5.4, 1.14]],
  pool: [[7.28, -5.05, 1.18], [13.56, -5.21, 1.14], [13.68, -2.8, 0.89], [13.73, -0.56, 0.68]],
  maple: [[-14.52, 5.73, 1]],
  balcony: [[5.55, 4.595, 0.465]],
  hatch: [],
};

// 丹枫的主枝向水面伸展，低枝平出，顶部留出透光的间隙。高度相对种植面。
const mapleTips = [
  [-0.46, 1.33, 0.19], [0.01, 1.54, 0.47], [0.86, 1.51, -0.06],
  [0.56, 1.62, -0.39], [-0.34, 1.69, -0.21], [-0.02, 1.82, -0.51],
  [0.54, 1.89, 0.16], [-0.21, 1.91, 0.24], [0.15, 2.05, -0.17],
  [0.44, 2.1, -0.11], [-0.11, 2.16, -0.02],
];

export function buildCanopy({ T, mesh, rand: layout, hatch }, site) {
  const maple = site === "maple", pot = site === "balcony";
  const pos = [], colors = [], faces = [];
  const point = (x, y, z) => new T.Vector3(x, y, z);
  const radial = (a, r, h) => point(Math.cos(a) * r, h, Math.sin(a) * r);
  const palette = (maple
    ? [0x862e27, 0xb73924, 0xe35226, 0xf6762c, 0xffab42]
    : [0x27543d, 0x417343, 0x629141, 0x8caf45, 0xbacb67]).map(c => new T.Color(c));
  const bark = new T.Color(maple ? 0x684332 : 0x71513b);
  let seed = 719, origin, scale;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const jitter = r => (rand() * 2 - 1) * r;
  function vertex(p, c, light) {
    pos.push(origin.x + scale * p.x, origin.y + scale * p.y, origin.z + scale * p.z);
    colors.push(c.r * light, c.g * light, c.b * light);
    return pos.length / 3 - 1;
  }

  // 相邻截面共用一圈顶点。沿弯折处的切线旋转截面，树干留几道深浅不同的纵纹。
  function branch(path, radii, sides) {
    // 在树干和大枝的急弯处切角，小枝保留折线。
    if (path.length > 3) {
      for (let i = path.length === 4 ? 1 : path.length - 2; i > 0; i--) {
        const p = path[i], r = radii[i];
        path.splice(i, 1, p.clone().lerp(path[i - 1], 0.21), p.clone().lerp(path[i + 1], 0.21));
        radii.splice(i, 1, r + (radii[i - 1] - r) * 0.21, r + (radii[i + 1] - r) * 0.21);
      }
    }
    const start = pos.length / 3;
    let u = point(1, 0, 0);
    path.forEach((p, i) => {
      const axis = (path[i + 1] || p).clone().sub(path[i - 1] || p).normalize();
      const v = axis.clone().cross(u).normalize();
      u = v.clone().cross(axis);
      for (let j = 0; j < sides; j++) {
        const a = j * Math.PI * 2 / sides;
        const r = radii[i] * (1 + 0.07 * Math.sin(j * 4));
        const q = p.clone().addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r);
        const k = vertex(q, bark, (0.72 + 0.16 * Math.cos(j * 2.9) + jitter(0.08)) * (i ? 1 : 0.8));
        if (i) {
          const n = j + 1 === sides ? start + i * sides : k + 1;
          faces.push(k - sides, n - sides, k, k, n - sides, n);
        }
      }
    });
  }

  // 常绿树的叶片两侧卷曲，叶尖下垂。丹枫另用具裂片的掌状轮廓。
  function leaf(p, a, pitch, size, shade) {
    const f = radial(a, size * Math.cos(pitch), size * Math.sin(pitch));
    const side = radial(a + Math.PI / 2, size, size * jitter(0.35));
    const tone = Math.max(0, Math.min(3.99, shade + jitter(0.74)));
    const c = palette[Math.floor(tone)].clone().lerp(palette[Math.ceil(tone)], tone % 1);
    const k = vertex(p, c, 0.53);
    if (maple) {
      for (let i = 0; i < 9; i++) {
        const angle = (4 - i) * 0.368, r = (i % 2 ? 0.47 : 1) * (1 - Math.abs(i - 4) * 0.092);
        const tip = p.clone().addScaledVector(f, Math.cos(angle) * r).addScaledVector(side, Math.sin(angle) * r);
        tip.y += (i % 2 ? 0.08 : -0.07) * size;
        vertex(tip, c, i % 2 ? 0.82 : 1.18);
        if (i) faces.push(k, k + i, k + i + 1);
      }
    } else {
      const width = 0.188 + jitter(0.045);
      const edge = (u, v, h) => {
        const q = p.clone().addScaledVector(f, u).addScaledVector(side, v * width);
        q.y += h * size;
        vertex(q, c, 0.78 + 0.43 * u);
      };
      edge(0.31, 1, 0.094);
      edge(0.66, 0.84, 0.072);
      edge(1, 0, -0.087);
      edge(0.63, -0.87, 0.089);
      edge(0.28, -0.96, 0.052);
      faces.push(k, k + 1, k + 5, k + 1, k + 2, k + 5,
        k + 2, k + 4, k + 5, k + 2, k + 3, k + 4);
    }
  }

  for (const [x, z, s] of planting[site]) {
    seed = Math.round((x + 23.4) * 78197 + (z + 8) * 11549);
    scale = s;
    origin = point(x, pot ? 3.703 : -0.25, z);
    const phase = rand() * 6.28, tint = jitter(0.37);
    const trunk = [point(0, -0.012, 0), point(0, 0.135, 0), radial(phase, 0.066, 0.56),
      maple ? point(0.13, 0.77, -0.07) : radial(phase + 1.2, 0.064, 1.05),
      maple ? point(0.064, 1.19, -0.134) : radial(phase + 2.1, 0.094, 1.63),
      maple ? point(0.18, 1.74, 0.015) : radial(phase + 1.6, 0.14, 2.46)];
    branch([...trunk], [0.157, 0.103, 0.084, 0.068, 0.046, 0.016], 11);
    for (let i = 0; i < 6; i++) {
      const a = phase + i * Math.PI / 3;
      branch([trunk[1], radial(a, 0.132, 0.046), radial(a, 0.24 + jitter(0.054), -0.008)],
        [0.051, 0.038, 0.005], 5);
    }
    const count = maple ? mapleTips.length : pot ? 8 : 12;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1), a = phase + i * 2.4 + jitter(0.21);
      const r = (0.54 + 0.15 * Math.sin(t * Math.PI) - 0.45 * t ** 3 + jitter(0.09)) * (pot ? 0.79 : 1);
      const end = maple ? point(...mapleTips[i]) : radial(a, r, 1.59 + t * 1.27 + jitter(0.103));
      const joint = 2.43 + t * 2.4;
      const j = Math.floor(joint), base = trunk[j].clone().lerp(trunk[j + 1], joint - j);
      const bend = base.clone().lerp(end, 0.36).add(radial(a + 1.57, jitter(0.136), -0.092));
      const fork = bend.clone().lerp(end, 0.61).add(radial(a, 0.067, -0.076));
      branch([base, bend, fork, end], [0.038, 0.029, 0.019, 0.008], 5);
      const shoots = maple ? 9 : pot ? 6 : 7;
      for (let n = 0; n < shoots; n++) {
        const theta = a + n * 2.4 + jitter(0.3);
        const start = fork.clone().lerp(end, n / shoots);
        const d = 0.26 + jitter(0.093), h = 0.056 + (maple ? 0.124 : 0.252) * (2 * n / shoots - 0.66);
        const tip = end.clone().add(radial(theta, d, h + jitter(0.06)));
        const mid = start.clone().lerp(tip, 0.53).add(radial(theta + 1.57, jitter(0.048), 0.046));
        branch([start, mid, tip], [0.011, 0.007, 0.002], 3);
        const light = 0.67 + t * 1.22 + n / shoots + tint + jitter(0.47);
        const leaves = maple ? 10 : 11;
        for (let l = 0; l < leaves; l++) {
          const u = (l + 1) / leaves;
          const p = u < 0.5 ? start.clone().lerp(mid, u * 2) : mid.clone().lerp(tip, u * 2 - 1);
          const angle = theta + (l % 2 ? 1 : -1) * (1.64 - u * 0.95) + jitter(0.58);
          leaf(p, angle, jitter(0.63) + 0.4 - u * 0.66, (maple ? 0.155 : 0.231) + jitter(0.04),
            light + u * 0.8);
        }
      }
    }
  }
  // 一丛地被由外圈平展叶和内圈直立叶围成，颜色由根部的深绿过渡到叶尖。
  const petals = [0xfff3cd, 0xffb435, 0xf3754e].map(c => new T.Color(c));
  function tussock(x, z, radius, flowers, color) {
    origin = point(x, -0.247, z);
    scale = radius;
    const phase = rand() * 6.28, tint = jitter(0.73);
    for (let i = 0; i < 26; i++) {
      const t = i / 25, a = phase + i * 2.4 + jitter(0.21);
      const r = 1.01 - 0.88 * t * t + jitter(0.12), h = 0.19 + 1.03 * t + jitter(0.12);
      const c = palette[Math.max(0, Math.min(4, Math.round(1.24 + t * 1.51 + tint + jitter(0.8))))];
      const p = radial(a, r * 0.53, h * 0.74 + 0.17);
      const w = radial(a + 1.571, 0.221 + jitter(0.064), jitter(0.1));
      const k = vertex(radial(a, 0.09, -0.02), palette[0], 0.47);
      vertex(p.clone().add(w), c, 0.63);
      vertex(p.clone().add(radial(a, 0.068, 0.073)), c, 0.91);
      vertex(p.clone().sub(w), c, 0.74);
      vertex(radial(a + jitter(0.24), r, h), c, 1.11);
      faces.push(k, k + 1, k + 2, k, k + 2, k + 3,
        k + 2, k + 1, k + 4, k + 2, k + 4, k + 3);
    }
    for (let i = 0; i < flowers; i++) {
      const a = phase + i * 2.4;
      const p = radial(a, 0.25 + 0.09 * i, 1.44 - 0.084 * i + jitter(0.11));
      const c = petals[color], r = Math.min(0.23, 0.058 / radius) * (1 + jitter(0.19));
      const k = vertex(p, petals[1], 0.79);
      vertex(radial(a, 0.08, 0), palette[0], 0.77);
      vertex(p.clone().add(radial(a + 1.57, 0.032, 0)), palette[2], 0.84);
      faces.push(k, k + 1, k + 2);
      for (let j = 0; j < 5; j++) {
        const b = a + j * Math.PI * 0.4;
        const edge = (u, w, y) => {
          const v = p.clone().add(radial(b + u, w * r, y * r));
          v.y += 0.47 * Math.cos(b + u - a) * w * r;
          return vertex(v, c, 1.16);
        };
        const l = edge(0.55, 0.71, 0.34);
        edge(0, 1.06, 0.51);
        edge(-0.55, 0.71, 0.34);
        faces.push(k, l, l + 1, k, l + 1, l + 2);
      }
    }
  }
  if (site === "grounds") {
    // 旧场景的五株树各消耗 30 个随机数，沿用原序列，花坛和后续室内陈设保持原位。
    for (let i = 0; i < 150; i++) layout();
    for (let i = 0; i < 110; i++) {
      const u = layout() * 23 - 15.5;
      const z = i < 45 ? -5.35 : i < 73 ? 9.95 : layout() * 15 - 5;
      if (i < 73 && z > 4 && (u < -10 || u > -2.4)) continue;
      const radius = 0.17 + 0.34 * layout();
      tussock(i >= 73 ? -15.56 : u, z + layout() * 0.47, radius, i % 3 ? 0 : 5, (i / 3) % 3);
    }
    for (let i = 0; i < 28; i++) {
      for (let j = 0; j < 2; j++) {
        const z = 9.93 + 0.45 * j + layout() * 0.16;
        tussock(-9.91 + i * 0.27, z, 0.23 + 0.16 * layout(), i % 2 === j ? 4 : 0, i % 3);
      }
    }
  }
  if (site === "hatch") {
    // 水池盖板整块揭开时，花带和汀步一起隐藏。
    for (let i = 0; i < 18; i++) {
      const z = 10.62 + 0.135 * Math.cos(i * 0.51);
      tussock(1.93 + 0.2 * i, z, 0.19 + layout() * 0.16, i % 2 ? 0 : 3, i % 3);
    }
  }
  if (site === "pool") {
    for (let i = 0; i < 60; i++) {
      const x = i < 13 ? 7.92 + i * 0.44 : i < 48 ? 13.72 + 0.042 * Math.cos(i) : 8.61 + (i - 48) * 0.43;
      const z = i < 13 ? -5.76 : i < 48 ? -5.49 + (i - 13) * 0.462 : 10.77;
      tussock(x, z, 0.267 + 0.066 * Math.cos(i * 2.24), i % 2 ? 0 : 3, i % 3);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  return mesh(geo, material, 0, 0, 0, site === "hatch" ? hatch : undefined);
}
