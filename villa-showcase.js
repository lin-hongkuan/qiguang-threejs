// 镜头预设只摆放相机。所有画面与动作都来自同一个实时场景。
const shots = [
  ["朝向庭院", "南立面", 3, 1, 9, [8.6, 7.45, 25.5], [-2, 2.56, 3.24], 34,
    "木格栅遮住书廊西晒，玻璃阳台向东看泳池。"],
  ["映枫池", "西庭", 3, 1, 10, [-17.92, 3.87, 13.11], [-12.81, 0.45, 7.55], 39,
    "石岸围出一小片浅水，枫树、睡莲和汀步靠着长辈房。"],
  ["客厅来客", "一层", 0, 1, 11, [-0.31, 1.8, 6.23], [0.68, 1.01, 2.38], 36,
    "住户会眨眼、转头和抬手。沙发侧面的绿色按钮可以触发模拟求助。", "lin"],
  ["沿梯而上", "一层", 0, 1, 12, [-2.07, 2.41, 0.38], [-6.33, 1.66, 3.24], 48,
    "18 级橡木踏板通往二层。进入漫游后，选择楼梯口，按住前进键就能上楼。"],
  ["午后书廊", "二层", 0, 2, 14, [-5.2, 4.52, 2.51], [-5, 4.15, 0.93], 81,
    "跟随周先生穿过书廊。移动距离决定步相，走到尽头会减速、转身。", "zhou"],
  ["窗边茶席", "二层", 0, 2, 15, [2.62, 5.05, -0.12], [4.19, 3.82, -2.19], 51,
    "一张茶席、四只蒲团。东侧转角窗让茶室和庭院连起来。"],
  ["一架三角钢琴", "二层", 0, 2, 16, [2.68, 4.85, 2.05], [4.04, 3.98, 2.78], 48,
    "切到键盘特写，可直接弹奏 88 个琴键，或播放原创小曲《栖光》。", "piano"],
  ["家庭放映", "二层", 0, 2, 18, [-5.61, 4.67, -1.56], [-9.5, 4.38, -2], 46,
    "银幕上的山湖落日由程序绘制。切换待机与观影，观察银幕的明暗变化。", "cinema"],
  ["入夜前的泳池", "东庭", 3, 1, 17, [18.9, 10.9, 16.8], [10.85, 0.25, 2.3], 32,
    "近看池梯、浅水台阶和水底光斑。把时间调到傍晚，水下壁灯会亮起。"],
  ["暮色归家", "南庭", 3, 1, 20, [12.4, 7.44, 25.79], [-1.61, 2.62, 3.64], 36,
    "从门廊看两层的灯光。打开智慧面板，可以逐间熄灯或切换生活场景。"],
];
const $ = id => document.getElementById(id);
const button = (id, name, primary = false) =>
  '<button id="' + id + '"' + (primary ? ' class="primary"' : '') + '>' + name + '</button>';
const range = (n, k) => String(n + k).padStart(2, "0");

export function createShowcase({ people, music, cinema, show, frameShot, respond, refresh }) {
  let index = 0, running = false, elapsed = 0, last, screening = false;
  function close() {
    music.stop();
    running = false;
    if (screening) cinema.setPlaying(false);
    screening = false;
    elapsed = 0;
    last = undefined;
    people.setWalking(true);
  }
  function peoplePanel(who = "lin") {
    const second = who === "zhou";
    const text = second ? "二层 · 楼梯书廊" : "一层 · 客厅";
    const bio = second
      ? "在影音室和茶室之间往返。停下后转向镜头，继续时从当前位置起步。"
      : "轻点挥手，看看她的表情与手势。切换到求助演练，观察紧急状态下的动作。";
    show("住户日常", '<div class="topics" aria-label="选择住户">' +
      button("person-lin", "林女士") + button("person-zhou", "周先生") +
      '</div><div class="place">' + text + '</div><p>' + bio + '</p>' +
      (second ? '<div id="stride" class="readout"></div>' : "") +
      '<div class="row">' + button("wave", "挥手问好") +
      button("portrait", "面部特写") +
      '</div>' + (second ? '<div class="row">' + button("motion", "停下脚步") + button("track", "跟随镜头", true) + '</div>' : button("assist", "模拟紧急求助", true)));
    for (const name of ["lin", "zhou"]) {
      const b = $("person-" + name);
      b.classList.toggle("on", who === name);
      b.setAttribute("aria-pressed", String(who === name));
      b.onclick = () => peoplePanel(name);
    }
    let closeup = false;
    const play = $("motion"), portrait = $("portrait");
    function focus(greeting = false) {
      if (closeup) {
        const shot = second
          ? ["", "", 0, 2, 11, [0, 4.88, 2.32], [0, 4.75, 0.93], 28, "", "portrait-zhou"]
          : ["", "", 0, 1, 11, [0.04, 1.64, 3.65], [0.62, 1.50, 2.38], 27, "", "portrait"];
        if (greeting) {
          // 问候要同时看得见表情和抬起的手，镜头稍稍放宽。
          shot[6][1] += 0.055;
          shot[7] = 36;
          if (!second) shot[6][0] += 0.095;
        }
        frameShot(shot, true);
      } else frameShot(shots[second ? 4 : 2], true);
      portrait.textContent = closeup ? "全身视角" : "面部特写";
      portrait.setAttribute("aria-pressed", String(closeup));
      if (play) play.textContent = people.walking ? "停下脚步" : "继续散步";
    }
    focus();
    $("wave").onclick = () => {
      focus(true);
      people.greet(who);
    };
    portrait.onclick = () => {
      closeup = !closeup;
      if (second && closeup) people.setWalking(false);
      focus();
    };
    if (second) {
      play.onclick = () => {
        people.setWalking(!people.walking);
        if (people.walking) closeup = false;
        focus();
      };
      $("track").onclick = () => { closeup = false; focus(); };
    } else $("assist").onclick = respond;
  }
  function audioUnavailable() {
    const hint = $("audio-note");
    if (hint) hint.textContent = "音频尚未启动，请在允许播放音频的浏览器中再试。";
  }
  function sound(key) {
    if (running) pause();
    music.note(key).then(ok => { if (!ok) audioUnavailable(); });
    refresh();
  }
  function pause() {
    running = false;
    const play = $("tour-play");
    if (play) play.textContent = index === shots.length - 1 ? "从头播放" : "自动播放";
  }
  function tour(i = 0, autoplay = false, keyboard = false) {
    music.stop();
    cinema.setPlaying(false);
    screening = false;
    index = (i + shots.length) % shots.length;
    const shot = shots[index];
    const [title, location, , , , , , , caption, kind] = shot;
    running = autoplay;
    elapsed = 0;
    last = undefined;
    let controls = "";
    if (kind === "piano") {
      controls = '<div class="row">' + button("keyboard", keyboard ? "整琴视角" : "键盘特写") +
        button("play-piano", "演奏《栖光》") + '</div><small id="audio-note">点击琴键或按 A S D F G H J K 演奏</small>';
    } else if (kind === "cinema") controls = button("screen-power", "银幕待机");
    else if (kind) controls = button("hello", "挥手问好");
    show("别墅导览", '<div class="shot-id">' + range(index, 1) + ' / ' + shots.length + '　·　' + location +
      '</div><h3>' + title + '</h3><p>' + caption + '</p>' + controls +
      '<div id="chapters">' + shots.map(([name], j) =>
        '<button class="' + (j === index ? "on" : "") + '" aria-label="' + name + '" title="' + name +
        '" aria-pressed="' + (j === index) + '">' + range(j, 1) + '</button>').join("") +
      '</div><div class="row tour-nav">' + button("tour-prev", "上一景") +
      button("tour-play", running ? "暂停" : index === shots.length - 1 ? "从头播放" : "自动播放", true) +
      button("tour-next", "下一景") + '</div><div id="tour-progress"><i></i></div>');
    const view = keyboard ? [...shot] : shot;
    if (keyboard) {
      view[5] = [2.91, 4.66, 2.80];
      view[6] = [3.95, 3.95, 2.80];
      view[7] = 43;
      view[9] = "keyboard";
    }
    frameShot(view, false);
    if (kind === "piano") {
      $("keyboard").onclick = () => tour(index, false, !keyboard);
      $("play-piano").onclick = () => {
        pause();
        if (music.playing) music.stop();
        else music.play().then(ok => { if (!ok && $("play-piano")) audioUnavailable(); });
      };
    } else if (kind === "cinema") {
      screening = true;
      cinema.setPlaying(true);
      $("screen-power").onclick = () => {
        screening = !screening;
        cinema.setPlaying(screening);
        $("screen-power").textContent = screening ? "银幕待机" : "开启银幕";
        refresh();
      };
    } else if (kind) {
      $("hello").onclick = () => { pause(); people.greet(kind); };
      if (running && kind === "lin") people.greet(kind);
    }
    $("chapters").querySelectorAll("button").forEach((b, j) => b.onclick = () => tour(j));
    $("tour-prev").onclick = () => tour(index - 1);
    $("tour-next").onclick = () => tour(index + 1);
    $("tour-play").onclick = () => {
      if (running) return pause();
      if (index === shots.length - 1) return tour(0, true);
      running = true;
      last = undefined;
      $("tour-play").textContent = "暂停";
    };
  }
  function tick(now) {
    if (running) {
      if (last != null) elapsed += Math.max(0, Math.min(150, now - last));
      last = now;
      const progress = $("tour-progress")?.firstChild;
      if (progress) progress.style.transform = "scaleX(" + Math.min(elapsed / 6000, 1) + ")";
      if (elapsed >= 6000) {
        if (index === shots.length - 1) pause();
        else tour(index + 1, true);
      }
    }
    const stride = $("stride");
    if (stride) {
      const label = people.speed.toFixed(1) + " m/s　·　已走 " + people.distance.toFixed(1) + " m";
      if (stride.textContent !== label) stride.textContent = label;
    }
  }
  function keys(e) {
    if (e.target.matches("input,select,textarea") || e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
    if ($("play-piano")) {
      const midi = { KeyA:60, KeyS:62, KeyD:64, KeyF:65, KeyG:67, KeyH:69, KeyJ:71, KeyK:72 }[e.code];
      if (midi) {
        e.preventDefault();
        e.stopImmediatePropagation();
        sound(midi);
        return true;
      }
    }
  }
  return { tour, peoplePanel, close, pause, sound, keys, tick };
}
