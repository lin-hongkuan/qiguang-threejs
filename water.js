// 南翼独立汇水区。1 mm 降水落在 1 m² 上等于 1 L。
// 池体内腔 2.4 × 1 × 1 m，泵的设定流量 40 L/min。
const area = 40, runoff = 0.6, capacity = 2400, pumpRate = 40;
const inflow = (rain) => (rain * area * runoff) / 60;
function initialState() {
  return { rain: 60, pump: false, dry: false, stored: 480, collected: 0, reused: 0, spill: 0 };
}

// 同时进出水，先计算实际可回用量，再把超过池容的部分记入溢流。
export function stepWater(s, minutes) {
  const intake = inflow(s.rain) * minutes;
  const available = s.stored + intake;
  const demand = s.pump ? pumpRate * minutes : 0;
  const delivered = Math.min(demand, available);
  s.collected += intake;
  s.reused += delivered;
  s.spill += Math.max(0, available - delivered - capacity);
  s.stored = Math.min(capacity, available - delivered);
  if (s.pump && s.stored <= 0) {
    s.pump = false;
    s.dry = true;
  }
}

export function createWater({ T, scene, group, box, cyl, rod, batch, refresh }) {
  const root = group("演练 · 雨水回用");
  const structure = group("檐沟、过滤与泵站", root);
  const cover = scene.getObjectByName("庭院 · 水池盖板");
  const hidden = [];
  scene.traverse((m) => {
    if (m.visible && (m === cover || (m.geometry?.type === "PlaneGeometry" && m.position.y < -0.92))) {
      hidden.push(m);
      m.visible = false;
    }
  });
  refresh();

  // 独立材质归演练模块所有。场景模型的共享材质不在这里释放。
  const owned = [];
  const basic = (color, options = {}) => {
    const mat = new T.MeshBasicMaterial({ color, ...options });
    owned.push(mat);
    return mat;
  };
  const block = (x, y, z, w, h, d, c) => box(x, y, z, w, h, d, c, 0, structure);
  const drum = (x, y, z, radius, h, color) =>
    cyl(x, y, z, radius, h, color, radius, structure);
  const pipe = (a, b, r, color) => rod(a, b, r, color, structure);
  const dark = 0x32535c, steel = 0xdee6de, copper = 0xe39743;
  const feed = 0x137fae, output = 0x047f74;
  const downX = -1.55, downZ = 8.93, lineZ = 10.32;
  // 南翼东侧开口槽、雨水斗、抱箍及可见的两级滤芯。
  block(downX, 3.015, 6.78, 0.32, 0.06, 4.76, dark);
  for (const x of [downX - 0.144, downX + 0.144])
    block(x, 3.102, 6.78, 0.034, 0.15, 4.76, steel);
  block(-1.76, 3.145, 8.92, 0.24, 0.025, 0.258, dark);
  for (const z of [4.41, 9.15])
    block(downX, 3.102, z, 0.26, 0.15, 0.02, steel);
  for (const z of [4.65, 6.36, 8.87])
    block(-1.77, 2.967, z, 0.57, 0.045, 0.065, dark);
  const channel = block(downX, 3.08, 6.78, 0.25, 0.07, 4.7, basic(0x46d7ff));
  cyl(downX, 2.89, downZ, 0.174, 0.19, steel, 0.087, structure);
  drum(downX, 2.03, downZ, 0.077, 1.55, feed);
  for (const y of [1.37, 2.64]) {
    drum(downX, y, downZ, 0.099, 0.054, dark);
    block(-1.77, y, downZ, 0.32, 0.052, 0.06, dark);
  }
  drum(downX, 0.86, downZ, 0.197, 0.7, steel);
  for (let i = 0; i < 10; i++)
    drum(downX, 0.576 + i * 0.063, downZ, 0.208, 0.035, i < 5 ? dark : copper);
  for (const y of [0.45, 1.23]) drum(downX, y, downZ, 0.23, 0.12, dark);
  drum(downX, 0.005, downZ, 0.083, 0.82, feed);

  // 剖面口的断面土层与基板。前侧敞开以便从地坪以下观察水位。
  block(3.6, -1.73, 9.25, 4, 0.18, 4.1, 0x746a5d);
  for (const [y, h, c] of [[-1.28, 0.72, 0xa0836d], [-0.69, 0.46, 0xc2a685], [-0.36, 0.2, 0x886750]]) {
    block(3.6, y, 7.25, 4, h, 0.1, c);
    for (const x of [1.65, 5.55]) block(x, y, 9.3, 0.1, h, 4, c);
  }
  // 池底 -1.55，正常满水面 -0.55，池口保留 0.23 m 超高。
  block(4, -1.595, 10.48, 2.56, 0.09, 1.16, dark);
  block(4, -0.935, 9.94, 2.56, 1.23, 0.08, 0xb0c7c9);
  for (const x of [2.76, 5.24]) {
    block(x, -0.935, 10.48, 0.08, 1.23, 1.0, 0xb8cccc);
    block(x, -0.935, 11.02, 0.08, 1.23, 0.08, dark);
    block(x, -0.32, 10.48, 0.113, 0.06, 1.16, steel);
  }
  for (const z of [9.94, 11.02]) block(4, -0.32, z, 2.45, 0.06, 0.09, dark);
  // 带刻度的剖切面，每格为 100 mm 水深。
  block(5.054, -1.02, 11.015, 0.24, 1.06, 0.036, dark);
  for (let i = 0; i <= 10; i++) {
    const w = i % 5 === 0 ? 0.216 : 0.118;
    block(4.94 + w / 2, -1.55 + i * 0.1, 11.039, w, 0.019, 0.012, steel);
  }
  const water = box(4, -1.05, 10.48, 2.395, 1, 0.995,
    basic(0x129dd2, { transparent: true, opacity: 0.83, depthWrite: false }), 0, root);
  const surface = box(4, -0.55, 10.48, 2.395, 0.016, 0.995, basic(0x76edff), 0, root);

  // 过滤器到蓄水池，池底泵到绿化带。虚线仅标示未剖开部分的埋管投影。
  const feedPipe = [[downX, -0.405, downZ], [3.31, -0.405, downZ], [3.31, -0.405, 10.25]];
  const returnPipe = [[2.85, -1.39, lineZ], [2.18, -1.39, lineZ], [2.18, -0.54, lineZ], [-8.46, -0.54, lineZ]];
  for (const [path, color] of [[feedPipe, feed], [returnPipe, output]]) {
    for (let i = 1; i < path.length; i++) pipe(path[i - 1], path[i], 0.064, color);
  }
  for (let x = downX; x < 1.59; x += 0.25) block(x, -0.237, downZ, 0.155, 0.016, 0.058, feed);
  for (let x = -2.15; x < 1.59; x += 0.25) block(x, -0.237, lineZ, 0.155, 0.016, 0.058, output);
  for (const [x, z] of [[3.31, downZ], [3.31, 10.25]]) drum(x, -0.405, z, 0.086, 0.15, dark);
  const jet = box(3.31, -0.66, 10.25, 0.072, 1, 0.072, basic(0x62dfff), 0, root);

  // 电泵、冷却翅片、吸水管及出水状态灯。
  block(2.18, -1.58, lineZ, 0.64, 0.12, 0.67, dark);
  drum(2.18, -1.37, lineZ, 0.26, 0.3, copper);
  drum(2.18, -1.025, lineZ, 0.196, 0.39, dark);
  for (let j = 0; j < 14; j++) {
    const a = j * Math.PI / 7;
    block(2.18 + 0.199 * Math.sin(a), -1.025, lineZ + 0.199 * Math.cos(a), 0.02, 0.32, 0.071, steel).rotation.y = a;
  }
  drum(2.18, -0.8, lineZ, 0.232, 0.069, copper);
  const pumpLED = drum(2.18, -0.726, lineZ, 0.116, 0.079, basic(0x677880));
  const heads = [-3.12, -5.79, -8.46];
  for (const x of heads) {
    drum(x, 0.02, lineZ, 0.028, 1.12, dark);
    drum(x, 0.57, lineZ, 0.092, 0.106, copper);
    drum(x, 0.63, lineZ, 0.11, 0.032, dark);
  }
  batch(structure);
  root.traverse((m) => {
    m.castShadow = m.receiveShadow = false;
  });

  // 一次提交全部雨线，按雨强调整可见线数。相位固定，重播时可复现。
  const count = 320;
  const drops = new T.BufferAttribute(new Float32Array(count * 6), 3);
  const rainGeo = new T.BufferGeometry();
  rainGeo.setAttribute("position", drops.setUsage(T.DynamicDrawUsage));
  const rainMaterial = new T.LineBasicMaterial({ color: 0x6bd7ff, transparent: true, opacity: 0.86 });
  owned.push(rainMaterial);
  const shower = new T.LineSegments(rainGeo, rainMaterial);
  shower.frustumCulled = false;
  root.add(shower);

  // 管线标记与三组喷头的抛物线水珠共享几何体和材质。
  const marker = new T.InstancedMesh(new T.SphereGeometry(1, 6, 4), basic(0x87f5ff), 196);
  marker.instanceMatrix.setUsage(T.DynamicDrawUsage);
  marker.frustumCulled = false;
  root.add(marker);
  const matrix = new T.Matrix4();
  function bead(x, y, z, size) {
    matrix.makeScale(size, size, size).setPosition(x, y, z);
    marker.setMatrixAt(marker.count++, matrix);
  }
  const makeLine = (points) => {
    const line = new T.CurvePath();
    for (let i = 1; i < points.length; i++)
      line.add(new T.LineCurve3(new T.Vector3(...points[i - 1]), new T.Vector3(...points[i])));
    return line;
  };
  const intakeLine = makeLine([
    [downX, 3.18, 4.45], [downX, 3.18, downZ], [downX + 0.08, 2.86, downZ + 0.04],
    [downX + 0.08, -0.19, downZ + 0.04], [1.59, -0.19, downZ],
    [1.8, -0.335, downZ], [3.31, -0.335, downZ], [3.31, -0.335, 10.25],
  ]);
  const irrigationLine = makeLine([
    [2.18, -0.47, lineZ], [1.72, -0.47, lineZ], [1.58, -0.19, lineZ], [-2.4, -0.19, lineZ],
  ]);
  const position = new T.Vector3();
  function trace(line, time, n) {
    for (let i = 0; i < n; i++) {
      line.getPoint(((time * 1.8 + i) % n) / n, position);
      bead(position.x, position.y, position.z, 0.061);
    }
  }
  let state = initialState(), elapsed = 0, last, nextUpdate = 0, paused = false;
  function animate() {
    const ratio = state.stored / capacity;
    water.visible = surface.visible = ratio > 0;
    water.scale.y = ratio;
    water.position.y = -1.55 + ratio / 2;
    surface.position.y = -1.55 + ratio;
    jet.visible = shower.visible = channel.visible = state.rain > 0;
    jet.scale.y = -0.42 - surface.position.y;
    jet.position.y = surface.position.y + jet.scale.y / 2;
    pumpLED.material.color.set(state.pump ? 0x69ff9d : state.dry ? 0xff6d38 : 0x677880);
    marker.count = 0;
    if (shower.visible) {
      const visible = Math.ceil(count * state.rain / 120);
      for (let i = 0; i < visible; i++) {
        const x = -9.94 + ((i * 0.61803399) % 1) * 7.89;
        const z = 4.39 + ((i * 0.433884) % 1) * 4.51;
        const y = 6.23 - ((i * 0.2931 + elapsed * 1.6) % 1) * 2.88;
        drops.setXYZ(2 * i, x - 0.034, y + 0.246, z);
        drops.setXYZ(2 * i + 1, x, y, z);
      }
      drops.needsUpdate = true;
      rainGeo.setDrawRange(0, visible * 2);
      trace(intakeLine, elapsed, 23);
    }
    if (state.pump) {
      trace(irrigationLine, elapsed, 8);
      for (const x of heads)
        for (let k = 0; k < 8; k++) {
          const a = k * Math.PI * 0.25 + elapsed * 0.78;
          for (let i = 0; i < 6; i++) {
            const u = (elapsed * 1.34 + i / 6) % 1;
            bead(x + 1.11 * u * Math.cos(a), 0.66 + 1.82 * u - 2.35 * u * u, lineZ + 0.64 * u * Math.sin(a), 0.034);
          }
        }
    }
    marker.instanceMatrix.needsUpdate = true;
  }

  let ui, selected = "";
  // 管件已合批，按三维落点辨认设施，状态随降雨与泵启停同步更新。
  function pick(hit) {
    if (!hit) selected = "";
    else {
      const { x, y, z } = hit.point;
      if (x < -2.1) selected = "喷头";
      else if (y > 1.37) selected = "檐沟";
      else if (x < -1.32 && z < 9.6) selected = "过滤器";
      else if (x > 1.6 && z > 9.8) selected = x < 2.72 ? "水泵" : "蓄水池";
      else selected = z > 9.8 ? "回用管" : "集水管";
    }
    sync();
    if (selected) ui?.hint.scrollIntoView({ block: "nearest" });
  }
  function hint() {
    const active = state.rain ? "集水中" : "无降雨";
    const status = state.pump ? "运行中" : state.dry ? "缺水保护" : "待机";
    switch (selected) {
      case "檐沟": return "檐沟 · " + active + "。沿屋面低侧汇集径流，经落水管导入过滤器。";
      case "过滤器": return "过滤器 · " + active + "。上层拦截叶片，下层截留细小颗粒，减少喷头堵塞。";
      case "蓄水池": return "地下蓄水池 · 当前水深 " + Math.round(state.stored / capacity * 100) + " cm。暂存屋面径流供绿化使用，超过池容后溢流。";
      case "水泵": return "水泵 · " + status + "。以 40 L/min 向花池供水，水池抽空后自动停机。";
      case "喷头": return "喷头 · " + status + "。三组喷头共用回用管，喷灌等量替代自来水。";
      case "回用管": return "回用管 · " + status + "。将水泵加压后的雨水送到绿化带。";
      case "集水管": return "集水管 · " + active + "。过滤后的雨水沿埋管流入地下水池。";
      default: return "蓝线集水，绿线喷灌，虚线标记埋管。点击设施查看原理。";
    }
  }
  function sync() {
    if (!ui) return;
    ui.hint.textContent = hint();
    ui.volume.textContent = Math.round(state.stored) + " L";
    ui.percent.textContent = (state.stored / capacity * 100).toFixed(1) + "%";
    ui.level.style.width = ui.percent.textContent;
    ui.intensity.textContent = state.rain + " mm/h";
    ui.flow.textContent = "集水 " + inflow(state.rain).toFixed(1) + " L/min　" +
      (state.pump ? "喷灌 40 L/min" : state.dry ? "缺水停泵" : "水泵待机");
    ui.spray.textContent = state.pump ? "停止喷灌" : "开启喷灌";
    ui.spray.disabled = !state.pump && state.stored <= 0;
    ui.spray.classList.toggle("on", state.pump);
    ui.weather.textContent = state.rain ? "停止降雨" : "恢复降雨";
    ui.pause.textContent = paused ? "继续模拟" : "暂停模拟";
    ui.incoming.textContent = Math.round(state.collected) + " L";
    ui.used.textContent = Math.round(state.reused) + " L";
    ui.loss.textContent = Math.round(state.spill) + " L";
    nextUpdate = elapsed + 0.1;
  }
  function mount(container) {
    container.innerHTML = `
      <div class="row" style="justify-content:space-between"><b data-k="volume"></b><small data-k="percent"></small></div>
      <div style="background:#dfebec;border-radius:5px;overflow:hidden"><div data-k="level" style="height:7px;background:#1e9db9"></div></div>
      <p>地下蓄水池 · 容量 2,400 L<br><span data-k="flow"></span></p>
      <label>雨强　<span data-k="intensity"></span>
        <input data-k="rain" type="range" min="0" max="120" step="5" value="60" aria-label="雨强（毫米每小时）">
      </label>
      <div class="row"><button data-k="weather"></button><button data-k="spray"></button></div>
      <div style="display:grid;grid-template-columns:1fr auto;gap:5px;font-variant-numeric:tabular-nums">
        <small>累计集水</small><span data-k="incoming"></span>
        <small>回用替代自来水</small><span data-k="used"></span>
        <small>满池溢流</small><span data-k="loss"></span>
      </div>
      <div class="row"><button data-k="pause"></button><button data-k="restart">重新演示</button></div>
      <small>南翼屋面 40 m²，径流系数 0.6。初存 480 L，每秒模拟 2 分钟。<br><span data-k="hint"></span></small>`;
    ui = Object.fromEntries([...container.querySelectorAll("[data-k]")].map((el) => [el.dataset.k, el]));
    let previous = 60;
    ui.rain.oninput = () => {
      state.rain = +ui.rain.value;
      if (state.rain) previous = state.rain;
      animate();
      sync();
    };
    ui.weather.onclick = () => {
      ui.rain.value = state.rain ? 0 : previous;
      ui.rain.oninput();
    };
    ui.spray.onclick = () => {
      state.pump = !state.pump;
      state.dry = false;
      animate();
      sync();
    };
    ui.pause.onclick = () => {
      paused = !paused;
      last = undefined;
      sync();
    };
    ui.restart.onclick = () => {
      selected = "";
      state = initialState();
      elapsed = 0;
      paused = false;
      last = undefined;
      ui.rain.value = previous = state.rain;
      animate();
      sync();
    };
    animate();
    sync();
  }
  function tick(t) {
    const dt = last === undefined ? 0 : Math.max(0, Math.min(t - last, 1));
    last = t;
    if (paused || document.hidden || (!state.rain && !state.pump)) return;
    const wasPumping = state.pump;
    elapsed += dt;
    stepWater(state, dt * 2);
    animate();
    if (elapsed >= nextUpdate || wasPumping !== state.pump) sync();
  }
  function dispose() {
    root.removeFromParent();
    hidden.forEach((obj) => (obj.visible = true));
    root.traverse((m) => m.geometry?.dispose());
    marker.dispose();
    owned.forEach((material) => material.dispose());
    if (ui) {
      for (const el of Object.values(ui)) el.onclick = el.oninput = null;
      ui = null;
    }
    refresh();
  }
  return { root, mount, tick, pick, dispose };
}
