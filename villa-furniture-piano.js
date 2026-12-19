import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// 琴手向东坐，键盘沿 +z 从 A0 至 C8 排列，所有高度以完成面为零点。
export function grandPiano({ T, box, cyl, rod, mesh, brass }, room) {
  const lacquer = 0x172128, trim = 0x344248, gold = 0xd9a961, felt = 0x9e4e43;
  const pi = Math.PI;
  const hinge = 2.075;
  const center = 2.8;

  // 三只锥腿配脚轮，暗色琴架与前端键床。
  for (const [x,z] of [[4.01,2.185],[4.01,3.415],[5.45,2.357]]) {
    cyl(x,0.04,z,0.04,0.046,brass).rotation.x = pi/2;
    cyl(x,0.096,z,0.052,0.07,gold);
    cyl(x,0.363,z,0.071,0.47,lacquer,0.047);
    box(x,0.617,z,0.16,0.094,0.16,trim,0.017);
  }
  box(4.085,0.663,center,0.47,0.094,1.45,lacquer,0.016);
  box(3.848,0.681,center,0.007,0.008,1.425,gold);
  box(4.205,0.853,center,0.167,0.286,1.45,lacquer,0.014);
  box(4.118,0.828,center,0.012,0.014,1.426,brass);
  box(4.11,0.768,center,0.021,0.015,1.31,felt);
  for (const z of [2.13,3.47]) box(3.987,0.754,z,0.274,0.093,0.11,lacquer,0.017);
  for (const z of [2.706,2.894]) box(4.197,0.388,z,0.073,0.49,0.043,lacquer,0.01);
  box(4.178,0.128,center,0.127,0.076,0.29,trim,0.015);
  for (const z of [2.73,2.8,2.87]) rod([4.12,0.124,z],[3.948,0.079,z],0.019,gold);

  // 以同一条贝塞尔轮廓放样底板、音板、侧壁和琴盖，绕长边铰链翻起。
  const outline = new T.Shape();
  outline.moveTo(0,0);
  outline.lineTo(1.08,0);
  outline.bezierCurveTo(1.49,0, 1.54,-0.45, 1.238,-0.623);
  outline.bezierCurveTo(1.033,-0.744, 0.83,-0.787, 0.70,-1.025);
  outline.bezierCurveTo(0.56,-1.29, 0.627,-1.45, 0.414,-1.45);
  outline.lineTo(0,-1.45);
  outline.closePath();
  function board(y, depth, color, angle=0) {
    const geo = new T.ExtrudeGeometry(outline, {depth,bevelEnabled:false,curveSegments:12});
    geo.rotateX(-pi/2);
    const board = mesh(geo,color,4.26,y,hinge);
    board.rotation.x = angle;
    return board;
  }
  board(0.644,0.072,lacquer);
  board(0.716,0.024,0xd09a55);
  const edge = outline.getPoints(12).map(p=>new T.Vector3(p.x,0,-p.y));
  for (let i=1;i<edge.length;i++) {
    const a=edge[i-1], b=edge[i], c=a.clone().lerp(b,0.5);
    const beam=box(4.26+c.x,0.858,hinge+c.z,a.distanceTo(b)+0.005,0.283,0.033,lacquer);
    beam.rotation.y = -Math.atan2(b.z-a.z,b.x-a.x);
  }
  for (let i=0;i<36;i++) {
    const z=2.157+i*0.036;
    const len=1.285-0.857*(1+Math.tanh((i-17)/6))/2;
    box(4.325+len/2,0.825,z,len,0.004,0.004,i<12 ? 0x8b5130 : 0xf1d593);
  }
  for (const [z,x] of [[2.144,5.51],[2.48,5.59],[2.77,5.23],[3.05,4.898],[3.445,4.752]])
    rod([4.321,0.846,z],[x,0.846,z+0.013],0.024,brass);
  board(1.003,0.013,gold,-0.435);
  board(1.018,0.036,lacquer,-0.435);
  rod([4.72,0.986,3.489],[4.48,1.533,3.214],0.019,trim);
  for (const x of [4.36,4.87,5.27]) box(x,1,hinge,0.125,0.045,0.052,brass,0.009);

  // 乐谱架，展开的纸页和两行五线谱。
  box(4.235,1.155,center,0.025,0.288,0.69,trim,0.012).rotation.z=-0.145;
  box(4.132,1.009,center,0.2,0.026,0.694,lacquer,0.009);
  for (let page=0;page<2;page++) {
    const z=2.666+page*0.268;
    box(4.21,1.158,z,0.012,0.274,0.266,0xf5ecd4).rotation.z=-0.145;
    for (const y of [1.104,1.196]) {
      const paperX = h => 4.2+(h-1.158)*0.146;
      for (let i=-2;i<=2;i++) {
        const h=y+i*0.009;
        box(paperX(h),h,z,0.003,0.0014,0.226,trim);
      }
      for (let i=0;i<9;i++) {
        const h=y+0.0045*((page*5+i*7)%11-5), note=z-0.093+i*0.024;
        box(paperX(h)-0.002,h,note,0.003,0.007,0.011,lacquer);
        box(paperX(h+0.013)-0.002,h+0.013,note+0.005,0.003,0.031,0.0018,lacquer).rotation.z=-0.145;
      }
    }
  }

  // 键盘仅一次绘制，使用实例编号映射音高，按键时绕靠内侧的轴转动。
  const keyBase = new RoundedBoxGeometry(1,1,1,1,0.047);
  keyBase.scale(0.228,0.04,0.0223);
  const keys = new T.InstancedMesh(
    keyBase,
    new T.MeshStandardMaterial({roughness:0.34}), 88,
  );
  keys.name="三角钢琴 · A0–C8";
  // 键盘按局部坐标排布，原点锚在已有实体键床上。
  keys.position.set(3.988,0.735,center);
  keys.instanceMatrix.setUsage(T.DynamicDrawUsage);
  keys.castShadow=keys.receiveShadow=true;
  room.add(keys);
  const pitches=[], dummy=new T.Object3D(), color=new T.Color();
  const blackNotes = new Set([1,3,6,8,10]);
  let nextWhite=0;
  for(let midi=21;midi<=108;midi++) {
    const black=blackNotes.has(midi%12);
    const z=2.1864+(nextWhite+(black?0:0.5))*0.0236;
    if(!black) nextWhite++;
    pitches.push({black,z,active:null});
  }
  function setKey(midi,down=true) {
    const i=midi-21, key=pitches[i];
    if (!Number.isInteger(midi) || !key || key.active===down) return;
    key.active=down;
    const {black,z}=key;
    const len=black ? 0.105 : 0.228;
    const angle=down ? (black ? 0.092 : 0.049) : 0;
    dummy.rotation.z=angle;
    dummy.position.set(4.102-len/2*Math.cos(angle),(black ? 0.769 : 0.735)-len/2*Math.sin(angle),z).sub(keys.position);
    dummy.scale.set(len/0.228,black ? 0.95 : 1,black ? 0.013/0.0223 : 1);
    dummy.updateMatrix();
    keys.setMatrixAt(i,dummy.matrix);
    keys.setColorAt(i,color.setHex(down ? 0x42ebb3 : black ? 0x10161d : 0xfff6df));
    keys.instanceMatrix.needsUpdate=keys.instanceColor.needsUpdate=true;
  }
  function reset() { for (let midi=21;midi<=108;midi++) setKey(midi,false); }
  reset();
  // 皮面琴凳与包铜脚套。
  for (const x of [3.226,3.504]) for(const z of [2.485,3.115]) {
    box(x,0.028,z,0.052,0.056,0.052,gold);
    box(x,0.242,z,0.052,0.372,0.052,lacquer);
  }
  box(3.365,0.429,center,0.407,0.077,0.795,lacquer,0.018);
  box(3.365,0.502,center,0.423,0.084,0.812,0x513c32,0.039);
  for (const x of [3.281,3.449]) for(let i=0;i<4;i++)
    cyl(x,0.544,2.533+i*0.178,0.011,0.005,0x886142);
  return {keys,setKey,reset};
}
