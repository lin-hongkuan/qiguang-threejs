import { test } from "node:test";
import assert from "node:assert/strict";
import { createVillaMusic } from "../villa-music.js";

// 只模拟音频时钟和 Web Audio 接口，不依赖声卡或浏览器。
class Clock extends EventTarget {
  state = "running";
  currentTime = 0;
  sampleRate = 48000;
  async resume() {}
  async close() { this.state = "closed"; }
  createBuffer(_, length) { return { getChannelData: () => new Float32Array(length) }; }
  createGain() {
    const param = {
      setValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {},
      linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
    };
    return {
      gain: param, pan: param, threshold: param, knee: param, ratio: param,
      Q: param, frequency: param, delayTime: param,
      connect: node => node, start() {}, stop() {},
    };
  }
}
for (const name of ["Oscillator","BufferSource","DynamicsCompressor","BiquadFilter","StereoPanner","Delay"]) {
  Clock.prototype["create" + name] = Clock.prototype.createGain;
}

function setup(t) {
  const changes = [], keys = new Set(), pressed = [], released = [];
  const music = createVillaMusic({
    setKey(key, down) {
      if (down) keys.add(key);
      else keys.delete(key);
      (down ? pressed : released).push(key);
    },
    reset() { keys.clear(); },
  }, value => changes.push(value));
  const clock = new Clock();
  const original = globalThis.AudioContext;
  globalThis.AudioContext = class { constructor() { return clock; } };
  t.after(() => {
    music.stop();
    if (original === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = original;
  });
  return { music, clock, changes, keys, pressed, released };
}

test("主题随音频时钟演奏，最后一键抬起后自动结束", async t => {
  const { music, clock, changes, keys, pressed, released } = setup(t);
  assert.equal(await music.play(), true);
  for (let i = 0; i < 25 * 30 && music.playing; i++) {
    clock.currentTime = i / 30;
    music.tick();
  }
  assert.ok(clock.currentTime >= 15 && clock.currentTime < 25);
  assert.deepEqual(changes, [true, false]);
  assert.equal(pressed.length, 70);
  assert.deepEqual(pressed.sort(), released.sort());
  assert.equal(keys.size, 0);
});

test("单键检查音域，连按可回弹，密集点击限制复音，停止后允许重播", async t => {
  const { music, clock, changes, keys, pressed } = setup(t);
  for (const bad of [20, 109, NaN, 64.5, null]) assert.equal(await music.note(bad), false);
  assert.ok(await music.note(60));
  clock.currentTime = .15;
  music.tick();
  assert.ok(keys.has(60));
  await music.note(60);
  assert.ok(!keys.has(60));
  clock.currentTime = .22;
  music.tick();
  assert.deepEqual(pressed, [60, 60]);
  for (let i = 21; i <= 108; i++) assert.ok(await music.note(i));
  clock.currentTime = .3;
  music.tick();
  assert.equal(keys.size, 12);
  assert.ok(keys.has(108));
  assert.deepEqual(changes, []);
  await music.play();
  await music.play();
  music.stop();
  assert.equal(keys.size, 0);
  assert.deepEqual(changes, [true, false, true, false]);
});

test("启动挂起可立即取消，拒绝或不支持音频时恢复空闲", async t => {
  const { music, clock, changes } = setup(t);
  clock.state = "suspended";
  clock.resume = () => new Promise(() => {});
  const pending = music.play();
  music.stop();
  assert.equal(await pending, false);
  assert.equal(clock.state, "closed");
  clock.resume = async () => { throw new Error("拒绝播放"); };
  assert.equal(await music.play(), false);
  delete globalThis.AudioContext;
  assert.equal(await music.play(), false);
  assert.equal(music.playing, false);
  assert.deepEqual(changes, [true, false, true, false]);
});
