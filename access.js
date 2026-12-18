// 以紧凑型轮椅的外接圆近似平面扫掠范围。1.50 m 为演示回转目标。
const chairRadius = 0.5;
const testDiameters = [1, 1.1, 1.2];
const stoolRadius = 0.24;
const turnDiameter = 1.5;
const trips = [
  ["长辈房 → 卫浴", [-8.1, 5.1], [-0.45, -1.5], [-0.61, 0]],
  ["客厅 → 卫浴", [0.33, 1.13], [-0.45, -1.5], [-0.61, 0]],
  ["主卧 → 客厅", [2.57, -1.26], [0.33, 1.13], [2.65, 0]],
  ["长辈房 → 家庭厅", [-8.1, 5.1], [-3.2, 5.1], [-6, 5.1]],
];

// 原地转向与直线行驶分段执行，避免在急弯直接插值穿过障碍物。
function analyze(path, walk, avoid) {
  // 与寻路使用相同的临时障碍；报告值是沿路径的近似净空，非门宽实测值。
  function diameterAt(x, z) {
    let radius = walk.clearance(x, z);
    for (const [cx, cz, r] of avoid)
      radius = Math.min(radius, Math.hypot(x - cx, z - cz) - r);
    return 2 * radius;
  }
  let length = 0,
    duration = 0,
    gap = Infinity,
    tightest,
    angle,
    heading = 0,
    corner;
  const stages = [];
  for (let i = 1; i < path.length; i++) {
    const [x, z] = path[i - 1];
    const dx = path[i][0] - x,
      dz = path[i][1] - z;
    const dist = Math.hypot(dx, dz);
    const target = Math.atan2(dx, dz);
    if (dist < 1e-6) continue;
    if (angle !== undefined) {
      const turn = Math.atan2(
        Math.sin(target - angle),
        Math.cos(target - angle),
      );
      if (Math.abs(turn) > Math.PI / 9) {
        const diameter = diameterAt(x, z);
        if (!corner || diameter < corner.diameter) corner = { x, z, diameter };
      }
      if (Math.abs(turn) > 0.001) {
        const seconds = Math.abs(turn) / 2.4;
        stages.push({
          x,
          z,
          dx: 0,
          dz: 0,
          angle,
          heading,
          turn,
          dist: 0,
          length,
          duration,
          seconds,
        });
        duration += seconds;
        heading += turn;
      }
    }
    angle = target;
    const steps = Math.ceil(dist / 0.02);
    for (let j = 0; j <= steps; j++) {
      const a = x + (dx * j) / steps, b = z + (dz * j) / steps;
      const diameter = diameterAt(a, b);
      if (diameter < gap) {
        gap = diameter;
        tightest = [a, b];
      }
    }
    const seconds = dist / 1.1;
    stages.push({
      x,
      z,
      dx,
      dz,
      angle,
      heading,
      turn: 0,
      dist,
      length,
      duration,
      seconds,
    });
    duration += seconds;
    length += dist;
  }
  return { stages, length, duration, gap, tightest, corner };
}

export function createAccess({
  T,
  group,
  box,
  cyl,
  rod,
  batch,
  walk,
  refresh,
}) {
  const root = group("演练 · 轮椅路径检测"),
    vehicle = group("轮椅", root),
    route = group("检测路线", root),
    stool = group("临时障碍", root),
    wheels = [];
  const navy = 0x24394a,
    chrome = 0xc2cfcb,
    fabric = 0x139bb0,
    tire = 0x18242a,
    yellow = 0xffad30;
  // 扶手、软垫、靠背、脚托及折叠管架。正前方为局部 +Z。
  box(0, 0.465, 0.005, 0.46, 0.08, 0.42, fabric, 0.032, vehicle);
  box(0, 0.68, -0.198, 0.46, 0.38, 0.065, navy, 0.024, vehicle).rotation.x =
    -0.09;
  box(0, 0.69, -0.159, 0.43, 0.31, 0.046, fabric, 0.02, vehicle).rotation.x =
    -0.09;
  box(0, 0.754, -0.24, 0.36, 0.047, 0.018, yellow, 0.006, vehicle);
  for (const side of [-1, 1]) {
    const p = (x, y, z) => [side * x, y, z];
    rod(
      p(0.214, 0.246, -0.182),
      p(0.214, 0.931, -0.232),
      0.016,
      chrome,
      vehicle,
    );
    rod(p(0.214, 0.931, -0.232), p(0.214, 0.941, -0.353), 0.023, navy, vehicle);
    rod(p(0.214, 0.311, -0.152), p(0.214, 0.25, 0.252), 0.022, chrome, vehicle);
    rod(p(0.214, 0.247, 0.231), p(0.214, 0.657, 0.159), 0.017, chrome, vehicle);
    rod(p(0.212, 0.446, -0.196), p(0.212, 0.446, 0.224), 0.015, navy, vehicle);
    rod(p(0.168, 0.425, 0.196), p(0.168, 0.155, 0.335), 0.014, chrome, vehicle);
    rod(
      p(0.214, 0.443, 0.118),
      p(-0.214, 0.268, 0.118),
      0.014,
      chrome,
      vehicle,
    );
    box(...p(0.117, 0.155, 0.339), 0.207, 0.035, 0.131, navy, 0.01, vehicle);
    box(...p(0.222, 0.657, -0.002), 0.065, 0.047, 0.387, navy, 0.019, vehicle);
    const wheel = group("驱动轮", vehicle);
    wheel.position.set(side * 0.27, 0.282, -0.132);
    wheels.push(wheel);
    for (const [x, r, t, c] of [
      [0, 0.26, 0.022, tire],
      [0, 0.234, 0.01, chrome],
      [0.041, 0.208, 0.009, chrome],
    ]) {
      const ring = new T.Mesh(
        new T.TorusGeometry(r, t, 6, 36),
        new T.MeshLambertMaterial({ color: c }),
      );
      ring.position.x = x * side;
      ring.rotation.y = Math.PI / 2;
      wheel.add(ring);
    }
    cyl(0, 0, 0, 0.04, 0.082, yellow, 0.04, wheel).rotation.z = Math.PI / 2;
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6;
      rod(
        [0, 0, 0],
        [0, Math.cos(a) * 0.235, Math.sin(a) * 0.235],
        0.005,
        chrome,
        wheel,
      );
    }
    batch(wheel);
    rod(p(0.215, 0.235, 0.25), p(0.215, 0.077, 0.26), 0.016, chrome, vehicle);
    cyl(
      ...p(0.215, 0.076, 0.26),
      0.076,
      0.042,
      tire,
      0.076,
      vehicle,
    ).rotation.z = Math.PI / 2;
    cyl(
      ...p(0.215, 0.076, 0.26),
      0.042,
      0.047,
      yellow,
      0.042,
      vehicle,
    ).rotation.z = Math.PI / 2;
  }
  batch(vehicle);
  // 静态阴影缓存不跟随移动物体，改用与轮椅同步的贴地软影。
  vehicle.traverse((m) => (m.castShadow = false));
  const contact = new T.Mesh(
    new T.CircleGeometry(1, 32),
    new T.MeshBasicMaterial({
      color: 0x203b3d,
      opacity: 0.18,
      transparent: true,
      depthWrite: false,
    }),
  );
  contact.scale.set(0.33, 0.42, 1);
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.003;
  vehicle.add(contact);

  // 对照试验的圆凳与避障区使用同一圆心和半径。
  cyl(0, 0.427, 0, stoolRadius, 0.086, 0xe45737, stoolRadius, stool);
  cyl(0, 0.364, 0, 0.214, 0.04, 0xc08b5c, 0.214, stool);
  for (const x of [-0.128, 0.128])
    for (const z of [-0.128, 0.128])
      cyl(x, 0.175, z, 0.026, 0.35, 0xa8643c, 0.022, stool);
  batch(stool);

  // 应用提供的批处理几何共用材质，仅释放此模块单独创建的材质。
  const shared = stool.children[0].material;
  function clearMeshes(parent) {
    parent.traverse((m) => {
      if (!m.isMesh) return;
      m.geometry.dispose();
      if (m.material !== shared) m.material.dispose();
    });
    parent.clear();
  }
  function ring(x, z, r, color) {
    const m = new T.Mesh(
      new T.RingGeometry(r - 0.044, r, 48),
      new T.MeshBasicMaterial({ color, side: T.DoubleSide }),
    );
    m.position.set(x, 0.119, z);
    m.rotation.x = -Math.PI / 2;
    route.add(m);
  }
  const footprint = new T.Mesh(
    new T.RingGeometry(0.953, 1, 48),
    new T.MeshBasicMaterial({ color: 0x058d98, side: T.DoubleSide }),
  );
  footprint.rotation.x = -Math.PI / 2;
  footprint.position.y = 0.051;
  vehicle.add(footprint);

  let selected = 0,
    diameter = 2 * chairRadius,
    impeded = false,
    elapsed = 0,
    last,
    playing = false,
    report;
  let play, progress, obstacles, summary, note, buttons, sizes;
  function drawPath(path) {
    clearMeshes(route);
    const [, start, goal, obstacle] = trips[selected];
    ring(...start, 0.35, 0x137fa1);
    ring(...goal, 0.36, 0x039271);
    if (impeded) ring(...obstacle, 0.48, 0xff4428);
    // 受阻时只标出基准路线的最窄点，不显示不可行的行车线。
    if (!path.length && report.tightest)
      ring(...report.tightest, diameter / 2, 0xff4428);
    if (!path.length) return;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i];
      const dx = b[0] - a[0],
        dz = b[1] - a[1];
      const length = Math.hypot(dx, dz);
      const angle = Math.atan2(dx, dz);
      box(
        a[0] + dx / 2,
        0.102,
        a[1] + dz / 2,
        0.126,
        0.011,
        length + 0.016,
        0x007d70,
        0,
        route,
      ).rotation.y = angle;
      for (let d = 0.25; d < length - 0.08; d += 0.42)
        box(
          a[0] + (dx * d) / length,
          0.112,
          a[1] + (dz * d) / length,
          0.056,
          0.006,
          0.17,
          0xddffed,
          0,
          route,
        ).rotation.y = angle;
    }
    if (report.corner) {
      const { x, z, diameter } = report.corner;
      ring(
        x,
        z,
        turnDiameter / 2,
        diameter < turnDiameter ? 0xffa225 : 0x3bb983,
      );
    }
    batch(route);
    route.traverse((m) => (m.castShadow = false));
  }
  function locate() {
    const { stages, duration } = report;
    if (!stages.length) return;
    const s =
      stages.find((s) => s.duration + s.seconds >= elapsed) || stages.at(-1);
    const k = Math.min(1, (elapsed - s.duration) / s.seconds);
    const x = s.x + s.dx * k,
      z = s.z + s.dz * k;
    vehicle.position.set(x, z < 0 && x < 1 ? 0.039 : 0.025, z);
    vehicle.rotation.y = s.angle + s.turn * k;
    // 两个驱动轮按各自的弧长滚动，原地转向时反向旋转。
    for (const wheel of wheels) {
      const arc = (s.heading + s.turn * k) * wheel.position.x;
      wheel.rotation.x = (s.length + s.dist * k - arc) / 0.282;
    }
    progress.value = elapsed / duration;
  }
  function assess() {
    const [, from, to, [x, z]] = trips[selected];
    const avoid = impeded ? [[x, z, stoolRadius]] : [];
    const path = walk.route(from, to, { radius: diameter / 2, avoid, strict: true });
    // 大半径受阻时，用同一路线请求对照不加余量的外接圆。
    const baseline = !path.length && diameter > 2 * chairRadius
      ? walk.route(from, to, { radius: chairRadius, avoid, strict: true })
      : [];
    report = analyze(path.length ? path : baseline, walk, avoid);
    playing = false;
    last = undefined;
    elapsed = 0;
    progress.value = 0;
    stool.visible = impeded;
    stool.position.set(x, 0.03, z);
    vehicle.visible = !!path.length;
    footprint.scale.setScalar(diameter / 2);
    function mark(b, on) {
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", String(on));
    }
    buttons.forEach((b, i) => mark(b, i === selected));
    sizes.forEach((b, i) => mark(b, testDiameters[i] === diameter));
    obstacles.textContent = impeded ? "移开圆凳" : "在门口放置圆凳";
    play.disabled = !path.length;
    play.style.opacity = path.length ? "1" : ".5";
    play.textContent = path.length ? "开始试行" : "无法试行";
    summary.style.color = path.length ? "" : "#c4432f";
    summary.textContent = path.length
      ? report.length.toFixed(1) + " m"
      : "路线受阻";
    if (!path.length) {
      if (baseline.length)
        note.textContent = "按 1.00 m 可通行，基准路线红圈处仅约 " +
          report.gap.toFixed(2) + " m。增大余量后未找到路线。";
      else
        note.textContent = impeded
          ? "红圈标记门口的圆凳。轮椅没有足够净空，请移开圆凳。"
          : "在当前净空条件下，未找到可通行路线。";
    } else {
      const corner = report.corner;
      note.innerHTML =
        "沿线最小净空直径约 " +
        report.gap.toFixed(2) +
        " m。<br>" +
        (!corner
          ? "沿线没有大于 20° 的转角。"
          : "转角 " +
            corner.diameter.toFixed(2) +
            (corner.diameter < turnDiameter
              ? " m，橙圈处回转空间不足。"
              : " m，绿圈处满足回转目标。"));
    }
    drawPath(path);
    if (path.length) locate();
    refresh();
  }
  function mount(container) {
    container.innerHTML =
      '<div class="row"></div><small>检测直径（含预留空间）</small>' +
      '<div class="row" data-sizes></div><b aria-live="polite"></b><p></p>' +
      '<progress style="width:100%;height:7px;accent-color:#146958" aria-label="轮椅试行进度" value="0" max="1"></progress>' +
      '<div class="row"><button class="primary" style="margin:0"></button><button></button></div>' +
      "<small>外接圆 1.00 m，回转目标 1.50 m。按 4 cm 栅格估算，仅作平面模拟。</small>";
    const list = container.querySelector(".row");
    [play, obstacles] = container.querySelectorAll("button");
    summary = container.querySelector("b");
    note = container.querySelector("p");
    progress = container.querySelector("progress");
    buttons = trips.map(([name], i) => {
      const b = document.createElement("button");
      b.textContent = name;
      b.style.cssText = "font-size:12px;padding:9px 5px;flex:1 0 45%";
      b.onclick = () => {
        selected = i;
        impeded = false;
        assess();
      };
      list.append(b);
      return b;
    });
    sizes = testDiameters.map((size) => {
      const b = document.createElement("button");
      b.textContent = size.toFixed(2) + " m";
      b.onclick = () => {
        diameter = size;
        assess();
      };
      container.querySelector("[data-sizes]").append(b);
      return b;
    });
    play.onclick = () => {
      if (elapsed >= report.duration) {
        elapsed = 0;
        summary.textContent = report.length.toFixed(1) + " m";
      }
      playing = !playing;
      last = undefined;
      play.textContent = playing ? "暂停试行" : "继续试行";
      locate();
    };
    obstacles.onclick = () => {
      impeded = !impeded;
      assess();
    };
    assess();
  }
  function tick(t) {
    if (!playing) return;
    elapsed = Math.min(
      report.duration,
      elapsed + Math.min(0.2, t - (last ?? t)),
    );
    last = t;
    locate();
    if (elapsed >= report.duration) {
      play.textContent = "重新试行";
      summary.textContent = "已到达 · " + report.length.toFixed(1) + " m";
      playing = false;
    }
  }
  function dispose() {
    playing = false;
    root.removeFromParent();
    clearMeshes(root);
  }
  return { root, mount, tick, dispose };
}
