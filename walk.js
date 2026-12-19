// 室内漫游。投影静态三角形的外包矩形，生成每格 4 cm 的平面占用图。
// 碰撞和导览共用同一张图，家具调整位置后无需手工同步碰撞盒。
import { stair } from "./villa-stairs.js";

const west = -14, north = -4, width = 20, depth = 13, scale = 25;
const w = width * scale, h = depth * scale;
const px = (x) => Math.floor((x - west) * scale);
const py = (z) => Math.floor((z - north) * scale);
const levels = [0, stair.first, stair.second], eye = 1.57 - levels[1];
const { bottom, top, center, count } = stair, halfWidth = stair.depth / 2;
const landing = [null, [bottom + 0.4, center], [top - 0.55, center]];
const progress = x => Math.max(0, Math.min(1, (bottom - x) / (bottom - top)));
const elevation = t => levels[1] + (levels[2] - levels[1]) * t;
// 两端各延伸 30 cm，衔接占用图中为行人半径预留的空隙。两侧留出扶手宽度。
const inLane = (x, z) => x >= top - 0.3 && x <= bottom + 0.3 &&
  Math.abs(z - center) <= halfWidth - 0.295;
const stairFloor = x => progress(x) < 0.5 ? 1 : 2;
const onStairs = (x, z, floor) => inLane(x, z) && stairFloor(x) === floor;

export function makePlan(T, scene, bitmap = document.createElement("canvas"), floor = 1) {
  const upper = floor === 2;
  const inside = (x, z) =>
    x > (upper ? -10 : west) && x < west + width && z > north &&
    (z < 4 || (upper ? x >= 0 && z < 5.8 : x >= -10 && x < -2 && z < 9));
  const offset = levels[floor] - levels[1];
  const raw = new Uint8Array(w * h);
  const abc = Array.from({ length: 3 }, () => new T.Vector3());
  function project({ index, attributes: { position } }, matrix) {
    const size = index ? index.count : position.count;
    for (let i = 0; i < size; i += 3) {
      for (let j = 0; j < 3; j++)
        abc[j]
          .fromBufferAttribute(position, index ? index.getX(i + j) : i + j)
          .applyMatrix4(matrix);
      const [a, b, c] = abc;
      if (Math.max(a.y, b.y, c.y) < offset + 0.17 ||
          Math.min(a.y, b.y, c.y) > offset + 1.75)
        continue;
      const x0 = Math.max(0, px(Math.min(a.x, b.x, c.x))),
        x1 = Math.min(w - 1, px(Math.max(a.x, b.x, c.x)));
      const y0 = Math.max(0, py(Math.min(a.z, b.z, c.z))),
        y1 = Math.min(h - 1, py(Math.max(a.z, b.z, c.z)));
      if (x0 > x1) continue;
      for (let y = y0; y <= y1; y++) raw.fill(1, w * y + x0, w * y + x1 + 1);
    }
  }
  const instance = new T.Matrix4();
  scene.updateMatrixWorld(true);
  for (const group of scene.children) {
    if (/^(住户|居民)/.test(group.name)) {
      // 客厅住户固定站立，按足迹占位，手势和网格细节不影响路径。书廊行人持续移动。
      const { x, y, z } = group.position;
      if (!upper && y < 1) {
        const radius = 0.22;
        for (let v = Math.max(0, py(z - radius)); v <= Math.min(h - 1, py(z + radius)); v++)
          for (let u = Math.max(0, px(x - radius)); u <= Math.min(w - 1, px(x + radius)); u++)
            if (Math.hypot((u + 0.5) / scale + west - x, (v + 0.5) / scale + north - z) <= radius)
              raw[v * w + u] = 1;
      }
      continue;
    }
    if (
      !group.isGroup ||
      /^(庭院|屋顶|定位|温度|新风|电能|露台|热图|路径|演练|楼梯 · )/.test(group.name) ||
      (!upper && group.name.startsWith("二层 · "))
    )
      continue;
    group.traverse((mesh) => {
      if (!mesh.isMesh || !mesh.geometry.attributes.position) return;
      if (!mesh.isInstancedMesh) return project(mesh.geometry, mesh.matrixWorld);
      // 钢琴键等共享网格需要逐实例变换，不能在局部原点投影一个虚假的障碍物。
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, instance);
        project(mesh.geometry, instance.premultiply(mesh.matrixWorld));
      }
    });
  }
  bitmap.width = w;
  bitmap.height = h;
  const ctx = bitmap.getContext("2d");
  ctx.fillStyle = "#f4f7f2";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#859e94";
  // 平面路径不能穿越楼梯井。跨层路径由两段平面路径和中间的梯段组成。
  for (let y = py(center - halfWidth); y <= py(center + halfWidth); y++)
    raw.fill(1, y * w + px(top), y * w + px(bottom) + 1);
  const wingStart = px(upper ? 0 : -10), wingEnd = px(upper ? 6 : -2), cutY = py(4);
  const left = upper ? px(-10) : 0, end = upper ? py(5.8) : h;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (x < left || y >= end || (y >= cutY && (x < wingStart || x >= wingEnd))) {
        raw[i] = 1;
        continue;
      }
      if (x === left || x === w - 1 || y === 0 || y === end - 1) raw[i] = 1;
      if (raw[i]) ctx.fillRect(x, y, 1, 1);
    }
  ctx.clearRect(0, cutY, wingStart, h - cutY);
  ctx.clearRect(wingEnd, cutY, w - wingEnd, h - cutY);
  ctx.clearRect(0, 0, left, h);
  ctx.clearRect(0, end, w, h - end);

  // 每行双向扫描到障碍的横向距离，再跨行取欧氏距离的最小值。
  // 只存 1 m 范围内的净空，用于不同半径的通行、转弯和临时绕障。
  const horizontal = new Uint16Array(w * h);
  const distance = new Float32Array(w * h);
  for (let row = 0; row < w * h; row += w) {
    let steps = 0;
    for (let i = row; i < row + w; i++)
      horizontal[i] = steps = raw[i] ? 0 : steps + 1;
    steps = 0;
    for (let i = row + w - 1; i >= row; i--) {
      steps = raw[i] ? 0 : steps + 1;
      horizontal[i] = Math.min(horizontal[i], steps);
    }
  }
  for (let i = 0; i < distance.length; i++) {
    let best = Math.min(scale, horizontal[i]) ** 2;
    // 首末行本身都是障碍，搜索半径会在数组边界前收敛。
    for (let dy = 1; dy * dy < best; dy++) {
      const dx = Math.min(horizontal[i - dy * w], horizontal[i + dy * w]);
      best = Math.min(best, dx * dx + dy * dy);
    }
    distance[i] = Math.sqrt(best) / scale;
  }

  const clearance = (x, z) => (inside(x, z) ? distance[w * py(z) + px(x)] : 0);
  const walkRadius = 0.2,
    epsilon = 1e-5;
  const clear = (x, z) => clearance(x, z) > walkRadius + epsilon;
  const world = (i) => [
    ((i % w) + 0.5) / scale + west,
    (Math.floor(i / w) + 0.5) / scale + north,
  ];
  function closest(x, z) {
    if (clear(x, z)) return [x, z];
    let d = Infinity,
      result = null;
    for (let i = 0; i < distance.length; i++)
      if (distance[i] > walkRadius + epsilon) {
        const [a, b] = world(i),
          dist = (x - a) ** 2 + (z - b) ** 2;
        if (dist < d) {
          d = dist;
          result = [a, b];
        }
      }
    return result;
  }
  // 八邻域 Dijkstra。斜向边必须同时满足相邻两格净空，禁止切墙角。
  function route(
    a,
    b,
    { avoid = [], radius = walkRadius, strict = false } = {},
  ) {
    if (!Number.isFinite(radius) || radius < 0 || radius >= 1) return [];
    // 静态家具上可选最近步行落点，动态危险区内绝不挪动起终点。
    const start = strict ? a : closest(...a),
      stop = strict ? b : closest(...b);
    if (!start || !stop || !inside(...start) || !inside(...stop)) return [];
    const occupied = new Uint8Array(w * h);
    for (let i = 0; i < distance.length; i++)
      occupied[i] = distance[i] <= radius + epsilon;
    for (const [x, z, r] of avoid) {
      const limit = r + radius;
      if (
        [a, b, start, stop].some(([u, v]) => Math.hypot(x - u, z - v) <= limit)
      )
        return [];
      // 加半个格子的对角线，覆盖所有与风险圆相交的栅格。
      const extent = limit + Math.SQRT1_2 / scale;
      for (
        let v = Math.max(0, py(z - extent));
        v <= Math.min(h - 1, py(z + extent));
        v++
      )
        for (
          let u = Math.max(0, px(x - extent));
          u <= Math.min(w - 1, px(x + extent));
          u++
        ) {
          const i = v * w + u;
          const [cx, cz] = world(i);
          if ((cx - x) ** 2 + (cz - z) ** 2 <= extent ** 2) occupied[i] = 1;
        }
    }
    const clear = (x, z) => inside(x, z) && !occupied[w * py(z) + px(x)];
    if (!clear(...start) || !clear(...stop)) return [];
    const cell = ([x, z]) => py(z) * w + px(x);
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
    // 逐格检查折线简化后的直线段，沿边界交点前进，避免定距采样漏掉短暂经过的障碍格。
    function visible([x, z], [u, v]) {
      let col = px(x), row = py(z);
      const lastCol = px(u), lastRow = py(v);
      const sx = Math.sign(u - x), sy = Math.sign(v - z);
      const dx = Math.abs(u - x), dy = Math.abs(v - z);
      while (col !== lastCol || row !== lastRow) {
        // 两个交点重合时，斜行仍需两侧均为空。
        const tx = col === lastCol ? Infinity :
          Math.abs((col + (sx > 0)) / scale + west - x) / dx;
        const ty = row === lastRow ? Infinity :
          Math.abs((row + (sy > 0)) / scale + north - z) / dy;
        const nextCol = tx <= ty + 1e-10 ? col + sx : col;
        const nextRow = ty <= tx + 1e-10 ? row + sy : row;
        if (occupied[row * w + nextCol] || occupied[nextRow * w + col] ||
            occupied[nextRow * w + nextCol]) return false;
        col = nextCol;
        row = nextRow;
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
  return { bitmap, px, py, clear, closest, route, clearance, inside };
}

// 单层坐标保持 [x,z]。跨层端点附加楼层号 [x,z,floor]，返回世界坐标 [x,y,z]。
export function createNavigation(T, scene, canvas) {
  // 在拆层展示和人物动画启动前记录原始户型，避免首次漫游时把错层偏移写入碰撞图。
  const plans = [null, makePlan(T, scene, canvas?.()), makePlan(T, scene, canvas?.(), 2)];
  const plan = (floor = 1) => plans[floor];
  const route = (a, b, options) => plan(options?.floor).route(a, b, options);
  const clearance = (x, z, floor) => plan(floor).clearance(x, z);
  function route3D([ax, az, from = 1], [bx, bz, to = 1], options = {}) {
    if (![from, to].every(n => n === 1 || n === 2)) return [];
    const flat = (a, b, floor) => plan(floor).route(a, b, options)
      .filter(([x, z], i, p) => !i || Math.hypot(x - p[i - 1][0], z - p[i - 1][1]) > 1e-6)
      .map(([x, z]) => [x, levels[floor], z]);
    if (from === to) return flat([ax, az], [bx, bz], from);
    // 楼梯口是固定连接点；一端被堵时不能挪到邻近房间再接一条穿墙线。
    const { radius = 0.2, avoid = [] } = options;
    if (radius > halfWidth - 0.095 || [1, 2].some(n =>
      clearance(...landing[n], n) <= Math.max(0.2, radius) + 1e-5)) return [];
    if (avoid.some(([x, z, r]) =>
      Math.hypot(x - Math.max(landing[2][0], Math.min(landing[1][0], x)), z - center)
        <= r + radius)) return [];
    const start = flat([ax, az], landing[from], from);
    const finish = flat(landing[to], [bx, bz], to);
    if (!start.length || !finish.length) return [];
    for (let i = 0; i <= count; i++) {
      const t = (from === 1 ? i : count - i) / count;
      start.push([bottom + (top - bottom) * t, elevation(t), center]);
    }
    return start.concat(finish);
  }
  function move(p, floor, dx, dz) {
    // 按小步长逐轴推进，允许沿墙滑动。只有梯道内部允许连续改变楼层。
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.025));
    for (let i = 0; i < steps; i++) {
      const x = p.x + dx / steps, z = p.z + dz / steps;
      const side = plan(floor);
      if (onStairs(x, p.z, floor) || (onStairs(p.x, p.z, floor) && inLane(x, p.z))) {
        p.x = x;
        floor = stairFloor(x);
      } else if (side.clear(x, p.z)) p.x = x;
      else if (side.clear(p.x, z) && side.clear(x, z)) {
        // 在拐角先沿 z 轴能通过时，避免每步先试 x 轴导致偏离可行路线。
        p.z = z;
        p.x = x;
      }
      if (onStairs(p.x, z, floor) || plan(floor).clear(p.x, z))
        p.z = z;
    }
    p.y = eye + (onStairs(p.x, p.z, floor) ? elevation(progress(p.x)) : levels[floor]);
    return floor;
  }
  return { plan, route, clearance, route3D, move };
}

export function createWalk({ T, cam, orbit, scene, canvas, zoneData = [], onFloor = () => {} }) {
  const { plan, route, clearance, route3D, move } = createNavigation(T, scene);
  const stops = [
    ["客厅", 2.72, 0.58, 5.3, 2.25, -0.27],
    ["餐厅", -1.24, 1.35, -3.65, 2.1, -0.34],
    ["厨房", -2.58, -1.28, -5.16, -2.8, -0.28],
    ["卫浴", 0.49, -0.76, -1.26, -2.2, -0.29],
    ["主卧", 2.15, -0.65, 4.9, -2.37, -0.25],
    ["次卧", -7.12, -0.72, -8.8, -2.95, -0.29],
    ["书房", -6.94, 1.24, -9.45, 2.5, -0.22],
    ["长辈房", -6.68, 5.04, -9.12, 6.84, -0.3],
    ["家庭厅", -2.92, 4.65, -4.44, 7.33, -0.25],
    ["健身房", -11.31, -0.89, -13.1, -2.48, -0.31],
    ["画室", -11.08, 2.46, -13.11, 1.6, -0.22],
    ["影音室", -7.03, -0.74, -9.74, -2.08, -0.17],
    ["水疗卫浴", -3.49, -0.53, -3.77, -3.18, -0.34],
    ["客卧", -1.08, -0.68, 0.56, -2.97, -0.34],
    ["茶室", 2.85, -0.56, 4.31, -2.55, -0.37],
    ["楼梯书廊", -5.35, 1.43, -3.12, 3.62, -0.25],
    ["起居琴厅", 2.09, 1.56, 4.32, 2.79, -0.32],
    ["阳台", 1.5, 4.95, 3.7, 5.95, -0.17],
    ["一层楼梯口", ...landing[1], top, center, 0.07],
    ["二层楼梯口", ...landing[2], bottom, center, -0.62],
  ];
  const shortcuts = "1234567890-";
  const stopFloor = i => i < 11 || i === 18 ? 1 : 2;
  const options = n => stops.map(([name], i) =>
    stopFloor(i) === n ? '<option value="' + i + '">' +
      (shortcuts[i] ? shortcuts[i] + "　" : "") + name + "</option>" : "").join("");
  const ui = document.createElement("div");
  ui.id = "walk-ui";
  ui.innerHTML = `<style>
  #walk-ui{display:none}
  .walking #walk-ui{display:block}
  #locator,#pad{position:fixed;bottom:16px;z-index:3;box-shadow:0 5px 20px #0d2f2524;background:#fffffff2;border-radius:14px}
  #locator{left:3%;width:190px;padding:9px}
  #locator .floors{display:flex;gap:3px}
  #locator button{font-size:12px;font-weight:600;padding:6px 7px;flex:1;border-radius:8px;background:#e8f1ec}
  #locator button[aria-pressed=true]{background:#126551;color:white}
  #locator #walk-stairs{background:#f9ebd3;color:#88511a;flex:2}
  #locator canvas{cursor:crosshair;width:100%;height:auto;border-radius:5px}
  #locator select{color:#194b42;background:#fff0;border:0;width:100%;font-family:inherit;font-weight:600;font-size:13px;cursor:pointer;padding:6px 0}
  #locator small{display:block;color:#4d6963;font-size:11px;text-align:center;margin-top:5px}
  #pad{display:none;left:calc(3% + 200px);grid-template-columns:repeat(3,36px);gap:3px;padding:5px}
  #pad button{touch-action:none;height:36px;padding:0;background:#e4f0e9;color:#195346;border-radius:9px;font-size:18px}
  #pad button:active{background:#196955;color:white}
  #pad button:first-child{grid-column:2}
  #pad button:nth-child(2){grid-column:1}
  @media(pointer:coarse){#pad{display:grid}}
  @media(max-height:950px),(max-width:1190px){
    #locator{left:calc(3% + 86px);width:148px;padding:7px}
    #locator small{display:none}#pad{left:calc(3% + 242px)}
  }
  @media(max-width:1100px),(pointer:coarse) and (max-width:1360px){#locator,#pad{bottom:80px}}
  @media(max-width:760px){#locator{left:3%}#pad{left:auto;right:3%}}
  @media(max-width:760px){#locator,#pad{bottom:77px}body:has(aside:not(:empty)) #walk-ui :is(#locator,#pad){bottom:calc(31vh + 85px)}}

  @media(max-height:580px) and (max-width:760px){
    body:has(aside:not(:empty)) #locator canvas{display:none}
  }
  </style>
  <div id="locator">
    <div class="floors">
      <button data-floor="1" aria-label="前往一层入口">1F</button>
      <button data-floor="2" aria-label="前往二层走廊">2F</button>
      <button id="walk-stairs" title="定位到本层楼梯口，按住前进键走楼梯">找楼梯</button>
    </div>
    <select aria-label="切换室内位置"><option value="">房间直达</option>
      <optgroup label="一层">${options(1)}</optgroup><optgroup label="二层">${options(2)}</optgroup>
    </select>
    <canvas width="${w}" height="${h}" title="点击平面图移动 · 上北下南 · 金色箭头为楼梯"></canvas>
    <small>WASD 移动 · 拖动环视</small>
  </div>
  <div id="pad">${["↑", "←", "↓", "→"].map((s, i) => '<button aria-label="' + ["前进", "向左", "后退", "向右"][i] + '">' + s + "</button>").join("")}</div>`;
  document.body.append(ui);
  const map = ui.querySelector("canvas"),
    ctx = map.getContext("2d"),
    select = ui.querySelector("select"),
    floors = ui.querySelectorAll("[data-floor]"),
    stairs = ui.querySelector("#walk-stairs");
  const keys = new Set();
  let floor = 1,
    active = false,
    drag = null,
    last = 0,
    yaw = 0,
    pitch = 0,
    redraw = true;
  const forward = new T.Vector3();
  function setFloor(n, force = false) {
    if (!force && floor === n) return;
    floor = n;
    map.width = floor === 2 ? w - px(-10) : w;
    map.height = floor === 2 ? py(5.8) : h;
    floors.forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.floor === n)));
    stairs.textContent = n === 1 ? "上楼梯口" : "下楼梯口";
    onFloor(n);
  }
  function drawStairs() {
    ctx.save();
    ctx.translate(px((top + bottom) / 2), py(center));
    ctx.scale(floor === 1 ? -1 : 1, 1);
    ctx.fillStyle = "#bf752a";
    ctx.fillRect(-54, -16, 108, 32);
    ctx.fillStyle = "#fff6df";
    ctx.fillRect(-37, -3, 58, 6);
    ctx.beginPath();
    ctx.moveTo(18, -12);
    ctx.lineTo(41, 0);
    ctx.lineTo(18, 12);
    ctx.fill();
    ctx.restore();
  }
  function camera() {
    cam.rotation.set(pitch, yaw, 0, "YXZ");
    orbit.target
      .copy(cam.position)
      .addScaledVector(cam.getWorldDirection(forward), 1.2);
    if (!redraw) return;
    redraw = false;
    ctx.clearRect(0, 0, map.width, map.height);
    ctx.save();
    ctx.translate(map.width - w, 0);
    ctx.drawImage(plan(floor).bitmap, 0, 0);
    const { x, z } = cam.position;
    const zone = zoneData.find(([, cx, cz, width, depth], i) =>
      stopFloor(i) === floor && Math.abs(cx - x) <= width / 2 && Math.abs(cz - z) <= depth / 2);
    let label = zone?.[0] || (floor === 2 && z > 4 ? "阳台" : "房间");
    if (onStairs(x, z, floor) && x < bottom && x > top)
      label = "楼梯 · 第 " + Math.ceil(count * progress(x)) + " 级";
    else if (Math.hypot(x - landing[floor][0], z - center) < 0.5) {
      label = stops[floor + 17][0];
      if (Math.sin(yaw) * (floor === 1 ? 1 : -1) > 0.96) label += " · 按住 ↑";
    } else label += " · 切换";
    if (select.options[0].text !== label) select.options[0].text = label;
    if (zone) {
      const [, cx, cz, width, depth] = zone;
      ctx.fillStyle = "#15ad7e3b";
      ctx.fillRect(px(cx - width / 2), py(cz - depth / 2),
        width * scale, depth * scale);
    }
    drawStairs();
    ctx.translate(px(x), py(z));
    ctx.rotate(-yaw);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 55, -2.24, -0.9);
    ctx.closePath();
    ctx.fillStyle = "#00a68160";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, 2 * Math.PI);
    ctx.fillStyle = "#086354";
    ctx.fill();
    ctx.strokeStyle = "white";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
  function teleport(i = -1, force = false) {
    const target = i === -1 ? ["入口", -0.04, 3.66, 1.93, 1.68, -0.215] :
      i === -2 ? ["二层走廊", 1.5, 0.93, 4.32, 2.79, -0.22] : stops[i];
    if (!active || !target) return;
    const [, x, z, tx, tz, p] = target,
      n = i === -2 ? 2 : stopFloor(i),
      spot = plan(n).closest(x, z);
    if (!spot) return;
    cam.position.set(spot[0], levels[n] + eye, spot[1]);
    yaw = Math.atan2(spot[0] - tx, spot[1] - tz);
    pitch = p;
    setFloor(n, force);
    redraw = true;
    camera();
  }
  floors.forEach(b => b.onclick = () => teleport(-Number(b.dataset.floor)));
  stairs.onclick = () => teleport(floor + 17);
  select.onchange = () => {
    if (select.value !== "") teleport(+select.value);
    select.value = "";
    select.blur();
  };
  map.onclick = (e) => {
    const rect = map.getBoundingClientRect();
    const point = [
      (((e.clientX - rect.left) / rect.width) * map.width + w - map.width) / scale + west,
      ((e.clientY - rect.top) / rect.height) * map.height / scale + north,
    ];
    if (point[0] >= top && point[0] <= bottom && Math.abs(point[1] - center) <= halfWidth)
      return teleport(floor + 17);
    if (!plan(floor).inside(...point)) return;
    const pos = plan(floor).closest(...point);
    if (pos) {
      cam.position.set(pos[0], levels[floor] + eye, pos[1]);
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
    const shortcut = e.code === "Minus" || e.code === "NumpadSubtract" ? "-" :
      /^(Digit|Numpad)\d$/.test(e.code) ? e.code.at(-1) : null;
    if (shortcut && !e.repeat) teleport(shortcuts.indexOf(shortcut));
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
  // 性能测试逐帧注入前进/后退指令，仍使用普通漫游的步长和碰撞约束。
  let automatic = null;
  function advance(speed) {
    if (active && Number.isFinite(speed))
      automatic = T.MathUtils.clamp(speed, -1, 1);
  }
  function tick(now) {
    if (!active) return;
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.18));
    last = now;
    const held = (i) => Number(keys.has(codes[i]) || keys.has(codes[i + 4]));
    const f = automatic ?? (held(0) - held(2)),
      r = automatic === null ? held(3) - held(1) : 0;
    automatic = null;
    if (f || r) {
      const distance = (dt * 1.6) / Math.max(1, Math.hypot(f, r));
      const dx = (Math.cos(yaw) * r - Math.sin(yaw) * f) * distance;
      const dz = (-Math.sin(yaw) * r - Math.cos(yaw) * f) * distance;
      setFloor(move(cam.position, floor, dx, dz));
      redraw = true;
    }
    camera();
  }
  function enter(n = 1) {
    active = true;
    orbit.enabled = false;
    last = performance.now();
    document.body.classList.add("walking");
    teleport(n === 2 ? -2 : -1, true);
  }
  function exit() {
    active = false;
    automatic = null;
    drag = null;
    keys.clear();
    orbit.enabled = true;
    document.body.classList.remove("walking");
  }
  return { enter, exit, tick, teleport, route, route3D, clearance, advance,
    get floor() { return floor; } };
}
