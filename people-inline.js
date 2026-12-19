// 这些常量由 build.cjs 在打包时写入，打开 HTML 后无需 fetch 或服务器。
import { gunzipSync } from "three/addons/libs/fflate.module.js";

export function readPerson(id) {
  const b64 = __PEOPLE_GZ__[id];
  if (!b64) throw new RangeError("未知住户 " + id);
  const raw = atob(b64);
  const compressed = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) compressed[i] = raw.charCodeAt(i);
  return gunzipSync(compressed);
}
