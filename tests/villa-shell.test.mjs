import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { buildVillaShell } from "../villa-shell.js";

// 用与场景相同的米制几何检查净空，植物以花盆外包络近似，避免依赖随机叶片。
function fixture() {
  const scene = new T.Scene();
  const glass = new T.MeshBasicMaterial({ side: T.DoubleSide });
  const solid = new T.MeshBasicMaterial();
  let group;
  function part(name) {
    group = new T.Group();
    group.name = name;
    scene.add(group);
    return group;
  }
  function mesh(geometry, color, x, y, z) {
    const m = new T.Mesh(geometry, color === glass ? glass : solid);
    m.position.set(x, y, z);
    group.add(m);
    return m;
  }
  const box = (x, y, z, w, h, d, color) => mesh(new T.BoxGeometry(w, h, d), color, x, y, z);
  const cyl = (x, y, z, r, h, color, base = r) =>
    mesh(new T.CylinderGeometry(r, base, h), color, x, y, z);
  const rod = (a, b, r, color) => {
    const p = new T.Vector3(...a), q = new T.Vector3(...b);
    const m = cyl(...p.clone().lerp(q, 0.5).toArray(), r, p.distanceTo(q), color);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), q.sub(p).normalize());
    return m;
  };
  const plant = (x, y, z, size) => cyl(x, y + size * 0.17, z, size * 0.21, size * 0.34);
  const shell = buildVillaShell({ T, part, box, cyl, mesh, rod, plant, glass });
  const bounds = scene.children.flatMap(g => g.children.map(m =>
    ({ group: g, box: new T.Box3().setFromObject(m, true) })));
  function empty(x0, x1, z0, z1, y0 = 3.21, y1 = 5.49) {
    const region = new T.Box3(new T.Vector3(x0, y0, z0), new T.Vector3(x1, y1, z1));
    for (const entry of bounds)
      assert.ok(!region.intersectsBox(entry.box), entry.group.name + " 侵入 " + JSON.stringify(region));
  }
  return { scene, shell, bounds, empty };
}

const { scene, shell, bounds, empty } = fixture();

test("分层互斥，屋面高程和光伏净空符合布置", () => {
  const groups = Object.values(shell).flat();
  assert.equal(groups.length, scene.children.length);
  assert.equal(new Set(groups).size, scene.children.length);
  for (const key of ["core", "front", "roof", "balcony"]) {
    assert.ok(shell[key].length);
    for (const group of shell[key]) {
      assert.equal(group.parent, scene);
      assert.match(group.name, /^二层 · /);
      assert.ok(group.children.length);
    }
  }
  const top = bounds.find(({ group, box }) => shell.roof.includes(group) &&
    Math.abs(box.max.y - 6.32) < 1e-5);
  assert.ok(top);
  assert.ok(Math.abs(top.box.min.x + 10.3) < 1e-5 && Math.abs(top.box.max.x - 6.3) < 1e-5);
  assert.ok(Math.abs(top.box.min.z + 4.3) < 1e-5 && Math.abs(top.box.max.z - 4.3) < 1e-5);
  empty(-9.65, 5.65, -3.79, 3.79, 6.321, 7);
});

test("贯通梯洞，不侵占楼梯平台、走廊和四个房门", () => {
  empty(-8.849, -4.551, 2.651, 3.899, 2.87, 5.49);
  empty(-9.919, -8.851, 0.20, 3.899);
  empty(-9.91, 5.91, 0.20, 1.58);
  for (const x of [-6.3, -3.5, -0.95, 3.05]) empty(x - 0.56, x + 0.56, -0.30, 0.32);
  for (const [x, z] of [[-9.35, 3.07], [-6, 2.55], [-4.49, 3.2], [-6.1, 3.91]]) {
    assert.ok(bounds.some(({ box }) => box.containsPoint(new T.Vector3(x, 3.1, z))));
  }
});

test("阳台推拉门净宽 1.40 m，直达临栏观景位", () => {
  empty(0.801, 2.199, 1.58, 5.68);
  for (const z of [4.1, 4.95, 5.65])
    assert.ok(bounds.some(({ group, box }) => shell.balcony.includes(group) &&
      box.containsPoint(new T.Vector3(1.5, 3.195, z))));
});
