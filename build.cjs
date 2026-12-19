const fs = require("node:fs");
const { gzipSync } = require("node:zlib");
const assets = Object.fromEntries(["lin", "zhou"].map(id => {
  const data = fs.readFileSync("assets/people/" + id + ".glb");
  return [id, gzipSync(data, {level: 9}).toString("base64")];
}));
const js = require("esbuild").buildSync({
  entryPoints: ["main.js"],
  bundle: true,
  minify: true,
  write: false,
  define: { __PEOPLE_GZ__: JSON.stringify(assets) },
}).outputFiles[0].text;
fs.writeFileSync(
  "index.html",
  fs.readFileSync("shell.html", "utf8")
    .replace("/*STYLE*/", () => fs.readFileSync("viewer.css", "utf8"))
    .replace("/*APP*/", () => js.replace(/<\/script/gi, "<\\/script")),
);
