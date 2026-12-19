// 南翼檐下和东庭共用一套洞石、木格栅和古铜灯具。按原建筑剖切边界分组。
export function buildCourtyard(kit) {
  const { T, box, part, mesh, dark, oak, brass } = kit;
  const detail = [part("庭院 · 入口铭牌与引路灯")], facade = [];
  const stone = [0xf1e6cf, 0xe9dcc3, 0xeadfc9, 0xf6ecd8];
  const timber = [oak, 0xc78850, 0xb37142, 0xd09961];
  const graphite = 0x394945, lamp = 0xffe0a4;
  const glow = haloMaterial(T);
  const path = lighting(T, detail[0], glow);

  // 入口沿用西侧矮墙的收头，铭牌让开步道和地下回用管的投影线。
  box(-1.84, 0.124, 10.955, 1.126, 0.748, 0.236, stone[1]);
  box(-1.84, 0.512, 10.955, 1.164, 0.028, 0.269, graphite);
  for (let i = 0; i < 4; i++)
    box(-2.36 + i * 0.074, 0.244, 11.106, 0.05, 0.508, 0.066, timber[i]);
  box(-1.695, 0.266, 11.096, 0.751, 0.38, 0.046, brass);
  const plaque = mesh(new T.PlaneGeometry(0.724, 0.352), nameplate(T), -1.695, 0.266, 11.121);
  plaque.castShadow = false;
  path.south(-1.695, 0.436, 11.127, 1.01, 0.58, 0.13);
  path.south(-1.695, 0.454, 11.126, 0.633, 0.008, 0.7, true);

  // 坡道端使用既有灯柱。新增灯具都落在固定草坪上，避开检修盖板。
  for (const [x, z] of [[-1.24,5.59], [1.24,5.59], [1.29,10.91], [-1.323,7.37], [6.1,7.88]]) {
    const existing = z === 5.59, y = existing ? 0.37 : 0.221;
    if (!existing) {
      box(x, -0.046, z, 0.104, 0.408, 0.104, dark);
      box(x, 0.221, z, 0.114, 0.126, 0.114, lamp);
      box(x, 0.309, z, 0.163, 0.05, 0.163, graphite);
      box(x, 0.148, z, 0.137, 0.025, 0.137, brass);
      box(x, -0.223, z, 0.175, 0.054, 0.175, dark);
    }
    const edge = existing ? 0.081 : 0.06;
    for (const s of [-1,1]) {
      path.south(x, y, z + s*edge, 0.11, 0.121, 1, true);
      path.east(x + s*edge, y, z, 0.11, 0.121, 1, true);
    }
    path.south(x, y, z + edge, 0.69, 0.69, 0.42);
    path.ground(x, -0.239, z, 1.96, 1.56, 0.255);
  }
  path.finish();

  facade.push(part("庭院 · 南翼种植屋面"));
  meadow(kit);
  const cladding = part("庭院 · 洞石窗套与格栅壁灯");
  facade.push(cladding);
  const wash = lighting(T, cladding, glow);

  // 窗台滴水线和短挑檐，格栅严格落在净窗宽以外。
  for (const x of [-8.04, -3.96]) {
    box(x, 0.349, 9.122, 3.063, 0.052, 0.216, stone[2]);
    box(x, 2.606, 9.124, 3.128, 0.108, 0.251, dark);
    box(x, 2.536, 9.137, 3.042, 0.032, 0.18, oak);
    wash.south(x, 2.534, 9.23, 2.955, 0.015, 0.54, true);
  }
  for (const x of [-9.8, -2.2]) {
    for (let i = 0; i < 4; i++)
      box(x, 0.36 + 0.712 * i, 9.113, 0.557, 0.702, 0.066, stone[i]);
    box(x, 1.57, 9.176, 0.109, 0.786, 0.068, dark);
    box(x, 1.57, 9.22, 0.052, 0.67, 0.022, lamp);
    wash.south(x, 1.57, 9.234, 0.053, 0.67, 1, true);
    wash.south(x, 1.57, 9.15, 0.63, 2.21, 0.35);
  }
  box(-6, 1.437, 9.11, 1.096, 2.874, 0.06, graphite);
  for (let i = 0; i < 8; i++)
    box(-6.466 + i * 0.133, 1.437, 9.195, 0.082, 2.836, 0.11, timber[i % 4]);

  // 东墙石材分缝与二楼齐平，配电盒和电池之间保留明管与检修区。
  for (const [a, b] of [[-3.97, -2.59], [-2.59, -1.19], [0.875, 2.268], [2.796, 3.985]]) {
    for (let i = 0; i < 4; i++)
      box(6.108, 0.36 + 0.712 * i, (a+b)/2, 0.056, 0.701, b-a-0.012, stone[i]);
  }
  // 浅色金属背板盖住剖面矮墙收边，紧贴接线盒背面。
  box(6.091, 1.435, 0.103, 0.012, 2.87, 1.527, 0xc1c3b6);
  for (const z of [-3.28, 1.576]) {
    box(6.176, 1.58, z, 0.08, 1.19, 0.139, dark);
    box(6.226, 1.58, z, 0.021, 1.043, 0.055, lamp);
    wash.east(6.24, 1.58, z, 0.055, 1.043, 1, true);
    wash.east(6.142, 1.58, z, 1.42, 2.45, 0.3);
  }
  // 新风机的检修盖宽 1.27 m，南边一排格栅在水泵回管上方收口。
  for (const [a, sill] of [[-1.126, 0], [2.334, 1]]) {
    const center = a + 0.198, mid = (2.87+sill)/2;
    box(6.1, mid, center, 0.04, 2.87-sill, 0.528, graphite);
    for (let i=0; i<4; i++)
      box(6.173, mid, a + 0.132*i, 0.106, 2.832-sill, 0.071, timber[i%4]);
    if (sill) box(6.16, sill, center, 0.16, 0.048, 0.528, dark);
  }
  wash.south(0, 2.571, 4.81, 1.847, 0.025, 1, true);
  wash.south(0, 2.27, 4.111, 1.58, 1.66, 0.16);
  wash.finish();

  return {
    detail, facade,
    tick(day) {
      glow.opacity = 1 - T.MathUtils.smoothstep(day, 0.01, 0.64);
      glow.visible = glow.opacity > 0;
      plaque.material.emissiveIntensity = glow.opacity * 0.48;
    },
  };
}

function nameplate(T) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const pen = c.getContext("2d");
  pen.fillStyle = "#243d39";
  pen.fillRect(0, 0, 512, 256);
  pen.fillStyle = "#ffe8b6";
  pen.textAlign = "center";
  pen.font = 'bold 128px "Microsoft YaHei", sans-serif';
  pen.fillText("栖 光", 256, 155);
  pen.font = '26px sans-serif';
  pen.fillText("Q I    G U A N G", 256, 213);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshLambertMaterial({ map, emissiveMap: map, emissive: 0xffe2be });
}

// 光带取径向贴图的中心像素，光晕取整张。每组仅一次透明绘制，不额外增加点光源。
function haloMaterial(T) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const pen = c.getContext("2d");
  const fade = pen.createRadialGradient(32,32,0,32,32,32);
  for (const [r, a] of [[0,1],[0.18,0.78],[0.5,0.33],[0.8,0.056],[1,0]])
    fade.addColorStop(r, `rgba(255,255,255,${a})`);
  pen.fillStyle = fade;
  pen.fillRect(0,0,64,64);
  return new T.MeshBasicMaterial({
    map: new T.CanvasTexture(c), vertexColors: true, blending: T.AdditiveBlending,
    transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
  });
}

function lighting(T, group, material) {
  const pos = [], uv = [], colors = [], indices = [];
  function patch(x, y, z, w, h, value, strip, axis) {
    const i = pos.length/3;
    for (const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
      let u = a*w/2, v = b*h/2;
      if (axis === 1) {
        // 检修口掀开时，光斑只落在余下的地面，外缘也裁齐场地边界。
        if (z + h/2 > 7.2) u = x < 1.6 ? Math.min(u,1.6-x) : Math.max(u,5.6-x);
        v = Math.max(v,z-11.3);
      }
      pos.push(x + (axis===0 ? 0 : u), y + (axis===1 ? 0 : v),
        z + (axis===2 ? 0 : axis===0 ? -u : -v));
      uv.push(strip ? 0.5 : u/w+0.5, strip ? 0.5 : v/h+0.5);
      colors.push(value, value * 0.58, value * 0.19);
    }
    indices.push(i, i+1, i+2, i, i+2, i+3);
  }
  return {
    east: (x,y,z,w,h,v,s) => patch(x,y,z,w,h,v,s,0),
    ground: (x,y,z,w,h,v,s) => patch(x,y,z,w,h,v,s,1),
    south: (x,y,z,w,h,v,s) => patch(x,y,z,w,h,v,s,2),
    finish() {
      const geo = new T.BufferGeometry();
      geo.setIndex(indices);
      geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
      geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      const layer = new T.Mesh(geo, material);
      layer.raycast = () => {};
      group.add(layer);
    },
  };
}

// 两块原有育苗盘上铺连续的地被。每簇随局部坡势取色，穗头和小花与叶片共用一个网格。
function meadow({ T, box, mesh }) {
  let seed = 6451;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const pos = [], colors = [], faces = [];
  const palette = [0x425f39, 0x699347, 0x96ad5a, 0xbfd176, 0x609274, 0x9ebc90,
    0xe0c57e, 0xffefbd, 0xfffcdf, 0xffbc62, 0xe99979].map(c => new T.Color(c));
  function vertex(x, y, z, c, k = 1) {
    const { r, g, b } = palette[c];
    colors.push(k*r, k*g, k*b);
    pos.push(x, y, z);
    return pos.length/3 - 1;
  }
  // 细长弯叶，根部较暗，朝向随丛生中心作螺旋变化。
  function blade(x,y,z,a,r,h,w,c) {
    const u = Math.cos(a), v = Math.sin(a);
    const i = vertex(x,y,z,0);
    vertex(x+r*u*0.36-w*v,y+h*0.68,z+r*v*0.36+w*u,c,0.73);
    vertex(x+r*u*0.36+w*v,y+h*0.68,z+r*v*0.36-w*u,c);
    vertex(x+r*u,y+h,z+r*v,c,1.27);
    faces.push(i,i+1,i+2,i+1,i+3,i+2);
  }
  function bloom(x,y,z,h,c,spike) {
    const dx = random()*0.075, dz = random()*0.071-0.035;
    const u = x+dx, v = z+dz, top = y+h;
    const i = vertex(x-0.008,y,z,0);
    vertex(x+0.008,y,z,2);
    vertex(u,top,v,3);
    faces.push(i,i+1,i+2);
    const w = spike ? 0.023 : 0.047, length = spike ? 0.127 : 0.039;
    vertex(u+dx*0.64,top+length,v+dz*0.45,c,1.14);
    for (let j=0; j<5; j++) {
      const a = 2*Math.PI*j/5;
      vertex(u+w*Math.cos(a),top+length*0.48,v+w*Math.sin(a),c,0.8+0.25*random());
      const p = i+4+j, q = i+4+(j+1)%5;
      faces.push(i+2,p,q,i+3,q,p);
    }
  }
  for (const center of [-8.223, -3.777]) {
    box(center,3.257,6.735,3.507,0.068,4.586,0x576c3b);
    for (const s of [-1,1]) {
      box(center+1.762*s,3.24,6.735,0.026,0.135,4.631,0x655542);
      box(center,3.24,6.735+s*2.304,3.5,0.135,0.024,0x655542);
    }
    const nx = 18, nz = 24;
    for (let j=0; j<=nz; j++) {
      for (let i=0; i<=nx; i++) {
        const edge = !i || !j || i===nx || j===nz;
        const x = center+(i/nx-0.5)*3.502 + (edge ? 0 : (random()-0.5)*0.135);
        const z = 6.735+(j/nz-0.5)*4.584 + (edge ? 0 : (random()-0.5)*0.135);
        const wave = Math.sin(x*2.5+z*1.8+Math.sin(z*3.2)) + Math.cos(z*1.7-x*1.6)*0.59;
        const y = 3.298 + (edge ? 0 : 0.027 + wave*0.012 + random()*0.038);
        const n = vertex(x,y,z,wave < -0.55 ? 0 : wave > 0.92 ? 2 : 1,0.67+0.24*random());
        if (i && j) faces.push(n-nx-2,n-1,n,n-nx-2,n,n-nx-1);
      }
    }
    // 叶尖留在盘沿以内，东南角空出通向雨水斗的落水口。
    for (let j=0; j<22; j++) {
      for (let i=0; i<16; i++) {
        const x = center + (i - 7.5 + 0.9*random()-0.45)*0.198;
        const z = 6.735 + (j - 10.5 + 0.9*random()-0.45)*0.193;
        if (x > -2.43 && z > 8.62) continue;
        const band = Math.sin(2.5*x+1.8*z+Math.sin(3.2*z)) + 0.59*Math.cos(1.7*z-1.6*x);
        const sage = band < -0.55, tall = band > 0.48;
        const h = (tall ? 0.184 : 0.116) + random()*0.085;
        const a = random()*6.28;
        for (let k=0; k<7; k++)
          blade(x,3.295,z,a+2.4*k,0.066+random()*0.109,h*(1.15-0.073*k),
            sage ? 0.043 : 0.022+0.015*random(),(sage ? 4 : tall ? 2 : 1) + k%2);
        if (tall && random()<0.32)
          bloom(x,3.31,z,h+random()*0.085,random()<0.7 ? 6 : 7,true);
        if (sage && random()<0.19) {
          const c = random()<0.65 ? 8 : random()<0.56 ? 9 : 10;
          for (let k=0; k<4; k++)
            bloom(x+0.074*Math.cos(a+1.57*k),3.31,z+0.071*Math.sin(a+1.57*k),h+random()*0.113,c,false);
        }
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setIndex(faces);
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const grass = mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),0,0,0);
  grass.castShadow = false;
}
