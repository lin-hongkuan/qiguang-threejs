import * as T from "three";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";

// 画质模式复用主画面的深度，避免重画两栋楼板、玻璃和人物蒙皮。
// 缺少浮点颜色附件或开启性能模式时走原生渲染路径。
export function createContactPass(renderer, scene, camera) {
  if (!renderer.extensions.has("EXT_color_buffer_float")) return null;
  const source = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    samples: Math.min(4, renderer.capabilities.maxSamples),
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  });
  const pass = new GTAOPass(scene, camera, 1, 1, { depthTexture: source.depthTexture }, {
    radius: 0.57, thickness: 0.95, distanceExponent: 1.7, scale: 1.14, samples: 12,
  }, { radius: 3.8, samples: 12, depthPhi: 1.8 });
  pass.output = GTAOPass.OUTPUT.Off;
  const composite = new T.Scene(), screen = new T.Camera();
  const material = new T.ShaderMaterial({
    uniforms: {
      beauty: { value: source.texture },
      occlusion: { value: pass.pdRenderTarget.texture },
    },
    depthTest: false, depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D beauty, occlusion;
      void main() {
        vec4 base = texture2D(beauty,vUv);
        float occ = texture2D(occlusion,vUv).r;
        vec3 rgb = base.rgb / max(.0001,base.a);
        // 边缝与转角保留环境反光，避免室内低照度区域压黑。
        rgb *= mix(vec3(.29,.32,.35),vec3(1.),clamp(occ,0.,1.));
        gl_FragColor=vec4(rgb,base.a);
        #include <colorspace_fragment>
        gl_FragColor.rgb *= base.a;
      }`,
  });
  const plane = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  plane.frustumCulled = false;
  composite.add(plane);
  return {
    draw(near) {
      const { width, height } = renderer.domElement;
      if (source.width !== width || source.height !== height) {
        source.setSize(width, height);
        pass.setSize(width, height);
      }
      pass.gtaoMaterial.uniforms.radius.value = near ? 0.25 : 0.62;
      renderer.setRenderTarget(source);
      renderer.render(scene, camera);
      pass.render(renderer, null, source);
      renderer.setRenderTarget(null);
      renderer.render(composite, screen);
    },
    release() {
      source.setSize(1, 1);
      pass.setSize(1, 1);
    },
  };
}
