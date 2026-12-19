import { buildCanopy } from "./villa-canopy.js";
// 东庭净池 3.6 × 10 m。在一个平面上求折射光线与池壁、踏步的交点，
// 用交点的米制坐标铺砖，避免透明层排序和二次渲染整个场景。
function makeWater({ T, group, mesh }) {
  const water = group("庭院 · 泳池水面");
  const uniforms = { seconds: { value: 0 }, day: { value: 1 } };
  const surface = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec3 world;
      void main() {
        world = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
      }
    `,
    fragmentShader: `
      varying vec3 world;
      uniform float day, seconds;

      // 交叉行进波，叠加较短的毛细波。
      vec2 waves(vec2 p, float t) {
        vec2 u = mat2(3.8, -2.2, 2.1, 4.8) * p;
        vec2 v = mat2(6.1, -9.3, 9.2, 5.1) * p;
        vec2 a = sin(u + vec2(t, -.83*t) + .7*cos(v.yx*.42 + .6*t));
        vec2 b = cos(v + vec2(-1.28*t, 1.12*t) + a.yx);
        return .042*a + .025*b + .012*sin(v.yx*2.1 + b + 1.7*t);
      }
      float caustic(vec2 p, float t) {
        vec2 u = mat2(5.8, -2.7, 3.1, 5.1)*p;
        u += 1.28*sin(u.yx*1.17 + vec2(-.52,.63)*t + .46*cos(u*.71+t*.36));
        vec2 d = abs(cos(u + .6*sin(1.44*u.yx + .41*t)));
        float k = min(d.x, d.y);
        float aa = smoothstep(.07,.9,fwidth(k));
        float beam = .65/(1.+21.*k*k) + .35/(1.+185.*k*k);
        return mix(beam, .24, aa);
      }
      float grid(vec2 uv) {
        vec2 px = max(fwidth(uv), vec2(.002));
        vec2 edge = .5 - abs(fract(uv) - .5);
        vec2 seam = (1. - smoothstep(.014 - .5*px, .014 + .5*px, edge))
                  * (1. - smoothstep(.13, .62, px));
        return max(seam.x, seam.y);
      }
      void main() {
        vec2 p = world.xz - vec2(9.2, -2.);
        vec2 side = vec2(3.6, 10.);
        float t = seconds * 1.16;
        vec3 view = normalize(cameraPosition-world);
        vec2 wave = waves(p, t);
        vec3 normal = normalize(vec3(wave.x, 1., wave.y));
        vec3 ray = refract(-view, normal, .75);
        vec2 dir = ray.xz / max(.01,-ray.y);
        vec2 dist = mix(p, side-p, step(vec2(0.),dir)) / max(abs(dir),vec2(.0001));
        float depth = min(1.4,min(dist.x,dist.y));
        // 南端四级通宽台阶，沿光线依次检查台阶顶面与立面。
        bool riser = false;
        for (int i=0; i<4; ++i) {
          float top = .28 + .28*float(i);
          float z = 9.6 - .4*float(i);
          if (top >= depth) continue;
          if (p.y + top*dir.y >= z) {
            depth = top;
            break;
          }
          if (p.y + depth*dir.y >= z) {
            depth = (z-p.y)/dir.y;
            riser = true;
            break;
          }
        }
        vec2 hit = p+depth*dir;
        bool wall = riser || depth >= min(dist.x,dist.y);
        vec2 uv = wall ? vec2(!riser && dist.x<dist.y ? hit.y : hit.x,depth) : hit;
        vec2 tile = uv*5.;
        float tint = fract(dot(floor(tile), vec2(.3721,.6817)));
        vec3 base = mix(vec3(.12,.77,.70),vec3(.009,.29,.43),depth*.69);
        base *= .95 + .10*tint - .22*grid(tile);
        if (wall) {
          base *= .72;
          if (!riser && depth < .2) base *= vec3(.4,.56,.8);
        }
        float sun = caustic(uv, t) + .33*caustic(uv.yx*1.51, -t*.68);
        vec2 edge = min(p,side-p);
        float d = min(edge.x,edge.y);
        float ambient = .59+.41*smoothstep(0.,.36,d);
        vec3 color = (base + vec3(.20,.35,.30)*sun*sun)*ambient*(.19+.81*day);
        // 与西边金属扶手坐标一致。求水下两根立柱与三个横踏板在折射射线上的最近点。
        if (p.x < 1.26 && abs(p.y-7.115)<1.36) {
          vec2 q = p - vec2(.29,7.115);
          float h=0., err=1.;
          for (int i=0; i<2; ++i) {
            vec2 post = q + vec2(0., i == 0 ? .295 : -.295);
            float y = clamp(-dot(post,dir)/max(.0001,dot(dir,dir)),0.,min(.92,depth));
            float delta = length(post+dir*y)-.025;
            if (delta < err) {
              h = y;
              err = delta;
            }
          }
          for (int i=1; i<=3; ++i) {
            float y = .29*float(i);
            vec2 tread = abs(q+y*dir) - vec2(.061,.295);
            float delta = max(tread.x,tread.y);
            if (delta < err && y<depth) {
              h = y;
              err = delta;
            }
          }
          float fade = 1.-smoothstep(-.006,.006,err);
          color = mix(color,vec3(.22,.52,.54)*(.19+.81*day),fade*(1.-h*.54));
        }
        // 两侧壁灯在夜间投出水下扇形光晕。
        vec2 lamp = vec2(edge.x, mod(p.y,2.)-1.);
        color += vec3(.10,.58,.65)*(1.-day)/(1.+dot(lamp,lamp)*9.);
        float fresnel = pow(1.-clamp(dot(view,normal),0.,1.),4.);
        vec3 sky = mix(vec3(.05,.13,.20),vec3(.76,.94,1.),day);
        color = mix(color, sky, .036+.67*fresnel);
        float glint = smoothstep(.069,.1,dot(wave,vec2(.72,.69)));
        color += vec3(.83,.93,.96)*glint*(.18+.82*day);
        gl_FragColor = vec4(color,1.);
        #include <colorspace_fragment>
      }
    `,
  });
  const plane = mesh(new T.PlaneGeometry(3.6, 10), surface, 11, -.225, 3, water);
  plane.rotation.x = -Math.PI / 2;
  plane.castShadow = plane.receiveShadow = false;
  return {
    water,
    tick(t, day) {
      uniforms.seconds.value = t;
      uniforms.day.value = day;
    },
  };
}

export function buildPool(kit) {
  const { T, box, cyl, rod, mesh, part, white, dark, oak, brass, green } = kit;
  const pi = Math.PI;
  part("庭院 · 东庭花境");
  box(11.3, -.675, 2.5, 6, .49, 17.6, 0xf4efde);
  box(11.3, -.34, 2.5, 6, .18, 17.6, 0x99b876);
  for (const [x,z,w,d] of [
    [11.018,-6.054,6.106,.094], [14.07,2.52,.095,17.01], [11.21,11.089,5.82,.097],
  ]) {
    box(x,-.151,z,w,.198,d,0xad9977);
    box(x,-.036,z,w+.026,.04,d+.026,0xeee3ca);
  }
  buildCanopy(kit, "pool");
  const terrace = part("庭院 · 柚木平台与泳池");
  const deck = -.159;
  function boards(x0,x1,z0,z1,n) {
    const gap=(z1-z0)/n;
    box((x0+x1)/2,-.226,(z0+z1)/2,x1-x0,.048,z1-z0,0x70513c);
    for(let i=0;i<n;i++) {
      box((x0+x1)/2,deck-.022,z0+(i+.5)*gap,x1-x0,.044,gap-.006,
        [0xc38e63,0xc79266,0xb87f55,0xc48c5c,0xb9845b][(i*3+Math.floor(i/4))%5]);
    }
  }
  boards(7.63,13.35,-5.36,-2.35,20);
  boards(7.63,8.85,-2.35,8.35,71);
  boards(13.15,13.35,-2.35,8.35,71);
  boards(7.63,13.35,8.35,10.34,13);
  // 浅色洞石压顶，砖缝下方有连续的深色衬底。
  for (const x of [9.025,12.975]) {
    box(x,-.224,3,.35,.052,10,0x567370);
    for(let i=0;i<16;i++)
      box(x,-.17,-2+(i+.5)*.625,.35,.062,.62,i%3 ? 0xf6eed8 : 0xece1c6);
  }
  for(const z of [-2.175,8.175]) {
    box(11,-.224,z,4.3,.052,.35,0x567370);
    for(let i=0;i<7;i++)
      box(8.85+(i+.5)*4.3/7,-.17,z,4.3/7-.005,.062,.35,0xf6eed8);
  }
  const spots = [-4.95,-2.72,-.3,2.1,4.5,6.9,8.76,10.01];
  const lenses = new T.InstancedMesh(
    new T.CylinderGeometry(.054,.054,.005,16),
    new T.MeshBasicMaterial({ color: 0xffefb3 }),
    spots.length,
  );
  terrace.add(lenses);
  spots.forEach((z,i)=>{
    cyl(7.86,deck+.003,z,.076,.009,dark);
    lenses.setMatrixAt(i,new T.Matrix4().makeTranslation(7.86,deck+.009,z));
  });
  // 抛光金属扶手经圆弧回到池内，水下部分由水面遮盖。
  for(const z of [4.82,5.41]) {
    cyl(9.018,-.125,z,.072,.028,brass);
    const curve = new T.CurvePath();
    const at=(x,y)=>new T.Vector3(x,y,z);
    curve.add(new T.LineCurve3(at(9.018,-.126),at(9.018,.36)));
    curve.add(new T.CubicBezierCurve3(at(9.018,.36),at(9.018,.69),at(9.49,.69),at(9.49,.36)));
    curve.add(new T.LineCurve3(at(9.49,.36),at(9.49,-.24)));
    mesh(new T.TubeGeometry(curve,32,.025,8,false),0xb8c6c2,0,0,0);
  }
  box(9.49,-.166,5.115,.119,.034,.59,0x859d99,.012);
  for (let i=-1;i<=1;i++) box(9.49+i*.027,-.145,5.115,.012,.009,.55,dark);

  part("庭院 · 双人日光浴区");
  for(const x of [9.36,11.55]) {
    for (const dx of [-.318,.318]) {
      for (const z of [-4.57,-2.94]) box(x+dx,deck+.112,z,.066,.224,.075,dark);
      box(x+dx,.092,-3.745,.071,.092,2.02,oak,.011);
    }
    for(let i=0;i<13;i++) box(x,.142,-4.71+i*.16,.783,.043,.145,0xc78e54);
    box(x,.227,-3.374,.756,.13,1.264,white,.048);
    const slope=.53;
    function back(h,out,w,d,l,color) {
      const y=.227+Math.sin(slope)*h+Math.cos(slope)*out;
      const z=-4.033-Math.cos(slope)*h+Math.sin(slope)*out;
      box(x,y,z,w,d,l,color,.036).rotation.x=slope;
    }
    back(.39,0,.756,.13,.78,white);
    back(.614,.122,.54,.127,.223,x<10 ? green : 0xc7754d);
    for(const dx of [-.304,.304])
      rod([x+dx,.162,-4.38],[x+dx,.5,-4.62],.018,brass);
    box(x,.306,-3.034,.767,.032,.373,green,.013);
    for (const dz of [-.13,.13]) box(x,.323,-3.034+dz,.76,.004,.022,white);
  }
  // 侧几与两杯果汁。
  const cx=10.46;
  cyl(cx,deck+.028,-3.53,.184,.056,dark,.21);
  cyl(cx,.061,-3.53,.038,.351,brass);
  cyl(cx,.258,-3.53,.322,.055,oak);
  cyl(cx,.291,-3.53,.31,.014,white);
  for(const dx of [-.134,.134]) {
    cyl(cx+dx,.361,-3.49,.046,.126,0x6caba5,.036);
    cyl(cx+dx,.426,-3.49,.039,.006,0xf1ab48);
  }
  // 八片伞布，每片有中央隆起与下垂的弧形裙边，沿缝线布置支撑杆。
  const cz=-4.48;
  cyl(cx,deck+.046,cz,.278,.092,dark,.316);
  cyl(cx,1.139,cz,.036,2.44,oak);
  cyl(cx,2.38,cz,.074,.114,brass,.088);
  function point(a,r,y) {
    return [cx+r*Math.cos(a),y,cz+r*Math.sin(a)];
  }
  for(let i=0;i<8;i++) {
    const a=i*pi/4, b=a+pi/4, mid=(a+b)/2;
    const top=point(a,0,2.368), l=point(a,1.457,1.958), r=point(b,1.457,1.958),
      m=point(mid,1.368,2.017), lb=point(a,1.457,1.865),
      rb=point(b,1.457,1.865), mb=point(mid,1.368,1.79);
    const pos=[top,m,l,top,r,m,l,m,mb,l,mb,lb,m,r,rb,m,rb,mb];
    // 俯视与池畔视线都能看见伞布，反向三角形保留独立法线。
    for(let k=0;k<18;k+=3) pos.push(pos[k],pos[k+2],pos[k+1]);
    const cloth=new T.BufferGeometry();
    cloth.setAttribute("position",new T.Float32BufferAttribute(pos.flat(),3));
    cloth.setAttribute("uv",new T.Float32BufferAttribute(new Float32Array(pos.length*2),2));
    cloth.computeVertexNormals();
    mesh(cloth,i%2 ? 0x427e73 : white,0,0,0);
    rod([cx,2.338,cz],l,.012,oak);
    rod([cx,1.866,cz],point(a,.85,2.097),.011,brass);
  }
  return makeWater(kit);
}
