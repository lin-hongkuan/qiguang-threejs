import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { makePlan } from "../walk.js";
import { resident } from "../human.js";

test("两级住户模型保持身高与求助动作，远景减少至少四分之三三角面", () => {
  function inspect(distant) {
    const model = resident(T, distant);
    const extent = () => new T.Box3().setFromObject(model, true).getSize(new T.Vector3());
    const rest = extent();
    assert.ok(Math.abs(rest.y - 1.7) < 0.01);
    model.userData.signal(true);
    model.userData.animate(1);
    const raised = extent();
    assert.ok(raised.y > rest.y || raised.x > rest.x);
    model.userData.signal(false);
    model.userData.animate(2);
    assert.ok(Math.abs(extent().y - rest.y) < 0.02);
    let triangles = 0;
    model.traverse(m => {
      if (m.isMesh) triangles += (m.geometry.index || m.geometry.getAttribute("position")).count / 3;
    });
    return triangles;
  }
  assert.ok(inspect(true) < inspect(false) / 4);
});

// 平面图绘制不参与寻路，Node 只测试真实 Three.js 几何、占用图与路径。
function passage() {
  const scene = new T.Scene();
  const wall = new T.Group();
  wall.name = "测试墙";
  scene.add(wall);
  for (const z of [-2.3, 2.3]) {
    const part = new T.Mesh(new T.BoxGeometry(0.16, 2.8, 3.4));
    part.position.set(-11, 1.4, z);
    wall.add(part);
  }
  const canvas = { getContext: () => ({ fillRect() {}, clearRect() {} }) };
  return makePlan(T, scene, canvas);
}

test("艺体翼经门洞通行，临时障碍封堵后不可穿墙或抄近路经过庭院", () => {
  const plan = passage();
  const a = [-12, 2], b = [-9, 2];
  const points = plan.route(a, b, { strict: true });
  assert.ok(points.length > 2);
  assert.deepEqual(points[0], a);
  assert.deepEqual(points.at(-1), b);
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1], [u, v] = points[i];
    for (let t = 0; t <= 1; t += 0.001)
      assert.ok(plan.clear(x + t * (u - x), z + t * (v - z)));
  }
  assert.deepEqual(plan.route(a, b, { strict: true, avoid: [[-11, 0, 0.4]] }), []);
  assert.deepEqual(plan.route(a, b, { strict: true, radius: 0.65 }), []);
  assert.deepEqual(plan.route(a, [-12, 6], { strict: true }), []);
  assert.deepEqual(plan.route(a, b, { strict: true, avoid: [[...a, 0.3]] }), []);
  assert.deepEqual(plan.route(a, b, { strict: true }), points);
});
