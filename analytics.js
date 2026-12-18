// 分区顺序与 main.js 的 zoneData 一致。下方参数是教学模拟值，并非实测数据。
const names = ["客厅", "餐厅", "厨房", "卫浴", "主卧", "次卧", "书房", "长辈房", "家庭厅"];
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
    0.12 + 0.84 * peak(6,1.5) + 0.72 * peak(13,1) + 0.85 * peak(21.5,1.5),
    0.09 + 0.67 * peak(9,1.4) + 0.71 * peak(16,1.4) + 0.42 * peak(20,1.4),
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

export function comfort(metric, hour, temp, vent) {
  const [title, unit, lo, hi] = metrics[metric];
  const traffic = usage(hour);
  const daylight = sun(hour);
  const values = names.map((_, i) => {
    const localTemp =
      temp +
      [1, 0.2, 2.5, -1, -0.3, -0.1, 0.6, 0.1, 0.5][i] +
      1.7 * daylight -
      (vent ? 1.2 : 0);
    // 简化模型：卫浴和烹饪增加水汽，厨房颗粒物随备餐活动上升，新风稀释污染。
    switch (metric) {
      case 0:
        return localTemp;
      case 1:
        return clamp(
          [51, 52, 57, 64, 54, 53, 49, 52, 50][i] +
            traffic[i] * (i === 3 ? 16 : 7) -
            0.95 * (localTemp - 24) -
            (vent ? 6 : 0),
          0,
          100,
        );
      case 2:
        return (
          (9 +
            [7, 12, 58, 4, 3, 4, 6, 4, 9][i] * traffic[i] +
            [12, 16, 14, 3, 2, 3, 4, 2, 5][i] * traffic[2]) *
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
      ? "最活跃 · " + names[highest] + " " + labels[highest]
      : "九区均值 " + fmt(values.reduce((a, b) => a + b, 0) / values.length)) +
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

// 每 15 分钟一个采样点；通过梯形积分求全天发电量和直接替代的购电量。
// 负载全天固定，余电不计入节省额，不假设储能放电或上网收益。
export function dailyEnergy(load, pv) {
  let generation = 0,
    avoided = 0;
  const points = [];
  for (let i = 0; i <= 96; i++) {
    const h = i / 4,
      p = pv ? PV_PEAK * sun(h) : 0;
    points.push([h, p]);
    const weight = i === 0 || i === 96 ? 0.125 : 0.25;
    generation += weight * p;
    avoided += weight * Math.min(p, load);
  }
  return { generation, avoided, points };
}

export function solarChart(hour, load, pv) {
  const { points, generation, avoided } = dailyEnergy(load, pv);
  const top = Math.max(9, 3 * Math.ceil(load / 3)),
    x = (h) => (15 + h * 8.375).toFixed(2),
    y = (p) => (60 - (48 * p) / top).toFixed(2);
  const curve = points.map(([h, p]) => x(h) + "," + y(p)).join(" ");
  const gen = pv ? PV_PEAK * sun(hour) : 0;
  const price = 0.6;
  return `<div style="margin:6px 0;font-size:12px;font-variant-numeric:tabular-nums">
  <div style="display:flex;align-items:center;gap:12px;color:#49665e">
  <span style="color:#147460">━ 光伏</span><span style="color:#995516">┄ 负载</span><span style="margin-left:auto">功率 kW</span>
  </div>
  <svg viewBox="0 0 228 78" role="img" aria-label="全天发电与负载对比，${hour} 时发电 ${gen.toFixed(2)} 千瓦，负载 ${load.toFixed(1)} 千瓦" style="display:block;width:100%;height:auto;font-size:10px;font-family:inherit">
    ${[0, top / 3, (2 * top) / 3, top].map((n) => `<path d="M15 ${y(n)}H216" stroke="#d4dfdb"/><text fill="#526c66" x="1" y="${+y(n) + 3}">${n}</text>`).join("")}
    <polygon points="${curve}" fill="#c5e9d9" fill-opacity=".77"/>
    <polyline points="${curve}" stroke="#147460" fill="none" stroke-width="1.9"/>
    <path d="M15 ${y(load)}H216" stroke="#bf742b" stroke-dasharray="5 3" stroke-width="1.6"/>
    <path d="M${x(hour)} 8V60" stroke="#38675d" stroke-dasharray="2 2"/>
    <circle cx="${x(hour)}" cy="${y(gen)}" r="3.6" fill="#0f705a" stroke="white" stroke-width="1.3"/>
    ${[0, 6, 12, 18, 24].map((h) => `<text x="${x(h)}" y="74" text-anchor="middle" fill="#526c66">${h === 24 ? "24时" : h}</text>`).join("")}
  </svg>
  <div style="display:flex;justify-content:space-between;margin-top:4px;color:#185f51">
  <span>日发电 ${generation.toFixed(1)} kWh</span><span>日省 ¥${(avoided * price).toFixed(2)}</span></div>
  <div style="color:#607570;font-size:11px;margin-top:4px">恒定负载，按 0.60 元/度估算自用节省</div></div>`;
}
