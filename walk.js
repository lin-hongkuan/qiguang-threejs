// 室内漫游。投影静态三角形的外包矩形，生成每格 4 cm 的平面占用图。
// 碰撞和导览共用同一张图，家具调整位置后无需手工同步碰撞盒。
function makePlan(T, scene) {
  const scale = 25,
    w = 16 * scale,
    h = 8 * scale;
  const px = (x) => Math.floor((x + 10) * scale);
  const py = (z) => Math.floor((z + 4) * scale);
  const raw = new Uint8Array(w * h);
  const abc = Array.from({ length: 3 }, () => new T.Vector3());
  scene.updateMatrixWorld(true);
  for (const group of scene.children) {
    if (
      !group.isGroup ||
      /^(庭院|屋顶|定位|温度|新风|电能|露台|热图|路径)/.test(group.name)
    )
      continue;
    group.traverse((mesh) => {
      if (!mesh.isMesh || !mesh.geometry.attributes.position) return;
      const {
        index,
        attributes: { position },
      } = mesh.geometry;
      const count = index ? index.count : position.count;
      for (let i = 0; i < count; i += 3) {
        for (let j = 0; j < 3; j++)
          abc[j]
            .fromBufferAttribute(position, index ? index.getX(i + j) : i + j)
            .applyMatrix4(mesh.matrixWorld);
        const [a, b, c] = abc;
        if (Math.max(a.y, b.y, c.y) < 0.17 || Math.min(a.y, b.y, c.y) > 1.75)
          continue;
        const x0 = Math.max(0, px(Math.min(a.x, b.x, c.x))),
          x1 = Math.min(w - 1, px(Math.max(a.x, b.x, c.x)));
        const y0 = Math.max(0, py(Math.min(a.z, b.z, c.z))),
          y1 = Math.min(h - 1, py(Math.max(a.z, b.z, c.z)));
        if (x0 > x1) continue;
        for (let y = y0; y <= y1; y++) raw.fill(1, w * y + x0, w * y + x1 + 1);
      }
    });
  }
  const bitmap = document.createElement("canvas");
  bitmap.width = w;
  bitmap.height = h;
  const ctx = bitmap.getContext("2d");
  ctx.fillStyle = "#f4f7f2";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#859e94";
  const occupied = raw.slice();
  // 以半径 20 cm 的圆形足迹扩张障碍区，外墙一圈限制在室内。
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!(raw[y * w + x] || x === 0 || x === w - 1 || y === 0 || y === h - 1))
        continue;
      ctx.fillRect(x, y, 1, 1);
      for (let v = -5; v <= 5; v++) {
        if (y + v < 0 || y + v >= h) continue;
        const r = Math.floor(Math.sqrt(25 - v * v));
        occupied.fill(
          1,
          (y + v) * w + Math.max(0, x - r),
          (y + v) * w + Math.min(w, x + r + 1),
        );
      }
    }
  const clear = (x, z) =>
    x > -10 && x < 6 && Math.abs(z) < 4 && !occupied[w * py(z) + px(x)];
  function closest(x, z) {
    if (clear(x, z)) return [x, z];
    let d = Infinity,
      result = null;
    for (let i = 0; i < occupied.length; i++)
      if (!occupied[i]) {
        const a = ((i % w) + 0.5) / scale - 10,
          b = (Math.floor(i / w) + 0.5) / scale - 4,
          dist = (x - a) ** 2 + (z - b) ** 2;
        if (dist < d) {
          d = dist;
          result = [a, b];
        }
      }
    return result;
  }
  // 八邻域 Dijkstra。斜向边必须同时满足相邻两格净空，禁止切墙角。
  function route(a, b) {
    const start = closest(...a),
      stop = closest(...b);
    if (!start || !stop) return [];
    const cell = ([x, z]) => py(z) * w + px(x);
    const world = (i) => [
      ((i % w) + 0.5) / scale - 10,
      (Math.floor(i / w) + 0.5) / scale - 4,
    ];
    const first = cell(start),
      goal = cell(stop);
    if (first === goal) return [start, stop];
    const cost = new Float64Array(w * h).fill(Infinity);
    const via = new Int32Array(w * h).fill(-1);
    const buckets = [];
    let cursor = 0;
    cost[first] = 0;
    buckets[0] = [first];
    while (cursor < buckets.length) {
      if (!buckets[cursor]?.length) {
        cursor++;
        continue;
      }
      const i = buckets[cursor].pop();
      if (cost[i] !== cursor) continue;
      if (i === goal) break;
      for (let j = -1; j <= 1; j++)
        for (let k = -1; k <= 1; k++) {
          const n = i + j * w + k;
          if (occupied[n] || occupied[i + j * w] || occupied[i + k]) continue;
          const value = cursor + (j && k ? 14 : 10);
          if (value >= cost[n]) continue;
          cost[n] = value;
          via[n] = i;
          (buckets[value] ??= []).push(n);
        }
    }
    if (via[goal] === -1) return [];
    const points = [stop];
    for (let i = via[goal]; i !== first; i = via[i]) points.push(world(i));
    points.push(start);
    points.reverse();
    // 删除视线可达的多余中间点，保证走线贴合可通行区域。
    function visible([x, z], [u, v]) {
      const steps = Math.ceil(Math.hypot(u - x, v - z) * scale * 3);
      let left = x,
        top = z;
      for (let k = 1; k <= steps; k++) {
        const X = x + ((u - x) * k) / steps,
          Z = z + ((v - z) * k) / steps;
        if (!clear(X, Z) || !clear(left, Z) || !clear(X, top)) return false;
        left = X;
        top = Z;
      }
      return true;
    }
    const result = [start];
    let i = 0;
    while (i < points.length - 1) {
      let j = points.length - 1;
      while (j > i + 1 && !visible(points[i], points[j])) j--;
      result.push(points[j]);
      i = j;
    }
    return result;
  }
  return { bitmap, px, py, clear, closest, route };
}

export function createWalk({ T, cam, orbit, scene, canvas }) {
  const stops = [
    ["客厅", 2.72, 0.58, 5.3, 2.25, -0.27],
    ["餐厅", -1.24, 1.35, -3.65, 2.1, -0.34],
    ["厨房", -2.58, -1.28, -5.16, -2.8, -0.28],
    ["卫浴", 0.49, -0.76, -1.26, -2.2, -0.29],
    ["主卧", 2.15, -0.65, 4.9, -2.37, -0.25],
    ["次卧", -7.12, -0.72, -8.8, -2.95, -0.29],
    ["书房", -6.94, 1.24, -9.45, 2.5, -0.22],
  ];
  const ui = document.createElement("div");
  ui.id = "walk-ui";
  ui.innerHTML = `<style>
  #walk-ui{display:none}
  .walking #walk-ui{display:block}
  #locator,#pad{position:fixed;bottom:16px;z-index:3;box-shadow:0 5px 20px #0d2f2524;background:#fffffff2;border-radius:14px}
  #locator{left:3%;width:158px;padding:9px}
  #locator canvas{cursor:crosshair;width:100%;height:auto;border-radius:5px}
  #locator select{color:#194b42;background:#fff0;border:0;width:100%;font-family:inherit;font-weight:600;font-size:13px;cursor:pointer;padding:3px 0}
  #locator small{display:block;color:#4d6963;font-size:11px;text-align:center;margin-top:5px}
  #pad{display:none;left:calc(3% + 173px);grid-template-columns:repeat(3,36px);gap:3px;padding:5px}
  #pad button{touch-action:none;height:36px;padding:0;background:#e4f0e9;color:#195346;border-radius:9px;font-size:18px}
  #pad button:active{background:#196955;color:white}
  #pad button:first-child{grid-column:2}
  #pad button:nth-child(2){grid-column:1}
  @media(max-height:780px),(max-width:970px){#locator{width:126px;bottom:8px}#locator small{display:none}}
  @media(max-height:670px),(max-width:970px){#locator canvas{display:none}#locator{width:107px}}
  @media(pointer:coarse){#pad{display:grid;left:3%;bottom:99px}#locator{bottom:10px;width:115px}#locator canvas,#locator small{display:none}}
  @media(max-width:970px){#locator{bottom:98px}#pad{left:auto;right:3%}}
  @media(max-width:760px){#locator,#pad{bottom:77px}body:has(aside:not(:empty)) #walk-ui :is(#locator,#pad){bottom:calc(31vh + 85px)}}
  @media(max-height:540px){#locator{bottom:10px}#pad{left:auto;right:2%;bottom:85px}}
  </style>
  <div id="locator"><select aria-label="切换室内位置"><option value="">房间直达</option>${stops.map(([name], i) => '<option value="' + i + '">' + (i + 1) + "　" + name + "</option>").join("")}</select><canvas width="400" height="200" title="点击平面图移动"></canvas><small>WASD 移动 · 拖动环视</small></div>
  <div id="pad">${["↑", "←", "↓", "→"].map((s, i) => '<button aria-label="' + ["前进", "向左", "后退", "向右"][i] + '">' + s + "</button>").join("")}</div>`;
  document.body.append(ui);
  const map = ui.querySelector("canvas"),
    ctx = map.getContext("2d"),
    select = ui.querySelector("select");
  const keys = new Set();
  let plan,
    active = false,
    drag = null,
    last = 0,
    yaw = 0,
    pitch = 0,
    redraw = true;
  function camera() {
    cam.rotation.set(pitch, yaw, 0, "YXZ");
    orbit.target
      .copy(cam.position)
      .addScaledVector(cam.getWorldDirection(new T.Vector3()), 1.2);
    if (!redraw) return;
    redraw = false;
    ctx.drawImage(plan.bitmap, 0, 0);
    ctx.save();
    ctx.translate(plan.px(cam.position.x), plan.py(cam.position.z));
    ctx.rotate(-yaw);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 55, -2.24, -0.9);
    ctx.closePath();
    ctx.fillStyle = "#00a68160";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, 2 * Math.PI);
    ctx.fillStyle = "#086354";
    ctx.fill();
    ctx.strokeStyle = "white";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
  function teleport(i = -1) {
    const target =
      i === -1 ? ["入口", -0.04, 3.66, 1.93, 1.68, -0.215] : stops[i];
    if (!active || !target) return;
    const [, x, z, tx, tz, p] = target,
      spot = plan.closest(x, z);
    if (!spot) return;
    cam.position.set(spot[0], 1.57, spot[1]);
    yaw = Math.atan2(spot[0] - tx, spot[1] - tz);
    pitch = p;
    redraw = true;
    camera();
  }
  select.onchange = () => {
    if (select.value !== "") teleport(+select.value);
    select.value = "";
    select.blur();
  };
  map.onclick = (e) => {
    const rect = map.getBoundingClientRect();
    const pos = plan.closest(
      ((e.clientX - rect.left) / rect.width) * 16 - 10,
      ((e.clientY - rect.top) / rect.height) * 8 - 4,
    );
    if (pos) {
      cam.position.set(pos[0], 1.57, pos[1]);
      redraw = true;
      camera();
    }
  };
  const codes = [
    "KeyW",
    "KeyA",
    "KeyS",
    "KeyD",
    "ArrowUp",
    "ArrowLeft",
    "ArrowDown",
    "ArrowRight",
  ];
  window.addEventListener("keydown", (e) => {
    if (!active || e.ctrlKey || e.altKey || e.metaKey || e.target === select)
      return;
    if (/^Digit[1-7]$/.test(e.code)) teleport(Number(e.key) - 1);
    if (e.target.type === "range" && e.code.startsWith("Arrow")) return;
    if (codes.includes(e.code)) {
      e.preventDefault();
      keys.add(e.code);
    }
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => {
    keys.clear();
    drag = null;
  });
  ui.querySelectorAll("#pad button").forEach((b, i) => {
    b.onpointerdown = (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      keys.add(codes[i]);
    };
    b.onlostpointercapture =
      b.onpointerup =
      b.onpointercancel =
        () => keys.delete(codes[i]);
  });
  canvas.addEventListener("pointerdown", (e) => {
    if (!active || !e.isPrimary) return;
    canvas.setPointerCapture(e.pointerId);
    drag = e;
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!active || drag?.pointerId !== e.pointerId) return;
    const rate = 2 / Math.max(innerHeight, 460);
    yaw -= (e.clientX - drag.clientX) * rate;
    pitch = T.MathUtils.clamp(
      pitch - (e.clientY - drag.clientY) * rate,
      -1.32,
      1.15,
    );
    drag = e;
    redraw = true;
  });
  canvas.addEventListener("lostpointercapture", () => {
    drag = null;
  });
  function tick(now) {
    if (!active) return;
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.18));
    last = now;
    const held = (i) => Number(keys.has(codes[i]) || keys.has(codes[i + 4]));
    const f = held(0) - held(2),
      r = held(3) - held(1);
    if (f || r) {
      // 按小步长逐轴推进；低帧率下也不会跨墙，并允许沿墙滑动。
      const distance = (dt * 1.6) / Math.hypot(f, r),
        steps = Math.max(1, Math.ceil(distance / 0.025));
      const dx = ((Math.cos(yaw) * r - Math.sin(yaw) * f) * distance) / steps;
      const dz = ((-Math.sin(yaw) * r - Math.cos(yaw) * f) * distance) / steps;
      const p = cam.position;
      for (let i = 0; i < steps; i++) {
        if (plan.clear(p.x + dx, p.z)) p.x += dx;
        if (plan.clear(p.x, p.z + dz)) p.z += dz;
      }
      redraw = true;
    }
    camera();
  }
  function enter() {
    plan ??= makePlan(T, scene);
    active = true;
    orbit.enabled = false;
    last = performance.now();
    document.body.classList.add("walking");
    teleport();
  }
  function exit() {
    active = false;
    drag = null;
    keys.clear();
    orbit.enabled = true;
    document.body.classList.remove("walking");
  }
  function route(a, b) {
    plan ??= makePlan(T, scene);
    return plan.route(a, b);
  }
  return { enter, exit, tick, teleport, route };
}
