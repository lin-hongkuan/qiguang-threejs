import { resident } from "./human.js";

// 两级索引共用蒙皮、骨架和纹理，切换远近时不重置姿势。
function character(T, scene, variant) {
  const root = resident(T, false, variant);
  scene.add(root);
  let distant = false;
  function detail(low) {
    if (distant === low) return;
    distant = low;
    root.userData.setDetail(low);
  }
  return { root, detail };
}

const west = -7.8, east = 3.55, speed = 0.92, turnTime = 1.7;
const approach = (v, goal, amount) => v + Math.max(-amount, Math.min(amount, goal - v));
export function createResidents(T, scene) {
  const a = character(T, scene, "lin"), b = character(T, scene, "zhou");
  const lin = a.root, zhou = b.root;
  lin.position.set(0.62, 0.025, 2.38);
  lin.rotation.y = -0.48;
  let last, velocity, distance, direction, wait, heading;
  let walking, greetTime, linTime;
  function reset() {
    lin.userData.resetPose();
    zhou.userData.resetPose();
    last = undefined;
    velocity = distance = wait = greetTime = linTime = 0;
    walking = true;
    direction = 1;
    heading = Math.PI / 2;
    zhou.rotation.y = heading;
    zhou.position.set(-4.6, 3.2, 0.93);
  }
  reset();
  function addShadows(material) {
    for (const actor of [lin, zhou]) {
      const shadow = new T.Mesh(new T.PlaneGeometry(0.84, 0.83), material);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.005;
      actor.add(shadow);
    }
  }
  function tick(t, cam, eco, alarm, shift) {
    const dt = last === undefined ? 0 : Math.min(0.12, Math.max(0, t - last));
    last = t;
    linTime = Math.max(0, linTime - dt);
    a.detail(!alarm && cam.position.distanceToSquared(lin.position) > (eco ? 11 : 19) ** 2);
    lin.userData.animate(t, { greet: linTime > 0 });
    if (!zhou.visible) return;
    greetTime = Math.max(0, greetTime - dt);
    const forward = walking && greetTime <= 0;
    // 在端点前按剩余距离制动，停稳后转身。步态使用实际位移。
    if (forward && wait > 0) {
      wait = Math.max(0, wait - dt);
      if (!wait) direction *= -1;
    }
    const x = zhou.position.x;
    const left = Math.max(0, direction > 0 ? east - x : x - west);
    let goal = forward && !wait ? direction * Math.PI / 2 : 0;
    if (wait && wait < 0.58 && forward) goal = -direction * Math.PI / 2;
    if (velocity < 0.05 || forward) heading = approach(heading, goal, 3.6 * dt);
    const ready = forward && !wait && Math.abs(heading - goal) < 0.25;
    const target = ready ? Math.min(speed, Math.sqrt(3.08 * left)) : 0;
    velocity = approach(velocity, target, 1.65 * dt);
    const dx = Math.min(left, dt * velocity);
    if (left - dx < 0.001 && !wait && forward) wait = turnTime;
    distance += dx;
    zhou.position.set(x + direction * dx, 3.2 + shift.y, 0.93 + shift.z);
    zhou.rotation.y = heading;
    b.detail(cam.position.distanceToSquared(zhou.position) > (eco ? 11 : 19) ** 2);
    zhou.userData.animate(t, { speed: velocity, distance, greet: greetTime > 0.28 });
  }
  return {
    lin, zhou, addShadows, tick, reset,
    greet(who) { if (who === "lin") linTime = 3.4; else greetTime = 4.1; },
    setWalking(value) { walking = value; greetTime = 0; },
    get walking() { return walking; },
    get speed() { return velocity; },
    get distance() { return distance; },
  };
}
