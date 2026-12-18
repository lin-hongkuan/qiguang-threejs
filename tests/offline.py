"""用 Playwright 验证构建后的独立 HTML。按需推进动画帧，此脚本不测量 FPS。"""
from pathlib import Path
from shutil import which

from playwright.sync_api import sync_playwright


def verify(page):
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda req: errors.append("外部请求 " + req.url))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.evaluate("window.requestAnimationFrame = fn => window.nextFrame = fn")
    html = Path(__file__).resolve().parents[1] / "index.html"
    page.set_content(html.read_text(encoding="utf8"), timeout=90000)
    assert not errors, errors
    page.evaluate("""() => {
      const get = s => document.querySelector(s);
      const all = s => Array.from(document.querySelectorAll(s));
      const click = s => get(s).click();
      const mode = i => all("nav button")[i].click();
      const view = i => all("footer button")[i].click();
      const expect = (test, msg) => { if (!test) throw new Error(msg); };
      const time = h => {
        get("#hour").value = h;
        get("#hour").dispatchEvent(new Event("input"));
      };
      const contains = (s, text) => expect(get(s).textContent.includes(text), text);
      let t = performance.now();
      const render = (dt = 1000) => nextFrame(t = Math.max(t, performance.now()) + dt);

      render();
      expect(get("canvas").getContext("webgl2"), "WebGL 2");
      view(1);
      const areas = all("#tags em").map(e => parseInt(e.textContent));
      expect(areas.length === 11 && areas.reduce((a,b) => a+b) === 200, "面积");
      view(2);
      const select = get("#locator select");
      expect(select.options.length === 12, "漫游落点");
      for (const opt of Array.from(select.options).slice(1)) {
        select.value = opt.value;
        select.dispatchEvent(new Event("change"));
        contains("#locator option", opt.textContent.trim().split(/\\s+/).at(-1));
      }
      render();
      mode(5);
      const lengths = all("#choices button").map(b => {
        b.click();
        return parseFloat(get("#routeLength").innerText);
      });
      expect(lengths.length === 9 && lengths.every(v => v > 0), "九条路线");
      expect(lengths[7] === 13.9 && lengths[8] === 4.7, "西翼路线");
      const seek = get("aside input");
      seek.value = seek.max;
      seek.dispatchEvent(new Event("input"));
      render();
      mode(1);
      for (const text of ["客厅紧急求助", "救援已响应", "运行正常"]) {
        click("#call");
        contains("#result", text);
        render();
      }
      click("#topic1");
      all("[data-pick]").at(-1).click();
      click("#experiment .primary");
      render();
      render(3000);
      contains("[data-exit]", "14.0 m");
      all("[data-pick]")[1].click();
      render();
      render(3000);
      contains("[data-exit]", "受阻");
      for (const b of all("[data-pick]").slice(2)) {
        b.click();
        expect(all("[data-exit]")[1].classList.contains("on"), "露台改道");
      }
      mode(2);
      contains("#note", "24.7°C");
      click("#fan");
      contains("#note", "25.9°C");
      click("#fan");
      for (let i = 0; i < 4; i++) {
        all("#metrics button")[i].click();
        expect(all("#tags span").length === 11 && !/NaN|undefined/.test(get("#tags").innerText), "热图");
      }
      render();
      click("#topic1");
      const play = get("#experiment .primary");
      for (const trip of all("#experiment .row:first-child button")) {
        trip.click();
        expect(!play.disabled, "轮椅路径");
        play.nextElementSibling.click();
        expect(play.disabled, "圆凳阻挡");
        play.nextElementSibling.click();
      }
      click("#experiment .row:first-child button");
      all("[data-sizes] button")[1].click();
      expect(play.disabled, "净空检测");
      mode(3);
      time(12);
      contains("#result", "8.40");
      contains("#daily", "31.5 kWh");
      click("#battery");
      contains("#note", "充电 3.00");
      time(19);
      contains("#note", "放电 2.40");
      contains("#daily", "20.1 kWh");
      render();
      click("#grid");
      contains("#note", "电网购电 2.40");
      click("#topic1");
      render();
      render();
      contains("[data-k=volume]", "528 L");
      click("[data-k=spray]");
      render();
      contains("[data-k=volume]", "496 L");
      click("[data-k=restart]");
      contains("[data-k=volume]", "480 L");
      mode(4);
      expect(all("#switches button.on").length === 11, "全屋亮灯");
      click("#s1");
      expect(!all("#switches button.on").length, "离家熄灯");
      click("#light10");
      expect(all("#switches button.on").length === 1, "单区亮灯");
      click("#topic1");
      for (let i=0; i<3; i++) {
        all("[data-select]")[i].click();
        for (const text of ["预警","故障","正常"]) {
          click("[data-action=advance]");
          contains("[role=status]", text);
        }
      }
      click("#reset");
      click("#reset");
      render();
      expect(!get("aside").innerHTML && !get("#route").children.length, "复位");
      click("#test");
      click("#start-test");
      window.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}));
      expect(get("dialog").open && !document.body.classList.contains("testing"), "中止测试");
    }""")
    assert not errors, errors


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=which("chromium"),
            args=["--enable-unsafe-swiftshader"],
        )
        verify(browser.new_page(viewport={"width": 1024, "height": 640}, offline=True))
        print("离线交互检查通过")
        browser.close()
