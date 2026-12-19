import { stair } from "./villa-stairs.js";

// 累计里程与游标插值始终使用未拆层的三维折线。定位时一并返回当前线段的终点索引。
export function measureRoute(T, path) {
  const points = path.map(p => new T.Vector3(...p))
    .filter((p, i, all) => !i || !p.equals(all[i - 1]));
  const lengths = [0];
  for (let i = 1; i < points.length; i++)
    lengths.push(lengths[i - 1] + points[i].distanceTo(points[i - 1]));
  const total = lengths.at(-1);
  function locate(distance, cursor) {
    if (!total) return null;
    const d = Math.max(0, Math.min(total, distance));
    let i = 1;
    while (lengths[i] < d) i++;
    const t = (d - lengths[i - 1]) / (lengths[i] - lengths[i - 1]);
    cursor.lerpVectors(points[i - 1], points[i], t);
    return i;
  }
  return { points, total, locate };
}

// 仅投影时按真实高度分摊拆层位移。上下行共享这条映射，梯口与楼层保持相接。
export function displayPoint(p, shift, target) {
  const t = (p.y - stair.first) / (stair.second - stair.first);
  target.copy(p).addScaledVector(shift, t);
  target.y += 0.18 - stair.first;
  return target;
}

export function createRoutes(T, cam, walk, { showLevel, shift }) {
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
    [
      "上楼品茶", [0, 3.65], [2.85, -0.56, 2],
      "从一层玄关上楼，经二层书廊前往茶室。", ["1F 玄关", "2F 茶室"],
    ],
    [
      "观影下楼", [-7.03, -0.74, 2], [2.72, 0.58],
      "从二层影音室走到楼梯口，下楼抵达一层客厅。", ["2F 影音室", "1F 客厅"],
    ],
    [
      "琴厅观景", [2.09, 1.56, 2], [1.5, 4.95, 2],
      "从二层起居琴厅穿过推拉门，走到南侧阳台。", ["2F 琴厅", "2F 阳台"],
    ],
  ];
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.id = "route";
  svg.setAttribute("aria-hidden", "true");
  document.body.insertBefore(svg, document.querySelector("#tags"));

  // 里程在三维折线上计算。滑动、暂停或旋转镜头都不会改变实际行走速度。
  const speed = 1.2;
  const vp = new T.Matrix4(), previous = new T.Matrix4();
  const lastShift = new T.Vector3();
  let route, distance = 0, running = false, direction,
    lastTime, lastWidth, lastHeight, controls, markers;

  function hide() {
    running = false;
    if (controls) {
      controls.events.abort();
      controls.panel.remove();
      controls.choices.replaceChildren();
    }
    route = controls = markers = null;
    projected = [];
    svg.style.display = "none";
    svg.replaceChildren();
  }

  function select(index, initial = false) {
    const [, from, to, tip, labels] = list[index];
    const startFloor = from[2] ?? 1, endFloor = to[2] ?? 1;
    direction = startFloor === endFloor ? "" : endFloor === 2 ? "上楼" : "下楼";
    route = measureRoute(T, walk.route3D(from, to, { strict: true }));
    const { total } = route;
    running = false;
    distance = 0;
    document.querySelector("#routeLength").textContent = total
      ? total.toFixed(1) + " m"
      : "路线受阻";
    document.querySelector("#routeTip").textContent = total
      ? tip
      : "起点、终点或必要通道被占用，无法通行。";
    controls.choices.querySelectorAll("button").forEach((b, i) => {
      b.classList.toggle("on", i === index);
      b.setAttribute("aria-pressed", String(i === index));
    });
    controls.panel.hidden = !total;
    svg.style.display = total ? "block" : "none";
    svg.replaceChildren();
    showLevel(direction ? "split" : startFloor === 2 ? "upper" : "lower");
    // 窄屏面板只容得下部分内容。首次让选中项露出，切换后直接显示可操作的进度条。
    if (innerWidth <= 760) {
      const target = initial ? controls.choices.children[index] :
        total ? controls.play : document.querySelector("#routeTip");
      target.scrollIntoView({ block: "nearest" });
    }
    if (!total) return;
    svg.innerHTML = `
      <g fill="none" stroke-linejoin="round" stroke-linecap="round">
        <path stroke="#ffffffeb" stroke-width="10"/>
        <path stroke="#077662" stroke-width="6"/>
        <path stroke="#aeffe6" stroke-width="2" stroke-dasharray="5 10"/>
        <path stroke="#eba13e" stroke-width="5"/>
      </g>
      ${["起", "终"].map((label, i) => {
        const color = i ? "#a1491e" : "#086450";
        return `<g fill="${color}" font-size="12" font-weight="600">
          ${labels ? `<rect x="0" y="-11" width="${47 + 12 * (labels[i].length - 3)}" height="22" rx="11" fill="white"/>
          <text x="17" y="4">${labels[i]}</text>` : ""}
          <circle r="12" stroke="white" stroke-width="2"/>
          <text y="4" fill="white" text-anchor="middle">${label}</text></g>`;
      }).join("")}
      <g><circle r="9" fill="#79451e"/><circle r="7" stroke="white" stroke-width="3" fill="#f9aa35"/></g>
      ${direction ? `<g><path d="M-10 0H-4" stroke="white" stroke-width="2"/>
        <rect x="-59" y="-11" width="50" height="22" rx="11" fill="#164b41" stroke="white" stroke-width="1.5"/>
        <text x="-34" y="4" text-anchor="middle" font-size="12" fill="white">${endFloor === 2 ? "↑" : "↓"} ${direction}</text></g>` : ""}`;
    markers = [...svg.children];
    controls.seek.max = total;
    lastWidth = 0;
    updatePlay();
    draw();
  }

  function updatePlay() {
    controls.play.textContent = running ? "暂停行走" :
      distance >= route.total ? "已到达 · 重新行走" : distance ? "继续行走" : "开始行走";
    lastTime = performance.now();
  }

  const clip = new T.Vector4(), cursor = new T.Vector3(), displayed = new T.Vector3();
  const stairMiddle = new T.Vector3((stair.top + stair.bottom) / 2,
    (stair.first + stair.second) / 2, stair.center);
  function project(p) {
    const q = displayPoint(p, shift, displayed);
    clip.set(q.x, q.y, q.z, 1).applyMatrix4(vp);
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
    if (!route?.total) return;
    const { total, points } = route;
    if (running) {
      const now = performance.now();
      distance = Math.min(total, distance + speed * (now - lastTime) / 1000);
      lastTime = now;
      if (distance >= total) {
        running = false;
        updatePlay();
      }
    }
    vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const [lines, start, end, player, stairs] = markers;
    if (!previous.equals(vp) || !lastShift.equals(shift) ||
        lastWidth !== innerWidth || lastHeight !== innerHeight) {
      previous.copy(vp);
      lastShift.copy(shift);
      lastWidth = innerWidth;
      lastHeight = innerHeight;
      projected = points.map(project);
      const d = line(projected);
      for (let i = 0; i < 3; i++) lines.children[i].setAttribute("d", d);
      place(start, projected[0]);
      place(end, projected.at(-1));
      if (stairs) place(stairs, project(stairMiddle));
    } else if (lastDistance === distance) return;
    lastDistance = distance;
    const i = route.locate(distance, cursor);
    const xy = project(cursor);
    lines.lastElementChild.setAttribute("d", line([...projected.slice(0, i), xy]));
    place(player, distance > 0 && distance < total ? xy : null);
    controls.seek.value = distance;
    const level = cursor.y <= stair.first ? "1F" : cursor.y >= stair.second ? "2F" : direction;
    const text = "已走 " + distance.toFixed(1) + " m · " + level;
    if (controls.reading.textContent !== text) {
      controls.reading.textContent = text;
      controls.seek.setAttribute("aria-valuetext", text);
    }
  }

  function mount() {
    hide();
    const events = new AbortController();
    const { signal } = events;
    const c = document.querySelector("#choices");
    c.style.gridTemplateColumns = "repeat(3, 1fr)";
    list.forEach(([name], i) => {
      const b = document.createElement("button");
      b.textContent = name;
      b.style.cssText = "font-size:13px;padding:9px 3px;grid-column:auto";
      b.addEventListener("click", () => select(i), { signal });
      c.append(b);
    });
    const panel = document.createElement("div");
    panel.style.marginBottom = "12px";
    panel.innerHTML = `<small style="display:flex;justify-content:space-between">
      <span></span><span>步速 ${speed} m/s</span></small>
      <input type="range" min="0" step="any" style="margin:0;height:32px;touch-action:pan-y" aria-label="行走距离（米）">
      <button type="button" class="primary"></button>`;
    document.querySelector("#routeTip").after(panel);
    controls = {
      panel, events, choices: c,
      play: panel.querySelector("button"),
      seek: panel.querySelector("input"),
      reading: panel.querySelector("span"),
    };
    controls.play.addEventListener("click", () => {
      if (!route.total) return;
      if (running) {
        draw();
        running = false;
      } else {
        if (distance >= route.total) distance = 0;
        running = true;
      }
      updatePlay();
      draw();
    }, { signal });
    controls.seek.addEventListener("input", () => {
      const { total } = route;
      if (!total) return;
      running = false;
      // 浏览器会对 range 的浮点值作十进制舍入，拖至最右侧时钳制到精确终点。
      const target = controls.seek.valueAsNumber;
      distance = target >= total - 1e-8 ? total : target;
      updatePlay();
      draw();
    }, { signal });
    select(9, true);
  }
  return { mount, draw, hide };
}
