import test from "node:test";
import assert from "node:assert/strict";
import { comfort, dailyEnergy, energyAt, solarChart } from "./analytics.js";

function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} ≠ ${expected}`);
}

test("四个图层均有十一个分区，读数与色标对应", () => {
  for (const hour of [6, 7, 10, 12, 15, 19, 21]) {
    for (const metric of [0, 1, 2, 3]) {
      const { values, colors, labels } = comfort(metric, hour, 24, true);
      for (const list of [values, colors, labels]) assert.equal(list.length, 11);
      assert.ok(values.every(Number.isFinite));
      assert.ok(colors.every((v) => /^#[0-9a-f]{6}$/.test(v)));
      assert.ok(labels.every((v) => !/NaN|undefined/.test(v)));
    }
  }
  const cool = comfort(0, 10, 24, true);
  assert.match(cool.summary, /十一区均值 24\.7°C/);
  comfort(0, 10, 24, false).values.forEach((v, i) => near(v - cool.values[i], 1.2));
  assert.match(comfort(3, 7, 24, true).summary, /健身房/);
  assert.match(comfort(3, 15, 24, true).summary, /画室/);
  assert.equal(comfort(0, 6, 18, true).colors[3], "#308ff5");
  assert.equal(comfort(0, 12, 30, false).colors[2], "#ed5337");
});

test("无储能时保持原有光伏曲线，余电不计收益", () => {
  const day = dailyEnergy(2.4, true);
  assert.equal(day.generation.toFixed(1), "64.1");
  assert.equal(day.saving.toFixed(2), "15.68");
  assert.equal(day.grid.toFixed(1), "31.5");
  assert.equal(day.avoided, day.direct);
  assert.equal(day.charged, 0);
  assert.equal(day.discharged, 0);
  const noon = energyAt(12, 2.4, true);
  assert.equal(noon.gen, 8.4);
  assert.equal(noon.surplus, 6);
  assert.equal(noon.grid, 0);
  assert.equal(energyAt(19, 2.4, true).grid, 2.4);
  assert.doesNotMatch(solarChart(12, 2.4, true), /电池/);
});

test("储能在有余电时充电、满电时停充、入夜后放电", () => {
  const at = (hour) => energyAt(hour, 2.4, true, true);
  assert.equal(at(12).charge, 3);
  assert.equal(at(12).surplus, 3);
  assert.equal(at(16).charge, 0);
  assert.equal(at(16).soc, 100);
  assert.equal(at(19).grid, 0);
  assert.equal(at(19).discharge, 2.4);
  assert.equal(at(23).stored, 0);
  assert.equal(at(23).grid, 2.4);
  const html = solarChart(19, 2.4, true, true);
  assert.match(html, /日购电 20\.1 kWh/);
  assert.match(html, /日省 ¥22\.52/);
  assert.match(html, /多省 ¥6\.84/);
  assert.match(html, /电池剩余 8\.1 千瓦时/);
});

test("不同负载与光伏开关下，输入输出守恒且储能满足容量和功率上限", () => {
  for (const load of [0.5, 2.4, 4, 5.5, 8.4, 9]) {
    for (const pv of [false, true]) {
      const d = dailyEnergy(load, pv, true);
      assert.equal(d.levels.length, 97);
      assert.equal(d.levels[0], 0);
      near(d.generation, d.direct + d.charged + d.unused);
      near(d.levels.at(-1), d.charged * 0.95 - d.discharged / 0.95);
      near(d.grid + d.direct + d.discharged, 24 * load);
      near(d.saving, (24 * load - d.grid) * 0.6);
      if (!pv) assert.equal(d.saving, 0);
      for (const [hour] of d.points) {
        const e = energyAt(hour, load, pv, true);
        assert.equal(e.stored, d.levels[hour * 4]);
        assert.ok(e.stored >= 0 && e.stored <= 12);
        assert.ok(e.charge <= 3 && e.discharge <= 3);
        assert.equal(e.charge * e.discharge, 0);
        near(e.gen, e.direct + e.charge + e.surplus);
        near(load, e.direct + e.discharge + e.grid);
      }
    }
  }
});
