import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// 以两位住户的耳垂、鼻梁、瞳距为定位基准，在绑定姿势下制作首饰和镜架。
// 导出为有权重的独立网格，方便在建模工具中继续编辑。
export function accessories(model, id) {
  const joint = model.bones.findIndex(b => b.name.endsWith(":Head"));
  const metal = [], beads = [], lenses = [];
  function tube(list, path, radius, count, closed = false) {
    const curve = new T.CatmullRomCurve3(path.map(a => new T.Vector3(...a)), closed);
    list.push(new T.TubeGeometry(curve, count, radius, 6, closed));
  }
  function sphere(list, center, radius, height = radius) {
    list.push(new T.SphereGeometry(1, 12, 9).scale(radius, height, radius).translate(...center));
  }
  function attach(name, fragments, options) {
    const geometry = mergeGeometries(fragments);
    const n = geometry.attributes.position.count;
    const indices = new Uint16Array(n * 4), weights = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { indices[i * 4] = joint; weights[i * 4] = 1; }
    geometry.setAttribute("skinIndex", new T.BufferAttribute(indices, 4));
    geometry.setAttribute("skinWeight", new T.BufferAttribute(weights, 4));
    const material = new T.MeshStandardMaterial(options);
    const mesh = new T.SkinnedMesh(geometry, material);
    mesh.name = name;
    if (options.transparent) mesh.renderOrder = 3.9;
    model.group.add(mesh);
  }
  if (id === "lin") {
    // 此款立领的遮挡掩码在锁骨两侧多裁了一圈，挥手会露出缺口。
    // 只恢复肩颈区域的面，裙身以下仍沿用原有裁剪。
    const body = model.group.getObjectByName("body").geometry;
    const position = body.attributes.position, original = model.fullIndex;
    const keep = new Set(body.index.array);
    const include = i => keep.has(i) ||
      (position.getY(i) > 1.215 && position.getY(i) < 1.342 && Math.abs(position.getX(i)) > 0.042);
    const faces = [];
    for (let i = 0; i < original.length; i += 3) {
      const [a, b, c] = original.subarray(i, i + 3);
      if (include(a) && include(b) && include(c)) faces.push(a, b, c);
    }
    body.setIndex(faces);
    for (const s of [-1, 1]) {
      const x = s * 0.0668;
      sphere(metal, [x, 1.386, 0.0576], 0.0037);
      tube(metal, [[x, 1.386, 0.0576], [x + s * 0.002, 1.38, 0.058],
        [x + s * 0.003, 1.374, 0.053]], 0.00085, 8);
      sphere(beads, [x + s * 0.003, 1.370, 0.054], 0.0041, 0.0055);
    }
    attach("brass-studs", metal, { color: 0xe2ad55, roughness: 0.27, metalness: 0.44 });
    attach("pearl", beads, { color: 0xffefd4, roughness: 0.28 });
  } else {
    // 略向后包覆的细框。鼻梁、铰链、耳钩与镜片为实际三维几何。
    for (const s of [-1, 1]) {
      const outline = [];
      const shape = new T.Shape();
      for (let i = 0; i < 36; i++) {
        const a = i * Math.PI / 18;
        const curve = x => Math.sign(x) * Math.pow(Math.abs(x), 0.74);
        const u = curve(Math.cos(a)), v = curve(Math.sin(a));
        const x = 0.0332 + u * (0.0239 + 0.0011 * v), y = 1.561 + v * 0.0168 + 0.0014 * u;
        outline.push([s * x, y, 0.155 - 0.10 * x]);
        if (i) shape.lineTo(s * x, y);
        else shape.moveTo(s * x, y);
      }
      shape.closePath();
      const lens = new T.ShapeGeometry(shape), p = lens.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, 0.155 - 0.10 * Math.abs(p.getX(i)));
      lens.computeVertexNormals();
      lenses.push(lens);
      tube(metal, outline, 0.00144, 48, true);
      tube(metal, [[s*0.056, 1.571, 0.149], [s*0.064, 1.571, 0.144],
        [s*0.070, 1.567, 0.096], [s*0.074, 1.564, 0.048], [s*0.075, 1.55, 0.023]], 0.00176, 18);
      sphere(beads, [s*0.061, 1.571, 0.148], 0.00192);
    }
    tube(metal, [[-0.0104, 1.566, 0.154], [-0.0064, 1.5685, 0.158],
      [0, 1.5694, 0.161], [0.0064, 1.5685, 0.158], [0.0104, 1.566, 0.154]], 0.00142, 12);
    attach("bronze-frame", metal, { color: 0x342927, roughness: 0.32, metalness: 0.26 });
    attach("brass-hinges", beads, { color: 0xe3af70, roughness: 0.3, metalness: 0.36 });
    attach("optical-glass", lenses, { color: 0xb5dfe5, roughness: 0.24, opacity: 0.076,
      transparent: true, depthWrite: false, side: T.DoubleSide });
  }
}
