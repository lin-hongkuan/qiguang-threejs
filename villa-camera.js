import * as T from "three";

// 将各个预设的建筑边界投影到镜头局部坐标，给工具栏和面板留出画幅。
// 不改透视相机到建筑的距离，窄屏也能保留同样的透视关系。
function corners(x0, x1, y0, y1, z0, z1) {
  const points = [];
  for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1])
    points.push(new T.Vector3(x, y, z));
  return points;
}
const grounds = [
  ...corners(-16.3, 14.3, -0.92, 0.32, -6.3, 11.3),
  ...corners(-15.5, 13.7, 0, 3.61, -5.6, 4.4),
];
const first = [
  ...corners(-14.35, 6.35, -0.2, 3.6, -4.36, 4.22),
  ...corners(-10.38, -1.67, -0.2, 2.1, 4, 9.32),
];
const second = [
  ...corners(-10.34, 6.4, 3, 6.18, -4.28, 4.22),
  ...corners(0, 6.06, 2.97, 4.5, 4, 5.85),
];
const villa = [
  ...grounds, ...corners(-10.45, 6.47, 3.18, 6.6, -4.32, 4.32),
];
const scratch = new T.PerspectiveCamera();

export function frameViewport({ cam, view, floor, pose, shift, lens, focus, panel, pinned }) {
  const w = innerWidth, h = innerHeight;
  const phone = w <= 760, low = h <= 570;
  const opened = !!panel.innerHTML;
  const column = document.querySelector("nav").getBoundingClientRect();
  const top = document.getElementById("levels").getBoundingClientRect();
  const bottom = document.querySelector("footer").getBoundingClientRect();
  const side = panel.getBoundingClientRect();
  // 独立行走时让视轴对准物理屏幕中心，键盘方向和手指拖动一致。
  if (view === 2) {
    cam.clearViewOffset();
    cam.aspect = w / h;
    cam.fov = 70;
    cam.updateProjectionMatrix();
    return;
  }
  const pad = phone ? 10 : Math.min(24, w * 0.016);
  const left = phone ? pad : column.right + pad;
  const right = !phone && opened ? side.left - pad : w - pad;
  const upper = Math.max(top.bottom, phone ? column.bottom : 0) + (low ? 3 : 12);
  const lower = (phone && opened ? side.top : bottom.top) - (low ? 3 : 12);
  const width = Math.max(180, right - left), height = Math.max(115, lower - upper);
  const centerX = (left + right) / 2, centerY = (upper + lower) / 2;
  let ox = w / 2 - centerX, oy = h / 2 - centerY;
  if (!lens && !pinned) {
    const points = view === 4
      ? [...grounds, ...second.map(p => p.clone().add(shift))]
      : view === 3 ? villa : floor === 2 ? second : first;
    const [eye, target] = pose;
    scratch.position.fromArray(eye);
    scratch.lookAt(...target);
    scratch.updateMatrixWorld(true);
    const bounds = new T.Box2();
    for (const p of points) {
      const q = p.clone().applyMatrix4(scratch.matrixWorldInverse);
      bounds.expandByPoint(new T.Vector2(-q.x / q.z, q.y / q.z));
    }
    const size = bounds.getSize(new T.Vector2()), center = bounds.getCenter(new T.Vector2());
    const gain = Math.min(width / size.x, height / size.y) * (view >= 3 ? 0.977 : 0.94);
    ox += gain * center.x;
    oy += gain * center.y;
    cam.fov = T.MathUtils.radToDeg(2 * Math.atan(h / (2 * gain)));
  } else {
    const aspect = focus.startsWith("portrait") || focus === "lin" || focus === "zhou" ? 0.81 :
      focus === "keyboard" ? 1.45 : 1.27;
    const coverage = Math.max(0.93, 0.78 * h / height, h * aspect / width);
    cam.fov = T.MathUtils.radToDeg(2 * Math.atan(
      Math.tan(T.MathUtils.degToRad((lens || 32) / 2)) * coverage,
    ));
  }
  cam.setViewOffset(w, h, ox, oy, w, h);
  cam.updateProjectionMatrix();
}
