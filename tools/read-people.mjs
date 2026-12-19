import { readFileSync } from "node:fs";

// 供无 DOM 的几何、动作测试使用，与网页读取同一个源文件。
export function readPerson(id) {
  if (!["lin", "zhou"].includes(id)) throw new RangeError("未知住户 " + id);
  return readFileSync(new URL("../assets/people/" + id + ".glb", import.meta.url));
}
