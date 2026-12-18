// 所有路线均由现场家具生成的占用图求出，SVG 只负责屏幕投影。
export function createRoutes(T, cam, walk) {
  const list = [
    ["备餐上桌", [-4.6, -1.55], [-3, 0.82], "餐厨同侧，端菜不用绕过沙发。"],
    [
      "入户就寝",
      [0, 3.65],
      [2.72, -1.58],
      "从玄关沿沙发北侧进入主卧，绕开观影区。",
    ],
    ["进入次卧", [0, 3.65], [-7, -1.6], "穿过书房进入次卧，适合留宿的亲友。"],
    ["前往露台", [0, 3.65], [3.38, 3.76], "查看从玄关走到露台推拉门的路径。"],
    [
      "夜间如厕",
      [2.76, -1.52],
      [-0.45, -1.5],
      "比较床边到卫生间的夜间通行距离。",
    ],
  ];
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.id = "route";
  svg.setAttribute("aria-hidden", "true");
  document.body.insertBefore(svg, document.querySelector("#tags"));
  let pts = [],
    current = -1,
    old = "";
  function hide() {
    svg.style.display = "none";
    current = -1;
  }
  function select(index) {
    current = index;
    const [name, from, to, tip] = list[index];
    const path = walk.route(from, to);
    let length = 0;
    pts = path.map(([x, z], i) => {
      if (i) length += Math.hypot(x - path[i - 1][0], z - path[i - 1][1]);
      return new T.Vector3(x, 0.18, z);
    });
    document.querySelector("#routeLength").textContent = pts.length
      ? length.toFixed(1) + " m"
      : "路线受阻";
    document.querySelector("#routeTip").textContent = tip;
    document
      .querySelectorAll("#choices button")
      .forEach((b, i) => b.classList.toggle("on", i === index));
    svg.style.display = "block";
    old = "";
    draw();
  }
  function draw() {
    if (current < 0 || !pts.length) {
      if (old) {
        svg.innerHTML = "";
        old = "";
      }
      return;
    }
    const path = pts.map((pt) => {
        let q = pt.clone().project(cam);
        return [((1 + q.x) * innerWidth) / 2, ((1 - q.y) * innerHeight) / 2]
          .map((n) => n.toFixed(1))
          .join(" ");
      }),
      d = "M" + path.join(" L");
    if (old === d) return;
    old = d;
    svg.innerHTML =
      '<path d="' +
      d +
      '" fill="none" stroke="#ffffffeb" stroke-width="10" stroke-linejoin="round"/><path d="' +
      d +
      '" fill="none" stroke="#077662" stroke-width="6" stroke-linejoin="round"/><path d="' +
      d +
      '" class="march" fill="none" stroke="#aeffe6" stroke-width="2.5" stroke-dasharray="6 13"/>' +
      [path[0], path.at(-1)]
        .map(
          (p, i) =>
            '<g transform="translate(' +
            p +
            ')"><circle r="12" stroke="white" stroke-width="2" fill="' +
            (i ? "#b45324" : "#086450") +
            '"/><text y="4" fill="white" text-anchor="middle" font-size="12">' +
            (i ? "终" : "起") +
            "</text></g>",
        )
        .join("");
  }
  function mount() {
    const c = document.querySelector("#choices");
    list.forEach(([name], i) => {
      const b = document.createElement("button");
      b.textContent = name;
      b.onclick = () => select(i);
      c.append(b);
    });
    select(0);
  }
  return { mount, draw, hide };
}
