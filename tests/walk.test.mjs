import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { createNavigation } from "../walk.js";
import { stair } from "../villa-stairs.js";

const { bottom, top, center, second, first } = stair;
const low = [bottom + 0.4, center, 1], high = [top - 0.55, center, 2];
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-6, `${x} ≠ ${y}`);
const canvas = () => ({ getContext: () => ({ fillRect() {}, clearRect() {} }) });

function house(blocked = false) {
  const scene = new T.Scene();
  function box(name, x, y, z) {
    const group = new T.Group();
    group.name = name;
    scene.add(group);
    const mesh = new T.Mesh(new T.BoxGeometry(0.5, 1.6, 0.6));
    mesh.position.set(x, y + 0.8, z);
    group.add(mesh);
  }
  box("一层墙", -2, first, 0);
  box("二层 · 墙", 2, second, 0);
  box("楼梯 · 踏板", -5, first, center);
  if (blocked) box("二层 · 柜", high[0], second, center);
  return createNavigation(T, scene, canvas);
}

test("拆层和住户动画不改动原始占用图，共享网格按每个实例的位置投影", () => {
  const scene = new T.Scene();
  const room = new T.Group();
  room.name = "二层 · 琴厅";
  room.position.y = second;
  const keys = new T.InstancedMesh(new T.BoxGeometry(0.4, 0.2, 0.4), new T.MeshBasicMaterial(), 2);
  keys.setMatrixAt(0, new T.Matrix4().makeTranslation(2, 0.8, 1));
  keys.setMatrixAt(1, new T.Matrix4().makeTranslation(3, 0.8, 1));
  room.add(keys);
  scene.add(room);
  for (const y of [first, second]) {
    const person = new T.Group();
    person.name = "住户 · 测试";
    person.position.set(-3, y, 0);
    const arm = new T.Mesh(new T.BoxGeometry(1.5, 0.1, 0.1));
    arm.position.y = 1.1;
    person.add(arm);
    scene.add(person);
  }
  const { clearance } = createNavigation(T, scene, canvas);
  room.position.add(new T.Vector3(0, 5.7, -6.6));
  assert.equal(clearance(2, 1, 2), 0);
  assert.equal(clearance(3, 1, 2), 0);
  assert.ok(clearance(0, 0, 2) > 0.2);
  assert.equal(clearance(-3, 0), 0);
  assert.ok(clearance(-2.4, 0) > 0.2);
  assert.ok(clearance(-3, 0, 2) > 0.2);
});

test("分层净空独立，单层接口仍以一层为默认值，庭院和楼梯井不作捷径", () => {
  const { clearance, route } = house();
  assert.equal(clearance(-2, 0), 0);
  assert.ok(clearance(-2, 0, 2) > 0.2);
  assert.equal(clearance(2, 0, 2), 0);
  assert.ok(clearance(2, 0) > 0.2);
  assert.equal(clearance(-12, -1, 2), 0);
  assert.equal(clearance(1.5, 4.95), 0);
  assert.ok(clearance(1.5, 4.95, 2) > 0.2);
  for (const floor of [1, 2]) {
    assert.equal(clearance(-6.5, center, floor), 0);
    assert.ok(route(low.slice(0, 2), high.slice(0, 2), { floor, strict: true }).length > 2);
  }
});

test("楼梯连续上行、折返、下行；沿栏杆侧移和从错误一端进入均不会跳层", () => {
  const { move } = house(), p = new T.Vector3(low[0], 1.57, center);
  let floor = 1;
  function step(dx, dz = 0) {
    const before = p.y;
    floor = move(p, floor, dx, dz);
    assert.ok(Math.abs(before - p.y) <= Math.abs(dx) * (second - first) / (bottom - top) + 1e-8);
  }
  for (let i = 0; i < 30; i++) step(-0.1);
  assert.equal(floor, 2);
  assert.ok(p.y > 1.57 && p.y < 1.57 + second - first);
  step(0, -1.2);
  assert.ok(p.z > center - stair.depth / 2 + 0.2);
  step(0, center - p.z);
  for (let i = 0; i < 30; i++) step(0.1);
  near(p.y, 1.57);
  assert.equal(floor, 1);
  for (let i = 0; i < 52; i++) step(-0.1);
  near(p.y, 1.57 + second - first);
  assert.equal(floor, 2);
  for (let i = 0; i < 52; i++) step(0.1);
  near(p.y, 1.57);
  assert.equal(floor, 1);
  for (const n of [1, 2]) {
    p.set(-6, 0, 1.8);
    assert.equal(move(p, n, 0, 2), n);
    assert.ok(p.z < center - stair.depth / 2);
    p.set(n === 1 ? high[0] : low[0], 0, center);
    assert.equal(move(p, n, n === 1 ? 2 : -2, 0), n);
    assert.ok(n === 1 ? p.x < top : p.x > bottom);
    near(p.y, n === 1 ? 1.57 : 1.57 + second - first);
  }
});

test("跨层动线含真实高差、可逐段步行，任一梯口被封均不生成跨层路线", () => {
  const { route3D, move } = house();
  const a = [0, 3.3, 1], b = [1.5, 4.95, 2];
  const path = route3D(a, b, { strict: true });
  assert.deepEqual(path[0], [a[0], first, a[1]]);
  assert.deepEqual(path.at(-1), [b[0], second, b[1]]);
  assert.equal(path.filter(([, y]) => y > first && y < second).length, stair.count - 1);
  for (const forward of [true, false]) {
    const points = forward ? path : route3D(b, a, { strict: true });
    const p = new T.Vector3(...points[0]);
    let floor = forward ? 1 : 2;
    for (const [x, y, z] of points.slice(1)) {
      floor = move(p, floor, x - p.x, z - p.z);
      near(p.x, x);
      near(p.y, y + 1.57 - first);
      near(p.z, z);
    }
    assert.equal(floor, forward ? 2 : 1);
  }
  assert.deepEqual(house(true).route3D(a, b), []);
  const direct = route3D(low, high, { strict: true });
  assert.equal(direct.length, stair.count + 3);
  for (let i = 1; i < direct.length; i++) assert.ok(direct[i][0] < direct[i - 1][0]);
  assert.deepEqual(route3D(a, b, { avoid: [[-6.5, center, 0.2]] }), []);
  assert.deepEqual(route3D(a, b, { avoid: [[low[0], center, 0.1]] }), []);
});
