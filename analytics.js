import { roomsAt, lowerCount } from "./villa-plan.js";

export const PV_PEAK = 21 * 0.4; // kW
const metrics = [
  ["温度", "°C", 18, 30],
  ["湿度", "%", 30, 80],
  ["PM2.5", "μg/m³", 0, 80],
  ["活动", "%", 0, 100],
];
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const sun = (h) => (h <= 6 || h >= 18 ? 0 : Math.sin(((h - 6) * Math.PI) / 12));

// 早、中、晚的在家活动时段。各区指数独立归一化，不表示人员定位概率。
function usage(hour) {
  const peak = (center, width) =>
    Math.exp(-0.5 * ((hour - center) / width) ** 2);
  const meals = (shift = 0) =>
    peak(7.5 + shift, 0.7) + peak(12.5 + shift, 0.9) + peak(18.5 + shift, 0.95);
  return [
    0.12 + 0.33 * peak(10, 1.9) + 0.82 * peak(20, 1.8),
    0.07 + 0.88 * meals(),
    0.11 + 0.85 * meals(-0.6),
    0.05 + 0.81 * peak(6.8, 0.75) + 0.7 * peak(21, 1.25),
    0.08 + 0.89 * peak(5, 1.9) + 0.47 * peak(14, 1) + 0.83 * peak(23, 1.8),
    0.07 + 0.78 * peak(5.5, 1.9) + 0.24 * peak(15, 1.3) + 0.87 * peak(22, 1.5),
    0.06 + 0.77 * peak(10, 1.4) + 0.68 * peak(15.5, 1.5) + 0.35 * peak(20, 1.1),
    0.12 + 0.84 * peak(6, 1.5) + 0.72 * peak(13, 1) + 0.85 * peak(21.5, 1.5),
    0.09 + 0.67 * peak(9, 1.4) + 0.71 * peak(16, 1.4) + 0.42 * peak(20, 1.4),
    0.04 + 0.94 * peak(7, 0.75) + 0.86 * peak(19.5, 1),
    0.06 + 0.62 * peak(10.5, 1.2) + 0.89 * peak(15, 1.4),
    0.04 + 0.84 * peak(20, 1.6) + 0.25 * peak(14, 2),
    0.06 + 0.61 * peak(7, 1.2) + 0.81 * peak(21, 1.2),
    0.04 + 0.89 * peak(5.5, 2) + 0.57 * peak(22.5, 1.7),
    0.06 + 0.36 * peak(9, 1.1) + 0.78 * peak(15.5, 1.6),
    0.09 + 0.45 * meals() + 0.31 * peak(17, 1.7),
    0.08 + 0.47 * peak(10, 1.4) + 0.76 * peak(18, 1.6),
  ].map((v) => clamp(v, 0, 1));
}

// 逐通道插值，使地面颜色与 CSS 渐变图例一致。
const stops = [
  [48, 143, 245],
  [250, 218, 85],
  [237, 83, 55],
];
function ramp(v, lo, hi) {
  const pos = 2 * clamp((v - lo) / (hi - lo), 0, 1);
  const i = pos >= 1 ? 1 : 0;
  return (
    "#" +
    stops[i]
      .map((x, j) =>
        Math.round(x + (stops[i + 1][j] - x) * (pos - i))
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}

export function comfort(metric, hour, temp, vent, floor = 1) {
  const rooms = roomsAt(floor);
  const [title, unit, lo, hi] = metrics[metric];
  const activity = usage(hour);
  const traffic = activity.slice(floor === 2 ? lowerCount : 0);
  const daylight = sun(hour);
  const values = rooms.map(([name, , , , , offset, humidity, dust, cooking], i) => {
    const localTemp =
      temp + offset + 1.7 * daylight - (vent ? 1.2 : 0);
    // 简化模型：卫浴和烹饪增加水汽，厨房颗粒物随备餐活动上升，新风稀释污染。
    switch (metric) {
      case 0:
        return localTemp;
      case 1:
        return clamp(
          humidity +
            traffic[i] * (name.includes("卫浴") ? 16 : 7) -
            0.95 * (localTemp - 24) -
            (vent ? 6 : 0),
          0,
          100,
        );
      case 2:
        return (
          (9 + dust * traffic[i] + cooking * activity[2]) *
          (vent ? 0.48 : 1)
        );
      case 3:
        return 100 * traffic[i];
    }
  });
  const fmt = (n) => n.toFixed(metric === 0 ? 1 : 0) + unit;
  const labels = values.map(fmt);
  const highest = values.indexOf(Math.max(...values));
  const summary =
    (metric === 3
      ? "最活跃 · " + rooms[highest][0] + " " + labels[highest]
      : (floor === 2 ? "六区均值 " : "十一区均值 ") + fmt(values.reduce((a, b) => a + b, 0) / values.length)) +
    "　新风 " +
    (vent ? "120" : "0") +
    " m³/h";
  const lowUnit = metric === 2 ? "" : unit;
  const html = `<div role="group" aria-label="热图图层" style="display:flex;gap:4px;margin-top:12px">
   ${metrics.map(([name], i) => `<button type="button" aria-pressed="${i === metric}" class="${i === metric ? "on" : ""}" style="font-size:12px;border-radius:8px;padding:7px 3px">${name}</button>`).join("")}
  </div>
  <div class="bar" style="margin-top:10px" role="img" aria-label="${title}从蓝到红表示数值由低至高"></div>
  <small style="display:flex;justify-content:space-between;margin-top:4px;font-variant-numeric:tabular-nums"><span>${lo}${lowUnit}</span><span>${(lo + hi) / 2}${lowUnit}</span><span>${hi}${unit}</span></small>`;
  return {
    html,
    summary,
    labels,
    values,
    colors: values.map((v) => ramp(v, lo, hi)),
  };
}

// 单日光储调度。只用光伏余电充电，电池只向住宅放电，不向电网售电。
// 功率均指交流侧 kW，电池内部可用能量用 kWh。0 时从空电池开始。
const capacity = 12, limit = 3, efficiency = 0.95, price = 0.6;

function dispatch(gen, load, battery, stored) {
  const direct = Math.min(gen, load);
  const charge = battery && stored < capacity ? Math.min(limit, gen - direct) : 0;
  const discharge = battery && stored > 0 ? Math.min(limit, load - direct) : 0;
  return {
    gen, direct, charge, discharge,
    grid: load - direct - discharge,
    surplus: gen - direct - charge,
    stored,
    soc: (100 * stored) / capacity,
  };
}

// 每 15 分钟采样一次。用左右端点功率各运行半个步长，保留梯形积分
// 对发电量与直接自用量的估算，遇到充满或耗尽时只结算实际进出电量。
export function dailyEnergy(load, pv, battery = false) {
  let generation = 0, direct = 0, charged = 0, discharged = 0, stored = 0;
  const points = [], levels = [];
  const halfStep = 0.125;
  for (let i = 0; i <= 96; i++) {
    const h = i / 4;
    const p = pv ? PV_PEAK * sun(h) : 0;
    points.push([h, p]);
    if (i) {
      for (const gen of [points[i - 1][1], p]) {
        const flow = dispatch(gen, load, battery, stored);
        const input = Math.min(flow.charge * halfStep, (capacity - stored) / efficiency);
        const output = Math.min(flow.discharge * halfStep, stored * efficiency);
        stored = clamp(stored + input * efficiency - output / efficiency, 0, capacity);
        charged += input;
        discharged += output;
        generation += gen * halfStep;
        direct += flow.direct * halfStep;
      }
    }
    levels.push(stored);
  }
  const avoided = direct + discharged;
  return {
    generation, points, levels, direct, charged, discharged, avoided,
    grid: 24 * load - avoided,
    unused: Math.max(0, generation - direct - charged),
    saving: avoided * price,
  };
}

// 按时刻取同一条电量曲线，拖动时间往返或切换方案均可重复演示。
function levelAt(levels, hour) {
  const t = clamp(hour * 4, 0, 96), i = Math.floor(t);
  return levels[i] + (t - i) * ((levels[i + 1] ?? levels[i]) - levels[i]);
}

export function energyAt(hour, load, pv, battery = false) {
  const stored = battery ? levelAt(dailyEnergy(load, pv, true).levels, hour) : 0;
  return dispatch(pv ? PV_PEAK * sun(hour) : 0, load, battery, stored);
}

export function solarChart(hour, load, pv, battery = false) {
  const day = dailyEnergy(load, pv, battery);
  const { points, levels, generation, grid, discharged, saving, avoided } = day;
  const top = Math.max(9, 3 * Math.ceil(load / 3)),
    x = (h) => (15 + h * 8.375).toFixed(2),
    y = (p) => (60 - (48 * p) / top).toFixed(2);
  const curve = points.map(([h, p]) => x(h) + "," + y(p)).join(" ");
  const gen = pv ? PV_PEAK * sun(hour) : 0;
  const blue = "#24649d";
  const levelY = (n) => (103 - (34 * n) / capacity).toFixed(2);
  const socCurve = battery ? levels.map((n, i) => x(i / 4) + "," + levelY(n)).join(" ") : "";
  const stored = levelAt(levels, hour);
  const labelY = battery ? 117 : 74;
  return `<div style="margin:6px 0;font-size:12px;font-variant-numeric:tabular-nums">
  <div style="display:flex;align-items:center;gap:10px;color:#49665e">
  <span style="color:#147460">━ 光伏</span><span style="color:#995516">┄ 负载</span>
  ${battery ? `<span style="color:${blue}">━ 电量</span>` : ""}
  <span style="margin-left:auto">功率 kW</span>
  </div>
  <svg viewBox="0 0 228 ${labelY + 4}" role="img" aria-label="全天发电与负载对比，${hour} 时发电 ${gen.toFixed(2)} 千瓦，负载 ${load.toFixed(1)} 千瓦${battery ? "，电池剩余 " + stored.toFixed(1) + " 千瓦时" : ""}" style="display:block;width:100%;height:auto;font-size:10px;font-family:inherit">
    ${[0, top / 3, (2 * top) / 3, top].map((n) => `<path d="M15 ${y(n)}H216" stroke="#d4dfdb"/><text fill="#526c66" x="1" y="${+y(n) + 3}">${n}</text>`).join("")}
    <polygon points="${curve}" fill="#c5e9d9" fill-opacity=".77"/>
    <polyline points="${curve}" stroke="#147460" fill="none" stroke-width="1.9"/>
    <path d="M15 ${y(load)}H216" stroke="#bf742b" stroke-dasharray="5 3" stroke-width="1.6"/>
    ${battery ? `
    <path d="M15 69H216V103H15Z" fill="#f2f7fb"/>
    <text x="1" y="75" fill="${blue}">${capacity}</text>
    <text x="1" y="104" fill="${blue}">0</text>
    <text x="22" y="81" fill="${blue}">电量 kWh</text>
    <polygon points="15,103 ${socCurve} 216,103" fill="#bcdafa" fill-opacity=".63"/>
    <polyline points="${socCurve}" fill="none" stroke="${blue}" stroke-width="1.7"/>
    <circle cx="${x(hour)}" cy="${levelY(stored)}" r="3.3" fill="${blue}" stroke="white" stroke-width="1.2"/>` : ""}
    <path d="M${x(hour)} 8V${battery ? 103 : 60}" stroke="#38675d" stroke-dasharray="2 2" stroke-width="1"/>
    <circle cx="${x(hour)}" cy="${y(gen)}" r="3.6" fill="#0f705a" stroke="white" stroke-width="1.3"/>
    ${[0, 6, 12, 18, 24].map((h) => `<text x="${x(h)}" y="${labelY}" text-anchor="middle" fill="#526c66">${h === 24 ? "24时" : h}</text>`).join("")}
  </svg>
  <div style="display:flex;justify-content:space-between;margin-top:4px;color:#185f51">
    <span>日发电 ${generation.toFixed(1)} kWh</span><span>日省 ¥${saving.toFixed(2)}</span></div>
  <div style="display:flex;justify-content:space-between;margin-top:3px;color:${blue}">
    <span>日购电 ${grid.toFixed(1)} kWh</span>
    <span>自用 ${avoided.toFixed(1)} kWh</span></div>
  ${battery ? `<div style="color:#185f51;margin-top:3px">较无储能少购 ${discharged.toFixed(1)} kWh，多省 ¥${(discharged * price).toFixed(2)}</div>` : ""}
  <div style="color:#536d66;font-size:11px;line-height:1.6;margin-top:4px">恒定负载 · 0.60 元/度 · 余电不上网
  ${battery ? `<br>初始空电池 · 充放各限 ${limit} kW，效率各 ${efficiency * 100}%` : ""}</div></div>`;
}
