// 仅在修改数字人参数、重新生成角色时使用。浏览器和 npm run build 不访问外部仓库。
import { buildSync } from "esbuild";
import { createRequire } from "node:module";
import { resolve, join } from "node:path";
import { readFileSync } from "node:fs";
import * as THREE from "three";

const require = createRequire(import.meta.url);
export const revision = "b629cbc9106f0565c909c4fa15cd91e5c98b38cf";
export async function openForge(folder) {
  const base = resolve(folder);
  const assets = join(base, "assets", "human");
  const { outputFiles } = buildSync({
    entryPoints: [join(base, "src", "human", "runtime.ts")],
    bundle: true, write: false, format: "cjs", platform: "node",
    external: ["three"],
    alias: { fflate: require.resolve("three/addons/libs/fflate.module.js") },
  });
  const lib = { exports: {} };
  new Function("module", "exports", "require", outputFiles[0].text)(lib, lib.exports, name => name === "three" ? THREE : require(name));
  const { HumanAvatar, loadHumanPackage } = lib.exports;
  const pack = await loadHumanPackage("source", {
    fetch: async key => Uint8Array.from(readFileSync(join(assets, key.slice(7)))).buffer,
    async loadTexture(url) {
      const t = new THREE.Texture();
      t.name = url.slice(7);
      return t;
    },
  });
  return async function make(variant, override = {}) {
    const model = new HumanAvatar(pack);
    await model.setConfig({ ...profiles[variant], ...override });
    return model;
  };
}

export const profiles = {
  lin: {
    gender: 0, age: 0.17, weight: 0.438, muscle: 0.38, height: 0.51, proportions: 0.60,
    african: 0, asian: 0.8, caucasian: 0.2,
    skin: "young_asian_female", skinTint: "#fff5f1", eyes: "brown",
    hair: "rehmanpolanski_hair_bun_brown", hairColor: "#32211e",
    eyebrows: "eyebrow001", eyebrowColor: "#493433", eyelashes: "eyelashes02",
    clothes: ["toigo_dress_with_tiered_skirt", "shoes04"],
    detail: {
      headOval: 0.13, headHeart: 0.18, foreheadHeight: -0.28, headWidth: -0.04,
      jaw: -0.30, chinWidth: -0.27, chinHeight: -0.06, cheekVolume: 0.10, eyeSize: 0.20,
      eyeOpening: 0.18, eyeBags: -0.24, browHeight: 0.04, browAngle: -0.065, eyeTilt: 0.08,
      noseWidth: -0.17, noseTipWidth: -0.17, noseTip: 0.15, noseDepth: 0.06,
      mouthCorners: 0.08, mouthWidth: -0.12, upperLip: 0.045, dimples: 0.23,
    },
  },
  zhou: {
    gender: 1, age: 0.235, weight: 0.49, muscle: 0.56, height: 0.57, proportions: 0.62,
    african: 0.01, asian: 0.89, caucasian: 0.1,
    skin: "young_asian_male", skinTint: "#fff8ed", eyes: "brown",
    hair: "culturalibre_hair_02", hairColor: "#211a19", eyebrows: "eyebrow004", eyebrowColor: "#3f3029",
    eyelashes: "eyelashes01", clothes: ["male_casualsuit01", "shoes01"],
    detail: { jaw: 0.07, cheekBones: 0.08, noseBridge: 0.07, eyeSize: 0.085, browHeight: 0.09, eyeBags: -0.16, headSquare: 0.13,
      noseTipWidth: -0.08, mouthCorners: 0.04, chinProminence: 0.05 },
  },
};
