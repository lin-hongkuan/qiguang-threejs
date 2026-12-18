// 以紧凑型轮椅的外接圆近似平面扫掠范围。1.50 m 为演示回转目标。
const radius = 0.5;
const turnDiameter = 1.5;
const trips = [
  ["长辈房 → 卫浴", [-8.1, 5.1], [-0.45, -1.5], [-0.61, 0]],
  ["客厅 → 卫浴", [0.33, 1.13], [-0.45, -1.5], [-0.61, 0]],
  ["主卧 → 客厅", [2.57, -1.26], [0.33, 1.13], [2.65, 0]],
  ["长辈房 → 家庭厅", [-8.1, 5.1], [-3.2, 5.1], [-6, 5.1]],
];

// 原地转向与直线行驶分段执行，避免在急弯直接插值穿过障碍物。
function analyze(path, walk) {
  let length = 0,
    duration = 0,
    gap = Infinity,
    angle,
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
        const diameter = 2 * walk.clearance(x, z);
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
          turn,
          dist: 0,
          length,
          duration,
          seconds,
        });
        duration += seconds;
      }
    }
    angle = target;
    const steps = Math.ceil(dist / 0.02);
    for (let j = 0; j <= steps; j++)
      gap = Math.min(
        gap,
        2 * walk.clearance(x + (dx * j) / steps, z + (dz * j) / steps),
      );
    const seconds = dist / 1.1;
    stages.push({
      x,
      z,
      dx,
      dz,
      angle,
      turn: 0,
      dist,
      length,
      duration,
      seconds,
    });
    duration += seconds;
    length += dist;
  }
  return { stages, length, duration, gap, corner };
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
  cyl(0, 0.427, 0, 0.24, 0.086, 0xe45737, 0.24, stool);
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
  let selected = 0,
    impeded = false,
    elapsed = 0,
    last,
    playing = false,
    report;
  let play, progress, obstacles, summary, note, buttons;
  function drawPath(path) {
    clearMeshes(route);
    const [, start, goal, obstacle] = trips[selected];
    ring(...start, 0.35, 0x137fa1);
    ring(...goal, 0.36, 0x039271);
    if (impeded) ring(...obstacle, 0.48, 0xff4428);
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
    for (const wheel of wheels)
      wheel.rotation.x = (s.length + s.dist * k) / 0.282;
    progress.value = elapsed / duration;
  }
  function assess() {
    const [, from, to, [x, z]] = trips[selected];
    const avoid = impeded ? [[x, z, 0.24]] : [];
    const path = walk.route(from, to, { radius, avoid, strict: true });
    report = analyze(path, walk);
    playing = false;
    last = undefined;
    elapsed = 0;
    progress.value = 0;
    stool.visible = impeded;
    stool.position.set(x, 0.03, z);
    vehicle.visible = !!path.length;
    buttons.forEach((b, i) => b.classList.toggle("on", i === selected));
    obstacles.textContent = impeded ? "移开圆凳，重新检测" : "在门口放置圆凳";
    play.disabled = !path.length;
    play.style.opacity = path.length ? "1" : ".5";
    play.textContent = path.length ? "开始试行" : "无法试行";
    summary.style.color = path.length ? "" : "#c4432f";
    summary.textContent = path.length
      ? report.length.toFixed(1) + " m"
      : "路线受阻";
    if (!path.length) {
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
          : "最紧转角净空约 " +
            corner.diameter.toFixed(2) +
            " m，" +
            (corner.diameter < turnDiameter
              ? "橙圈处无法原地完成目标回转。"
              : "绿圈处满足目标回转空间。"));
    }
    drawPath(path);
    locate();
    refresh();
  }
  function mount(container) {
    container.innerHTML =
      '<div class="row"></div><b aria-live="polite"></b><p></p>' +
      '<progress style="width:100%;height:7px;accent-color:#146958" aria-label="轮椅试行进度" value="0" max="1"></progress>' +
      '<button class="primary"></button><button style="width:100%;margin:7px 0 12px"></button>' +
      "<small>4 cm 栅格 · 轮椅外接圆直径 1.00 m，转角回转目标 1.50 m。仅作平面模拟。</small>";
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
    play.onclick = () => {
      if (elapsed >= report.duration) elapsed = 0;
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
      play.textContent = "已到达 · 重新试行";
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
