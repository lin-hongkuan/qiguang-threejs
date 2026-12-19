import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { measureRoute, displayPoint } from "../routes.js";
import { createNavigation } from "../walk.js";
import { stair } from "../villa-stairs.js";

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} ≠ ${b}`);
const { bottom, top, center, first, second } = stair;
const shift = new T.Vector3(0, 5.7, -6.6);

test("上下楼里程含实际高差，拆层仅影响投影，沿楼梯可双向定位", () => {
  const canvas = () => ({ getContext: () => ({ fillRect() {}, clearRect() {} }) });
  const { route3D } = createNavigation(T, new T.Scene(), canvas);
  const low = [bottom + 0.4, center, 1], high = [top - 0.55, center, 2];
  const span = Math.hypot(bottom - top, second - first);
  const p = new T.Vector3(), shown = new T.Vector3();
  for (const [a, b] of [[low, high], [high, low]]) {
    const route = measureRoute(T, route3D(a, b, { strict: true }));
    near(route.total, 0.4 + span + 0.55);
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      route.locate(a === low ? 0.4 + span * t : 0.55 + span * (1 - t), p);
      near(p.x, bottom + (top - bottom) * t);
      near(p.y, first + (second - first) * t);
      near(p.z, center);
      displayPoint(p, shift, shown);
      near(shown.x, p.x);
      near(shown.y, 0.18 + (second - first + shift.y) * t);
      near(shown.z, center + shift.z * t);
      displayPoint(p, new T.Vector3(), shown);
      near(shown.y, p.y + 0.18 - first);
      near(shown.z, center);
    }
    route.locate(route.total, p);
    assert.deepEqual(p, route.points.at(-1));
    route.locate(0, p);
    assert.deepEqual(p, route.points[0]);
  }
});

test("单层路径按水平距离计量，重复折点或通道受阻时不会产生无效游标", () => {
  const cursor = new T.Vector3();
  for (const y of [first, second]) {
    const route = measureRoute(T, [[0, y, 0], [0, y, 0], [3, y, 4]]);
    near(route.total, 5);
    route.locate(2.5, cursor);
    assert.deepEqual(cursor.toArray(), [1.5, y, 2]);
  }
  const blocked = measureRoute(T, []);
  assert.equal(blocked.total, 0);
  assert.equal(blocked.locate(0, cursor), null);
});
