// 给室内人像补上来自窗面的反光。沿用场景现有照明和遮挡，不对画面贴图或换脸。
export function dressMaterial(material) {
  const name = material.name;
  const face = name === "body", eyes = name.startsWith("eyes-");
  const fabric = name.startsWith("clothes-toigo_dress"), shoes = name === "clothes-shoes04";
  const hair = name.startsWith("hair-");
  if (!face && !eyes && !fabric && !shoes && !hair) return;
  if (hair) material.forceSinglePass = true;
  if (face) material.roughness = 0.62;
  if (eyes) material.roughness = 0.29;
  if (fabric) material.roughness = 0.59;
  const map = hair ? `
    diffuseColor.rgb *= mix(.32, 1., smoothstep(.06, .9, diffuseColor.a));
  ` : eyes ? `
    // 深褐虹膜保留径向纹理，降低原始贴图中过强的红色。
    diffuseColor.rgb *= vec3(.62, .92, .97);
    diffuseColor.rgb += vec3(.010, .008, .006);
  ` : fabric ? `
    // 将印花按色度分为底布、枝叶和花瓣。领口和腰带沿用原始裁片分区。
    vec3 ink = diffuseColor.rgb;
    float ivory = smoothstep(.055,.56, min(ink.r, min(ink.g, ink.b)));
    float rose = smoothstep(.02,.38,ink.r - max(ink.g,ink.b));
    float leaf = smoothstep(.01,.16,ink.g - ink.r);
    vec3 dye = mix(vec3(.017,.096,.092),vec3(.075,.295,.27),ivory);
    dye = mix(dye,vec3(.65,.43,.205),rose*.86);
    dye = mix(dye,vec3(.17,.42,.33),leaf*.64);
    float scale = 1.0 - smoothstep(.25,.8, length(fwidth(vMapUv)) * 640.);
    float weave = sin(5700.*vMapUv.x) * cos(5700.*vMapUv.y);
    diffuseColor.rgb = dye * (1. + .055*scale*weave);
  ` : shoes ? `
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.056,.043,.032), smoothstep(.045,.23, diffuseColor.g));
  ` : `
    diffuseColor.rgb *= vec3(1.035,1.004,1.013);
  `;
  const lighting = eyes ? `
    vec3 reflected = reflect(-geometryViewDir, normal);
    float key = max(0.,dot(reflected,normalize(vec3(-.32,.43,.86))));
    float rim = max(0.,dot(reflected,normalize(vec3(.61,.29,.75))));
    outgoingLight += vec3(1.04,1.06,1.1) * (pow(key,125.) + .46*pow(rim,240.));
    outgoingLight += diffuseColor.rgb * .22;
  ` : face || hair ? `
    vec3 portraitLight = normalize(vec3(-.7,.58,.55));
    float soft = max(dot(normal,portraitLight)*.64+.36,0.);
    float edge = pow(1. - max(dot(normal,geometryViewDir),0.),3.);
    float sky = clamp(dot(irradiance,vec3(.216,.715,.069))*.76,.14,1.);
    ${face ? `
      outgoingLight += sky * diffuseColor.rgb * (.32*soft + .045);
      outgoingLight += sky * (.011*soft + .047*edge) * vec3(1.,.76,.62);
      vec3 h = normalize(portraitLight+geometryViewDir);
      outgoingLight += vec3(.034,.027,.025) * sky * pow(max(0.,dot(h,normal)),26.);
    ` : `
      outgoingLight += sky * vec3(.021,.017,.015) * (soft*.34 + edge*.55);
    `}
  ` : "";
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <map_fragment>", "#include <map_fragment>\n" + map)
      .replace("#include <opaque_fragment>", lighting + "\n#include <opaque_fragment>");
  };
  material.customProgramCacheKey = () => "qiguang-" + name.replace(/-tips$/, "");
}
