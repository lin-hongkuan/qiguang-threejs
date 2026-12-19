"""用 Playwright 验证构建后的独立 HTML。按需推进动画帧，此脚本不测量 FPS。"""
from pathlib import Path
from shutil import which

from playwright.sync_api import Error, sync_playwright


def launch(chromium):
    args = ["--enable-unsafe-swiftshader"]
    try:
        return chromium.launch(channel="chrome", args=args)
    except Error:
        # 兼容 Linux 系统安装和 Playwright 自带的 Chromium。
        return chromium.launch(executable_path=which("chromium"), args=args)


def verify(page):
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda req: errors.append("外部请求 " + req.url))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.evaluate("window.requestAnimationFrame = fn => window.nextFrame = fn")
    html = Path(__file__).resolve().parents[1] / "index.html"
    page.set_content(html.read_text(encoding="utf8"), timeout=90000)
    assert not errors, errors
    page.evaluate(r"""async () => {
      const get = s => document.querySelector(s);
      const all = s => Array.from(document.querySelectorAll(s));
      const click = s => get(s).click();
      const mode = i => all("nav button")[i].click();
      const view = i => click("#view-" + i);
      const level = n => click('#levels [data-level="' + n + '"]');
      const expect = (test, msg) => { if (!test) throw new Error(msg); };
      const checkView = (n, name) => {
        const state = document.body.dataset;
        const pressed = all('#levels [aria-pressed="true"]');
        expect(state.view === name && state.level === String(n) && pressed.length === 1 &&
          pressed[0].dataset.level === String(n), "视图 " + name + " · " + n +
          "，实为 " + state.view + " · " + state.level);
      };
      const key = (code, type = "keydown") => document.body.dispatchEvent(
        new KeyboardEvent(type, {code, key: code.startsWith("Key") ? code.at(-1).toLowerCase() : code,
          bubbles: true, cancelable: true}));
      const time = h => {
        get("#hour").value = h;
        get("#hour").dispatchEvent(new Event("input"));
      };
      const contains = (s, text) => expect(get(s).textContent.includes(text),
        s + " 应包含 " + text + "，实为 " + get(s).textContent);
      let t = performance.now();
      const render = (dt = 1000) => nextFrame(t = Math.max(t, performance.now()) + dt);

      render();
      expect(get("body > canvas").getContext("webgl2"), "WebGL 2");
      checkView("all", "exterior");
      view("labels");
      expect(all("#tags span").length === 5, "整栋五处可操作标注");
      contains("#tags", "东庭泳池");
      view("labels");
      expect(!get("#tags").children.length, "隐藏外景标注");
      level("split");
      render();
      checkView("split", "split");
      contains("#tags", "200 m²");
      contains("#tags", "128 m²");
      level(1);
      checkView(1, "perspective");
      view(1);
      const rooms = new Map();
      for (const [floor, count, total] of [[1, 11, 200], [2, 6, 128]]) {
        level(floor);
        render();
        checkView(floor, "plan");
        const tags = all("#tags span");
        const areas = tags.map(tag => parseFloat(tag.querySelector("em").textContent));
        expect(areas.length === count && areas.every(v => v > 0) &&
          areas.reduce((a,b) => a+b) === total, floor + "F 面积");
        for (const tag of tags) rooms.set(tag.firstChild.textContent, floor);
      }
      expect(rooms.size === 17, "双层 17 区");
      view("labels");
      expect(!get("#tags").children.length, "隐藏标注");
      view("labels");
      level("all");
      checkView("all", "exterior");
      view(2);
      const select = get("#locator select");
      const stops = new Map([...rooms, ["阳台", 2], ["一层楼梯口", 1], ["二层楼梯口", 2]]);
      expect(select.options.length === 21, "20 个漫游落点和当前位置");
      for (const opt of Array.from(select.options).slice(1)) {
        const name = opt.textContent.trim().split(/\s+/).at(-1);
        const floor = stops.get(name);
        expect(stops.delete(name), "重复或未知落点 " + name);
        select.value = opt.value;
        select.dispatchEvent(new Event("change"));
        contains("#locator option", name);
        checkView(floor, "walk");
        expect(get('#locator [aria-pressed="true"]').dataset.floor === String(floor), name);
      }
      // 从两侧梯口各走一次，检查真实前进操作能经过踏步并换层。
      for (const n of [1, 2]) {
        click('#locator [data-floor="' + n + '"]');
        click("#walk-stairs");
        contains("#locator option", n === 1 ? "一层楼梯口" : "二层楼梯口");
        key("KeyW");
        let stepped = false;
        for (let i = 0; i < 24; i++) {
          render(180);
          if (select.options[0].text.includes("级")) stepped = true;
          else if (stepped) break;
        }
        key("KeyW", "keyup");
        expect(stepped && !select.options[0].text.includes("级"), "走完楼梯 " + n + "F");
        checkView(3 - n, "walk");
      }
      key("Escape");
      checkView(1, "perspective");
      render();
      mode(5);
      const seek = get("aside input[type=range]");
      const lengths = all("#choices button").map((b, i) => {
        b.click();
        const length = parseFloat(get("#routeLength").innerText);
        expect(length > 0 && Math.abs(length - seek.max) <= 0.051, b.textContent + " 里程");
        const from = i >= 10 ? 2 : 1, to = i === 9 || i === 11 ? 2 : 1;
        checkView(from === to ? from : "split", from === to ? "plan" : "split");
        const phases = new Set();
        for (let j = 0; j <= 20; j++) {
          seek.value = seek.max * j / 20;
          seek.dispatchEvent(new Event("input"));
          phases.add(seek.getAttribute("aria-valuetext").split(" · ").at(-1));
        }
        const expected = from === to ? from + "F" : from === 1 ? "1F,上楼,2F" : "2F,下楼,1F";
        expect([...phases].join(",") === expected, b.textContent + " 行程 " + [...phases]);
        contains("aside .primary", "已到达");
        if (i >= 9) {
          render();
          expect(get("#route path").getTotalLength() > 0, b.textContent + " 投影");
          contains("#route", from + "F");
          contains("#route", to + "F");
        }
        return length;
      });
      expect(lengths.length === 12, "十二条路线");
      expect(lengths[7] === 14.0 && lengths[8] === 4.7, "西翼路线 " + lengths);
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
      for (const n of [1, 2]) {
        level(n);
        checkView(n, "plan");
        for (const [i, unit] of ["°C", "%", "μg/m³", "%"].entries()) {
          all("#metrics button")[i].click();
          const tags = all("#tags span").map(tag => tag.textContent.split("\n"));
          expect(new Set(tags.map(([name]) => name)).size === (n === 1 ? 11 : 6) &&
            tags.every(([name, val]) => rooms.get(name) === n &&
              val.endsWith(unit) && Number.isFinite(parseFloat(val))), n + "F 热图 " + i);
        }
        render();
      }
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
      expect(all("#switches button.on").length === 17, "全屋亮灯");
      click("#s1");
      expect(!all("#switches button.on").length, "离家熄灯");
      click("#light10");
      expect(all("#switches button.on").length === 1, "单区亮灯");
      level(2);
      click("#light16");
      expect(all("#switches button.on").length === 2, "跨层亮灯");
      contains("#light16", "起居琴厅 · 亮");
      click("#topic1");
      for (let i=0; i<3; i++) {
        all("[data-select]")[i].click();
        for (const text of ["预警","故障","正常"]) {
          click("[data-action=advance]");
          contains("[role=status]", text);
        }
      }
      mode(6);
      click("#person-lin");
      checkView(1, "perspective");
      click("#wave");
      render();
      click("#portrait");
      contains("#portrait", "全身视角");
      render();
      click("#person-zhou");
      checkView(2, "perspective");
      click("#track");
      const stride = () => {
        for (let i = 0; i < 10; i++) render(120);
        return parseFloat(get("#stride").textContent.split("已走 ")[1]);
      };
      const walked = stride();
      expect(walked > 0, "周先生步行");
      click("#motion");
      contains("#motion", "继续散步");
      const stopped = stride();
      contains("#stride", "0.0 m/s");
      click("#wave");
      expect(stride() === stopped, "停步问候");
      click("#motion");
      contains("#motion", "停下脚步");
      expect(stride() > stopped, "重新起步");
      click("#portrait");
      render();
      contains("#motion", "继续散步");
      contains("#portrait", "全身视角");
      const still = stride();
      click("#wave");
      expect(stride() === still, "周先生特写问候时保持原位");
      click("#track");
      contains("#portrait", "面部特写");
      click("#person-lin");
      click("#assist");
      contains("#result", "客厅紧急求助");

      view("tour");
      expect(all("#chapters button").length === 10, "十景导览");
      click("#tour-play");
      contains("#tour-play", "暂停");
      render();
      render(150);
      expect(!["", "scaleX(0)"].includes(get("#tour-progress i").style.transform), "导览进度");
      click("#tour-play");
      contains("#tour-play", "自动播放");
      click("#tour-next");
      contains("aside h3", "映枫池");
      click("#tour-prev");
      checkView("all", "exterior");
      click('#chapters [aria-label="一架三角钢琴"]');
      checkView(2, "perspective");
      click("#keyboard");
      contains("#keyboard", "整琴视角");
      render();
      // 从实际连接至 Web Audio 输出的节点旁路采样，分别验证弹键和曲目有非静音信号。
      const connect = AudioNode.prototype.connect;
      let analyser;
      AudioNode.prototype.connect = function(target, ...args) {
        if (target === this.context.destination) {
          analyser = this.context.createAnalyser();
          connect.call(this, analyser);
        }
        return connect.call(this, target, ...args);
      };
      const audio = async name => {
        const samples = new Float32Array(2048);
        for (let i = 0; i < 100; i++) {
          await new Promise(resolve => setTimeout(resolve, 25));
          analyser?.getFloatTimeDomainData(samples);
          if (samples.some(v => Math.abs(v) > 0.001)) return;
        }
        throw new Error(name + " 无音频输出 " + get("#audio-note").textContent);
      };
      try {
        expect(!key("KeyA"), "键盘演奏");
        key("KeyA", "keyup");
        await audio("琴键 A");
        click("#keyboard");
        contains("#keyboard", "键盘特写");
        analyser = null;
        click("#play-piano");
        await audio("《栖光》");
        contains("#play-piano", "停止演奏");
        click("#play-piano");
        contains("#play-piano", "演奏《栖光》");
      } finally {
        AudioNode.prototype.connect = connect;
      }
      click("#tour-next");
      click("#screen-power");
      contains("#screen-power", "开启银幕");
      click("#screen-power");
      contains("#screen-power", "银幕待机");
      render();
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
        browser = launch(pw.chromium)
        verify(browser.new_page(viewport={"width": 1024, "height": 640}, offline=True))
        print("离线交互检查通过")
        browser.close()
