import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { resident } from "../human.js";

const sizes = { lin: 1.70, zhou: 1.78 };
const sides = ["Left", "Right"];
const bounds = root => new T.Box3().setFromObject(root, true);
const close = (a, b, tolerance = 1e-6) =>
  assert.ok(Math.abs(a - b) <= tolerance, `${a} 与 ${b} 偏差超过 ${tolerance}`);
const range = a => Math.max(...a) - Math.min(...a);

function actor(variant, far = false) {
  const root = resident(T, far, variant);
  const meshes = [];
  root.traverse(o => { if (o.isMesh) meshes.push(o); });
  const { skeleton } = meshes[0];
  const bone = key => skeleton.bones.find(b => b.name.endsWith(key));
  const position = key => bone(key).getWorldPosition(new T.Vector3());
  const face = root.getObjectByName("body");
  const weight = name => face.morphTargetInfluences[face.morphTargetDictionary[name]];
  const pose = () => [
    ...skeleton.bones.flatMap(b => [...b.position.toArray(), ...b.quaternion.toArray()]),
    ...meshes.flatMap(m => m.morphTargetInfluences ?? []),
  ];
  return { root, meshes, skeleton, bone, position, face, weight, pose, ...root.userData };
}

// 在完全相同的骨骼姿势下隔离一个表情，验证它确实移动了可见的蒙皮顶点。
function displacement(face, name) {
  const slot = face.morphTargetDictionary[name], influence = face.morphTargetInfluences[slot];
  const target = face.geometry.morphAttributes.position[slot];
  const v = new T.Vector3();
  let id = 0, largest = 0;
  for (const i of face.geometry.index.array) {
    const length = v.fromBufferAttribute(target, i).lengthSq();
    if (length > largest) { id = i; largest = length; }
  }
  const active = face.getVertexPosition(id, v).applyMatrix4(face.matrixWorld);
  face.morphTargetInfluences[slot] = 0;
  const neutral = face.getVertexPosition(id, new T.Vector3()).applyMatrix4(face.matrixWorld);
  face.morphTargetInfluences[slot] = influence;
  return active.distanceTo(neutral);
}

// 只测当前索引实际引用的顶点。按站姿左右和高度选取足部，不依赖服装或鞋款名。
function footProbe({ meshes }) {
  const v = new T.Vector3(), feet = [[], []];
  for (const mesh of meshes) {
    for (const i of new Set(mesh.geometry.index.array)) {
      mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
      if (v.y < 0.1) feet[v.x > 0 ? 0 : 1].push([mesh, i]);
    }
  }
  assert.ok(feet.every(samples => samples.length > 0));
  return () => feet.map(samples => {
    let bottom = Infinity;
    for (const [mesh, i] of samples) {
      mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
      bottom = Math.min(bottom, v.y);
    }
    return bottom;
  });
}

function triangles(meshes) {
  // 发梢透明层与主发型共享几何，统计几何时只算一次，统计提交量时分别计入。
  const unique = new Set();
  let submitted = 0, geometry = 0;
  for (const { geometry: g } of meshes) {
    const { index, attributes: { position } } = g;
    assert.ok(index.count > 0 && index.count % 3 === 0);
    assert.ok(index.array.every(i => Number.isInteger(i) && i >= 0 && i < position.count));
    submitted += index.count / 3;
    if (!unique.has(g)) geometry += index.count / 3;
    unique.add(g);
  }
  return { submitted, geometry };
}

for (const [variant, height] of Object.entries(sizes)) {
  test(variant + " 两级索引共用蒙皮、骨架和表情，切换后保留姿势", async t => {
    const a = actor(variant);
    await a.ready;
    close(bounds(a.root).max.y, height);
    close(bounds(a.root).min.y, 0);
    const { bones } = a.skeleton;
    assert.ok(bones.length >= 50);
    assert.equal(new Set(bones.map(b => b.name)).size, bones.length);
    const full = triangles(a.meshes);
    const saved = a.meshes.map(m => [m.geometry, m.geometry.index, m.material]);
    for (const mesh of a.meshes) {
      assert.ok(mesh.isSkinnedMesh && mesh.skeleton === a.skeleton);
      const g = mesh.geometry;
      const { position, normal, uv, skinIndex, skinWeight } = g.attributes;
      for (const attr of [position, normal, uv, skinIndex, skinWeight, ...(g.morphAttributes.position ?? [])]) {
        assert.equal(attr.count, position.count);
        assert.ok(attr.array.every(Number.isFinite));
      }
      assert.ok(skinIndex.array.every(i => Number.isInteger(i) && i >= 0 && i < bones.length));
      assert.ok(skinWeight.array.every(x => x >= 0 && x <= 1));
      for (let i = 0; i < skinWeight.count; i++)
        close(skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i), 1);
    }
    a.animate(1, { greet: true });
    const before = a.pose();
    a.setDetail(true);
    const low = triangles(a.meshes);
    t.diagnostic(`三角形近/远，按几何 ${full.geometry}/${low.geometry}，按绘制提交 ${full.submitted}/${low.submitted}`);
    assert.ok(low.geometry < full.geometry / 3 && low.submitted < full.submitted / 3);
    assert.deepEqual(a.pose(), before);
    const direct = actor(variant, true);
    assert.deepEqual(triangles(direct.meshes), low);
    a.meshes.forEach((m, i) => {
      assert.equal(m.geometry, saved[i][0]);
      assert.notEqual(m.geometry.index, saved[i][1]);
      assert.equal(m.material, saved[i][2]);
      assert.equal(m.skeleton, a.skeleton);
    });
    a.setDetail(false);
    assert.deepEqual(a.pose(), before);
    a.meshes.forEach((m, i) => assert.equal(m.geometry.index, saved[i][1]));
  });

  test(variant + " 站立、眨眼、问好、连续求助与复位", () => {
    const a = actor(variant);
    const initial = a.pose(), feet = footProbe(a);
    const chest = a.bone("Spine2").quaternion.clone(), head = a.bone("Head").quaternion.clone();
    const restSmile = a.weight("mouthSmile");
    for (const s of sides) {
      const hand = a.position(s + "Hand");
      assert.ok(hand.y < 0.59 * height && Math.abs(hand.x) < 0.19 * height);
      assert.ok(hand.y < a.position(s + "ForeArm").y);
    }
    let blink = 0;
    for (let i = 1; i <= 100; i++) {
      a.animate(i / 30);
      const closure = Math.min(a.weight("eyeBlinkLeft"), a.weight("eyeBlinkRight"));
      if (closure > 0.95 && !blink) blink = displacement(a.face, "eyeBlinkLeft");
    }
    assert.ok(blink > 0.005 && a.weight("eyeBlinkLeft") < 0.1);
    assert.ok(a.bone("Spine2").quaternion.angleTo(chest) > 0.005);
    assert.ok(a.bone("Head").quaternion.angleTo(head) > 0.01);
    feet().forEach(y => close(y, 0));
    a.animate(4.1, { greet: true });
    assert.ok(a.weight("mouthSmile") > restSmile + 0.35);
    assert.ok(displacement(a.face, "mouthSmile") > 0.003);
    assert.ok(a.position("LeftHand").y > 0.84 * height);
    const sweep = [], speech = [];
    for (let i = 0; i <= 90; i++) {
      a.signal(true);
      a.animate(4.1 + i / 45, { greet: true });
      const wrist = a.position("LeftHand");
      assert.ok(wrist.y > 0.8 * height);
      if (i < 30) continue;
      assert.ok(wrist.y > height);
      const middle = a.position("LeftHandMiddle1");
      sweep.push(middle.x);
      const across = a.position("LeftHandIndex1").sub(a.position("LeftHandPinky1"));
      assert.ok(middle.sub(wrist).cross(across).normalize().z > 0.82);
      assert.ok(a.weight("mouthFrown") > 0.3 && a.weight("browInnerUpLeft") > 0.5);
      assert.ok(a.weight("mouthSmile") < 0.1);
      speech.push(a.weight("jawOpen"));
    }
    assert.ok(range(sweep) > 0.12 && range(speech) > 0.18);
    assert.ok(displacement(a.face, "jawOpen") > 0.001);
    feet().forEach(y => close(y, 0));
    a.signal(false);
    a.animate(7.2);
    assert.ok(a.position("LeftHand").y < 0.59 * height);
    close(a.weight("jawOpen"), 0);
    close(a.weight("mouthSmile"), restSmile);
    a.signal(true);
    a.animate(8);
    a.resetPose();
    assert.deepEqual(a.pose(), initial);
  });
}

test("身高缩放改变后平撑位移仍按实际行进米数抵消", () => {
  const a = actor("zhou");
  const group = a.face.parent;
  group.scale.multiplyScalar(1.08);
  group.position.y *= 1.08;
  const ankle = [];
  for (const distance of [0, 0.05]) {
    a.root.position.z = distance;
    a.animate(1 + distance / 0.92, { distance, speed: 0.92 });
    ankle.push(a.position("RightFoot"));
  }
  close(ankle[0].distanceTo(ankle[1]), 0);
});

for (const far of [false, true]) {
  test(`周先生${far ? "远" : "近"}景巡航中支撑脚锁地，双腿交替迈步，减速后双脚落定`, t => {
    const a = actor("zhou", far);
    const feet = footProbe(a), knees = [], peak = [0, 0], support = [null, null], counts = [0, 0];
    const ankleY = sides.map(s => a.position(s + "Foot").y);
    let distance = 0, error = 0, slip = 0, opposite = 0;
    for (let i = 0; i <= 195; i++) {
      const speed = 0.92 * Math.min(1, (195 - i) / 35);
      if (i) distance += speed / 60;
      a.root.position.z = distance;
      a.animate(1 + i / 60, { speed, distance });
      a.root.updateMatrixWorld(true);
      const level = feet();
      error = Math.max(error, Math.abs(Math.min(...level)));
      if (i > 160) continue;
      const ankles = sides.map(s => a.position(s + "Foot"));
      for (let j = 0; j < 2; j++) {
        peak[j] = Math.max(peak[j], level[j]);
        // 以踝高辨认平撑段，比较整段相对首帧的位移，防止每帧微滑积累。
        if (Math.abs(ankles[j].y - ankleY[j]) < 1e-7) {
          support[j] ??= ankles[j];
          slip = Math.max(slip, support[j].distanceTo(ankles[j]));
          counts[j]++;
        } else support[j] = null;
      }
      const knee = a.position("RightLeg");
      knees.push(a.position("RightUpLeg").sub(knee).angleTo(ankles[1].clone().sub(knee)));
      const step = ankles[0].z - ankles[1].z;
      if (Math.abs(step) > 0.45) {
        assert.ok(step * (a.position("LeftHand").z - a.position("RightHand").z) < 0);
        opposite++;
      }
    }
    t.diagnostic(`最大接地误差 ${(error * 1000).toFixed(3)} mm，平撑滑移 ${(slip * 1000).toFixed(3)} mm`);
    assert.ok(error < (far ? 0.001 : 0.0001));
    assert.ok(slip < 0.0001 && counts.every(n => n > 30));
    assert.ok(peak.every(y => y > 0.045) && range(knees) > 0.55 && opposite > 10);
    feet().forEach(y => close(y, 0, 0.001));
    a.animate(5, { distance, greet: true });
    assert.ok(a.position("LeftHand").y > 1.5);
    a.animate(6, { distance });
    assert.ok(a.position("LeftHand").y < 1.03);
  });
}
