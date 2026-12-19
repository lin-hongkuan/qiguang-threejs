// 《栖光》原创小品，D 大调，6/8 拍。左手依次分解和弦，右手以八分音符为单位记起拍、音高、时值和力度。
const eighth = 0.38;
const bars = [
  [[38,45,52,54,57], [[0,69,1.4,.65],[1.5,74,.5,.61],[2,76,1,.68],[3,78,2.7,.8]]],
  [[37,45,52,57],    [[0,76,2,.73],[2,74,1,.62],[3,73,2,.68],[5,69,.8,.53]]],
  [[35,42,50,54,57], [[0,71,1.4,.64],[1.5,74,.5,.64],[2,78,1,.74],[3,81,2,.86],[5,78,1,.7]]],
  [[31,38,47,50,57], [[0,76,2,.74],[2,74,1,.65],[3,71,2.3,.57]]],
  [[40,47,54,55,59], [[0,71,1.4,.61],[1.5,76,.5,.68],[2,78,1,.76],[3,79,2,.84],[5,83,.9,.82]]],
  [[42,49,54,57,62], [[0,81,2,.88],[2,78,1,.74],[3,76,1,.7],[4,74,1.8,.68]]],
  [[33,40,47,50,52], [[0,71,1,.6],[1,74,2,.71],[3,73,1.5,.68],[4.5,69,1.3,.54]]],
  [[38,45,54,57],    [[0,74,5.4,.64],[3,66,2.5,.44],[3.1,69,2.4,.4]]],
];
const score = bars.flatMap(([bass, melody], i) => [
  ...bass.map((key, j) => [j, key, j ? 1.34 : 2.45, [.53,.4,.36,.44,.32][j]]),
  ...melody.map(([beat, ...note]) => [beat + .045, ...note]),
].map(([beat, key, length, velocity]) => ({
  at: (i * 6 + beat) * eighth, key, hold: length * eighth, velocity,
}))).sort((a, b) => a.at - b.at);

function createSoundboard(ctx) {
  const bus = ctx.createGain();
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -15;
  limit.knee.value = 10;
  limit.ratio.value = 5;
  const master = ctx.createGain();
  master.gain.value = .82;
  bus.connect(limit).connect(master).connect(ctx.destination);
  // 两侧墙面与顶棚的早期反射，削弱高频，避免持续反馈。
  const filter = ctx.createBiquadFilter();
  filter.frequency.value = 3100;
  filter.Q.value = .4;
  bus.connect(filter);
  for (const [time, side, level] of [[.029,-.8,.15],[.043,.8,.12],[.079,0,.07]]) {
    const delay = ctx.createDelay(.1), pan = ctx.createStereoPanner(), gain = ctx.createGain();
    delay.delayTime.value = time;
    pan.pan.value = side;
    gain.gain.value = level;
    filter.connect(delay).connect(pan).connect(gain).connect(limit);
  }
  // 同一架琴共用一段极短的毡槌触弦噪声。
  const hammer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .024), ctx.sampleRate);
  const data = hammer.getChannelData(0);
  let low = 0;
  for (let i = 0; i < data.length; i++) {
    low += .2 * (Math.random() * 2 - 1 - low);
    data[i] = low * .32 * Math.exp(-6 * i / data.length);
  }
  return { bus, master, hammer };
}

function strike(session, key, at, hold, velocity) {
  const { ctx, bus, hammer, voices } = session;
  // 连奏同一音时，给琴键留出回弹时间，前一击的余音仍自然消退。
  for (const v of voices) {
    if (v.key === key && v.at <= at) v.up = Math.min(v.up, at - .045);
  }
  if (voices.length >= 12) {
    const oldest = voices.shift();
    const now = ctx.currentTime;
    oldest.gate.gain.cancelScheduledValues(now);
    oldest.gate.gain.setTargetAtTime(0, now, .004);
    for (const source of oldest.sources) source.stop(oldest.at > now ? now : now + .025);
  }
  const pitch = 440 * 2 ** ((key - 69) / 12);
  const gate = ctx.createGain(), pan = ctx.createStereoPanner();
  pan.pan.value = (key - 63) / 115;
  gate.connect(pan).connect(bus);
  const up = at + hold, end = up + .52;
  const peak = .17 * velocity * (key < 48 ? 1.18 : 1);
  gate.gain.setValueAtTime(0, at);
  gate.gain.linearRampToValueAtTime(peak, at + .004);
  gate.gain.setValueAtTime(peak, up);
  gate.gain.exponentialRampToValueAtTime(.00001, end);
  const hit = ctx.createBufferSource();
  hit.buffer = hammer;
  hit.connect(gate);
  hit.start(at);
  const sources = [hit];
  // 复弦微小音差产生拍频；弦越硬，高次分音越偏离整数倍。高音和泛音先衰减。
  const decay = Math.min(2.6, 1.16 * (260 / pitch) ** .46);
  const brightness = .36 + velocity;
  const partials = [[1,.71],[1.0016,.29],[2,.4],[3,.21],[4,.095],[5,.065],[6,.04],[8,.018]];
  for (const [n, weight] of partials) {
    const frequency = pitch * n * Math.sqrt(1 + .00019 * (n * n - 1));
    if (frequency >= ctx.sampleRate * .46) break;
    const string = ctx.createOscillator(), level = ctx.createGain();
    string.frequency.value = frequency;
    const amplitude = weight * (n >= 2 ? brightness : 1);
    level.gain.setValueAtTime(amplitude, at);
    level.gain.exponentialRampToValueAtTime(amplitude * .65, at + .09);
    level.gain.setTargetAtTime(0, at + .09, decay / n);
    string.connect(level).connect(gate);
    string.start(at);
    string.stop(end);
    sources.push(string);
  }
  voices.push({ key, at, up, end, gate, sources });
}

// 仅在用户点击后调用 play 或 note。两者异步返回是否成功启动，stop 同步取消启动和演奏。
export function createVillaMusic(piano, onChange = () => {}) {
  let session = null, playing = false;
  const down = new Set();

  function setPlaying(value) {
    if (value === playing) return;
    playing = value;
    onChange(value);
  }

  function stop() {
    const s = session;
    if (!s) return;
    session = null;
    clearInterval(s.timer);
    clearTimeout(s.timeout);
    s.cancel?.();
    s.listeners.abort();
    const close = () => s.ctx.close().catch(() => {});
    if (s.master && s.ctx.state === 'running') {
      s.master.gain.setTargetAtTime(0, s.ctx.currentTime, .004);
      setTimeout(close, 35);
    } else close();
    down.clear();
    piano.reset();
    setPlaying(false);
  }

  function hide() {
    if (document.hidden) stop();
  }

  function open() {
    if (session) return session;
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Context || globalThis.document?.hidden) return null;
    const ctx = new Context({ latencyHint: 'interactive' });
    const s = session = { ctx, voices: [], listeners: new AbortController(), next: score.length };
    const options = { signal: s.listeners.signal };
    globalThis.addEventListener?.('blur', stop, options);
    globalThis.addEventListener?.('pagehide', stop, options);
    globalThis.document?.addEventListener('visibilitychange', hide, options);
    ctx.addEventListener('statechange', () => {
      if (s.master && ctx.state !== 'running') stop();
    }, options);
    // 某些浏览器在策略拦截时会一直挂起 resume，停止或超时也要结束未决调用。
    const cancelled = new Promise(resolve => { s.cancel = () => resolve(false); });
    s.timeout = setTimeout(stop, 3000);
    s.ready = Promise.race([cancelled, ctx.resume().then(() => ctx.state === 'running')])
      .then(ok => {
        if (!ok || session !== s) return false;
        clearTimeout(s.timeout);
        Object.assign(s, createSoundboard(ctx));
        s.timer = setInterval(tick, 50);
        return true;
      });
    return s;
  }

  // 音频时钟提前排程，主循环仅按实际输出时刻同步琴键。后台计时器也能抬键并收尾。
  function tick() {
    const s = session;
    if (!s?.master) return;
    const now = s.ctx.currentTime;
    const heard = Math.max(0, now - (s.ctx.outputLatency || 0) - (s.ctx.baseLatency || 0));
    while (s.next < score.length) {
      const { at, key, hold, velocity } = score[s.next];
      if (s.start + at > now + .26) break;
      if (s.start + at >= now - .08) strike(s, key, Math.max(now, s.start + at), hold, velocity);
      s.next++;
    }
    const active = key => s.voices.some(v => v.key === key && v.at <= heard && heard < v.up);
    for (const key of down) {
      if (!active(key)) {
        piano.setKey(key, false);
        down.delete(key);
      }
    }
    for (const v of s.voices) {
      if (v.at <= heard && heard < v.up && !down.has(v.key)) {
        piano.setKey(v.key, true);
        down.add(v.key);
      }
    }
    for (let i = s.voices.length - 1; i >= 0; i--) {
      if (s.voices[i].end + .1 < heard) s.voices.splice(i, 1);
    }
    if (playing && heard >= s.start + bars.length * 6 * eighth + .5) setPlaying(false);
    if (!playing && !s.voices.length) stop();
  }

  async function start(key) {
    let s;
    try {
      if (key === null && playing) stop();
      s = open();
      if (!s) return false;
      if (key === null) setPlaying(true);
      if (!await s.ready || session !== s) {
        if (session === s) stop();
        return false;
      }
      if (key === null) {
        s.start = s.ctx.currentTime + .035;
        s.next = 0;
      } else strike(s, key, s.ctx.currentTime + .005, .45, .78);
      tick();
      return true;
    } catch {
      if (!s || session === s) stop();
      return false;
    }
  }

  return {
    play: () => start(null),
    note: key => Number.isInteger(key) && key >= 21 && key <= 108 ? start(key) : Promise.resolve(false),
    stop, tick,
    get playing() { return playing; },
  };
}
