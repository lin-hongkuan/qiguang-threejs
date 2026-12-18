// B10 现场复测。按实际完成的渲染帧和墙钟时间统计，保留每帧间隔供复核。
export function benchmark({ renderer, prepare, apply, finish, quality }) {
  const dialog = document.querySelector("#benchmark");
  const status = document.querySelector("#progress");
  const steps = ["预热", "全景旋转缩放", "室内漫游", "新风与热图", "生活场景切换"];
  let run, previous, index, start, report;

  function open() {
    if (run) return;
    dialog.showModal();
    const body = dialog.querySelector("section");
    body.innerHTML = report
      ? '<table><thead><tr><th>场景</th><th>帧数</th><th>秒</th><th>FPS</th></tr></thead><tbody>' +
        report.samples.concat(report.total).map(s =>
          `<tr><td>${s.name}</td><td>${s.frames}</td><td>${(s.ms/1000).toFixed(1)}</td><td>${s.fps.toFixed(1)}</td></tr>`).join("") +
        `</tbody></table><p>${report.quality} · ${report.buffer.join(" × ")} px<br>${report.gpu}</p>
        <p>参考目标为平均 25 FPS。结果仅适用于本次设备与画质。</p>`
      : "<p>先预热 10 秒，再依次测试旋转缩放、室内移动、新风热图和灯光切换，每段 30 秒。自动控制镜头，结束后返回总览。</p><p>请保持窗口大小与前台显示。按 Esc 可中止。测试记录仅保存在本机。</p>";
    dialog.querySelector("#save-test").hidden = !report;
  }
  function reset(reason) {
    run = null;
    document.body.classList.remove("testing");
    status.hidden = true;
    finish();
    open();
    if (reason) dialog.querySelector("section").prepend(reason);
  }
  function begin() {
    dialog.close();
    report = null;
    const gl = renderer.getContext();
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    run = {
      date: new Date().toISOString(),
      browser: navigator.userAgent,
      gpu: gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
      viewport: [innerWidth, innerHeight], devicePixelRatio,
      buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
      quality: quality(), samples: [],
    };
    document.body.classList.add("testing");
    status.hidden = false;
    index = 0;
    prepare(0);
    previous = start = performance.now();
  }
  function before() {
    if (!run) return;
    const elapsed = (performance.now() - start) / 1000;
    const remaining = Math.max(0, Math.ceil((index ? 30 : 10) - elapsed));
    const label = `${steps[index]}　${remaining} s　·　Esc 中止`;
    if (status.textContent !== label) status.textContent = label;
    apply(index, elapsed);
  }
  function summarize(name, frames, ms) {
    return { name, frames, ms, fps: 1000 * frames / ms };
  }
  function after() {
    if (!run) return;
    const now = performance.now();
    const ms = now - start;
    const current = run.samples.at(-1);
    if (current) current.intervalsMs.push(now - previous);
    previous = now;
    if (ms < (index ? 30000 : 10000)) return;
    if (current) Object.assign(current, summarize(steps[index], current.intervalsMs.length, ms));
    index++;
    if (index === steps.length) {
      const sum = key => run.samples.reduce((n, s) => n + s[key], 0);
      run.total = summarize("整体", sum("frames"), sum("ms"));
      report = run;
      reset();
      return;
    }
    start = now;
    run.samples.push({ intervalsMs: [] });
    prepare(index);
  }
  const cancel = () => { if (run) reset("本次测试已中止，未计入结果。"); };
  window.addEventListener("resize", cancel);
  document.addEventListener("visibilitychange", () => { if (document.hidden) cancel(); });
  window.addEventListener("keydown", e => {
    if (!run) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    if (e.key === "Escape") cancel();
  }, true);
  dialog.querySelector("#start-test").onclick = begin;
  dialog.querySelector("#save-test").onclick = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }));
    link.download = "qiguang-fps.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  document.querySelector("#test").onclick = open;
  return { before, after, open };
}
