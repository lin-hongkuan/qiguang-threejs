// 烟感联动演练。避开火源和降下的防火卷帘，路线只计算到门内侧。
// 不推算烟气扩散、耐火时间或室外疏散条件。
const sources = [
  { name: "厨房", at: [-5.54, 1, -2.03], radius: 1.1 },
  { name: "玄关", at: [0.94, 0.604, 3.53], radius: 1.1 },
];
const origins = [
  ["主卧", [2.72, -1.58]],
  ["次卧", [-7, -1.6]],
  ["长辈房", [-8.1, 5.1]],
  ["健身房", [-11.31, -0.89]],
];
const exits = [
  ["入户门", [0, 3.65]],
  ["露台门", [3.34, 3.65]],
];

function escapeRoutes(walk, source, origin) {
  const [x, , z] = source.at;
  const avoid = [[x, z, source.radius]];
  // 连续的禁行圆覆盖厨房门洞，包含卷帘两端导轨。
  for (let i = 0; i < 10; i++) avoid.push([-5.82 + i * 0.4, 0, 0.22]);
  // 同时检测两个门，保留各自的结果，切换比较时不用重复寻路。
  return exits.map(([exit, end]) => {
    const path = walk.route(origin, end, { avoid, radius: 0.2, strict: true });
    if (path.length < 2) return null;
    // 在折线上按实际距离匀速移动，保留每个拐角，不用平滑曲线跨过家具。
    const dist = [0];
    for (let i = 1; i < path.length; i++) {
      const [a, b] = path[i - 1], [c, d] = path[i];
      dist.push(dist[i - 1] + Math.hypot(c - a, d - b));
    }
    function sample(s, object) {
      let i = 1;
      while (dist[i] < s) i++;
      const [a, b] = path[i - 1], [c, d] = path[i];
      const k = (s - dist[i - 1]) / (dist[i] - dist[i - 1]);
      object.position.set(a + k * (c - a), 0.17, b + k * (d - b));
    }
    return { exit, path, length: dist.at(-1), sample };
  });
}

export function createFire({ T, scene, group, box, oval, cyl, rod, batch, walk, refresh }) {
  const root = group("演练 · 消防联动", scene);
  const fittings = group("烟感与消防器材", root);
  const shutter = group("厨房防火卷帘", root);
  const plume = group("烟雾及报警位置", root);
  const route = group("疏散指引", root);
  const owned = new Set();
  function basic(color, options) {
    const m = new T.MeshBasicMaterial({ color, ...options });
    owned.add(m);
    return m;
  }
  const dark = 0x2a3b40, white = 0xfff9ec, red = 0xbf3b2a;
  const signal = [basic(0x48e59b), basic(0x48e59b)];
  const lamps = basic(0xb5bfb5);
  const warning = basic(0x77251f);
  const signs = [basic(0x205f48), basic(0x205f48)];
  const alarm = basic(0xff3b18, { transparent: true, depthWrite: false });
  const guide = basic(0x00765b);
  const bright = basic(0xbaffbc);

  // 在灶具附近和玄关顶部各安装一个烟感，顶缘与实际天花板齐平。
  for (const [i, x, z] of [[0, -4.72, -1.95], [1, 0.41, 3.27]]) {
    cyl(x, 2.831, z, 0.147, 0.082, white, 0.147, fittings);
    cyl(x, 2.769, z, 0.119, 0.042, dark, 0.119, fittings);
    cyl(x, 2.73, z, 0.112, 0.04, white, 0.083, fittings);
    cyl(x, 2.703, z, 0.044, 0.018, signal[i], 0.044, fittings);
  }
  // 玄关换鞋凳上的便携电源，以及厨房侧墙的灭火器和喷管。
  box(0.94, 0.565, 3.53, 0.156, 0.078, 0.26, dark, 0.014, fittings);
  box(0.94, 0.605, 3.6, 0.052, 0.003, 0.012, white, 0, fittings);
  cyl(-5.79, 0.329, -0.52, 0.109, 0.58, red, 0.109, fittings);
  cyl(-5.79, 0.36, -0.52, 0.111, 0.17, white, 0.111, fittings);
  oval(-5.79, 0.614, -0.52, 0.109, 0.089, 0.109, red, fittings);
  box(-5.79, 0.711, -0.52, 0.06, 0.041, 0.213, dark, 0.009, fittings);
  rod([-5.79, 0.691, -0.52], [-5.66, 0.628, -0.52], 0.018, dark, fittings);
  rod([-5.66, 0.628, -0.52], [-5.644, 0.346, -0.52], 0.018, dark, fittings);
  box(-4, 2.719, 0, 3.84, 0.272, 0.229, dark, 0, fittings);
  for (const x of [-5.55, -2.45]) {
    // 包覆卷帘箱上沿和前沿的告警灯，剖视和斜视均可见。
    box(x, 2.783, 0.05, 0.48, 0.157, 0.152, warning, 0.008, fittings);
  }
  for (const x of [-5.88, -2.12])
    box(x, 1.31, 0, 0.08, 2.545, 0.11, dark, 0, fittings);
  for (let i = 0; i < 20; i++)
    box(-4, -(i + 0.5) * 0.127, 0, 3.68, 0.127, i % 2 ? 0.08 : 0.076,
      i === 19 ? red : i % 2 ? 0x926358 : 0xb77a63, 0, shutter);
  shutter.position.y = 2.583;
  batch(shutter);

  // 门楣的双头应急灯与绿色方向牌。只点亮当前路线选中的门。
  exits.forEach(([, [x]], i) => {
    box(x, 2.64, 3.866, 0.82, 0.26, 0.108, dark, 0.018, fittings);
    box(x, 2.64, 3.805, 0.76, 0.213, 0.014, signs[i], 0, fittings);
    box(x, 2.64, 3.792, 0.04, 0.147, 0.009, white, 0, fittings);
    for (const s of [-1, 1]) {
      rod([x, 2.71, 3.792], [x + s * 0.074, 2.64, 3.792], 0.018, white, fittings);
      cyl(x + s * 0.294, 2.64, 3.773, 0.08, 0.059, lamps, 0.08, fittings)
        .rotation.x = Math.PI / 2;
    }
  });
  batch(fittings);

  // 俯视时用场景内标牌标注起火位置、起点和门名，随相机一起缩放。
  function badge(parent, text, color, x, y, z) {
    const c = document.createElement("canvas");
    c.width = 240;
    c.height = 84;
    const ctx = c.getContext("2d");
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(2, 2, 236, 68, 24);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(103, 68);
    ctx.lineTo(120, 84);
    ctx.lineTo(137, 68);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "600 40px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(text, 120, 50, 211);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    const mat = new T.SpriteMaterial({ map, depthTest: false, depthWrite: false });
    owned.add(map);
    owned.add(mat);
    const sprite = new T.Sprite(mat);
    sprite.renderOrder = 8;
    sprite.scale.set(1.92, 0.672, 1);
    sprite.center.set(0.5, 0);
    sprite.position.set(x, y, z);
    parent.add(sprite);
    return sprite;
  }
  const locations = sources.map(({ name, at: [x, , z] }) =>
    badge(root, name + "起火", "#b32f18", x, 2.8, z - 0.4));
  const starts = origins.map(([name, [x, z]]) =>
    badge(root, name + "出发", "#17463d", x, 0.4, z));
  const ends = exits.map(([name, [x, z]]) =>
    badge(root, name, "#00765b", x, 0.4, z + 0.82));
  const ring = new T.Mesh(new T.RingGeometry(0.86, 1, 48), alarm);
  ring.rotation.x = -Math.PI / 2;
  plume.add(ring);
  // 地面固定的红色圆周是火源禁行区；寻路另加步行者半径。
  const hazard = new T.Mesh(
    new T.RingGeometry(0.946, 1, 64),
    basic(0xff522f, { transparent: true, opacity: 0.88, depthWrite: false }),
  );
  hazard.rotation.x = -Math.PI / 2;
  plume.add(hazard);

  // 共享两组实例缓冲，烟团由小到大向上漂移，灶台烟道避开抽油烟机。
  function instances(geometry, material, count, parent) {
    const mesh = new T.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  }
  const smoke = instances(new T.IcosahedronGeometry(1, 1),
    basic(0x555c65, { transparent: true, opacity: 0.53, depthWrite: false }), 17, plume);
  const flames = instances(new T.ConeGeometry(1, 1, 7), basic(0xffffff), 7, plume);
  for (let i = 0; i < flames.count; i++)
    flames.setColorAt(i, new T.Color(i % 2 ? 0xff541a : 0xffb427));
  const stroke = instances(new T.BoxGeometry(0.198, 0.034, 1), guide, 64, route);
  const dots = instances(new T.SphereGeometry(0.068, 8, 6), bright, 48, route);
  const m = new T.Object3D();
  function stamp(layer, i) {
    m.updateMatrix();
    layer.setMatrixAt(i, m.matrix);
  }
  function drawGuide({ path, length }) {
    stroke.count = path.length - 1;
    for (let i = 1; i < path.length; i++) {
      const [a, b] = path[i - 1], [c, d] = path[i];
      m.position.set((a + c) / 2, 0.119, (b + d) / 2);
      m.rotation.set(0, Math.atan2(c - a, d - b), 0);
      m.scale.set(1, 1, Math.hypot(c - a, d - b) + 0.069);
      stamp(stroke, i - 1);
    }
    stroke.instanceMatrix.needsUpdate = true;
    dots.count = Math.min(48, Math.ceil(length / 0.54));
  }
  root.traverse((obj) => { obj.castShadow = false; });

  let panel, source = 0, origin = 0, startTime, phase = 0, result;
  let candidates = [];
  function selectExit(index) {
    result = candidates[index];
    if (result) drawGuide(result);
  }
  function display() {
    const active = phase >= 2;
    const fire = sources[source];
    plume.visible = phase > 0;
    plume.position.set(...fire.at);
    hazard.scale.setScalar(fire.radius);
    hazard.position.y = 0.088 - plume.position.y;
    shutter.visible = active;
    route.visible = active && !!result;
    lamps.color.set(active ? 0xfff799 : 0xb5bfb5);
    warning.color.set(active ? 0xff3614 : 0x77251f);
    signal.forEach((s, i) => s.color.set(i === source && active ? 0xff2200 : 0x48e59b));
    signs.forEach((s, i) => {
      const on = route.visible && result.exit === exits[i][0];
      s.color.set(on ? 0x18f67e : 0x205f48);
      ends[i].visible = on;
      const button = panel.querySelectorAll("[data-exit]")[i];
      const candidate = candidates[i];
      button.disabled = !candidate;
      button.classList.toggle("on", on);
      button.setAttribute("aria-pressed", String(on));
      button.textContent = exits[i][0] + " " +
        (!active ? "待测" : candidate ? candidate.length.toFixed(1) + " m" : "受阻");
    });
    starts.forEach((sprite, i) => { sprite.visible = i === origin; });
    locations.forEach((sprite, i) => { sprite.visible = phase > 0 && i === source; });
    panel.querySelectorAll("[data-pick]").forEach((b, i) => {
      const on = i < sources.length ? i === source : i - sources.length === origin;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", String(on));
    });
    const status = panel.querySelector("b");
    status.textContent = ["值守中", "烟雾上升", "烟感报警", "卷帘已关闭"][phase];
    status.style.color = phase ? "#b43b23" : "";
    panel.querySelector("p").textContent = active
      ? (result ? origins[origin][0] + " → " + result.exit + " · " + result.length.toFixed(1) + " m。"
        + (candidates[0] && candidates[1]
          ? "两门可达，点击距离可比较路线。"
          : "仅" + result.exit + "可达，应急灯已亮。")
        : "两条路线均受阻，未生成引导线。")
      : phase ? fire.name + "烟感采样中…" : "选择火源与出发房间，观察烟感、卷帘和应急灯联动。";
    panel.querySelector(".primary").textContent = phase ? "结束演练并复位" : "模拟起火";
    refresh();
  }
  function reroute() {
    candidates = escapeRoutes(walk, sources[source], origins[origin][1]);
    // 入户门为默认出口，受阻时切换至露台门，允许手动对照。
    selectExit(candidates.findIndex(Boolean));
  }
  function reset(nextPhase) {
    phase = nextPhase;
    candidates = [];
    result = null;
    startTime = undefined;
    display();
  }
  function mount(container) {
    panel = container;
    const options = (title, names) =>
      '<small>' + title + '</small><div class="row">' +
      names.map(n => '<button style="padding-inline:3px" data-pick>' + n + '</button>').join("") + '</div>';
    panel.innerHTML = options("起火位置", sources.map(s => s.name)) +
      options("疏散起点", origins.map(o => o[0])) +
      '<div aria-live="polite"><b></b><p style="min-height:3.6em"></p></div>' +
      '<div class="row">' +
      exits.map(() => '<button data-exit></button>').join("") + '</div>' +
      '<small>避开卷帘及火源周围 1.1 m，步行半径 20 cm。仅模拟至门内侧，不作消防指引。</small>' +
      '<button class="primary"></button>';
    panel.querySelectorAll("[data-exit]").forEach((button, i) => {
      button.onclick = () => {
        selectExit(i);
        display();
      };
    });
    panel.querySelectorAll("[data-pick]").forEach((button, i) => {
      button.onclick = () => {
        if (i < sources.length) {
          if (source === i) return;
          source = i;
          // 更换火源重新触发探测，切换起点只需重算路径。
          reset(phase ? 1 : 0);
          return;
        }
        origin = i - sources.length;
        if (phase >= 2) reroute();
        display();
      };
    });
    panel.querySelector(".primary").onclick = () => reset(phase ? 0 : 1);
    display();
  }
  function tick(t) {
    if (!phase) return;
    startTime ??= t;
    const dt = t - startTime;
    if (phase === 1 && dt >= 1.15) {
      phase = 2;
      reroute();
      display();
    }
    if (phase === 2 && dt >= 2.65) {
      phase = 3;
      display();
    }
    shutter.scale.y = T.MathUtils.clamp((dt - 1.15) / 1.5, 0.01, 1);
    alarm.opacity = 0.7 + 0.25 * Math.cos(t * 5);
    if (phase >= 2) warning.color.setRGB(0.68 + 0.32 * Math.sin(t * 6), 0.04, 0.008);
    ring.scale.setScalar(0.48 + (dt * 0.84) % 0.44);
    ring.position.y = 2.61 - plume.position.y;
    m.rotation.set(0, 0, 0);
    for (let i = 0; i < smoke.count; i++) {
      const a = (dt * 0.57 + i / smoke.count) % 1;
      const size = (0.08 + 0.25 * a) * (a > dt * 0.57 ? 0 : Math.min(1, (1 - a) * 5));
      const drift = Math.min(1, a * 4);
      m.position.set(source ? -a * 0.35 : drift * 0.71,
        0.19 + a * (2.38 - plume.position.y), Math.sin(2.4 * i + dt) * 0.17);
      m.scale.setScalar(size);
      stamp(smoke, i);
    }
    for (let i = 0; i < flames.count; i++) {
      const h = 0.32 + 0.16 * Math.sin(i * 1.32 + dt * 9);
      m.position.set(0.084 * Math.sin(i * 2.4), h / 2, 0.09 * Math.cos(i * 2.4));
      m.scale.set(0.068, h, 0.069);
      stamp(flames, i);
    }
    flames.instanceMatrix.needsUpdate = smoke.instanceMatrix.needsUpdate = true;
    if (route.visible) {
      m.scale.setScalar(1);
      const { length, sample } = result;
      for (let i = 0; i < dots.count; i++) {
        sample((i * length / dots.count + dt) % length, m);
        stamp(dots, i);
      }
      dots.instanceMatrix.needsUpdate = true;
    }
  }
  function dispose() {
    root.removeFromParent();
    root.traverse((m) => {
      if (m.isMesh) m.geometry.dispose();
      if (m.isInstancedMesh) m.dispose();
    });
    owned.forEach(resource => resource.dispose());
    panel?.replaceChildren();
  }
  return { root, mount, tick, dispose };
}
