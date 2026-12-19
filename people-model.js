import { readPerson } from "#residents";

// 栖光角色包只用一套蒙皮和内嵌的 WebP。同步获得几何和骨架，纹理随后由浏览器解码。
// 这样 Node 可直接检验骨骼与步态，也能从 file:// 双击打开项目。
export function personModel(T, variant) {
  const data = readPerson(variant);
  const bytes = new DataView(data.buffer, data.byteOffset, data.length);
  const jsonSize = bytes.getUint32(12, true), start = data.byteOffset + 28 + jsonSize;
  const gltf = JSON.parse(new TextDecoder().decode(data.subarray(20, 20 + jsonSize)));
  const types = { 5121: Uint8Array, 5123: Uint16Array, 5126: Float32Array };
  const sizes = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  const nameOf = { POSITION: "position", NORMAL: "normal", TEXCOORD_0: "uv",
    TANGENT: "tangent", COLOR_0: "color", JOINTS_0: "skinIndex", WEIGHTS_0: "skinWeight" };

  function view(id, Type) {
    const spec = gltf.bufferViews[id];
    return new Type(data.buffer, start + (spec.byteOffset || 0), spec.byteLength / Type.BYTES_PER_ELEMENT);
  }
  function attribute(id) {
    const { componentType, count, type, bufferView, sparse } = gltf.accessors[id];
    const Type = types[componentType], width = sizes[type];
    const array = bufferView === undefined ? new Type(count * width) : view(bufferView, Type);
    if (sparse) {
      const indices = view(sparse.indices.bufferView, types[sparse.indices.componentType]);
      const values = view(sparse.values.bufferView, Type);
      for (let i = 0; i < indices.length; i++)
        for (let k = 0; k < width; k++) array[indices[i] * width + k] = values[i * width + k];
    }
    return new T.BufferAttribute(array, width);
  }

  const maps = new Map(), loaded = [];
  function texture(info, color) {
    if (!info || typeof Image === "undefined") return null;
    const key = info.index;
    if (maps.has(key)) return maps.get(key);
    const { extensions, sampler } = gltf.textures[key];
    const { bufferView, mimeType, name } = gltf.images[extensions.EXT_texture_webp.source];
    const bytes = view(bufferView, Uint8Array);
    let value = "";
    for (let i = 0; i < bytes.length; i += 0x4000)
      value += String.fromCharCode(...bytes.subarray(i, i + 0x4000));
    const img = new Image(), map = new T.Texture(img);
    map.name = name;
    map.flipY = false;
    if (color) map.colorSpace = T.SRGBColorSpace;
    if (gltf.samplers[sampler].wrapS === 10497) map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 4;
    loaded.push(new Promise((resolve, reject) => {
      img.onload = () => { map.needsUpdate = true; resolve(); };
      img.onerror = () => reject(new Error("无法读取住户贴图 " + name));
    }));
    img.src = "data:" + mimeType + ";base64," + btoa(value);
    maps.set(key, map);
    return map;
  }
  function material(index, vertexColors) {
    const m = gltf.materials[index], p = m.pbrMetallicRoughness;
    const surface = new T.MeshStandardMaterial({
      name: m.name, color: new T.Color().fromArray(p.baseColorFactor),
      map: texture(p.baseColorTexture, true), normalMap: texture(m.normalTexture, false),
      transparent: m.alphaMode === "BLEND", depthWrite: m.extras.depthWrite,
      alphaTest: m.extras.alphaTest, opacity: p.baseColorFactor[3],
      vertexColors, roughness: p.roughnessFactor, metalness: p.metallicFactor,
      side: m.doubleSided ? T.DoubleSide : T.FrontSide,
    });
    if (m.name.startsWith("hair-")) {
      surface.forceSinglePass = true;
      surface.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>",
          "#include <map_fragment>\n diffuseColor.rgb *= mix(0.39, 1., smoothstep(0.05, 0.89, diffuseColor.a));");
      };
      surface.customProgramCacheKey = () => "qiguang-hair";
    }
    return surface;
  }

  const group = new T.Group();
  const skin = gltf.skins[0];
  const bones = skin.joints.map(index => {
    const n = gltf.nodes[index], b = new T.Bone();
    b.name = n.name;
    b.position.fromArray(n.translation);
    b.quaternion.fromArray(n.rotation);
    return b;
  });
  for (const i of skin.joints) for (const child of gltf.nodes[i].children || []) bones[i].add(bones[child]);
  group.add(bones[skin.skeleton]);
  group.updateMatrixWorld(true);
  const inverses = attribute(skin.inverseBindMatrices).array;
  const skeleton = new T.Skeleton(bones, bones.map((_, i) => new T.Matrix4().fromArray(inverses, i * 16)));
  const levels = [];
  for (const item of gltf.meshes) {
    const p = item.primitives[0];
    const geo = new T.BufferGeometry();
    for (const [name, id] of Object.entries(p.attributes)) geo.setAttribute(nameOf[name], attribute(id));
    if (p.targets) {
      geo.morphTargetsRelative = true;
      geo.morphAttributes.position = p.targets.map((shape, i) => {
        const a = attribute(shape.POSITION);
        a.name = item.extras.targetNames[i];
        return a;
      });
    }
    const full = attribute(p.indices), far = attribute(p.extras.farIndices);
    geo.setIndex(full);
    levels.push({ geo, full, far });
    function attach(id) {
      const mat = material(id, !!geo.attributes.color);
      const mesh = new T.SkinnedMesh(geo, mat);
      mesh.name = mat.name;
      mesh.bind(skeleton, new T.Matrix4());
      mesh.renderOrder = gltf.materials[id].extras.renderOrder;
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    attach(p.material);
    if (item.extras.tips !== undefined) attach(item.extras.tips);
  }
  return {
    group, bones, ready: Promise.all(loaded),
    setDetail(low) {
      for (const { geo, full, far } of levels) geo.setIndex(low ? far : full);
    },
  };
}
