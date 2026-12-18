// 东侧设备带。坐标以外墙为基准，局部 +Z 朝东，各组共用主场景的静态材质。
export function createTwin({
  T, group, box, rod, batch, refresh, focusAt, overview,
}) {
  const root = group("演练 · 设备运维");
  const colors = [0x10d49c, 0xffbb24, 0xff493b];
  const ink = ["#12765e", "#995c00", "#c13d2d"];
  const state = ["正常", "预警", "故障"];
  const dark = 0x263f43, steel = 0xa5b9b9, enamel = 0xf3f3e8,
    teal = 0x167e7b, brass = 0xd89741;
  const devices = [
    {
      code: "P01", name: "回用水泵", z: 1.95, y: 0.58, distance: 3.15,
      metric: "出水压力", unit: "MPa", decimals: 2, values: [0.28, 0.13, 0],
      note: ["向花池输水，低压预警值为 0.18 MPa。", "滤网堵塞导致水压偏低，已发出巡检提醒。", "持续失压，水泵保护停机，暂停花池灌溉。"],
      record: "上次巡检已核对压力表", service: "清理滤网后试压通过",
    },
    {
      code: "F01", name: "新风机", z: 0, y: 1.49, distance: 2.85,
      metric: "叶轮转速", unit: "rpm", decimals: 0, values: [920, 470, 0],
      note: ["持续换气，转速低于 600 rpm 时预警。", "叶轮转速过低，已通知检查风道。", "叶轮堵转，电机保护停机，已暂停送风。"],
      record: "上次巡检已更换滤芯", service: "清障后复测转速通过",
    },
    {
      code: "E01", name: "照明配电柜", z: -2.15, y: 1.13, distance: 4.65,
      metric: "回路电流", unit: "A", decimals: 1, values: [2.4, 5.6, 0],
      note: ["东侧公共照明供电，预警值为 5 A。", "照明回路电流偏高，已发出过载预警。", "过载保护已断开照明支路，柜上方壁灯熄灭。"],
      record: "上次巡检已测试断路器", service: "排除过载后送电通过",
    },
  ];
  // 本模块只销毁独占材质，不处理主场景共享的顶点色材质。
  const owned = new Set();
  function material(color) {
    const m = new T.MeshBasicMaterial({ color });
    owned.add(m);
    return m;
  }
  const lamp = material(0xffdf89);
  let rotor, needle, breaker;

  // 设备铭牌与状态灯共用颜色，标签随相机转向，也可以直接拾取。
  function makeLabel(d) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 128;
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const mat = new T.SpriteMaterial({ map, depthWrite: false });
    owned.add(mat);
    const sprite = new T.Sprite(mat);
    sprite.scale.set(1.32, 0.33, 1);
    sprite.position.set(0, 2.53, 0.38);
    d.model.add(sprite);
    d.label = sprite;
    d.repaint = () => {
      const c = canvas.getContext("2d");
      c.clearRect(0, 0, 512, 128);
      c.fillStyle = "#163c3b";
      c.beginPath();
      c.roundRect(0, 1, 512, 126, 34);
      c.fill();
      c.fillStyle = "#" + colors[d.level].toString(16).padStart(6, "0");
      c.beginPath();
      c.arc(51, 64, 19, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#fff";
      c.font = 'bold 55px "Microsoft YaHei","Noto Sans CJK SC",sans-serif';
      c.textBaseline = "middle";
      c.fillText(d.code + " " + d.name, 94, 66, 390);
      map.needsUpdate = true;
    };
  }

  for (const [i, d] of devices.entries()) {
    const g = group(d.name, root);
    g.rotation.y = Math.PI / 2;
    g.position.set(6.08, 0, d.z);
    d.model = g;
    d.level = d.repairs = 0;
    d.light = material(colors[0]);
    const panel = (x, y, z, w, h, depth, color, r = 0) =>
      box(x, y, z, w, h, depth, color, r, g);
    const pipe = (a, b, radius, color) => rod(a, b, radius, color, g);
    const disc = (x, y, z, radius, length, color) =>
      pipe([x, y, z - length / 2], [x, y, z + length / 2], radius, color);

    if (i === 0) {
      panel(0, -0.1, 0.22, 1.48, 0.3, 0.19, steel, 0.014);
      panel(0, 0.085, 0.206, 1.47, 0.07, 0.41, dark, 0.012);
      // 回用泵的进出水管、法兰、阀门及带散热筋的横置电机。
      for (const x of [-0.22, 0.26]) {
        panel(x, 0.167, 0.235, 0.2, 0.094, 0.22, teal);
      }
      pipe([-0.69, 0.37, 0.235], [-0.24, 0.37, 0.235], 0.057, steel);
      pipe([-0.69, 0.37, 0], [-0.69, 0.37, 0.235], 0.057, steel);
      pipe([-0.24, 0.37, 0.235], [-0.24, 0.86, 0.235], 0.056, steel);
      pipe([-0.24, 0.86, 0], [-0.24, 0.86, 0.235], 0.056, steel);
      for (const x of [-0.49, -0.445])
        pipe([x, 0.37, 0.235], [x + 0.032, 0.37, 0.235], 0.099, teal);
      pipe([-0.24, 0.645, 0.235], [-0.24, 0.727, 0.235], 0.083, brass);
      disc(-0.24, 0.686, 0.339, 0.019, 0.074, dark);
      panel(-0.24, 0.686, 0.379, 0.24, 0.042, 0.039, 0xd65538, 0.012);
      pipe([-0.36, 0.37, 0.235], [-0.115, 0.37, 0.235], 0.188, teal);
      pipe([-0.12, 0.37, 0.235], [0.6, 0.37, 0.235], 0.159, dark);
      for (let j = 0; j < 16; j++) {
        const a = j * Math.PI / 8;
        panel(0.228, 0.37 + 0.158 * Math.cos(a), 0.235 + 0.158 * Math.sin(a),
          0.548, 0.051, 0.029, teal).rotation.x = a;
      }
      panel(0.33, 0.607, 0.234, 0.302, 0.121, 0.218, dark, 0.018);
      panel(0.33, 0.607, 0.346, 0.206, 0.042, 0.01, d.light);
      pipe([-0.014, 0.507, 0.236], [-0.014, 0.763, 0.236], 0.021, brass);
      disc(-0.014, 0.83, 0.236, 0.108, 0.082, dark);
      disc(-0.014, 0.83, 0.283, 0.092, 0.014, enamel);
      for (let j = 0; j <= 12; j++) {
        const a = 2.25 - 4.5 * j / 12;
        panel(-0.014 - 0.081 * Math.sin(a), 0.83 + 0.081 * Math.cos(a), 0.291,
          0.004, j % 3 === 0 ? 0.018 : 0.01, 0.002, j < 6 ? 0xc84c2f : dark).rotation.z = a;
      }
      disc(-0.014, 0.83, 0.299, 0.011, 0.01, dark);
      needle = group("压力表指针", g);
      needle.position.set(-0.014, 0.83, 0.297);
      box(0, 0.035, 0, 0.01, 0.079, 0.008, 0xcc3b23, 0, needle);
    } else if (i === 1) {
      panel(0, 1.49, 0.141, 1.27, 0.93, 0.282, enamel, 0.038);
      panel(0.387, 1.49, 0.289, 0.365, 0.788, 0.02, steel, 0.01);
      for (let j = 0; j < 11; j++)
        panel(0.387, 1.225 + j * 0.046, 0.301, 0.285, 0.017, 0.028, dark);
      panel(0.387, 1.79, 0.305, 0.253, 0.061, 0.017, d.light);
      disc(-0.2, 1.49, 0.291, 0.395, 0.025, dark);
      rotor = group("叶轮", g);
      rotor.position.set(-0.2, 1.49, 0.338);
      for (let j = 0; j < 6; j++) {
        const a = j * Math.PI / 3;
        box(-0.205 * Math.sin(a), 0.205 * Math.cos(a), 0,
          0.122, 0.281, 0.035, teal, 0.016, rotor).rotation.z = a - 0.33;
      }
      batch(rotor);
      disc(-0.2, 1.49, 0.355, 0.087, 0.056, steel);
      for (let j = 0; j < 5; j++) {
        const a = j * 0.2 * Math.PI;
        const x = 0.39 * Math.cos(a), y = 0.39 * Math.sin(a);
        pipe([-0.2 - x, 1.49 - y, 0.388], [-0.2 + x, 1.49 + y, 0.388], 0.008, steel);
      }
      const guard = material(0x98aeaf);
      for (const radius of [0.17, 0.27, 0.37]) {
        const ring = new T.Mesh(new T.TorusGeometry(radius, 0.007, 5, 40), guard);
        ring.position.set(-0.2, 1.49, 0.388);
        g.add(ring);
      }
    } else {
      panel(0, 0.86, 0.15, 0.905, 1.39, 0.3, steel, 0.023);
      panel(0, 0.856, 0.31, 0.844, 1.323, 0.042, enamel, 0.016);
      panel(0, 1.574, 0.18, 0.987, 0.052, 0.38, dark, 0.015);
      for (const x of [-0.32, -0.15, 0.15, 0.32])
        pipe([x, 0, 0.081], [x, 0.17, 0.081], 0.029, dark);
      panel(0, 1.205, 0.337, 0.594, 0.29, 0.022, dark, 0.012);
      panel(-0.109, 1.205, 0.351, 0.284, 0.166, 0.011, d.light);
      breaker = panel(0.158, 1.238, 0.373, 0.107, 0.108, 0.052, brass, 0.008);
      // 单独保留可联动的断路器手柄。
      const lever = group("断路器", g);
      lever.add(breaker);
      for (let j = 0; j < 6; j++)
        panel(0, 0.33 + j * 0.044, 0.336, 0.53, 0.015, 0.022, dark);
      panel(0.327, 0.824, 0.345, 0.037, 0.226, 0.039, dark, 0.009);
      panel(0, 0.825, 0.333, 0.211, 0.211, 0.007, brass).rotation.z = Math.PI / 4;
      panel(-0.01, 0.86, 0.339, 0.022, 0.109, 0.007, dark).rotation.z = -0.61;
      panel(0, 0.825, 0.339, 0.082, 0.02, 0.007, dark);
      panel(0.01, 0.79, 0.339, 0.022, 0.109, 0.007, dark).rotation.z = -0.61;
      panel(0, 2.13, 0.055, 0.18, 0.204, 0.11, dark);
      panel(0, 2.15, 0.174, 0.61, 0.122, 0.185, dark, 0.017);
      panel(0, 2.079, 0.18, 0.55, 0.022, 0.146, lamp, 0.006);
    }
    batch(g);
    makeLabel(d);
    d.repaint();
  }

  let selected = 0, zoom = false, host, lastTime = 0, lastRead = -1;

  function locate(i) {
    selected = i;
    zoom = true;
    const d = devices[i];
    focusAt([6.32 + d.distance, d.y + 0.28 * d.distance, d.z + 0.37 * d.distance],
      [6.32, d.y, d.z]);
    render();
  }
  function pick(hit) {
    let m = hit?.object;
    while (m && m.parent !== root) m = m.parent;
    const i = devices.findIndex((d) => d.model === m && m.visible);
    if (i >= 0) locate(i);
    return i >= 0;
  }
  function click(event) {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.select !== undefined) return locate(+button.dataset.select);
    if (button.dataset.action === "overview") {
      zoom = false;
      overview();
      render();
    } else if (button.dataset.action === "advance") {
      const d = devices[selected];
      d.level = (d.level + 1) % 3;
      if (!d.level) d.repairs++;
      d.light.color.setHex(colors[d.level]);
      d.repaint();
      locate(selected);
    }
  }

  function read(d, t) {
    const v = d.values[d.level];
    return v * (1 + 0.041 * Math.sin(t * 2 + d.z) + 0.012 * Math.sin(t * 7));
  }
  function render() {
    for (const [i, d] of devices.entries()) {
      d.model.visible = !zoom || selected === i;
      d.label.visible = !zoom;
    }
    const d = devices[selected];
    breaker.position.y = devices[2].level === 2 ? 1.166 : 1.238;
    lamp.color.setHex(devices[2].level === 2 ? 0x4f645c : 0xffdf89);
    host.innerHTML = `
      <div class="row" style="gap:4px">${devices.map((a, i) =>
        `<button data-select="${i}" aria-pressed="${selected === i}" style="padding:8px 4px;gap:4px;font-size:12px" class="${selected === i ? "on" : ""}">
        <span style="color:${selected === i ? "#" + colors[a.level].toString(16) : ink[a.level]}">●</span>${["水泵","风机","配电柜"][i]}</button>`).join("")}</div>
      <div style="display:flex;justify-content:space-between;align-items:center">
        <strong style="letter-spacing:0;font-size:15px">${d.code} · ${d.name}</strong>
        <span role="status" style="font-weight:bold;color:${ink[d.level]}">${state[d.level]}</span>
      </div>
      <small>东侧外墙 · ${["南段","中段","北段"][selected]}　/　${d.metric}</small>
      <div style="margin:4px 0;color:${ink[d.level]}">
        <b data-reading style="color:inherit;font-variant-numeric:tabular-nums"></b> ${d.unit}
        <div style="height:5px;border-radius:4px;background:#dfeae6;overflow:hidden;margin-top:5px">
          <div data-fill style="height:100%;background:currentColor;transition:width .22s"></div>
        </div>
      </div>
      <p>${d.note[d.level]}</p>
      <small>维护记录 · ${d.repairs ? d.service + " × " + d.repairs : d.record}</small>
      <button data-action="advance" class="primary">${["模拟异常", "模拟故障停机", "模拟检修并复位"][d.level]}</button>
      <button data-action="overview" style="width:100%;margin:6px 0">查看全部设备</button>
      <small>点击设备或铭牌定位 · 本地模拟</small>`;
    lastRead = -1;
    updateReading(lastTime);
    refresh();
  }
  function updateReading(t) {
    const d = devices[selected];
    const value = read(d, t);
    host.querySelector("[data-reading]").textContent = value.toFixed(d.decimals);
    host.querySelector("[data-fill]").style.width = (100 * value / [0.4, 1200, 6][selected]) + "%";
    lastRead = t;
  }
  function tick(t) {
    if (!host) return;
    const dt = Math.min(0.1, Math.max(0, t - lastTime));
    lastTime = t;
    if (t - lastRead > 0.32) updateReading(t);
    // 为便于观察，叶轮按 1/20 速度回放。压力表按 0–0.4 MPa 标定。
    rotor.rotation.z -= dt * read(devices[1], t) * Math.PI / 600;
    needle.rotation.z = (0.5 - read(devices[0], t) / 0.4) * 4.5;
    for (const d of devices) {
      if (d.level) {
        d.light.color.setHex(colors[d.level]).multiplyScalar(0.65 + 0.35 * Math.sin(t * 5));
      }
    }
  }
  function mount(container) {
    host = container;
    host.addEventListener("click", click);
    overview();
    render();
  }
  function dispose() {
    host?.removeEventListener("click", click);
    host = null;
    root.removeFromParent();
    root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    for (const m of owned) {
      m.map?.dispose();
      m.dispose();
    }
  }
  return { root, mount, tick, dispose, pick };
}
