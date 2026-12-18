import { test } from "node:test";
import assert from "node:assert/strict";
import { stepWater } from "../water.js";

const pool = () => ({
  rain: 60, pump: false, dry: false, stored: 480, collected: 0, reused: 0, spill: 0,
});

test("屋面集水、满池溢流、喷灌与空池保护", () => {
  const s = pool();
  stepWater(s, 100);
  assert.equal(s.stored, 2400);
  assert.equal(s.spill, 480);
  s.pump = true;
  stepWater(s, 1);
  assert.equal(s.stored, 2384);
  assert.equal(s.reused, 40);
  s.rain = 0;
  stepWater(s, 60);
  assert.equal(s.stored, 0);
  assert.equal(s.dry, true);
  assert.equal(s.pump, false);
  assert.equal(s.reused, 2424);
  s.rain = 120;
  stepWater(s, 1);
  assert.equal(s.stored, 48);
  assert.equal(s.pump, false);
});

test("切换雨强、启停水泵后仍满足水量平衡", () => {
  const s = pool();
  for (let i = 0; i < 500; i++) {
    s.rain = (i % 25) * 5;
    s.pump = i % 4 < 2;
    stepWater(s, (i % 17) * 0.7);
    assert.ok(s.stored >= 0 && s.stored <= 2400);
    assert.ok(Math.abs(480 + s.collected - s.stored - s.reused - s.spill) < 1e-7);
  }
});
