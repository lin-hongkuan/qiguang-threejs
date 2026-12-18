// 所有路线均由现场家具生成的占用图求出，SVG 只负责屏幕投影。
export function createRoutes(T, cam, walk) {
  const list = [
    ["备餐上桌", [-4.6, -1.55], [-3.65, 0.58], "餐厨同侧，端菜不用绕过沙发。"],
    [
      "入户就寝",
      [0, 3.65],
      [2.72, -1.58],
      "从玄关沿沙发北侧进入主卧，绕开观影区。",
    ],
    ["进入次卧", [0, 3.65], [-7, -1.6], "穿过书房进入次卧，适合留宿的亲友。"],
    ["前往露台", [0, 3.65], [3.38, 3.7], "查看从玄关走到露台推拉门的路径。"],
    [
      "夜间如厕",
      [2.76, -1.52],
      [-0.45, -1.5],
      "比较床边到卫生间的夜间通行距离。",
    ],
    [
      "南翼探访",
      [0, 3.65],
      [-8.45, 5.45],
      "从玄关经餐厅、家庭厅抵达长辈床侧。",
    ],
    [
      "家庭团聚",
      [2.72, 0.58],
      [-3.2, 6.1],
      "客厅与家庭厅之间留出不穿卧室的公共动线。",
    ],
    [
      "西翼晨练",
      [0, 3.65],
      [-11.31, -0.89],
      "从玄关出发，穿过书房和画室，进入健身房。",
    ],
    [
      "创作小径",
      [-6.94, 1.24],
      [-11.08, 2.46],
      "离开书房，经西侧通道抵达画室。",
    ],
  ];
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.id = "route";
  svg.setAttribute("aria-hidden", "true");
  document.body.insertBefore(svg, document.querySelector("#tags"));

  // 里程在三维折线上计算。滑动、暂停或旋转镜头都不会改变实际行走速度。
  const speed = 1.2;
  const vp = new T.Matrix4(), previous = new T.Matrix4();
  let points = [], lengths = [], distance = 0, total = 0, running = false,
    lastTime, lastWidth, lastHeight, controls, markers;

  function hide() {
    running = false;
    points = [];
    controls = markers = null;
    svg.style.display = "none";
    svg.replaceChildren();
  }

  function select(index) {
    const [, from, to, tip] = list[index];
    const path = walk.route(from, to, { strict: true });
    points = path.map(([x, z]) => new T.Vector3(x, 0.18, z));
    lengths = [0];
    for (let i = 1; i < points.length; i++)
      lengths.push(lengths[i - 1] + points[i].distanceTo(points[i - 1]));
    total = lengths.at(-1);
    running = false;
    distance = 0;
    document.querySelector("#routeLength").textContent = total
      ? total.toFixed(1) + " m"
      : "路线受阻";
    document.querySelector("#routeTip").textContent = total
      ? tip
      : "起点、终点或必要通道被占用，无法通行。";
    document
      .querySelectorAll("#choices button")
      .forEach((b, i) => {
        b.classList.toggle("on", i === index);
        b.setAttribute("aria-pressed", String(i === index));
      });
    controls.panel.hidden = !total;
    svg.style.display = total ? "block" : "none";
    svg.replaceChildren();
    if (!total) return;
    svg.innerHTML = `
      <g fill="none" stroke-linejoin="round" stroke-linecap="round">
        <path stroke="#ffffffeb" stroke-width="10"/>
        <path stroke="#077662" stroke-width="6"/>
        <path stroke="#aeffe6" stroke-width="2" stroke-dasharray="5 10"/>
        <path stroke="#eba13e" stroke-width="5"/>
      </g>
      ${["起", "终"].map((label, i) =>
        '<g><circle r="12" stroke="white" stroke-width="2" fill="' +
        (i ? "#a1491e" : "#086450") +
        '"/><text y="4" fill="white" text-anchor="middle" font-size="12">' +
        label + "</text></g>").join("")}
      <g><circle r="9" fill="#79451e"/><circle r="7" stroke="white" stroke-width="3" fill="#f9aa35"/></g>`;
    markers = [...svg.children];
    controls.seek.max = total;
    lastWidth = 0;
    updatePlay();
    draw();
  }

  function updatePlay() {
    controls.play.textContent = running ? "暂停行走" :
      distance >= total ? "已到达 · 重新行走" : distance ? "继续行走" : "开始行走";
    lastTime = performance.now();
  }

  const clip = new T.Vector4(), cursor = new T.Vector3();
  function project(p) {
    clip.set(p.x, p.y, p.z, 1).applyMatrix4(vp);
    // 只保留近远裁剪面间的点。镜头穿过路线时，不能让相机背后的点投影到屏幕另一侧。
    if (clip.w <= Math.abs(clip.z)) return null;
    return ((1 + clip.x / clip.w) * innerWidth / 2).toFixed(1) + " " +
      ((1 - clip.y / clip.w) * innerHeight / 2).toFixed(1);
  }
  function place(marker, point) {
    marker.style.display = point ? "" : "none";
    if (point) marker.setAttribute("transform", "translate(" + point + ")");
  }
  function line(vertices) {
    let path = "", connected = false;
    for (const p of vertices) {
      if (p) path += (connected ? "L" : "M") + p;
      connected = !!p;
    }
    return path;
  }

  let projected = [], lastDistance;
  function draw() {
    if (!total || !points.length) return;
    if (running) {
      const now = performance.now();
      distance = Math.min(total, distance + speed * Math.min((now - lastTime) / 1000, 0.25));
      lastTime = now;
      if (distance >= total) {
        running = false;
        updatePlay();
      }
    }
    vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const [lines, start, end, player] = markers;
    if (!previous.equals(vp) || lastWidth !== innerWidth || lastHeight !== innerHeight) {
      previous.copy(vp);
      lastWidth = innerWidth;
      lastHeight = innerHeight;
      projected = points.map(project);
      const d = line(projected);
      for (let i = 0; i < 3; i++) lines.children[i].setAttribute("d", d);
      place(start, projected[0]);
      place(end, projected.at(-1));
    } else if (lastDistance === distance) return;
    lastDistance = distance;
    let i = 1;
    while (lengths[i] < distance) i++;
    const fraction = (distance - lengths[i - 1]) / (lengths[i] - lengths[i - 1]);
    cursor.lerpVectors(points[i - 1], points[i], fraction);
    const xy = project(cursor);
    lines.lastElementChild.setAttribute("d", line([...projected.slice(0, i), xy]));
    place(player, distance > 0 && distance < total ? xy : null);
    controls.seek.value = distance;
    const text = "已走 " + distance.toFixed(1) + " m";
    if (controls.reading.textContent !== text) controls.reading.textContent = text;
  }

  function mount() {
    const c = document.querySelector("#choices");
    c.style.gridTemplateColumns = "repeat(3, 1fr)";
    list.forEach(([name], i) => {
      const b = document.createElement("button");
      b.textContent = name;
      b.style.cssText = "font-size:13px;padding:9px 3px;grid-column:auto";
      b.onclick = () => select(i);
      c.append(b);
    });
    const panel = document.createElement("div");
    panel.style.marginBottom = "12px";
    panel.innerHTML = `<small style="display:flex;justify-content:space-between">
      <span></span><span>步速 ${speed} m/s</span></small>
      <input type="range" min="0" step="any" aria-label="行走距离（米）">
      <button type="button" class="primary"></button>`;
    document.querySelector("#routeTip").after(panel);
    controls = {
      panel,
      play: panel.querySelector("button"),
      seek: panel.querySelector("input"),
      reading: panel.querySelector("span"),
    };
    controls.play.onclick = () => {
      if (distance >= total) distance = 0;
      running = !running;
      updatePlay();
      draw();
    };
    controls.seek.oninput = () => {
      running = false;
      // 浏览器会对 range 的浮点值作十进制舍入，拖至最右侧时钳制到精确终点。
      const target = controls.seek.valueAsNumber;
      distance = target >= total - 1e-8 ? total : target;
      updatePlay();
      draw();
    };
    select(0);
  }
  return { mount, draw, hide };
}
