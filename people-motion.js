// 在模型空间求姿态，外层人物节点负责场景中的身高、位置和朝向。
// 骨骼的局部 Y 轴随绑定姿势变化，不能直接用欧拉角覆盖初始旋转。
const { sin, cos, PI, sqrt, min, max, atan2 } = Math;
const tau = 2 * PI;
const clamp = u => min(1, max(0, u));
function smooth(u) {
  u = clamp(u);
  return u * u * (3 - 2 * u);
}
const blend = (a, b, u) => a + u * (b - a);
const approach = (a, b, amount) => a + max(-amount, min(amount, b - a));
const fingerSpread = [-0.19, 0.019, 0.133, 0.211];
// 用实际鞋底求踝点的支撑高度，重塑身材或更换鞋子后不再依赖手工标定表。
// 对走路时可能出现的俯仰角取支撑轮廓，运行时只扫描少量后跟、鞋尖顶点。
function soleProfile(model, foot, side, restPitch) {
  const shoe = model.group.children.find(m => m.name.startsWith("clothes-shoes"));
  const p = shoe.geometry.getAttribute("position"), points = [];
  const c = cos(restPitch), s = sin(restPitch);
  for (let i = 0; i < p.count; i++) {
    if (side * p.getX(i) <= 0 || p.getY(i) > 0.085) continue;
    const y = p.getY(i) - foot.pos.y, z = p.getZ(i) - foot.pos.z;
    points.push([-y * c + z * s, y * s + z * c]);
  }
  const hull = new Set();
  for (let step = -18; step <= 51; step++) {
    const a = cos(step / 100), b = sin(step / 100);
    let best = -Infinity, support;
    for (const point of points) {
      const d = a * point[0] + b * point[1];
      if (d > best) { best = d; support = point; }
    }
    hull.add(support);
  }
  return { sole: [...hull], level: Math.max(...[...hull].map(p => p[0])), restPitch };
}

export function createPerformance(T, model, variant) {
  const male = variant === "zhou";
  const vec = () => new T.Vector3(), quat = () => new T.Quaternion();
  const v = vec(), w = vec(), q = quat(), tmp = quat(), angles = new T.Euler();
  const rotate = (x, y, z, order = "YXZ") => tmp.setFromEuler(angles.set(x, y, z, order));
  // GLTFLoader 会清理节点名中的冒号，生成器则保留 mixamorig: 前缀。
  const nameOf = b => b.name.replace(/^mixamorig:?/, "");
  const map = new Map(model.bones.map(b => [nameOf(b), b]));
  const joints = new Map();
  function joint(name) {
    const b = map.get(name);
    if (joints.has(b)) return joints.get(b);
    const parent = b.parent?.isBone ? joint(nameOf(b.parent)) : null;
    const bind = b.quaternion.clone(), pos = b.position.clone();
    if (parent) {
      bind.premultiply(parent.bind);
      pos.applyQuaternion(parent.bind).add(parent.pos);
    }
    const j = { b, parent, bind, pos, world: quat() };
    joints.set(b, j);
    return j;
  }
  // 输入为相对于绑定姿势的模型空间旋转，写回父关节局部坐标。
  function pose(j, delta) {
    j.world.copy(delta).multiply(j.bind);
    if (j.parent) j.b.quaternion.copy(j.parent.world).invert().multiply(j.world);
    else j.b.quaternion.copy(j.world);
  }
  const hips = joint("Hips"), spine = joint("Spine"), mid = joint("Spine1");
  const chest = joint("Spine2"), neck = joint("Neck"), head = joint("Head");
  const pelvis = quat(), upper = quat();
  const limbs = ["Left", "Right"].map((side, i) => {
    const bone = name => joint(side + name);
    const thigh = bone("UpLeg"), shin = bone("Leg"), foot = bone("Foot");
    const arm = bone("Arm"), fore = bone("ForeArm"), hand = bone("Hand");
    const a = shin.pos.clone().sub(thigh.pos), b = foot.pos.clone().sub(shin.pos);
    const u = fore.pos.clone().sub(arm.pos), f = hand.pos.clone().sub(fore.pos);
    const base = atan2(u.x, -u.y);
    f.applyQuaternion(rotate(0, 0, -base));
    // 从指根构建解剖坐标，分别控制屈指和并指。左右手的掌心方向互为镜像。
    const s = 1 - 2 * i;
    const axis = bone("HandMiddle1").pos.clone().sub(hand.pos).normalize();
    const across = bone("HandIndex1").pos.clone().sub(bone("HandPinky1").pos);
    const palm = axis.clone().cross(across).normalize().multiplyScalar(s);
    const curl = axis.clone().cross(palm);
    const fingers = ["Index", "Middle", "Ring", "Pinky"].flatMap((digit, k) =>
      [1, 2, 3].map(n => {
        const j = bone("Hand" + digit + n);
        const inv = j.parent.bind.clone().invert();
        return { j, axis: curl.clone().applyQuaternion(inv), fan: palm.clone().applyQuaternion(inv),
          rest: j.b.quaternion.clone(), k, n };
      }));
    return { s, thigh, shin, foot, ...soleProfile(model, foot, s, male ? -0.0488 : -0.145), l1: a.length(), l2: b.length(),
      a: a.normalize(), b: b.normalize(), target: vec(), hip: vec(), knee: vec(),
      shoulder: bone("Shoulder"), arm, fore, hand, base, elbow: atan2(f.z, -f.y), fingers };
  });

  const faces = [];
  model.group.traverse(o => {
    if (o.morphTargetDictionary && o.morphTargetInfluences) faces.push(o);
  });
  function morph(name, value) {
    for (const face of faces) {
      const index = face.morphTargetDictionary[name];
      if (index !== undefined) face.morphTargetInfluences[index] = value;
    }
  }
  function expression(clock, hello, alert) {
    const t = clock % 11.7;
    const blink = a => smooth((t - a) / 0.066) - smooth((t - a - 0.086) / 0.122);
    const close = blink(1.93) + blink(5.27) + blink(5.61) + blink(9.43);
    const smile = ((male ? 0.085 : 0.135) + 0.397 * hello) * (1 - alert);
    for (const side of ["Left", "Right"]) {
      morph("eyeBlink" + side, close);
      morph("eyeWide" + side, 0.46 * alert * (1 - close));
      morph("eyeSquint" + side, 0.27 * smile * (1 - close));
      morph("browInnerUp" + side, 0.71 * alert + 0.11 * hello);
      morph("browOuterUp" + side, 0.17 * alert + 0.21 * hello);
      morph("browDown" + side, 0.13 * alert);
    }
    morph("mouthSmile", smile);
    morph("mouthFrown", 0.43 * alert);
    morph("mouthDimple", 0.23 * smile);
    morph("jawOpen", alert * (0.30 + 0.15 * sin(7.4 * clock) + 0.06 * sin(11 * clock))
      + 0.055 * hello * (1 + sin(5.2 * clock)));
  }

  // 支撑脚按场景里的实际位移反向移动。步幅以米为单位，先换算到骨骼的局部坐标。
  const stride = 1.06, stance = 0.595;
  function placeFoot(l, phase, walk, localStride) {
    const { s, foot, target } = l;
    const u = (phase + (s > 0 ? 0.5 : 0)) % 1;
    const swing = clamp((u - stance) / (1 - stance));
    l.drive = cos(tau * (u - 0.045));
    const pitch = walk * (0.44 * (smooth((u - 0.398) / 0.215) - smooth((u - 0.613) / 0.26))
      - 0.14 * (1 - smooth(u / 0.095) + smooth((u - 0.875) / 0.125)));
    // 取倾斜后最低点，避免弧形鞋尖滚动时出现离地和穿地。
    const c = cos(pitch), r = sin(pitch);
    let height = -Infinity;
    for (const point of l.sole) height = max(height, point[0] * c + point[1] * r);
    const roll = l.level * r + (pitch > 0 ? 0.137 : -0.035) * (1 - c);
    l.pitch = pitch + l.restPitch;
    l.yaw = s * blend(0.104, 0.036, walk);
    target.set(s * blend(male ? 0.123 : 0.101, 0.071, walk) + roll * sin(l.yaw),
      foot.pos.y + height - l.level
      + walk * 0.055 * sin(PI * swing) ** 2,
      foot.pos.z + blend(s * 0.032, (stance / 2 - u + smooth(swing)) * localStride, walk)
      + roll * cos(l.yaw));
  }
  function solveLeg(l) {
    const { hip, target, knee, l1, l2, yaw } = l;
    hip.add(hips.b.position);
    const line = v.subVectors(target, hip), d = line.length();
    line.divideScalar(d);
    const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    knee.set(sin(yaw), 0, cos(yaw));
    knee.addScaledVector(line, -knee.dot(line)).normalize()
      .multiplyScalar(sqrt(max(0, l1 * l1 - along * along))).addScaledVector(line, along).add(hip);
    function align(j, original, from, to) {
      q.copy(rotate(0, yaw, 0));
      tmp.setFromUnitVectors(v.copy(original).applyQuaternion(q), w.subVectors(to, from).normalize());
      pose(j, q.premultiply(tmp));
    }
    align(l.thigh, l.a, hip, knee);
    align(l.shin, l.b, knee, target);
    pose(l.foot, rotate(l.pitch, yaw, 0));
  }

  const swingQ = quat(), armQ = quat();
  function moveArm(l, t, walk, gesture, alert) {
    const { s, shoulder, arm, fore, hand, base } = l;
    const lift = s > 0 ? gesture : 0;
    const wave = sin((male ? 5.4 : 6.3) * t) * (0.82 + 0.18 * sin(t * 2.1));
    const swing = walk * l.drive;
    const raise = blend((male ? 0.139 : 0.231) + 0.011 * sin(1.2 * t + s),
      1.44 + 0.85 * alert + 0.057 * wave, lift);
    const pitch = blend((male ? 0.115 : 0.004) + 0.026 * s + 0.019 * sin(t * 1.17 + s) + 0.353 * swing,
      -0.23, lift);
    const twist = blend(-0.21, 1.35, lift);
    const bend = blend(0.34 + 0.11 * walk - 0.094 * swing + 0.23 * alert,
      1.53 - 0.82 * alert + 0.236 * wave, lift);
    pose(shoulder, q.copy(upper).multiply(rotate(0, -s * 0.085 * lift, s * (0.26 + 0.19 * alert) * lift)));
    armQ.copy(upper).multiply(rotate(pitch, s * twist, s * raise, "ZXY"));
    pose(arm, q.copy(armQ).multiply(rotate(0, 0, -base)));
    swingQ.copy(armQ).multiply(rotate(l.elbow - bend, 0, 0));
    pose(fore, q.copy(swingQ).multiply(rotate(0, 0, -base)));
    pose(hand, q.copy(swingQ).multiply(rotate(0.106 - 0.17 * wave * lift,
      s * blend(-0.048, 0.25, lift), -base, "XYZ")));
    for (const { j, axis, fan, rest, k, n } of l.fingers) {
      const curl = (0.088 + 0.022 * k + 0.057 * walk) * (n === 2 ? 1.64 : 1);
      const straighten = n === 1 ? -0.185 : n === 2 ? -0.136 : -0.055;
      j.b.quaternion.setFromAxisAngle(axis, blend(curl, straighten, lift)).multiply(rest);
      if (n === 1) {
        const spread = fingerSpread[k] * (1 - 0.81 * lift);
        j.b.quaternion.premultiply(tmp.setFromAxisAngle(fan, s * spread));
      }
    }
  }

  let alarm, raised, greeting, moving, last, origin;
  function animate(t, { distance = 0, speed = 0, greet = false } = {}) {
    const dt = max(0, t - last);
    last = t;
    raised = approach(raised, alarm ? 1 : 0, dt * (alarm ? 1.86 : 1.41));
    greeting = approach(greeting, greet && !alarm ? 1 : 0, dt * 1.66);
    if (moving === 0 && speed > 0 && dt < 0.4) origin = distance;
    moving = approach(moving, male ? clamp(speed / 0.66) : 0, dt * 2.9);
    const alert = smooth(raised), hello = smooth(greeting) * (1 - alert);
    // 挥手途中收到求助信号时直接向上伸臂，避免切换动作时手臂先落下。
    const walk = smooth(moving), lift = smooth(raised + greeting);
    // resident() 在第一次 resetPose 后才按站高设定等比缩放。
    const localStride = stride / model.group.scale.x;
    const phase = (max(0, distance - origin) / stride + stance / 2 + 0.032 / localStride) % 1;
    const clock = t + (male ? 1.35 : 0);
    const breath = sin(clock * 1.52) + 0.18 * sin(clock * 3.04);
    const weight = sin(tau * (phase - 0.036));
    const yaw = 0.113 * walk * cos(tau * (phase - 0.048));
    const side = blend(0.011 * sin(clock * 0.77) - (male ? 0 : 0.011), -0.029 * weight, walk);
    const roll = blend(-0.012 * sin(clock * 0.77), 0.034 * weight, walk);
    pelvis.copy(rotate(0, yaw, roll));
    pose(hips, pelvis);
    hips.b.position.copy(hips.pos);
    hips.b.position.x += side;
    let height = hips.pos.y - walk * (0.019 + 0.014 * cos(2 * tau * (phase - 0.045)));
    for (const l of limbs) {
      placeFoot(l, phase, walk, localStride);
      const h = l.hip.subVectors(l.thigh.pos, hips.pos).applyQuaternion(pelvis);
      const dx = l.target.x - h.x - hips.b.position.x, dz = l.target.z - h.z - hips.pos.z;
      const reach = l.l1 + l.l2 - 0.0009;
      height = min(height, l.target.y - h.y + sqrt(max(0, reach * reach - dx * dx - dz * dz)));
    }
    hips.b.position.y = height;
    for (const l of limbs) solveLeg(l);
    upper.copy(rotate(0.014 + 0.045 * walk - 0.018 * breath - 0.038 * alert,
      0.033 * sin(clock * 0.69) - 0.93 * yaw - 0.074 * lift,
      0.008 * sin(clock * 0.77) + walk * 0.024 * weight + 0.036 * lift));
    pose(spine, q.copy(pelvis).slerp(upper, 0.33));
    pose(mid, q.copy(pelvis).slerp(upper, 0.68));
    pose(chest, upper);
    const scan = 0.178 * Math.tanh(2.4 * sin(clock * 0.67)) + 0.048 * sin(clock * 1.11);
    q.copy(rotate(0.021 + 0.025 * sin(clock * 0.88) - 0.163 * alert + 0.055 * hello * sin(4.1 * t),
      scan * (1 - 0.58 * walk) * (1 - 0.87 * lift), 0.018 * sin(clock * 0.54) - 0.028 * lift));
    pose(neck, tmp.copy(upper).slerp(q, 0.51));
    pose(head, q);
    expression(clock, hello, alert);
    for (const l of limbs) moveArm(l, clock, walk, lift, alert);
    model.group.updateMatrixWorld(true);
  }
  function resetPose() {
    alarm = false;
    raised = greeting = moving = last = origin = 0;
    animate(0);
  }
  return { animate, resetPose, signal(enabled) { alarm = Boolean(enabled); } };
}
