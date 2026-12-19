import { grandPiano } from "./villa-furniture-piano.js";

// 从远山、夕阳和湖面反光生成银幕纹理。数据在初始化时生成一次，场景切换仅更新材质。
function lakeFilm(T) {
  const w=768, h=432, data=new Uint8Array(w*h*4);
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const {sin,cos}=Math;
  for(let i=0;i<w;i++) {
    const x=i/w;
    const ridge=k=>0.417+0.09*k+0.058*sin(12*x+k*3)+0.03*cos(38*x+k)+0.012*sin(89*x-k)+0.005*cos(227*x);
    const far=ridge(0), mid=ridge(1), near=ridge(2);
    for(let j=0;j<h;j++){
      const y=j/h, d=Math.hypot((x-0.611)*w/h,y-0.322);
      const shine=Math.max(0,1-d/0.36);
      let rgb=mix([27,68,105],[252,151,107],Math.min(1,y*2.15));
      rgb=mix(rgb,[255,196,122],shine*shine);
      if(d<0.086) rgb=[255,242,179];
      if(y>far) rgb=[178,115,119];
      if(y>mid) rgb=[106,88,115];
      if(y>near) rgb=[44,59,83];
      if(y>0.656){
        const ripple=sin(520*y+sin(376*y+12*x)+3*sin(x*43));
        rgb=mix([222,139,116],[29,73,101],Math.min(1,(y-0.652)*2.94+ripple*0.054));
        if(Math.abs(x-0.611+0.024*sin(j*11))<0.061+0.023*sin(j*7) && ripple>0.1)
          rgb=mix(rgb,[255,222,157],0.91);
      }
      const p=((h-1-j)*w+i)*4;
      for(let k=0;k<3;k++) data[p+k]=rgb[k];
      data[p+3]=255;
    }
  }
  const map=new T.DataTexture(data,w,h);
  map.colorSpace=T.SRGBColorSpace;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

export function buildVillaInterior(kit) {
  const {T, part,box,oval,cyl,mesh,rod,plant,white,oak,brass,green}=kit;
  const furniture=[], overhead=[];
  const pi=Math.PI;
  const walnut=0x70422e, ash=0xd2a676, cream=0xece1cf, linen=0xdbcab3;
  const jade=0x34655e, sea=0x709990, ink=0x1d3136, slate=0x3e525d;
  const clay=0xc67650, amber=0xe4b264, milk=0xffefc6;
  function room(name, list=furniture){
    const group=part("二层 · "+name);
    group.position.y=3.2;
    list.push(group);
    return group;
  }
  function rim(x,y,z,r,t,c) {
    const ring=mesh(new T.TorusGeometry(r,t,6,32),c,x,y,z);
    ring.rotation.x=pi/2;
    return ring;
  }
  function carpet(x,z,w,d,c,b) {
    box(x,0.007,z,w,0.014,d,c,0.007);
    for(const s of [-1,1]){
      box(x,0.015,z+s*(d/2-0.067),w-0.114,0.002,0.019,b);
      box(x+s*(w/2-0.067),0.015,z,0.019,0.002,d-0.15,b);
      for(let i=0;i<8;i++)
        box(x+(i-3.5)*w/9,0.015,z+s*(d/2-0.136),w/17,0.002,0.013,b);
    }
  }
  function books(x,y,z,c=jade) {
    for(const [i,tint] of [c,cream,clay].entries()){
      const a=box(x,y+0.019+0.038*i,z,0.282-i*0.021,0.038,0.199,tint,0.004);
      a.rotation.y=i*0.155;
    }
  }
  function lamp(x,y,z) {
    cyl(x,y+0.015,z,0.103,0.03,brass);
    cyl(x,y+0.148,z,0.012,0.236,brass);
    cyl(x,y+0.347,z,0.108,0.184,milk,0.158);
    rim(x,y+0.256,z,0.157,0.006,brass);
    cyl(x,y+0.448,z,0.023,0.018,brass);
  }
  function cup(x,y,z,c) {
    cyl(x,y+0.006,z,0.063,0.012,walnut);
    cyl(x,y+0.043,z,0.046,0.062,c,0.029);
    cyl(x,y+0.075,z,0.04,0.002,0x8c4823);
    rim(x,y+0.074,z,0.044,0.003,amber);
  }
  function stems(x,y,z,c) {
    oval(x,y+0.104,z,0.101,0.118,0.101,c);
    cyl(x,y+0.197,z,0.047,0.116,c,0.065);
    rim(x,y+0.255,z,0.047,0.005,brass);
    for(let i=0;i<3;i++){
      const u=x+(i-1)*0.158, h=y+0.486+0.127*(i%2), v=z+0.067*Math.cos(i*3);
      rod([x,y+0.245,z],[u,h,v],0.004,walnut);
      for(let j=0;j<5;j++){
        const t=1-0.116*j, s=j%2 ? -1 : 1;
        oval(x+(u-x)*t+s*0.03,y+0.245+(h-y-0.245)*t+0.026,z+(v-z)*t,0.023,0.056,0.013,j===0?clay:green).rotation.z=-s*0.746;
      }
    }
  }
  // 影音室。实木吸音条、软包墙、三席躺椅与左右独立音箱。
  room("影音室 · 家庭影院");
  box(-9.862,1.392,-2,0.113,2.78,3.77,ink);
  box(-9.775,1.38,-2,0.105,1.727,2.971,0x101a21,0.025);
  const film=lakeFilm(T);
  const projection=new T.MeshBasicMaterial({map:film,color:0xffffff,toneMapped:false});
  const idle=new T.MeshStandardMaterial({color:0x26343c,roughness:0.42});
  const screen=mesh(new T.PlaneGeometry(2.845,1.6),idle,-9.716,1.38,-2);
  screen.rotation.y=pi/2;
  screen.name="影音室 · 银幕";
  screen.castShadow=false;
  const cinema={screen,setPlaying(on){screen.material=on?projection:idle;}};
  for(let i=0;i<9;i++) {
    const x=-9.513+i*0.491;
    box(x,1.41,-3.859,0.473,2.734,0.113,i%2?slate:ink,0.041);
    if(i%3===1) box(x,1.56,-3.794,0.018,1.774,0.019,amber);
  }
  for(let i=0;i<23;i++) box(-5.118,1.418,-3.751+i*0.151,0.087,2.776,0.092,i%3?walnut:oak);
  carpet(-7.459,-2.095,3.47,3.122,0x38505c,sea);
  box(-9.502,0.178,-2,0.454,0.356,2.712,walnut,0.03);
  box(-9.274,0.182,-2,0.032,0.243,1.987,ink,0.018);
  box(-9.487,0.409,-2,0.203,0.106,1.658,0x26363a,0.03);
  for (const z of [-3.575,-0.425]) {
    box(-9.434,0.566,z,0.424,1.132,0.339,0x243139,0.033);
    for(const [y,r] of [[0.246,0.12],[0.553,0.12],[0.89,0.071]]) {
      cyl(-9.212,y,z,r,0.025,brass).rotation.z=pi/2;
      cyl(-9.189,y,z,r*0.884,0.028,0x11191f).rotation.z=pi/2;
      oval(-9.173,y,z,0.034,r*0.364,r*0.364,slate);
    }
  }
  for(let i=0;i<3;i++){
    const z=-3.195+i*0.773;
    box(-6.14,0.179,z,0.931,0.33,0.75,ink,0.055);
    box(-6.243,0.393,z,0.827,0.191,0.669,0x986146,0.09);
    box(-5.811,0.692,z,0.221,0.816,0.662,0x815039,0.096).rotation.z=-0.199;
    box(-5.839,1.004,z,0.207,0.257,0.592,0xb17853,0.082).rotation.z=-0.13;
  }
  for(let i=0;i<4;i++){
    const z=-3.5815+i*0.773;
    box(-6.19,0.302,z,0.88,0.578,0.111,0x603e30,0.048);
    cyl(-6.463,0.592,z,0.042,0.008,brass);
    cyl(-6.463,0.598,z,0.033,0.005,ink);
  }


  // 水疗卫浴。回转剖面保留浴缸内腔，椭圆池沿和水面使用相同比例。
  room("水疗卫浴 · 浸浴区");
  const stone=0xd9ddcf;
  const wash=0x8fbbb6;
  const bath=-3.55;
  // 窗下竖向釉面砖与搁板，深色砖缝衬托白瓷池沿。
  box(-3.5,0.819,-3.907,2.837,1.638,0.025,jade);
  for(let i=0;i<21;i++) {
    box(-4.85+i*0.135,0.816,-3.886,0.131,1.626,0.022,[sea,0x7ba097,0x74938d][i%3],0.007);
  }
  box(-3.5,1.651,-3.884,2.838,0.027,0.067,brass);
  box(-3.5,0.931,-3.798,2.812,0.041,0.185,ash,0.009);
  for(const [i,c] of [cream,clay,white].entries()){
    const x=-2.422-0.149*i, h=0.137+0.041*i;
    cyl(x,0.952+h/2,-3.79,0.053,h,c);
    cyl(x,0.967+h,-3.79,0.036,0.03,brass);
  }
  function bowl(x,y,z,sx,sy,sz,c){
    const profile=[[0,0],[0.681,0],[0.737,0.04],[0.81,0.175],[0.98,0.863],[1,0.959],[0.99,1],[0.915,1],[0.908,0.942],[0.743,0.251],[0.661,0.144],[0,0.144]];
    const shell=mesh(new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),48),c,x,y,z);
    shell.scale.set(sx,sy,sz);
  }
  bowl(bath,0,-3.131,1.058,0.628,0.585,white);
  const water=cyl(bath,0.491,-3.131,1,0.016,wash);
  water.scale.set(0.92,1,0.51);
  for(let i=0;i<3;i++) rim(-4.117,0.499,-3.132,0.061+i*0.066,0.003,0xbce0d3).scale.y=0.63;
  cyl(-4.761,0.45,-3.134,0.024,0.9,brass);
  cyl(-4.761,0.023,-3.134,0.081,0.046,brass);
  rod([-4.761,0.893,-3.134],[-4.114,0.893,-3.134],0.022,brass);
  cyl(-4.114,0.853,-3.134,0.022,0.092,brass);
  box(-3.108,0.65,-3.131,0.242,0.044,1.17,ash,0.015);
  for(const z of [-3.076,-3.345]){
    cyl(-3.108,0.733,z,0.063,0.122,cream);
    cyl(-3.108,0.802,z,0.003,0.016,ink);
  }
  // 落地浴柜、台上盆、铜边镜和瓶罐。
  box(-2.325,0.375,-1.361,0.506,0.75,1.617,jade,0.022);
  box(-2.356,0.782,-1.361,0.57,0.064,1.664,stone,0.014);
  for(const y of [0.239,0.576]){
    box(-2.586,y,-1.361,0.023,0.317,1.539,sea,0.01);
    box(-2.609,y+0.086,-1.361,0.035,0.018,0.391,brass);
  }
  bowl(-2.383,0.814,-1.346,0.222,0.13,0.345,white);
  cyl(-2.383,0.834,-1.346,0.026,0.004,brass);
  cyl(-2.124,0.958,-1.346,0.018,0.29,brass);
  rod([-2.124,1.092,-1.346],[-2.319,1.092,-1.346],0.018,brass);
  cyl(-2.109,1.617,-1.346,0.477,0.071,brass).rotation.z=pi/2;
  cyl(-2.148,1.617,-1.346,0.457,0.011,0xb6d6da).rotation.z=pi/2;
  for(const [i,c] of [green,clay,ink].entries()){
    const z=-0.698-i*0.118;
    cyl(-2.326,0.895,z,0.044,0.162,c);
    cyl(-2.326,0.989,z,0.027,0.026,brass);
    cyl(-2.326,0.887,z,0.045,0.055,cream);
  }
  plant(-2.339,0.814,-1.954,0.454);
  box(-4.794,0.407,-1.468,0.245,0.814,0.465,white,0.057);
  box(-4.794,0.817,-1.468,0.089,0.011,0.174,brass,0.005);
  oval(-4.497,0.22,-1.468,0.29,0.22,0.21,white);
  oval(-4.474,0.423,-1.468,0.304,0.047,0.231,stone);
  oval(-4.474,0.454,-1.468,0.302,0.04,0.229,white);
  rod([-4.815,1.477,-1.873],[-4.815,1.477,-1.053],0.019,brass);
  for(const z of [-1.873,-1.053]) rod([-4.929,1.477,z],[-4.815,1.477,z],0.019,brass);
  for(const z of [-1.631,-1.295]){
    box(-4.801,1.213,z,0.055,0.566,0.292,cream,0.023);
    box(-4.771,1.012,z,0.006,0.024,0.286,sea);
  }
  carpet(-3.5,-2.206,1.243,0.55,linen,cream);

  // 客卧。床架、分层软装、床头两侧小几和枕边书。
  room("客卧 · 暮色双人床");
  carpet(0.481,-2.334,2.641,2.596,0xc0b29f,cream);
  box(0.542,0.719,-3.787,1.899,1.438,0.193,walnut,0.054);
  for(let i=0;i<7;i++)
    box(-0.25+i*0.264,0.916,-3.658,0.253,0.958,0.105,jade,0.045);
  box(0.542,0.159,-2.571,1.675,0.29,2.038,walnut,0.043);
  box(0.542,0.307,-2.571,1.809,0.081,2.148,ash,0.024);
  box(0.542,0.451,-2.571,1.74,0.223,2.102,white,0.087);
  for(const x of [0.139,0.945]){
    box(x,0.703,-3.29,0.747,0.207,0.489,cream,0.1).rotation.x=0.274;
    box(x,0.667,-3.112,0.706,0.167,0.395,white,0.081).rotation.x=0.212;
  }
  box(0.542,0.593,-2.213,1.797,0.179,1.458,cream,0.083);
  box(0.542,0.686,-2.805,1.791,0.099,0.265,white,0.046);
  box(0.542,0.69,-1.906,1.808,0.058,0.573,sea,0.025);
  for(const z of [-2.104,-2.066,-1.731,-1.693]) box(0.542,0.721,z,1.762,0.005,0.012,cream);
  for(const x of [-0.548,1.628]){
    cyl(x,0.266,-3.289,0.161,0.532,oak,0.222);
    cyl(x,0.565,-3.289,0.259,0.066,ash);
    if(x>0) lamp(x,0.598,-3.289);
    else books(x,0.598,-3.289);
  }
  // 实墙段上的铜框装饰画，窗前保持通透。
  box(0.586,2.041,-3.884,1.413,0.798,0.051,brass);
  box(0.586,2.041,-3.852,1.368,0.752,0.018,cream);
  cyl(0.359,2.141,-3.832,0.151,0.016,clay).rotation.x=pi/2;
  for(let i=0;i<3;i++)
    oval(0.197+i*0.342,1.854,-3.827+i*0.007,0.291,0.101+0.023*i,0.011,[sea,jade,ink][i]).rotation.z=(i-1)*0.225;
  box(-1.665,1.192,-2.401,0.51,2.384,1.583,oak,0.018);
  for(const z of [-2.793,-2.009]){
    box(-1.384,1.192,z,0.05,2.321,0.773,linen,0.013);
    box(-1.339,1.191,(z+2.401)*0.24-2.401,0.044,0.492,0.019,brass);
  }
  plant(1.497,0,-0.616,0.934);


  // 茶室。榻席分缝、矮桌、藤编蒲团和独立茶盘。
  room("茶室 · 临窗茶席");
  for(const x of [3.511,4.797]) for(const z of [-2.859,-1.571]){
    box(x,0.026,z,1.278,0.052,1.278,ash,0.014);
    for(let i=0;i<26;i++) box(x,0.053,z-0.6+0.048*i,1.23,0.002,0.014,0xc79768);
    for(const s of [-1,1]) box(x+0.618*s,0.056,z,0.038,0.008,1.255,walnut);
  }
  for(const x of [3.448,4.86]){
    box(x,0.23,-2.215,0.136,0.356,0.627,walnut,0.015);
    box(x,0.11,-2.215,0.145,0.024,0.637,brass);
  }
  box(4.154,0.453,-2.215,1.783,0.09,0.847,oak,0.033);
  box(4.154,0.501,-2.215,1.777,0.006,0.306,jade);
  box(4.153,0.532,-2.215,0.797,0.056,0.517,walnut,0.026);
  for(let i=0;i<16;i++) box(3.807+i*0.046,0.566,-2.215,0.037,0.012,0.466,oak);
  for(const x of [3.897,4.395]) for(const z of [-2.342,-2.088]) cup(x,0.572,z,cream);
  oval(4.15,0.651,-2.226,0.123,0.09,0.107,clay);
  cyl(4.15,0.732,-2.226,0.062,0.028,walnut,0.079);
  cyl(4.15,0.761,-2.226,0.022,0.041,clay);
  rod([4.226,0.649,-2.226],[4.34,0.739,-2.226],0.021,clay);
  mesh(new T.TorusGeometry(0.058,0.012,6,18),walnut,4.023,0.676,-2.226);
  stems(4.83,0.504,-2.215,cream);
  for(const x of [3.661,4.645]) for(const z of [-3.08,-1.35]){
    cyl(x,0.135,z,0.337,0.158,walnut,0.308);
    for(let i=0;i<4;i++) rim(x,0.094+i*0.031,z,0.314+0.004*i,0.014,i%2?ash:oak);
    oval(x,0.226,z,0.348,0.094,0.348,jade);
    rim(x,0.259,z,0.322,0.009,sea);
    cyl(x,0.318,z,0.026,0.006,amber);
  }
  plant(5.412,0,-3.416,0.967);
  box(2.289,0.349,-2.036,0.419,0.698,1.942,walnut,0.034);
  box(2.311,0.727,-2.036,0.462,0.058,2.005,ash,0.015);
  for(const [i,c] of [jade,cream,clay].entries()){
    const z=-1.286-i*0.317;
    cyl(2.311,0.885,z,0.104,0.258,c);
    cyl(2.311,1.025,z,0.109,0.032,brass);
    cyl(2.311,0.89,z,0.106,0.062,linen);
  }
  stems(2.309,0.756,-2.67,sea);
  box(2.101,1.766,-2.036,0.048,1.358,0.826,cream);
  for(const y of [1.086,2.446]) rod([2.125,y,-2.523],[2.125,y,-1.549],0.027,walnut);
  cyl(2.134,2.02,-2.188,0.158,0.012,clay).rotation.z=pi/2;
  for(let i=0;i<3;i++)
    oval(2.142+i*0.012,1.443,-2.259+i*0.19,0.011,0.176+0.083*i,0.171,[sea,green,jade][i]);

  // 楼梯书廊。柜门、搁板、书脊烫金、陶器和陈列品共用一次静态合批。
  room("楼梯书廊 · 藏书与陶艺");
  box(-3.236,1.261,3.883,2.304,2.522,0.054,walnut);
  for(let i=0;i<4;i++)
    box(-4.37+i*0.756,1.261,3.694,0.036,2.522,0.427,oak);
  for(let i=0;i<6;i++)
    box(-3.236,0.535+i*0.393,3.668,2.298,0.035,0.387,ash);
  const covers=[0xb6c3af,clay,ink,cream,jade,amber,0x966b58,0x6a8a95];
  for(let col=0;col<3;col++){
    const x=-3.992+col*0.756;
    box(x,0.256,3.671,0.716,0.512,0.369,walnut,0.017);
    box(x,0.391,3.471,0.207,0.019,0.031,brass);
    for(let row=0;row<5;row++){
      const y=0.5525+row*0.393;
      if(row===3 && col===1){
        const ring=mesh(new T.TorusGeometry(0.129,0.023,8,28),brass,x,y+0.178,3.667);
        ring.rotation.y=0.23;
        box(x,y+0.021,3.667,0.258,0.042,0.163,ink);
      }else if((row*5+col)%4===0) {
        books(x-0.162,y,3.658);
        oval(x+0.146,y+0.107,3.658,0.099,0.107,0.099,sea);
        cyl(x+0.146,y+0.223,3.658,0.046,0.117,sea,0.056);
      } else {
        for(let i=0;i<11;i++){
          const n=i*11+row*7+col*5;
          const h=0.225+(n%7)*0.014;
          const bx=x-0.296+i*0.057;
          box(bx,y+h/2,3.646,0.054,h,0.241,covers[n%8]);
          box(bx,y+h-0.051,3.522,0.036,0.013,0.009,brass);
        }
      }
    }
  }
  // 起居琴厅。窗下沙发和小茶几收在通往露台的步道西侧。
  room("起居琴厅 · 窗边休息区");
  carpet(-0.741,2.804,2.411,1.951,0x859e91,linen);
  box(-0.756,0.154,3.298,1.962,0.28,0.848,walnut,0.069);
  box(-0.756,0.524,3.683,2.07,0.824,0.226,linen,0.107);
  for(const x of [-1.714,0.202]) box(x,0.346,3.299,0.196,0.664,0.907,linen,0.095);
  for(const x of [-1.183,-0.329]){
    box(x,0.389,3.216,0.845,0.221,0.734,cream,0.089);
    box(x,0.724,3.455,0.849,0.519,0.241,cream,0.112).rotation.x=0.144;
  }
  for(const x of [-1.416,-0.101])
    box(x,0.689,3.278,0.341,0.386,0.154,x< -1?clay:jade,0.072).rotation.x=0.316;
  cyl(-0.767,0.208,2.294,0.173,0.388,walnut,0.268);
  cyl(-0.767,0.426,2.294,0.394,0.048,cream);
  rim(-0.767,0.413,2.294,0.394,0.008,brass);
  books(-0.861,0.45,2.215);
  cup(-0.531,0.45,2.36,sea);

  const piano=grandPiano(kit,room("起居琴厅 · 三角钢琴"));
  // 一张顶点透明度网格承载家具的柔和接触阴影，按地板、榻席和地毯分别定高。
  room("软装 · 接触阴影");
  const positions=[], colors=[], indices=[];
  for(const [x,z,rx,rz,y] of [
    [-6.192,-2.427,0.885,1.467,0.018],[-9.427,-2,0.486,1.836,0.003],
    [-3.55,-3.131,1.264,0.733,0.003],[-4.509,-1.468,0.418,0.387,0.003],
    [0.54,-2.532,1.247,1.336,0.019],[1.497,-0.616,0.325,0.325,0.004],
    [4.154,-2.215,1.128,0.714,0.061],[5.412,-3.416,0.329,0.329,0.003],
    [-0.756,3.233,1.154,0.655,0.018],[-0.767,2.294,0.516,0.463,0.018],
    [4.598,2.748,1.217,1.012,0.004],[3.365,2.8,0.417,0.657,0.004],
    [4.01,2.185,0.207,0.207,0.005],[4.01,3.415,0.207,0.207,0.005],
    [5.45,2.357,0.204,0.204,0.005],
  ]) {
    const base=positions.length/3;
    positions.push(x,y,z);
    colors.push(0.062,0.039,0.023,0.62);
    for(let i=0;i<24;i++) {
      const angle=i*pi/12;
      positions.push(x+rx*Math.cos(angle),y,z+rz*Math.sin(angle));
      colors.push(0.062,0.039,0.023,0);
      indices.push(base,base+1+(i+1)%24,base+1+i);
    }
  }
  const shadeGeometry=new T.BufferGeometry();
  shadeGeometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  shadeGeometry.setAttribute("color",new T.Float32BufferAttribute(colors,4));
  shadeGeometry.setIndex(indices);
  const shade=mesh(shadeGeometry,new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,
  }),0,0,0);
  shade.castShadow=shade.receiveShadow=false;
  shade.raycast=()=>{};
  // 吊灯与屋顶一起隐藏，避免遮挡平面和剖视镜头。
  room("灯饰 · 茶室与琴厅",overhead);
  for(const [x,z,y,r] of [[4.135,-2.215,2.147,0.309],[3.918,2.723,2.29,0.372],[-0.76,2.365,2.206,0.265]]){
    cyl(x,2.813,z,0.075,0.054,brass);
    rod([x,2.815,z],[x,y,z],0.007,brass);
    oval(x,y,z,r,0.167,r,milk);
    for(const s of [-1,1]) rim(x,y+s*0.068,z,r*0.914,0.008,brass);
    cyl(x,y-0.17,z,0.044,0.025,brass);
  }
  return {furniture,overhead,piano,cinema};
}
