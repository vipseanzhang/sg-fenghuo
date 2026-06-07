const STORAGE_KEY = "sg_fenghuo_h5_save_v2";

// ═══════════════════════════════════════════════
// 音频引擎 — Web Audio API 宏伟中国风 BGM
// 笛子、大鼓、大锣、古筝、混响
// ═══════════════════════════════════════════════

const AudioEngine = (() => {
  let ctx = null;
  let masterGain = null;
  let mainGain = null;
  let battleGain = null;
  let reverbNode = null;      // 混响
  let reverbGain = null;
  let currentTrack = null;
  let mainLoopId = null;
  let battleLoopId = null;
  let _muted = false;
  let _volume = 0.4;

  // 中国五声音阶（宫商角徵羽）覆盖 3 个八度
  const P = {
    C3: 130.81, D3: 146.83, E3: 164.81, G3: 196.00, A3: 220.00,
    C4: 261.63, D4: 293.66, E4: 329.63, G4: 392.00, A4: 440.00,
    C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880.00,
    C6: 1046.5
  };
  const PENTA = [P.C4, P.D4, P.E4, P.G4, P.A4, P.C5, P.D5, P.E5, P.G5, P.A5, P.C6];

  function initCtx() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();

      // 混响节点 — Convolver 模拟
      reverbNode = ctx.createConvolver();
      const rLen = ctx.sampleRate * 2.2;
      const rBuf = ctx.createBuffer(2, rLen, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = rBuf.getChannelData(ch);
        for (let i = 0; i < rLen; i++) {
          d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.8));
        }
      }
      reverbNode.buffer = rBuf;

      reverbGain = ctx.createGain();
      reverbGain.gain.value = 0.3;

      masterGain = ctx.createGain();
      mainGain = ctx.createGain();
      battleGain = ctx.createGain();

      // 路由: main/battle → master → reverb send + direct
      // 直接输出
      mainGain.connect(masterGain);
      battleGain.connect(masterGain);
      // 混响发送
      mainGain.connect(reverbNode);
      battleGain.connect(reverbNode);
      reverbNode.connect(reverbGain);
      reverbGain.connect(masterGain);

      masterGain.connect(ctx.destination);
      masterGain.gain.value = _muted ? 0 : _volume;
      mainGain.gain.value = 1;
      battleGain.gain.value = 0;
      return true;
    } catch { return false; }
  }

  // ── 大鼓 (太鼓) — 深沉、共鸣强、气势磅礴 ──
  function bigDrum(time, gainNode, vol = 1) {
    const t = time;
    // 低频身体共鸣层
    const body = ctx.createOscillator();
    const bodyG = ctx.createGain();
    body.type = "sine";
    body.frequency.setValueAtTime(80, t);
    body.frequency.exponentialRampToValueAtTime(28, t + 0.3);
    bodyG.gain.setValueAtTime(vol * 0.9, t);
    bodyG.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    body.connect(bodyG);
    bodyG.connect(gainNode);
    body.start(t);
    body.stop(t + 0.6);

    // 打击感冲击层
    const punch = ctx.createOscillator();
    const punchG = ctx.createGain();
    punch.type = "triangle";
    punch.frequency.setValueAtTime(160, t);
    punch.frequency.exponentialRampToValueAtTime(50, t + 0.08);
    punchG.gain.setValueAtTime(vol * 0.5, t);
    punchG.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    punch.connect(punchG);
    punchG.connect(gainNode);
    punch.start(t);
    punch.stop(t + 0.18);

    // 噪声瞬态（鼓皮震动的嘶嘶声）
    const nBuf = ctx.createBuffer(1, ctx.sampleRate * 0.06, ctx.sampleRate);
    const nd = nBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * Math.exp(-i / 200);
    const noise = ctx.createBufferSource();
    const noiseG = ctx.createGain();
    const nf = ctx.createBiquadFilter();
    nf.type = "highpass"; nf.frequency.value = 2000;
    noise.buffer = nBuf;
    noiseG.gain.setValueAtTime(vol * 0.18, t);
    noiseG.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    noise.connect(nf); nf.connect(noiseG); noiseG.connect(gainNode);
    noise.start(t); noise.stop(t + 0.06);
  }

  // ── 小鼓（辅助节奏） ──
  function smallDrum(time, gainNode, vol = 0.6) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(200, time);
    osc.frequency.exponentialRampToValueAtTime(70, time + 0.1);
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.2);
    osc.connect(g); g.connect(gainNode);
    osc.start(time); osc.stop(time + 0.22);
  }

  // ── 大锣 — 庄严震撼 ──
  function gong(time, gainNode, vol = 0.5) {
    const t = time;
    // 低频嗡声
    const low = ctx.createOscillator();
    const lg = ctx.createGain();
    low.type = "sine";
    low.frequency.setValueAtTime(55, t);
    low.frequency.linearRampToValueAtTime(52, t + 2.5);
    lg.gain.setValueAtTime(0, t);
    lg.gain.linearRampToValueAtTime(vol * 0.7, t + 0.15);
    lg.gain.exponentialRampToValueAtTime(0.001, t + 3.0);
    low.connect(lg); lg.connect(gainNode);
    low.start(t); low.stop(t + 3.2);

    // 中频金属泛音
    const mid = ctx.createOscillator();
    const mg = ctx.createGain();
    mid.type = "sine";
    mid.frequency.setValueAtTime(220, t);
    mid.frequency.linearRampToValueAtTime(215, t + 3);
    mg.gain.setValueAtTime(0, t);
    mg.gain.linearRampToValueAtTime(vol * 0.25, t + 0.1);
    mg.gain.exponentialRampToValueAtTime(0.001, t + 2.5);
    mid.connect(mg); mg.connect(gainNode);
    mid.start(t); mid.stop(t + 2.8);

    // 金属噪声（锣面的嘶嘶泛音）
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2.5, ctx.sampleRate);
    const dd = buf.getChannelData(0);
    for (let i = 0; i < dd.length; i++) dd[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 1.2));
    const src = ctx.createBufferSource();
    const sg = ctx.createGain();
    const sf = ctx.createBiquadFilter();
    sf.type = "bandpass"; sf.frequency.value = 800; sf.Q.value = 0.5;
    src.buffer = buf;
    sg.gain.setValueAtTime(0, t);
    sg.gain.linearRampToValueAtTime(vol * 0.3, t + 0.05);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 2.2);
    src.connect(sf); sf.connect(sg); sg.connect(gainNode);
    src.start(t); src.stop(t + 2.5);
  }

  // ── 笛子 — 清亮悠远，带气声和颤音 ──
  function dizi(time, freq, gainNode, vol = 0.1, dur = 1.0) {
    const t = time;
    const vibDepth = freq * 0.008; // 颤音幅度
    const vibRate = 5.5;           // 颤音频率

    // 主音 — 正弦波（清亮）
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, t);
    // 颤音
    const vibOsc = ctx.createOscillator();
    const vibG = ctx.createGain();
    vibOsc.type = "sine";
    vibOsc.frequency.value = vibRate;
    vibG.gain.value = vibDepth;
    vibOsc.connect(vibG);
    vibG.connect(osc.frequency);
    vibOsc.start(t);
    vibOsc.stop(t + dur + 0.1);

    og.gain.setValueAtTime(0, t);
    og.gain.linearRampToValueAtTime(vol, t + 0.06);       // 较快的起音
    og.gain.setValueAtTime(vol * 0.75, t + dur * 0.7);
    og.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(og); og.connect(gainNode);
    osc.start(t); osc.stop(t + dur + 0.1);

    // 第二泛音 — 加亮
    const osc2 = ctx.createOscillator();
    const o2g = ctx.createGain();
    osc2.type = "sine";
    osc2.frequency.value = freq * 2;
    o2g.gain.setValueAtTime(0, t);
    o2g.gain.linearRampToValueAtTime(vol * 0.2, t + 0.05);
    o2g.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.6);
    osc2.connect(o2g); o2g.connect(gainNode);
    osc2.start(t); osc2.stop(t + dur + 0.05);

    // 气声 — 吹奏噪声
    const nBuf = ctx.createBuffer(1, ctx.sampleRate * 0.08, ctx.sampleRate);
    const nd = nBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * Math.exp(-i / 300);
    const nSrc = ctx.createBufferSource();
    const nG = ctx.createGain();
    const nF = ctx.createBiquadFilter();
    nF.type = "bandpass"; nF.frequency.value = freq * 1.5; nF.Q.value = 2;
    nSrc.buffer = nBuf;
    nG.gain.setValueAtTime(vol * 0.4, t);
    nG.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    nSrc.connect(nF); nF.connect(nG); nG.connect(gainNode);
    nSrc.start(t); nSrc.stop(t + 0.1);
  }

  // ── 古筝 — 拨弦音色 ──
  function zheng(time, freq, gainNode, vol = 0.07, dur = 0.6) {
    const t = time;
    // 基音
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = freq;
    og.gain.setValueAtTime(0, t);
    og.gain.linearRampToValueAtTime(vol, t + 0.02);
    og.gain.setValueAtTime(vol * 0.5, t + dur * 0.2);
    og.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(og); og.connect(gainNode);
    osc.start(t); osc.stop(t + dur + 0.05);

    // 泛音
    const osc2 = ctx.createOscillator();
    const o2g = ctx.createGain();
    osc2.type = "sine";
    osc2.frequency.value = freq * 2;
    o2g.gain.setValueAtTime(0, t);
    o2g.gain.linearRampToValueAtTime(vol * 0.25, t + 0.02);
    o2g.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.4);
    osc2.connect(o2g); o2g.connect(gainNode);
    osc2.start(t); osc2.stop(t + dur * 0.5);
  }

  // ── 镲片 — 高频点缀 ──
  function cymbal(time, gainNode, vol = 0.12) {
    const buf = ctx.createBuffer(1, ctx.sampleRate * 0.25, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.05));
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    const f = ctx.createBiquadFilter();
    f.type = "highpass"; f.frequency.value = 4000;
    src.buffer = buf;
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
    src.connect(f); f.connect(g); g.connect(gainNode);
    src.start(time); src.stop(time + 0.2);
  }

  // ── 低音嗡鸣 (Drone) — 持续氛围 ──
  function drone(time, gainNode, dur) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 65.41;
    g.gain.setValueAtTime(0.05, time);
    g.gain.setValueAtTime(0.05, time + dur - 1.5);
    g.gain.linearRampToValueAtTime(0, time + dur);
    osc.connect(g); g.connect(gainNode);
    osc.start(time); osc.stop(time + dur + 0.5);
  }

  // ═════════════════════════════════════════
  // 主界面 BGM — 轻松古韵
  // 速度：60 BPM，行云流水
  // 编制：轻柔笛子 + 古筝流水 + 稀疏鼓点 + 低吟 drone
  // ═════════════════════════════════════════
  function playMainLoop() {
    if (!ctx || currentTrack === 'main') return;
    stopBattle();
    currentTrack = 'main';
    battleGain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.8);
    mainGain.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.8);

    let beat = 0;
    const sectionBeats = 48; // 48拍一循环，更长的乐段
    const bpm = 60;
    const beatLen = 60 / bpm;

    // 笛子 — 舒缓流水旋律（48拍循环）
    const FLUTE_MAIN = [
      // 起：空灵开场 (0-12)
      { b: 0, p: 7, d: 4.0 },    // G5 悠长
      { b: 6, p: 9, d: 3.5 },    // A5 渐起
      // 承：旋律流淌 (12-24)
      { b: 12, p: 9, d: 2.0 },   // A5
      { b: 14.5, p: 10, d: 1.8 },// C6
      { b: 16.5, p: 9, d: 2.0 }, // A5 回旋
      { b: 19, p: 7, d: 2.5 },   // G5
      { b: 22, p: 5, d: 2.5 },   // D5 下行
      // 转：低回婉转 (24-36)
      { b: 25, p: 4, d: 3.0 },   // E4 低诉
      { b: 29, p: 5, d: 2.5 },   // D5
      { b: 31.5, p: 7, d: 2.0 }, //
      { b: 34, p: 5, d: 2.5 },   //
      // 合：悠远收束 (36-48)
      { b: 37, p: 4, d: 3.0 },   // E4
      { b: 40, p: 2, d: 3.5 },   // D4
      { b: 44, p: 0, d: 4.5 },   // C4 余音
    ];

    // 古筝 — 流水琶音（更细腻的分解和弦）
    const ZHENG_ARP = [
      [0, 4, 7], [2, 5, 9], [4, 7, 10], [2, 5, 9],
      [0, 4, 7], [0, 3, 7], [0, 3, 5], [2, 5, 7],
      [0, 4, 7], [2, 5, 9], [4, 7, 10], [2, 5, 9],
    ];

    function loop() {
      const now = ctx.currentTime + 0.05;
      const t = beat % sectionBeats;

      // ── 稀疏鼓点 — 轻描淡写 ──
      if (t === 0) {
        bigDrum(now, mainGain, 0.55);  // 循环头轻击
      }
      if (t === 24) {
        bigDrum(now, mainGain, 0.4);   // 半程轻击
      }
      // 温柔小鼓
      if (t % 12 === 6) {
        smallDrum(now, mainGain, 0.18);
      }

      // ── 轻锣 — 段落点缀 ──
      if (t === 0) {
        gong(now, mainGain, 0.15);      // 极轻锣
      }

      // ── 笛子 — 抒情旋律 ──
      for (const note of FLUTE_MAIN) {
        if (t === note.b) {
          dizi(now, PENTA[note.p], mainGain, 0.07, note.d);
        }
      }

      // ── 古筝 — 流水般琶音，每4拍一组 ──
      if (t % 4 === 0) {
        const arp = ZHENG_ARP[(t / 4) % 12];
        arp.forEach((p, i) => {
          zheng(now + i * 0.22, PENTA[p], mainGain, 0.04, 0.5);
        });
      }

      // ── 低吟 drone — 轻柔持续 ──
      if (t === 0) {
        drone(now, mainGain, beatLen * sectionBeats);
      }

      beat++;
      mainLoopId = setTimeout(loop, beatLen * 1000);
    }
    loop();
  }

  // ═════════════════════════════════════════
  // 战斗 BGM — 气势磅礴，紧张激烈
  // 速度：105 BPM
  // 编制：密集大鼓 + 快速笛子 + 古筝 + 锣
  // ═════════════════════════════════════════
  function playBattleLoop() {
    if (!ctx || currentTrack === 'battle') return;
    stopMain();
    currentTrack = 'battle';
    mainGain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.8);
    battleGain.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.8);

    let beat = 0;
    const sectionBeats = 32;
    const bpm = 105;
    const beatLen = 60 / bpm;

    // 快速笛子旋律
    const FLUTE_BATTLE = [
      { b: 0, p: 5, d: 0.8 }, { b: 1, p: 7, d: 0.6 }, { b: 2, p: 9, d: 0.8 },
      { b: 3, p: 7, d: 0.5 }, { b: 4, p: 5, d: 1.0 }, { b: 6, p: 4, d: 0.8 },
      { b: 7, p: 5, d: 0.6 },
      // 第二句
      { b: 8, p: 7, d: 0.6 }, { b: 9, p: 9, d: 0.6 }, { b: 10, p: 10, d: 1.2 },
      { b: 12, p: 9, d: 0.6 }, { b: 13, p: 7, d: 0.6 }, { b: 14, p: 5, d: 1.0 },
      // 高潮句
      { b: 16, p: 10, d: 0.5 }, { b: 17, p: 10, d: 0.5 }, { b: 18, p: 9, d: 0.6 },
      { b: 19, p: 7, d: 0.4 }, { b: 20, p: 9, d: 0.8 }, { b: 21.5, p: 7, d: 0.5 },
      { b: 22.5, p: 5, d: 0.6 }, { b: 24, p: 7, d: 2.0 },
      // 收束
      { b: 26, p: 5, d: 1.0 }, { b: 28, p: 4, d: 1.0 },
      { b: 29, p: 2, d: 1.0 }, { b: 30.5, p: 0, d: 2.0 },
    ];

    function loop() {
      const now = ctx.currentTime + 0.05;
      const t = beat % sectionBeats;

      // ── 密集大鼓 — 气势磅礴 ──
      if (t % 2 === 0) {
        bigDrum(now, battleGain, t % 4 === 0 ? 1.0 : 0.7);
      }
      if (t % 4 === 1 || t % 4 === 3) {
        smallDrum(now, battleGain, 0.45);
      }

      // ── 镲片 — 强化节拍 ──
      if (t % 4 === 0) cymbal(now, battleGain, 0.14);
      if (t % 8 === 4) cymbal(now, battleGain, 0.08);

      // ── 大锣 — 高潮点 ──
      if (t === 0) gong(now, battleGain, 0.4);
      if (t === 16) gong(now, battleGain, 0.25);

      // ── 笛子 — 快速激昂 ──
      for (const note of FLUTE_BATTLE) {
        if (t === note.b) {
          dizi(now, PENTA[note.p], battleGain, 0.1, note.d);
        }
      }

      // ── 古筝 — 紧张琶音 ──
      if (t % 2 === 0) {
        const arpIdx = (t / 2) % 8;
        const arp = [
          [2, 5, 7], [3, 5, 7], [4, 7, 9], [3, 5, 7],
          [5, 7, 9], [4, 7, 9], [5, 7, 10], [4, 7, 9],
        ][arpIdx];
        arp.forEach((p, i) => {
          zheng(now + i * 0.12, PENTA[p], battleGain, 0.055, 0.25);
        });
      }

      if (t === 0) {
        drone(now, battleGain, beatLen * sectionBeats);
      }

      beat++;
      battleLoopId = setTimeout(loop, beatLen * 1000);
    }
    loop();
  }

  function stopMain() {
    if (mainLoopId) { clearTimeout(mainLoopId); mainLoopId = null; }
  }

  function stopBattle() {
    if (battleLoopId) { clearTimeout(battleLoopId); battleLoopId = null; }
  }

  // ── 音效系统 (SFX) ──
  function sfxNote(time, freq, vol = 0.15, dur = 0.12, type = "sine") {
    if (_muted || !ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(g); g.connect(masterGain);
    osc.start(time); osc.stop(time + dur + 0.01);
  }

  function sfxNoise(time, vol = 0.08, dur = 0.06, hz = 3000) {
    if (_muted || !ctx) return;
    const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random()*2-1) * Math.exp(-i/(ctx.sampleRate*0.02));
    const src = ctx.createBufferSource(); const g = ctx.createGain();
    const f = ctx.createBiquadFilter(); f.type = "highpass"; f.frequency.value = hz;
    src.buffer = buf;
    g.gain.setValueAtTime(vol, time); g.gain.exponentialRampToValueAtTime(0.001, time+dur);
    src.connect(f); f.connect(g); g.connect(masterGain);
    src.start(time); src.stop(time+dur+0.01);
  }

  function sfxClick() { const t = ctx.currentTime; sfxNote(t, 880, 0.08, 0.06); sfxNote(t+0.03, 1100, 0.06, 0.05); }
  function sfxCollect() { const t=ctx.currentTime; sfxNote(t,523,0.1,0.08);sfxNote(t+0.06,659,0.1,0.08);sfxNote(t+0.12,784,0.1,0.1); }
  function sfxLevelUp() { const t=ctx.currentTime; sfxNote(t,523,0.12,0.1);sfxNote(t+0.08,659,0.12,0.1);sfxNote(t+0.16,784,0.12,0.12);sfxNote(t+0.24,1047,0.14,0.15); }
  function sfxAttack() { const t=ctx.currentTime; sfxNoise(t,0.08,0.05,2000); sfxNote(t,120,0.15,0.08,"triangle"); }
  function sfxCrit() { const t=ctx.currentTime; sfxNoise(t,0.15,0.1,1500); sfxNote(t,60,0.25,0.15,"triangle"); sfxNote(t+0.03,880,0.12,0.1); }
  function sfxSkill() { const t=ctx.currentTime; sfxNote(t,440,0.1,0.12);sfxNote(t+0.06,554,0.1,0.1);sfxNote(t+0.12,659,0.1,0.15);sfxNoise(t,0.05,0.15,4000); }
  function sfxDraw() { const t=ctx.currentTime; sfxNote(t,330,0.08,0.15);sfxNote(t+0.1,440,0.08,0.12);sfxNote(t+0.2,523,0.1,0.18); }
  function sfxSSR() { const t=ctx.currentTime; sfxNote(t,523,0.12,0.12);sfxNote(t+0.08,659,0.12,0.1);sfxNote(t+0.16,784,0.12,0.12);sfxNote(t+0.24,1047,0.15,0.18);sfxNote(t+0.32,1319,0.12,0.2);sfxNoise(t,0.1,0.3,3000); gong(t+0.1, masterGain, 0.25); }

  // ── 公开 API ──
  return {
    init() {
      if (initCtx()) {
        const resume = () => {
          if (ctx.state === 'suspended') ctx.resume();
          if (!currentTrack) this.playMain();
          document.removeEventListener('click', resume);
        };
        document.addEventListener('click', resume, { once: true });
      }
    },

    playMain() {
      if (!ctx) return;
      playMainLoop();
    },

    playBattle() {
      if (!ctx) return;
      playBattleLoop();
    },

    toggleMute() {
      _muted = !_muted;
      if (masterGain) {
        masterGain.gain.linearRampToValueAtTime(_muted ? 0 : _volume, ctx.currentTime + 0.3);
      }
      return _muted;
    },

    setVolume(v) {
      _volume = Math.max(0, Math.min(1, v));
      if (masterGain && !_muted) {
        masterGain.gain.linearRampToValueAtTime(_volume, ctx.currentTime + 0.3);
      }
    },

    isMuted() { return _muted; },

    stop() { },

    // SFX
    playClick() { if (ctx) sfxClick(); },
    playCollect() { if (ctx) sfxCollect(); },
    playLevelUp() { if (ctx) sfxLevelUp(); },
    playAttack() { if (ctx) sfxAttack(); },
    playCrit() { if (ctx) sfxCrit(); },
    playSkill() { if (ctx) sfxSkill(); },
    playDraw() { if (ctx) sfxDraw(); },
    playSSR() { if (ctx) sfxSSR(); }
  };
})();

const BUILDINGS = [
  { type: "government", name: "府衙", desc: "主城核心，决定建筑等级上限。", output: null },
  { type: "farm", name: "农田", desc: "持续产出粮草。", output: "food" },
  { type: "lumber", name: "伐木场", desc: "持续产出木材。", output: "wood" },
  { type: "mine", name: "铁矿", desc: "持续产出铁矿。", output: "iron" },
  { type: "house", name: "民居", desc: "持续产出铜钱。", output: "copper" },
  { type: "barracks", name: "兵营", desc: "提升部队基础兵力。", output: null },
  { type: "drill", name: "校场", desc: "提升上阵队伍统御。", output: null },
  { type: "tavern", name: "酒馆", desc: "招募三国名将。", output: null },
  { type: "wall", name: "城墙", desc: "提升守城与队伍防御。", output: null }
];

// 建筑升级耗时（秒），等级 * 基础秒数，可调整
const BUILD_TIME_BASE = 18; // 每级 18 秒，1 级→18s，5 级→90s

const SKILLS = {
  2001: { name: "仁德", type: "heal", trigger: 32, rate: 105, text: "恢复己方兵力最低者" },
  2002: { name: "青龙斩", type: "damage", trigger: 35, rate: 220, text: "重创敌方前排" },
  2003: { name: "燕人怒吼", type: "damage", trigger: 30, rate: 160, text: "震击敌方前排" },
  2004: { name: "龙胆", type: "damage", trigger: 38, rate: 190, text: "突袭敌方后排" },
  2005: { name: "火烧赤壁", type: "damage_all", trigger: 28, rate: 95, text: "灼烧敌方全体" },
  2006: { name: "奸雄", type: "damage", trigger: 34, rate: 185, text: "号令猛攻" },
  2007: { name: "无双", type: "damage", trigger: 40, rate: 245, text: "猛烈单体伤害" },
  2008: { name: "闭月", type: "heal", trigger: 34, rate: 120, text: "魅影回春" },
  2009: { name: "破军", type: "damage", trigger: 33, rate: 175, text: "攻击敌军弱点" },
  2010: { name: "铁壁", type: "damage", trigger: 28, rate: 140, text: "稳守反击" },
  2011: { name: "狼顾", type: "damage_all", trigger: 30, rate: 88, text: "深谋远虑灼烧全军" },
  2012: { name: "制衡", type: "heal", trigger: 32, rate: 110, text: "权衡利弊恢复兵力" },
  2013: { name: "西凉铁骑", type: "damage", trigger: 36, rate: 180, text: "西凉铁骑突袭敌阵" },
  2014: { name: "百步穿杨", type: "damage", trigger: 37, rate: 195, text: "老当益壮精准狙击" },
  2015: { name: "猛击", type: "damage", trigger: 29, rate: 150, text: "河北猛将重劈" },
  2016: { name: "双刃乱舞", type: "damage", trigger: 31, rate: 165, text: "双刀交错连斩" },
  2017: { name: "裸衣搏命", type: "damage", trigger: 33, rate: 170, text: "虎痴舍身猛攻" }
};

// 武将升星所需碎片数（每星）
const STAR_SHARD_COST = { R: 20, SR: 60, SSR: 150 };
// 武将属性升星加成（每星 +8%）
const STAR_BONUS_PER_STAR = 0.08;
// 碎片兑换武将所需数量
const SHARD_EXCHANGE_COST = 200;

const HEROES = [
  hero(1001, "刘备", "蜀", "SR", "步兵", "辅助", 78, 82, 1200, 76, 8, 8, 120, 2001, "liubei"),
  hero(1002, "关羽", "蜀", "SSR", "步兵", "输出", 128, 92, 1350, 86, 14, 10, 140, 2002, "guanyu"),
  hero(1003, "张飞", "蜀", "SR", "步兵", "前排", 96, 110, 1600, 68, 10, 12, 170, 2003, "zhangfei"),
  hero(1004, "赵云", "蜀", "SSR", "骑兵", "突击", 122, 88, 1260, 98, 13, 9, 130, 2004, "zhaoyun"),
  hero(1005, "诸葛亮", "蜀", "SSR", "弓兵", "谋略", 116, 76, 1120, 84, 13, 7, 115, 2005, "zhugeliang"),
  hero(1006, "曹操", "魏", "SSR", "骑兵", "统帅", 118, 94, 1320, 88, 12, 10, 135, 2006, "caocao"),
  hero(1007, "夏侯惇", "魏", "SR", "步兵", "前排", 88, 118, 1680, 62, 9, 13, 175, 2010, "xiahoudun"),
  hero(1008, "张辽", "魏", "SR", "骑兵", "突击", 104, 82, 1180, 94, 11, 8, 122, 2009, "zhangliao"),
  hero(1009, "周瑜", "吴", "SSR", "弓兵", "谋略", 124, 72, 1080, 90, 14, 7, 108, 2005, "zhouyu"),
  hero(1010, "孙策", "吴", "SR", "骑兵", "输出", 108, 84, 1260, 88, 11, 8, 128, 2009, "sunce"),
  hero(1011, "吕布", "群", "SSR", "骑兵", "输出", 145, 86, 1420, 96, 16, 9, 145, 2007, "lvbu"),
  hero(1012, "貂蝉", "群", "SR", "弓兵", "辅助", 82, 72, 1060, 92, 8, 7, 110, 2008, "diaochan"),
  hero(1013, "华雄", "群", "R", "步兵", "前排", 74, 82, 1180, 58, 7, 8, 105, 2010, "huaxiong"),
  hero(1014, "关平", "蜀", "R", "步兵", "输出", 72, 68, 980, 70, 7, 6, 92, 2009, "guanping"),
  hero(1015, "张宝", "群", "R", "弓兵", "谋略", 70, 58, 880, 72, 7, 5, 86, 2005, "zhangbao"),
  hero(1016, "司马懿", "魏", "SSR", "弓兵", "谋略", 120, 78, 1100, 92, 14, 7, 118, 2011, "simayi"),
  hero(1017, "孙权", "吴", "SR", "骑兵", "统帅", 100, 90, 1280, 86, 11, 10, 132, 2012, "sunquan"),
  hero(1018, "马超", "蜀", "SR", "骑兵", "突击", 112, 76, 1220, 102, 12, 8, 125, 2013, "machao"),
  hero(1019, "黄忠", "蜀", "SR", "弓兵", "输出", 118, 68, 1060, 82, 13, 7, 108, 2014, "huangzhong"),
  hero(1020, "颜良", "群", "R", "步兵", "前排", 80, 88, 1280, 58, 8, 9, 115, 2015, "yanliang"),
  hero(1021, "文丑", "群", "R", "骑兵", "输出", 76, 74, 1140, 64, 7, 8, 105, 2016, "wenchou"),
  hero(1022, "许褚", "魏", "SR", "步兵", "前排", 106, 122, 1580, 64, 10, 14, 172, 2017, "xuchu")
];

const STAGES = [
  // ── 第一章：黄巾之乱 ──
  stage(101, 1, "黄巾斥候", 1100, [1015, 1013], { food: 500, wood: 300, copper: 900 }),
  stage(102, 2, "村口伏兵", 1800, [1013, 1015, 1014], { food: 700, iron: 260, copper: 1100 }),
  stage(103, 3, "渠帅营寨", 2600, [1013, 1015, 1015], { wood: 850, iron: 400, copper: 1300, gold: 60 }),
  stage(104, 4, "广宗乱军", 3700, [1003, 1013, 1015], { food: 1000, wood: 760, copper: 1700 }),
  stage(105, 5, "黄天残部", 5000, [1007, 1013, 1015, 1014], { food: 1200, iron: 900, copper: 2200, gold: 80 }),

  // ── 第二章：讨伐董卓 ──
  stage(201, 1, "虎牢斥候", 3500, [1013, 1014, 1015], { food: 800, iron: 500, copper: 1400 }),
  stage(202, 2, "荥阳伏兵", 4800, [1007, 1013, 1014, 1015], { food: 1100, wood: 900, copper: 1800 }),
  stage(203, 3, "洛阳城下", 6200, [1007, 1008, 1013, 1015], { iron: 1200, copper: 2200, gold: 100 }),
  stage(204, 4, "虎牢雄关", 7800, [1011, 1007, 1013, 1015], { iron: 1800, copper: 2800, gold: 160 }),
  stage(205, 5, "长安残军", 9200, [1007, 1008, 1013, 1014, 1015], { food: 1600, wood: 1200, gold: 200 }),

  // ── 第三章：官渡之战 ──
  stage(301, 1, "白马前锋", 7000, [1008, 1013, 1014, 1015], { food: 1200, copper: 2000 }),
  stage(302, 2, "延津渡口", 8600, [1007, 1008, 1013, 1015], { iron: 1400, wood: 1200, copper: 2400 }),
  stage(303, 3, "乌巢粮仓", 10400, [1007, 1008, 1009, 1013], { food: 2000, iron: 1600, gold: 140 }),
  stage(304, 4, "官渡大营", 12800, [1006, 1007, 1008, 1013], { food: 2400, iron: 2000, gold: 220 }),
  stage(305, 5, "仓亭余烬", 15000, [1006, 1007, 1008, 1009, 1013], { copper: 4000, gold: 300, premiumTicket: 1 }),

  // ── 第四章：赤壁鏖兵 ──
  stage(401, 1, "江夏水寨", 12000, [1009, 1010, 1013, 1015], { wood: 1800, copper: 2600 }),
  stage(402, 2, "三江口", 14200, [1009, 1010, 1008, 1013], { iron: 2000, copper: 3000, gold: 160 }),
  stage(403, 3, "连环战船", 16800, [1006, 1009, 1007, 1013], { food: 2400, iron: 2200, gold: 200 }),
  stage(404, 4, "赤壁火攻", 19000, [1005, 1009, 1006, 1007], { copper: 4500, gold: 300, premiumTicket: 1 }),
  stage(405, 5, "华容古道", 20000, [1006, 1007, 1008, 1009, 1010], { food: 3000, iron: 2800, gold: 400, premiumTicket: 2 })
];

const WORLD_NODES = [
  // ── 魏国领土（北方）──
  { id: 1, name: "陈留农庄", type: "资源点", faction: "魏", power: 1600, enemies: [1013, 1015], reward: { food: 1600, copper: 600 }, x: 280, y: 142 },
  { id: 3, name: "洛阳近郊", type: "黄巾据点", faction: "魏", power: 3100, enemies: [1003, 1015, 1013], reward: { copper: 2600, premiumTicket: 1 }, x: 238, y: 168 },
  { id: 4, name: "汜水关", type: "县城", faction: "魏", power: 4700, wall: 100, enemies: [1007, 1013, 1015, 1014], reward: { iron: 2200, gold: 120 }, x: 215, y: 210 },
  { id: 5, name: "下邳小城", type: "县城", faction: "魏", power: 6200, wall: 140, enemies: [1007, 1008, 1013, 1015], reward: { food: 1800, wood: 1800, gold: 180 }, x: 312, y: 178 },
  { id: 11, name: "官渡要寨", type: "县城", faction: "魏", power: 7000, wall: 150, enemies: [1007, 1008, 1006, 1013], reward: { iron: 2600, gold: 200 }, x: 255, y: 148 },
  { id: 12, name: "邺城粮道", type: "资源点", faction: "魏", power: 3800, enemies: [1008, 1013, 1014, 1015], reward: { food: 2800, copper: 1000 }, x: 290, y: 118 },
  { id: 13, name: "许昌大营", type: "县城", faction: "魏", power: 8200, wall: 180, enemies: [1006, 1007, 1008, 1013], reward: { gold: 300, premiumTicket: 1 }, x: 248, y: 196 },

  // ── 蜀国领土（西南）──
  { id: 2, name: "荆州林场", type: "资源点", faction: "蜀", power: 2200, enemies: [1014, 1015, 1013], reward: { wood: 1800, copper: 700 }, x: 200, y: 275 },
  { id: 6, name: "成都平原", type: "资源点", faction: "蜀", power: 2800, enemies: [1014, 1015, 1015], reward: { food: 2000, iron: 800 }, x: 118, y: 340 },
  { id: 7, name: "汉中栈道", type: "县城", faction: "蜀", power: 5200, wall: 110, enemies: [1007, 1013, 1014, 1015], reward: { iron: 1800, gold: 140 }, x: 152, y: 258 },
  { id: 14, name: "白帝城", type: "县城", faction: "蜀", power: 6500, wall: 140, enemies: [1007, 1008, 1003, 1015], reward: { food: 2200, gold: 200 }, x: 168, y: 368 },
  { id: 15, name: "剑阁险关", type: "资源点", faction: "蜀", power: 4200, enemies: [1007, 1013, 1014, 1015, 1013], reward: { iron: 2200, wood: 1200 }, x: 130, y: 292 },
  { id: 16, name: "成都内城", type: "县城", faction: "蜀", power: 9000, wall: 200, enemies: [1003, 1007, 1004, 1005], reward: { gold: 400, premiumTicket: 2 }, x: 105, y: 355 },

  // ── 吴国领土（东南）──
  { id: 8, name: "建业渡口", type: "资源点", faction: "吴", power: 2400, enemies: [1008, 1013, 1015], reward: { food: 1600, copper: 800 }, x: 322, y: 318 },
  { id: 9, name: "赤壁旧址", type: "黄巾据点", faction: "吴", power: 3600, enemies: [1009, 1013, 1015, 1014], reward: { copper: 2800, premiumTicket: 1 }, x: 268, y: 298 },
  { id: 10, name: "柴桑营寨", type: "县城", faction: "吴", power: 5800, wall: 130, enemies: [1010, 1008, 1013, 1015], reward: { wood: 2000, gold: 160 }, x: 338, y: 282 },
  { id: 17, name: "合肥新城", type: "县城", faction: "吴", power: 7500, wall: 160, enemies: [1010, 1008, 1009, 1013], reward: { iron: 2800, gold: 220 }, x: 342, y: 242 },
  { id: 18, name: "庐江渡口", type: "资源点", faction: "吴", power: 3200, enemies: [1008, 1013, 1014, 1015], reward: { food: 1800, wood: 1200 }, x: 362, y: 348 },
  { id: 19, name: "江陵水寨", type: "黄巾据点", faction: "吴", power: 4600, enemies: [1009, 1010, 1013, 1015, 1014], reward: { copper: 3000, gold: 120 }, x: 288, y: 338 },
  { id: 20, name: "建业王城", type: "县城", faction: "吴", power: 9500, wall: 220, enemies: [1010, 1009, 1008, 1006], reward: { gold: 450, premiumTicket: 2 }, x: 355, y: 305 },
];

const TASKS = [
  // ── 新手军令 ──
  { id: "gov_2", title: "修筑府衙", desc: "将府衙提升到 2 级。", reward: { wood: 600, copper: 800 }, difficulty: "新手" },
  { id: "collect_1", title: "收拢物资", desc: "收取一次主城资源。", reward: { food: 600, wood: 400 }, difficulty: "新手" },
  { id: "draw_1", title: "煮酒招贤", desc: "进行一次高级招募。", reward: { premiumTicket: 1, copper: 600 }, difficulty: "新手" },
  { id: "hero_4", title: "帐下有将", desc: "拥有 4 名武将。", reward: { copper: 1200 }, difficulty: "新手" },
  { id: "formation_3", title: "三军成列", desc: "上阵 3 名武将。", reward: { food: 900, iron: 500 }, difficulty: "新手" },
  { id: "stage_101", title: "初破黄巾", desc: "通关 1-1 黄巾斥候。", reward: { gold: 80, copper: 1000 }, difficulty: "新手" },

  // ── 进阶军令 ──
  { id: "stage_103", title: "剿灭渠帅", desc: "通关 1-3 渠帅营寨。", reward: { premiumTicket: 1, iron: 900 }, difficulty: "进阶" },
  { id: "world_resource", title: "占据资源点", desc: "攻破任意资源点。", reward: { food: 1200, wood: 1200 }, difficulty: "进阶" },
  { id: "county_1", title: "攻下一城", desc: "攻破任意县城。", reward: { gold: 180, copper: 2200 }, difficulty: "进阶" },
  { id: "power_5000", title: "军势渐成", desc: "总战力达到 5000。", reward: { premiumTicket: 1, gold: 120 }, difficulty: "进阶" },
  { id: "gov_5", title: "固本培元", desc: "将府衙提升到 5 级。", reward: { gold: 200, premiumTicket: 1, copper: 3000 }, difficulty: "进阶" },
  { id: "collect_5", title: "广积粮草", desc: "收取资源 5 次。", reward: { food: 2000, wood: 2000, iron: 1500 }, difficulty: "进阶" },
  { id: "hero_7", title: "猛将如云", desc: "拥有 7 名武将。", reward: { premiumTicket: 2, gold: 120 }, difficulty: "进阶" },
  { id: "stage_105", title: "荡平黄天", desc: "通关 1-5 黄天残部。", reward: { gold: 200, premiumTicket: 1, copper: 2000 }, difficulty: "进阶" },

  // ── 高级军令 ──
  { id: "formation_5", title: "五虎上将", desc: "上阵满编 5 名武将。", reward: { gold: 250, premiumTicket: 2 }, difficulty: "高级" },
  { id: "county_3", title: "连克三城", desc: "攻破 3 座县城。", reward: { gold: 300, premiumTicket: 2 }, difficulty: "高级" },
  { id: "power_10000", title: "万军之势", desc: "总战力达到 10000。", reward: { gold: 350, premiumTicket: 3 }, difficulty: "高级" },
  { id: "star_3", title: "星火燎原", desc: "任意武将升到 3 星。", reward: { gold: 180, copper: 4000 }, difficulty: "高级" },
  { id: "world_all", title: "横扫六合", desc: "攻破全部 10 个据点。", reward: { gold: 500, premiumTicket: 3, copper: 8000 }, difficulty: "高级" },
  { id: "barracks_5", title: "厉兵秣马", desc: "将兵营提升到 5 级。", reward: { gold: 250, iron: 3000, copper: 4000 }, difficulty: "高级" },
];

// ── 武将羁绊系统 ──
const BONDS = [
  { id: "taoyuan", name: "桃园结义", desc: "不求同年同月同日生，但求同年同月同日死", icon: "🌸",
    members: [1001, 1002, 1003], bonus: { atkPct: 0.12, defPct: 0.12, hpPct: 0.1, speedPct: 0 }, rarity: "SSR" },
  { id: "wuhu", name: "五虎上将", desc: "蜀中五虎，威震天下", icon: "🐯",
    members: [1004, 1018, 1019, 1002, 1003], needCount: 3, bonus: { atkPct: 0.08, defPct: 0.06, hpPct: 0.06, speedPct: 0.03 }, rarity: "SR" },
  { id: "weicore", name: "魏国柱石", desc: "曹魏基业的五大支柱", icon: "🏛",
    members: [1006, 1007, 1008, 1022, 1016], needCount: 3, bonus: { atkPct: 0.07, defPct: 0.09, hpPct: 0.07, speedPct: 0.02 }, rarity: "SR" },
  { id: "jiangdong", name: "江东霸业", desc: "江东孙氏，三代经营", icon: "⚓",
    members: [1017, 1010, 1009], bonus: { atkPct: 0.09, defPct: 0.07, hpPct: 0.08, speedPct: 0.04 }, rarity: "SR" },
  { id: "fengchan", name: "凤仪亭", desc: "英雄难过美人关", icon: "💫",
    members: [1011, 1012], bonus: { atkPct: 0.14, defPct: 0.06, hpPct: 0.06, speedPct: 0.05 }, rarity: "R" },
  { id: "hebei", name: "河北双雄", desc: "颜良文丑，河北名将", icon: "🐂",
    members: [1020, 1021], bonus: { atkPct: 0.1, defPct: 0.1, hpPct: 0.06, speedPct: 0.04 }, rarity: "R" },
  { id: "shuju", name: "叔侄传承", desc: "关平承继关羽之志", icon: "⚔",
    members: [1002, 1014], bonus: { atkPct: 0.08, defPct: 0.05, hpPct: 0.08, speedPct: 0.02 }, rarity: "R" },
  { id: "moudui", name: "谋士对决", desc: "天下两大谋士的宿命", icon: "♟",
    members: [1005, 1016], bonus: { atkPct: 0.06, defPct: 0.04, hpPct: 0.04, speedPct: 0.12 }, rarity: "SSR" }
];

// 计算当前阵容激活的羁绊及属性加成
function getActiveBonds() {
  const formIds = new Set(state.formation.filter(Boolean).map(uid => {
    const h = getOwnedHero(uid);
    return h ? h.configId : null;
  }));
  return BONDS.map(bond => {
    const match = bond.members.filter(id => formIds.has(id)).length;
    const need = bond.needCount || bond.members.length;
    const active = match >= need;
    return { ...bond, active, match, need };
  });
}

// 获取羁绊总属性加成（用于战斗计算）
function getBondBonusStats() {
  const activeBonds = getActiveBonds().filter(b => b.active);
  let totalAtk = 0, totalDef = 0, totalHp = 0, totalSpd = 0;
  activeBonds.forEach(b => {
    totalAtk += b.bonus.atkPct;
    totalDef += b.bonus.defPct;
    totalHp += b.bonus.hpPct;
    totalSpd += b.bonus.speedPct;
  });
  return { atkPct: totalAtk, defPct: totalDef, hpPct: totalHp, speedPct: totalSpd };
}

const RESOURCE_LABELS = {
  food: "粮草",
  wood: "木材",
  iron: "铁矿",
  copper: "铜钱",
  gold: "元宝",
  premiumTicket: "招募令"
};

// 底部导航图标 — 统一 SVG 线条风格（24×24 stroke）
const NAV_ICONS = {
  city: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21V9l4-5 4 5V7l4-5 4 5v14"/><path d="M3 13h18"/><path d="M8 13v8"/><path d="M16 13v8"/></svg>`,
  heroes: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L15 8h6l-5 4 2 6-6-4-6 4 2-6-5-4h6z"/><circle cx="12" cy="10" r="2"/></svg>`,
  formation: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="1.5" fill="currentColor"/><circle cx="16" cy="8" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="8" cy="16" r="1.5" fill="currentColor"/><circle cx="16" cy="16" r="1.5" fill="currentColor"/></svg>`,
  campaign: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>`,
  arena: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 17.5L20 12l-5.5-5.5"/><path d="M9.5 6.5L4 12l5.5 5.5"/><line x1="12" y1="4" x2="11" y2="20"/></svg>`,
  tower: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L9 8H4l3 4-1 6h12l-1-6 3-4h-5z"/><path d="M9 18v4"/><path d="M15 18v4"/></svg>`
};

const NAVS = [
  ["city", "主城"],
  ["heroes", "将士"],
  ["formation", "阵容"],
  ["campaign", "征战"],
  ["arena", "竞技"],
  ["tower", "远征"]
];

let state = loadGame();
let selectedBuilding = null;
let modal = null;
let toast = "";
let toastTimer = null;
let tickTimer = null;
let animTickId = null;
let _prevResources = {}; // 用于资源变化方向指示 flash 动画

// 数值动画循环 — 持续运行
function startAnimTick() {
  if (animTickId) return;
  function loop() {
    if (tickAnimVals()) renderTopbarValues(); // 直接更新 DOM，不触发整页重渲染
    animTickId = requestAnimationFrame(loop);
  }
  animTickId = requestAnimationFrame(loop);
}

// 直接更新顶部栏资源/战力 DOM 数值
function renderTopbarValues() {
  const keys = Object.keys(animVals.resources);
  const els = document.querySelectorAll('.resource .anim-num');
  if (els.length > 0) {
    els.forEach((el, i) => {
      if (i < keys.length) {
        const key = keys[i];
        const newVal = displayNum(animVals.resources[key]);
        if (el.textContent !== newVal) {
          el.textContent = newVal;
          // 资源变化方向指示
          const prev = _prevResources[key];
          const current = Math.round(animVals.resources[key]);
          if (prev !== undefined && prev !== current) {
            el.classList.remove('flash-up', 'flash-down');
            // 强制回流后加新类触发动画
            void el.offsetWidth;
            el.classList.add(current > prev ? 'flash-up' : 'flash-down');
            setTimeout(() => el.classList.remove('flash-up', 'flash-down'), 500);
          }
          _prevResources[key] = current;
        }
      }
    });
  }
  const powerEl = document.querySelector('.topbar-power');
  if (powerEl) powerEl.textContent = `战力：${displayNum(animVals.power)}`;
}

// 数值动画显示层
const animVals = {
  resources: { food: 0, wood: 0, iron: 0, copper: 0, gold: 0, premiumTicket: 0 },
  power: 0,
  inited: false
};

function initAnimVals() {
  if (animVals.inited) return;
  Object.assign(animVals.resources, state.resources);
  animVals.power = formationPower();
  animVals.inited = true;
}

function tickAnimVals() {
  const speed = 0.25;
  let changed = false;
  const keys = Object.keys(animVals.resources);
  for (const k of keys) {
    const target = state.resources[k] || 0;
    const current = animVals.resources[k];
    const diff = target - current;
    if (Math.abs(diff) < 0.5) { animVals.resources[k] = target; continue; }
    animVals.resources[k] = current + diff * speed;
    changed = true;
  }
  const powerTarget = formationPower();
  const powerDiff = powerTarget - animVals.power;
  if (Math.abs(powerDiff) < 0.5) { animVals.power = powerTarget; }
  else { animVals.power += powerDiff * speed; changed = true; }
  return changed;
}

function displayNum(val) {
  return formatNum(Math.round(val));
}

// ─────────────────────────────────────────────
// 数据构造
// ─────────────────────────────────────────────

function hero(id, name, faction, rarity, troop, role, atk, def, hp, speed, ga, gd, gh, skillId, py) {
  return { id, name, faction, rarity, troop, role, atk, def, hp, speed, ga, gd, gh, skillId, img: `assets/heroes/hero_${id}_${py}.png` };
}

function stage(id, index, name, power, enemies, reward) {
  return { id, index, name, power, enemies, reward };
}

function createInitialState() {
  const owned = [createOwnedHero(1001), createOwnedHero(1014), createOwnedHero(1015)];
  return {
    started: false,
    page: "city",
    player: { name: "新兴诸侯" },
    resources: { food: 5000, wood: 5000, iron: 3000, copper: 8000, gold: 1000, premiumTicket: 3 },
    buildings: Object.fromEntries(BUILDINGS.map((b) => [b.type, { level: 1, lastCollect: Date.now() }])),
    buildQueue: null,          // { type, finishAt, toLevel }
    heroes: owned,
    shards: {},
    formation: [owned[0].uid, owned[1].uid, owned[2].uid, null, null],
    passedStages: {},
    clearedWorld: {},
    worldWalls: Object.fromEntries(WORLD_NODES.filter((node) => node.wall).map((node) => [node.id, node.wall])),
    claimedTasks: {},
    stats: { collectedTimes: 0, drawTimes: 0 },
    lastBattle: null,
    audioMuted: false,
    heroesTab: 'list',
    campaignChapter: 1,
    freeDrawAt: 0,
    checkinDay: 0,
    checkinAt: 0,
    pendingEvent: null,
    eventCooldown: 0,
    tactic: 'balanced', // 战前策略
    dailyBossAt: 0,
    dailyBossDefeated: false,

    // 竞技场
    arenaRank: 1000,           // 排名（数字越小越强）
    arenaBattles: 5,           // 今日剩余挑战次数
    arenaResetAt: 0,          // 次数重置时间戳
    arenaDefendFormation: null,// 防守阵容快照
    arenaHistory: [],         // 近期对战记录
    arenaRewardClaimed: false, // 本周排名奖励是否已领

    // 远征塔
    towerFloor: 1,            // 当前所在层数
    towerMaxFloor: 1,         // 历史最高层
    towerClearedFloors: {},   // 已通关的层（用于扫荡）
    towerStamina: 10,         // 今日体力
    towerResetAt: 0,          // 体力重置时间
    towerCurrentEnemies: null // 当前层的敌人（战斗中）
  };
}

function createOwnedHero(configId) {
  const cfg = getHero(configId);
  return {
    uid: `h_${configId}_${Math.random().toString(36).slice(2, 9)}`,
    configId,
    level: 1,
    exp: 0,
    star: 1,
    hp: cfg.hp,
    equips: { weapon: 0, armor: 0, book: 0 },
    skillLevel: 1
  };
}

const EQUIP_NAMES = { weapon: '武器', armor: '防具', book: '兵书' };
const EQUIP_STAT = { weapon: 'attack', armor: 'defense', book: 'hp' };
const EQUIP_PER_LV = { weapon: 5, armor: 4, book: 25 };
const EQUIP_COST_BASE = { weapon: 800, armor: 600, book: 500 }; // 铜钱

// ─────────────────────────────────────────────
// 存档
// ─────────────────────────────────────────────

function loadGame() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return createInitialState();
  try {
    return normalizeState({ ...createInitialState(), ...JSON.parse(raw) });
  } catch {
    return createInitialState();
  }
}

function normalizeState(save) {
  save.worldWalls = save.worldWalls || {};
  save.claimedTasks = save.claimedTasks || {};
  save.stats = { collectedTimes: 0, drawTimes: 0, ...(save.stats || {}) };
  save.heroesTab = save.heroesTab || 'list';
  save.campaignChapter = save.campaignChapter || 1;
  save.checkinDay = save.checkinDay || 0;
  save.checkinAt = save.checkinAt || 0;
  save.heroSort = save.heroSort || 'power';
  save.pendingEvent = save.pendingEvent || null;
  save.shards = save.shards || {};
  // 确保所有武将有 star 字段
  if (save.heroes) {
    save.heroes = save.heroes.map((h) => ({
      star: 1, equips: { weapon: 0, armor: 0, book: 0 }, skillLevel: 1,
      ...h
    }));
  }
  WORLD_NODES.filter((node) => node.wall).forEach((node) => {
    if (save.worldWalls[node.id] === undefined && !save.clearedWorld[node.id]) {
      save.worldWalls[node.id] = node.wall;
    }
  });
  return save;
}

function saveGame() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function setState(next) {
  state = typeof next === "function" ? next(state) : next;
  saveGame();
  render();
}

// ─────────────────────────────────────────────
// 通用查询
// ─────────────────────────────────────────────

function getHero(id) {
  return HEROES.find((item) => item.id === id);
}

function getSkill(id) {
  return SKILLS[id];
}

function getBuilding(type) {
  return BUILDINGS.find((item) => item.type === type);
}

function getOwnedHero(uid) {
  return state.heroes.find((item) => item.uid === uid);
}

function heroStats(owned) {
  const cfg = getHero(owned.configId);
  const levelDelta = owned.level - 1;
  const starBonus = 1 + (owned.star - 1) * STAR_BONUS_PER_STAR;
  const eq = owned.equips || { weapon: 0, armor: 0, book: 0 };
  return {
    attack: Math.floor((cfg.atk + cfg.ga * levelDelta) * starBonus) + eq.weapon * EQUIP_PER_LV.weapon,
    defense: Math.floor((cfg.def + cfg.gd * levelDelta) * starBonus) + eq.armor * EQUIP_PER_LV.armor,
    hp: Math.floor((cfg.hp + cfg.gh * levelDelta) * starBonus) + eq.book * EQUIP_PER_LV.book,
    speed: cfg.speed + Math.floor(levelDelta / 3)
  };
}

function heroPower(owned) {
  const stats = heroStats(owned);
  return Math.floor(stats.attack * 4 + stats.defense * 4 + stats.hp * 0.22 + stats.speed * 2 + owned.level * 35 + (owned.star - 1) * 120);
}

function factionBonus() {
  const factions = state.formation
    .map(uid => uid ? getOwnedHero(uid) : null)
    .filter(Boolean)
    .map(owned => getHero(owned.configId).faction);
  const counts = {};
  factions.forEach(f => { counts[f] = (counts[f] || 0) + 1; });
  const maxSame = Math.max(...Object.values(counts), 0);
  if (maxSame >= 5) return 0.20;
  if (maxSame >= 3) return 0.12;
  if (maxSame >= 2) return 0.06;
  return 0;
}

function getFactionNames() {
  const factions = state.formation
    .map(uid => uid ? getOwnedHero(uid) : null)
    .filter(Boolean)
    .map(owned => getHero(owned.configId).faction);
  const counts = {};
  factions.forEach(f => { counts[f] = (counts[f] || 0) + 1; });
  const maxFaction = Object.entries(counts).sort((a,b) => b[1] - a[1])[0];
  return maxFaction ? `${maxFaction[1]}${maxFaction[0]}` : '';
}

function formationPower() {
  const base = state.formation
    .map((uid) => (uid ? getOwnedHero(uid) : null))
    .filter(Boolean)
    .reduce((sum, owned) => sum + heroPower(owned), 0);
  return Math.floor(base * (1 + factionBonus()));
}

function canAfford(cost) {
  return Object.entries(cost).every(([key, val]) => (state.resources[key] || 0) >= val);
}

function spend(cost) {
  if (!canAfford(cost)) return false;
  Object.entries(cost).forEach(([key, val]) => {
    state.resources[key] -= val;
  });
  return true;
}

function addReward(reward) {
  Object.entries(reward).forEach(([key, val]) => {
    state.resources[key] = (state.resources[key] || 0) + val;
  });
}

// ─────────────────────────────────────────────
// 建筑系统
// ─────────────────────────────────────────────

function buildingCost(level) {
  return {
    food: Math.floor(180 * Math.pow(level, 1.28)),
    wood: Math.floor(260 * Math.pow(level, 1.38)),
    iron: Math.floor(110 * Math.pow(level, 1.3))
  };
}

function buildingUpgradeDuration(level) {
  // 升级耗时：level * BASE 秒
  return level * BUILD_TIME_BASE * 1000;
}

function outputPerHour(building) {
  const owned = state.buildings[building.type];
  return building.output ? Math.floor(260 * owned.level * Math.pow(owned.level, 0.35)) : 0;
}

function collectResources() {
  const now = Date.now();
  const reward = {};
  BUILDINGS.forEach((building) => {
    if (!building.output) return;
    const owned = state.buildings[building.type];
    const hours = Math.max(0, (now - owned.lastCollect) / 3600000);
    const amount = Math.floor(outputPerHour(building) * hours);
    if (amount > 0) reward[building.output] = (reward[building.output] || 0) + amount;
    owned.lastCollect = now;
  });
  if (Object.keys(reward).length === 0) {
    showToast("资源仍在积累中");
  } else {
    addReward(reward);
    state.stats.collectedTimes += 1;
    showToast(`收取：${formatReward(reward)}`);
  }
  setState({ ...state });
}

function hasCollectable() {
  const now = Date.now();
  return BUILDINGS.some((building) => {
    if (!building.output) return false;
    const owned = state.buildings[building.type];
    const hours = Math.max(0, (now - owned.lastCollect) / 3600000);
    return Math.floor(outputPerHour(building) * hours) > 0;
  });
}

function upgradeBuilding(type) {
  const building = getBuilding(type);
  const owned = state.buildings[type];

  if (state.buildQueue) {
    showToast("建造队列已满，请等待当前工程完工");
    return;
  }
  if (type !== "government" && owned.level >= state.buildings.government.level) {
    showToast("其他建筑等级不能超过府衙");
    return;
  }
  const cost = buildingCost(owned.level);
  if (!spend(cost)) {
    showToast("资源不足，先收取或征战吧");
    return;
  }

  const duration = buildingUpgradeDuration(owned.level);
  const finishAt = Date.now() + duration;
  state.buildQueue = { type, finishAt, toLevel: owned.level + 1 };
  showToast(`${building.name} 开始建造，${formatDuration(duration / 1000)} 后完工`);
  modal = null;
  setState({ ...state });
  startBuildTick();
}

function completeBuild(queueItem) {
  const building = getBuilding(queueItem.type);
  const owned = state.buildings[queueItem.type];
  owned.level = queueItem.toLevel;
  if (building.output) owned.lastCollect = Date.now();
  state.buildQueue = null;
  showToast(`${building.name} 已升至 ${owned.level} 级！`);
  setState({ ...state });
}

function startBuildTick() {
  if (tickTimer) return;
  tickTimer = setInterval(() => {
    if (!state.buildQueue) {
      clearInterval(tickTimer);
      tickTimer = null;
      return;
    }
    const now = Date.now();
    if (now >= state.buildQueue.finishAt) {
      clearInterval(tickTimer);
      tickTimer = null;
      completeBuild(state.buildQueue);
    } else {
      render(true); // 只刷新 UI 倒计时，不保存
    }
  }, 1000);
}

function formatDuration(seconds) {
  const s = Math.ceil(seconds);
  if (s < 60) return `${s}秒`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r > 0 ? `${m}分${r}秒` : `${m}分钟`;
}

// 格式化倒计时为 天:时:分
function formatCountdown(ms) {
  if (ms <= 0) return '';
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  if (d > 0) return `${d}天${h}时${m}分`;
  if (h > 0) return `${h}时${m}分`;
  return `${m}分`;
}

function buildQueueRemain() {
  if (!state.buildQueue) return 0;
  return Math.max(0, state.buildQueue.finishAt - Date.now());
}

// ─────────────────────────────────────────────
// 武将系统
// ─────────────────────────────────────────────

function draw(count, premium = true, free = false) {
  const ticketCost = premium ? count : 0;
  if (!free && premium && state.resources.premiumTicket < ticketCost) {
    showToast("招募令不足");
    return;
  }
  if (premium && !free) {
    state.resources.premiumTicket -= ticketCost;
  }
  if (free) {
    state.freeDrawAt = Date.now() + 86400000; // 24小时冷却
  }

  const results = [];
  for (let i = 0; i < count; i += 1) {
    const forceSr = count === 10 && i === 9;
    const cfg = rollHero(forceSr);
    const exists = state.heroes.some((owned) => owned.configId === cfg.id);
    if (exists) {
      const shard = cfg.rarity === "SSR" ? 80 : cfg.rarity === "SR" ? 30 : 10;
      state.shards[cfg.id] = (state.shards[cfg.id] || 0) + shard;
      results.push({ cfg, shard });
    } else {
      const owned = createOwnedHero(cfg.id);
      state.heroes.push(owned);
      results.push({ cfg, owned });
    }
  }
  state.stats.drawTimes += count;
  // SSR 特殊庆祝音效
  const hasSSR = results.some(r => r.cfg.rarity === 'SSR');
  if (hasSSR) {
    AudioEngine.playSSR();
  }
  modal = { type: "summon", results, animStep: 0, totalCards: count };
  saveGame();
  render(true); // 立即渲染，无动画避免闪动
  startSummonAnim();
}

function rollHero(forceSr) {
  const r = Math.random() * 100;
  let rarity = "R";
  if (forceSr) rarity = Math.random() < 0.18 ? "SSR" : "SR";
  else if (r < 3) rarity = "SSR";
  else if (r < 18) rarity = "SR";
  const pool = HEROES.filter((item) => item.rarity === rarity);
  return pool[Math.floor(Math.random() * pool.length)];
}

// 升级武将 — 直接更新 DOM，不触发整页渲染
function levelUpHero(uid) {
  const owned = getOwnedHero(uid);
  const cost = { copper: owned.level * 120 };
  if (!spend(cost)) { showToast("铜钱不足"); return; }
  owned.level += 1;
  const cfg = getHero(owned.configId);
  showToast(`${cfg.name} 升至 ${owned.level} 级`);
  saveGame();
  // 直接更新 DOM
  const modalEl = document.querySelector('.hero-detail-modal');
  if (!modalEl) return;
  // 等级
  const lvEl = modalEl.querySelector('.hd-header .level');
  if (lvEl) lvEl.textContent = `Lv.${owned.level}`;
  // 五维 + 战力
  const stats = heroStats(owned);
  const statStrong = modalEl.querySelectorAll('.hd-stat strong');
  if (statStrong.length >= 5) {
    statStrong[0].textContent = stats.attack;
    statStrong[1].textContent = stats.defense;
    statStrong[2].textContent = stats.hp;
    statStrong[4].textContent = formatNum(heroPower(owned));
  }
}

// 装备升级 — 直接更新 DOM
function equipUp(uid, type) {
  const owned = getOwnedHero(uid);
  if (!owned) return;
  owned.equips = owned.equips || { weapon: 0, armor: 0, book: 0 };
  if (owned.equips[type] >= 10) { showToast("已满级"); return; }
  const lv = owned.equips[type];
  const cost = { copper: Math.floor(EQUIP_COST_BASE[type] * Math.pow(1.4, lv)) };
  if (!spend(cost)) { showToast("铜钱不足"); return; }
  owned.equips[type] += 1;
  AudioEngine.playLevelUp();
  const newLv = owned.equips[type];
  showToast(`${getHero(owned.configId).name} ${EQUIP_NAMES[type]} → Lv.${newLv}`);
  saveGame();
  // 直接更新 DOM
  const modalEl = document.querySelector('.hero-detail-modal');
  if (!modalEl) return;
  // 更新对应装备行
  const equipItem = modalEl.querySelector(`.hd-equip-item[data-type="${type}"]`);
  if (equipItem) {
    const span = equipItem.querySelector('span:first-child');
    if (span) span.textContent = `${type === 'weapon' ? '⚔' : type === 'armor' ? '🛡' : '📖'} ${EQUIP_NAMES[type]} Lv.${newLv}`;
    if (newLv >= 10) {
      equipItem.style.opacity = '0.5';
      const costSpan = equipItem.querySelector('.hd-equip-cost');
      if (costSpan) costSpan.textContent = '满级';
    } else {
      const newCost = Math.floor(EQUIP_COST_BASE[type] * Math.pow(1.4, newLv));
      const costSpan = equipItem.querySelector('.hd-equip-cost');
      if (costSpan) costSpan.textContent = `升级 ${newCost}💰`;
    }
  }
  // 更新战力
  const statStrong = modalEl.querySelectorAll('.hd-stat strong');
  if (statStrong.length >= 5) {
    statStrong[4].textContent = formatNum(heroPower(owned));
  }
}

// 技能升级 — 直接更新 DOM
function skillUp(uid) {
  const owned = getOwnedHero(uid);
  if (!owned) return;
  owned.skillLevel = owned.skillLevel || 1;
  if (owned.skillLevel >= 10) { showToast("技能已满级"); return; }
  const cost = { copper: 500 + owned.skillLevel * 200 };
  if (!spend(cost)) { showToast("铜钱不足"); return; }
  owned.skillLevel += 1;
  AudioEngine.playLevelUp();
  const cfg = getHero(owned.configId);
  const sl = owned.skillLevel;
  showToast(`${cfg.name} 技能 → Lv.${sl}`);
  saveGame();
  // 直接更新 DOM
  const modalEl = document.querySelector('.hero-detail-modal');
  if (!modalEl) return;
  const skillDiv = modalEl.querySelector('.hd-skill');
  if (!skillDiv) return;
  const skill = getSkill(cfg.skillId);
  const trigBonus = (sl - 1) * 2;
  const rateBonus = (sl - 1) * 8;
  // 技能名 + 等级
  const strong = skillDiv.querySelector('strong');
  if (strong) strong.textContent = `${skill.name} Lv.${sl}`;
  // 描述 + 触发率 + 倍率
  const p = skillDiv.querySelector('p');
  if (p) p.textContent = `${skill.text}｜触发率 ${skill.trigger + trigBonus}%｜倍率 ${skill.rate + rateBonus}%`;
  // 升级按钮费用
  const btn = skillDiv.querySelector('.small-btn');
  if (btn && sl < 10) {
    const nextCost = 500 + sl * 200;
    btn.textContent = `↑${nextCost}💰`;
  } else if (btn) {
    btn.remove();
  }
  // 更新战力
  const statStrong = modalEl.querySelectorAll('.hd-stat strong');
  if (statStrong.length >= 5) {
    statStrong[4].textContent = formatNum(heroPower(owned));
  }
}

// 武将升星 — 直接更新 DOM
function starUpHero(uid) {
  const owned = getOwnedHero(uid);
  const cfg = getHero(owned.configId);
  if (owned.star >= 6) { showToast("已达最高星级"); return; }
  const cost = STAR_SHARD_COST[cfg.rarity];
  const currentShards = state.shards[cfg.id] || 0;
  if (currentShards < cost) { showToast(`碎片不足，需要 ${cost} 片，当前 ${currentShards} 片`); return; }
  state.shards[cfg.id] -= cost;
  owned.star += 1;
  showToast(`${cfg.name} 升至 ${owned.star} 星！攻防提升 ${Math.round(STAR_BONUS_PER_STAR * 100)}%`);
  saveGame();
  // 直接更新 DOM
  const modalEl = document.querySelector('.hero-detail-modal');
  if (!modalEl) return;
  // 星标
  const starRow = modalEl.querySelector('.star-row');
  if (starRow) starRow.innerHTML = renderStars(owned.star);
  // 五维 + 战力
  const stats = heroStats(owned);
  const statStrong = modalEl.querySelectorAll('.hd-stat strong');
  if (statStrong.length >= 5) {
    statStrong[0].textContent = stats.attack;
    statStrong[1].textContent = stats.defense;
    statStrong[2].textContent = stats.hp;
    statStrong[4].textContent = formatNum(heroPower(owned));
  }
  // 升星按钮状态
  const starBtn = modalEl.querySelector('.small-btn[data-action="star-up"]');
  if (starBtn && owned.star >= 6) starBtn.disabled = true;
}

// 碎片兑换武将
function exchangeShard(configId) {
  const cfg = getHero(configId);
  const currentShards = state.shards[configId] || 0;
  if (currentShards < SHARD_EXCHANGE_COST) {
    showToast(`碎片不足，需要 ${SHARD_EXCHANGE_COST} 片`);
    return;
  }
  const already = state.heroes.some((h) => h.configId === configId);
  if (already) {
    showToast("已拥有该武将，无法重复兑换");
    return;
  }
  state.shards[configId] -= SHARD_EXCHANGE_COST;
  const owned = createOwnedHero(configId);
  state.heroes.push(owned);
  showToast(`兑换成功，${cfg.name} 加入麾下！`);
  setState({ ...state });
}

function setFormation(slot, uid) {
  const next = [...state.formation];
  const oldSlot = next.indexOf(uid);
  if (oldSlot >= 0) next[oldSlot] = null;
  next[slot] = uid;
  state.formation = next;
  modal = null;
  setState({ ...state });
}

// ─────────────────────────────────────────────
// 战斗系统
// ─────────────────────────────────────────────

function buildUnitsFromFormation() {
  return state.formation
    .map((uid, index) => ({ owned: uid ? getOwnedHero(uid) : null, slot: index }))
    .filter((item) => item.owned)
    .map(({ owned, slot }) => {
      const cfg = getHero(owned.configId);
      const stats = heroStats(owned);
      const tac = state.tactic || 'balanced';
      let atkMul = 1, defMul = 1, hpMul = 1, spdMul = 1;
      if (tac === 'attack') { atkMul = 1.15; defMul = 0.90; }
      else if (tac === 'defense') { atkMul = 0.90; defMul = 1.15; }
      else if (tac === 'speed') { hpMul = 0.90; spdMul = 1.12; }
      return {
        id: owned.uid,
        name: cfg.name,
        side: "attacker",
        slot,
        troop: cfg.troop,
        skillId: cfg.skillId,
        ...stats,
        attack: Math.floor(stats.attack * atkMul),
        defense: Math.floor(stats.defense * defMul),
        hp: Math.floor(stats.hp * hpMul),
        speed: Math.floor(stats.speed * spdMul),
        hpNow: Math.floor(stats.hp * hpMul)
      };
    });
}

function buildBattleUnits(enemyIds, minScale, scale) {
  const atk = buildUnitsFromFormation();
  const def = buildEnemyUnits(enemyIds, Math.max(minScale, scale));
  // 计算每个单位的初始HP百分比用于动画
  const atkMax = atk.reduce((s, u) => s + u.hp, 0);
  const defMax = def.reduce((s, u) => s + u.hp, 0);
  return {
    attackers: atk.map(u => ({ ...u, img: getHero(parseInt(u.id.split('_')[1]) || u.id)?.img || '', maxHp: u.hp, troop: u.troop })),
    defenders: def.map(u => ({ ...u, img: u.img || '', maxHp: u.hp, troop: u.troop })),
    atkMaxHp: atkMax,
    defMaxHp: defMax
  };
}

function buildEnemyUnits(ids, scale = 1) {
  return ids.map((id, index) => {
    const cfg = getHero(id);
    return {
      id: `e_${id}_${index}`,
      name: cfg.name,
      side: "defender",
      slot: index,
      troop: cfg.troop,
      skillId: cfg.skillId,
      attack: Math.floor(cfg.atk * scale),
      defense: Math.floor(cfg.def * scale),
      hp: Math.floor(cfg.hp * scale),
      hpNow: Math.floor(cfg.hp * scale),
      speed: cfg.speed,
      img: cfg.img // 直接从 hero 配置取图片，避免后续字符串ID查找失败
    };
  });
}

function simulateBattle(enemyIds, scale = 1) {
  const attackers = buildUnitsFromFormation();
  if (!attackers.length) {
    showToast("请先上阵武将");
    return null;
  }
  const defenders = buildEnemyUnits(enemyIds, scale);
  const units = [...attackers, ...defenders].sort((a, b) => b.speed - a.speed);
  const logs = [];
  const replay = []; // 动画回放事件

  for (let round = 1; round <= 24; round += 1) {
    for (const unit of units) {
      if (unit.hpNow <= 0) continue;
      const enemies = units.filter((item) => item.side !== unit.side && item.hpNow > 0);
      if (!enemies.length) return battleResult(units, logs, replay);
      const allies = units.filter((item) => item.side === unit.side && item.hpNow > 0);
      const skill = getSkill(unit.skillId);
      const useSkill = Math.random() * 100 < skill.trigger;
      if (useSkill) {
        castSkillWithReplay(unit, skill, enemies, allies, logs, replay, round);
      } else {
        const target = chooseTarget(enemies);
        const { damage, crit } = calcDamage(unit, target, 100);
        target.hpNow = Math.max(0, target.hpNow - damage);
        logs.push(`第${round}回合：${unit.name} 攻击 ${target.name}，造成 ${damage} 伤害。${crit ? '💥暴击！' : ''}`);
        replay.push({
          side: unit.side, name: unit.name, target: target.name, targetSide: target.side,
          type: "attack", damage, crit, skillName: null, round
        });
      }
    }
  }
  return battleResult(units, logs, replay);
}

function castSkillWithReplay(unit, skill, enemies, allies, logs, replay, round) {
  if (skill.type === "heal") {
    const target = allies.sort((a, b) => a.hpNow / a.hp - b.hpNow / b.hp)[0];
    const heal = Math.floor(unit.attack * skill.rate / 100);
    target.hpNow = Math.min(target.hp, target.hpNow + heal);
    logs.push(`第${round}回合：${unit.name} 释放「${skill.name}」，为 ${target.name} 恢复 ${heal} 兵力。`);
    replay.push({
      side: unit.side, name: unit.name, target: target.name, targetSide: target.side,
      type: "heal", damage: heal, skillName: skill.name, round
    });
    return;
  }
  if (skill.type === "damage_all") {
    const hits = enemies.map((target) => {
      const { damage: dmg, crit } = calcDamage(unit, target, skill.rate);
      target.hpNow = Math.max(0, target.hpNow - dmg);
      return { name: target.name, side: target.side, dmg, crit };
    });
    const critAny = hits.some(h => h.crit);
    logs.push(`第${round}回合：${unit.name} 释放「${skill.name}」，席卷敌方全体。${critAny ? '💥暴击！' : ''}`);
    replay.push({
      side: unit.side, name: unit.name, targets: hits, targetSide: "all",
      type: "skill_all", damage: 0, skillName: skill.name, round
    });
    return;
  }
  const target = chooseTarget(enemies);
  const { damage, crit } = calcDamage(unit, target, skill.rate);
  target.hpNow = Math.max(0, target.hpNow - damage);
  logs.push(`第${round}回合：${unit.name} 释放「${skill.name}」，对 ${target.name} 造成 ${damage} 伤害。${crit ? '💥暴击！' : ''}`);
  replay.push({
    side: unit.side, name: unit.name, target: target.name, targetSide: target.side,
    type: "skill", damage, crit, skillName: skill.name, round
  });
}

function castSkill(unit, skill, enemies, allies, logs, round) {
  // 保留兼容旧调用
}

function chooseTarget(enemies) {
  return enemies
    .slice()
    .sort((a, b) => {
      const frontA = a.slot < 2 ? 0 : 1;
      const frontB = b.slot < 2 ? 0 : 1;
      return frontA - frontB || a.hpNow - b.hpNow;
    })[0];
}

const CHECKIN_REWARDS = [
  { day: 1, reward: { copper: 3000, premiumTicket: 1 }, label: "铜钱+招募令" },
  { day: 2, reward: { food: 3000, wood: 3000 }, label: "粮草+木材" },
  { day: 3, reward: { gold: 150, premiumTicket: 1 }, label: "元宝+招募令" },
  { day: 4, reward: { iron: 3000, copper: 4000 }, label: "铁矿+铜钱" },
  { day: 5, reward: { gold: 200, premiumTicket: 1 }, label: "元宝+招募令" },
  { day: 6, reward: { food: 5000, wood: 5000, iron: 4000 }, label: "四资源大礼" },
  { day: 7, reward: { gold: 500, premiumTicket: 3 }, label: "元宝+3招募令" },
];

function canCheckin() {
  const now = Date.now();
  const dayMs = 86400000;
  return !state.checkinAt || (now - state.checkinAt >= dayMs);
}

function doCheckin() {
  if (!canCheckin()) return;
  const day = ((state.checkinDay || 0) % 7) + 1;
  const reward = CHECKIN_REWARDS[day - 1];
  state.checkinDay = day;
  state.checkinAt = Date.now();
  addReward(reward.reward);
  showToast(`签到第${day}天！获得 ${formatReward(reward.reward)}`);
  setState({ ...state });
}

const CRIT_RATE = 15; // 暴击概率 15%
const CRIT_MULT = 2.0; // 暴击倍率

const EVENT_COOLDOWN = 180000; // 事件冷却 3 分钟

const RANDOM_EVENTS = [
  {
    id: 'merchant', title: '行商到访', icon: '🧳',
    text: '一位西域商人路过你的城池，想用元宝换取你的粮草。',
    choices: [
      { label: '卖出 2000 粮草', check: { food: 2000 }, reward: { gold: 50 }, result: '商人满意地留下了元宝。' },
      { label: '买入 3000 木材', check: { gold: 30 }, reward: { wood: 3000 }, result: '一批上等木材运到了仓库。' },
      { label: '婉拒', result: '商人耸耸肩，继续赶路。' }
    ]
  },
  {
    id: 'bandit', title: '山贼来袭', icon: '⚔️',
    text: '一伙山贼趁夜摸到了城外，兵营士卒已整装待发。',
    choices: [
      { label: '迎头痛击', fight: { power: 2000, enemies: [1013, 1015, 1013] }, result: '山贼溃散，缴获了不少物资。' },
      { label: '缴纳保护费', check: { copper: 2000 }, result: '山贼收了钱扬长而去。' },
      { label: '加强城防', check: { iron: 1500 }, reward: { copper: 1000 }, result: '城墙加固，贼众望而却步。' }
    ]
  },
  {
    id: 'refugee', title: '流民投奔', icon: '👥',
    text: '远方战乱，一群流民拖家带口来到城下请求收留。',
    choices: [
      { label: '开仓济民', check: { food: 1500 }, reward: { copper: 4000 }, result: '流民感激涕零，纷纷加入你的城池。' },
      { label: '编入劳役', check: { copper: 800 }, reward: { wood: 2500, iron: 1500 }, result: '青壮年被编入建设队伍。' },
      { label: '驱散', result: '流民四散，你听见远处传来哭声。' }
    ]
  },
  {
    id: 'harvest', title: '天降祥瑞', icon: '🌟',
    text: '昨夜紫气东来，占星师说这是大吉之兆，今日必有丰收。',
    choices: [
      { label: '拜谢天地', reward: { food: 3000, wood: 2000 }, result: '果然今日粮木大丰收！' },
      { label: '献上祭品', check: { gold: 20 }, reward: { gold: 80, premiumTicket: 1 }, result: '上苍嘉许，降下福泽。' },
      { label: '低调处理', reward: { copper: 1500 }, result: '稳扎稳打，也还不错。' }
    ]
  },
  {
    id: 'sage', title: '隐士指点', icon: '🧙',
    text: '一位鹤发童颜的老者在城外求见，自称可指点治军之道。',
    choices: [
      { label: '恭敬请教', check: { gold: 50 }, reward: { premiumTicket: 2, copper: 3000 }, result: '老者大笑三声，飘然而去，案上多了一卷兵书。' },
      { label: '设宴款待', check: { food: 2000, copper: 1000 }, reward: { gold: 60 }, result: '宾主尽欢，老者透露了一条商路。' },
      { label: '闭门不见', result: '老者摇头叹息：「竖子不足与谋。」' }
    ]
  }
];

function generateEvent() {
  const now = Date.now();
  if (state.eventCooldown && now < state.eventCooldown) return;
  state.pendingEvent = RANDOM_EVENTS[Math.floor(Math.random() * RANDOM_EVENTS.length)];
  state.eventCooldown = now + EVENT_COOLDOWN;
  render();
}

function dailyBossAvailable() {
  const now = Date.now();
  const dayMs = 86400000;
  return !state.dailyBossDefeated || (!state.dailyBossAt || (now - state.dailyBossAt >= dayMs));
}

function getDailyBoss() {
  const power = Math.max(2000, Math.floor(formationPower() * 0.85));
  // 轮流使用不同 SSR 作为 Boss
  const bossPool = [1002, 1004, 1005, 1006, 1009, 1011];
  const idx = Math.floor(Date.now() / 86400000) % bossPool.length;
  const bossCfg = getHero(bossPool[idx]);
  return {
    name: `幻影·${bossCfg.name}`,
    power,
    enemies: [bossPool[idx], 1007, 1008, 1013],
    reward: { gold: 100 + Math.floor(power / 50), premiumTicket: 1, copper: power * 3 }
  };
}

function challengeDailyBoss() {
  if (!dailyBossAvailable()) { showToast("今日已挑战"); return; }
  const boss = getDailyBoss();
  const result = simulateBattle(boss.enemies, Math.max(0.75, boss.power / 3000));
  if (!result) return;
  if (result.win) {
    addReward(boss.reward);
    result.logs.push(`胜利！击败 ${boss.name}，获得 ${formatReward(boss.reward)}。`);
  } else {
    result.logs.push(`${boss.name} 仍屹立不倒…提升实力后再来。`);
  }
  state.dailyBossDefeated = true;
  state.dailyBossAt = Date.now();
  state.lastBattle = { title: boss.name, ...result, units: buildBattleUnits(boss.enemies, 0.75, boss.power / 3000) };
  state.page = 'battle'; state.battleAnimStep = 0;
  stopBattleAnim(); startBattleAnim();
  setState({ ...state });
}

function handleEventChoice(ev, idx) {
  const choice = ev.choices[idx];
  if (choice.check && !canAfford(choice.check)) {
    showToast("条件不满足，无法选择");
    return;
  }
  if (choice.check) spend(choice.check);
  if (choice.reward) addReward(choice.reward);
  if (choice.fight) {
    const result = simulateBattle(choice.fight.enemies, choice.fight.power / 2500);
    if (result) {
      state.lastBattle = { title: ev.title, ...result, units: buildBattleUnits(choice.fight.enemies, 0.82, choice.fight.power / 2500) };
      state.page = 'battle'; state.battleAnimStep = 0;
      stopBattleAnim(); startBattleAnim();
    }
  }
  showToast(choice.result || '事件已处理');
  state.pendingEvent = null;
  setState({ ...state });
}

function calcDamage(attacker, defender, rate) {
  const base = Math.max(8, attacker.attack - defender.defense * 0.55);
  const dmg = Math.floor(base * rate / 100 * troopFactor(attacker.troop, defender.troop) * (0.9 + Math.random() * 0.22));
  const crit = Math.random() * 100 < CRIT_RATE;
  return { damage: crit ? Math.floor(dmg * CRIT_MULT) : dmg, crit };
}

function troopFactor(a, d) {
  if (a === "步兵" && d === "弓兵") return 1.18;
  if (a === "弓兵" && d === "骑兵") return 1.18;
  if (a === "骑兵" && d === "步兵") return 1.18;
  if (d === "步兵" && a === "弓兵") return 0.86;
  if (d === "弓兵" && a === "骑兵") return 0.86;
  if (d === "骑兵" && a === "步兵") return 0.86;
  return 1;
}

function battleResult(units, logs, replay) {
  const attackerHp = units.filter((item) => item.side === "attacker").reduce((sum, item) => sum + Math.max(0, item.hpNow), 0);
  const defenderHp = units.filter((item) => item.side === "defender").reduce((sum, item) => sum + Math.max(0, item.hpNow), 0);
  return { win: attackerHp >= defenderHp, attackerHp, defenderHp, logs, replay };
}

function challengeStage(id) {
  const stageData = STAGES.find((item) => item.id === id);
  const result = simulateBattle(stageData.enemies, Math.max(0.82, stageData.power / 2500));
  if (!result) return;
  if (result.win) {
    addReward(stageData.reward);
    state.passedStages[id] = true;
    result.logs.push(`胜利：获得 ${formatReward(stageData.reward)}。`);
  } else {
    result.logs.push("战败：提升武将等级或调整阵容后再来。");
  }
  state.lastBattle = { title: stageData.name, ...result, units: buildBattleUnits(stageData.enemies, 0.82, stageData.power / 2500) };
  state.page = "battle";
  state.battleAnimStep = 0;
  stopBattleAnim();
  startBattleAnim();
  AudioEngine.playBattle();
  setState({ ...state });
}

function attackWorld(id) {
  const node = WORLD_NODES.find((item) => item.id === id);
  if (state.clearedWorld[id]) {
    showToast("该据点已被攻破");
    return;
  }
  const result = simulateBattle(node.enemies, Math.max(0.9, node.power / 2800));
  if (!result) return;
  if (result.win) {
    if (node.wall) {
      const damage = siegeDamage();
      state.worldWalls[id] = Math.max(0, (state.worldWalls[id] ?? node.wall) - damage);
      result.logs.push(`攻城器械推进，对 ${node.name} 城防造成 ${damage} 点破坏。`);
      if (state.worldWalls[id] <= 0) {
        addReward(node.reward);
        state.clearedWorld[id] = true;
        result.logs.push(`城防崩塌，攻克 ${node.name}：获得 ${formatReward(node.reward)}。`);
      } else {
        result.logs.push(`${node.name} 剩余城防 ${state.worldWalls[id]}，需要继续攻城。`);
      }
    } else {
      addReward(node.reward);
      state.clearedWorld[id] = true;
      result.logs.push(`攻克 ${node.name}：获得 ${formatReward(node.reward)}。`);
    }
  } else {
    result.logs.push(`${node.name} 守军仍在抵抗。`);
  }
  state.lastBattle = { title: node.name, ...result, units: buildBattleUnits(node.enemies, 0.9, node.power / 2800) };
  state.page = "battle";
  state.battleAnimStep = 0;
  stopBattleAnim();
  startBattleAnim();
  AudioEngine.playBattle();
  setState({ ...state });
}

function siegeDamage() {
  const barracksLevel = state.buildings.barracks.level;
  const drillLevel = state.buildings.drill.level;
  return Math.max(35, Math.floor(formationPower() / 95) + barracksLevel * 8 + drillLevel * 6);
}

// ─────────────────────────────────────────────
// 竞技场战斗
// ─────────────────────────────────────────────

function doArenaBattle(opp) {
  // 用对手的武将ID构建敌方单位
  const enemyIds = opp.team.map(h => h.id);
  if (enemyIds.length === 0) { showToast("对手数据异常"); return; }

  const scale = Math.max(0.75, opp.power / formationPower());
  const result = simulateBattle(enemyIds, scale);

  if (!result) return;

  const oldRank = state.arenaRank;
  let newRank = oldRank;
  if (result.win && oldRank > opp.rank) {
    // 胜利且排名更高：交换或提升排名
    newRank = Math.max(1, Math.min(oldRank, opp.rank));
    // 有小概率额外跳跃
    if (Math.random() < 0.15) newRank = Math.max(1, newRank - Math.floor(Math.random() * 3));
  } else if (!result.win && oldRank < opp.rank * 1.05) {
    // 失败且对方排名接近：可能掉名
    newRank = Math.min(5000, oldRank + Math.floor(Math.random() * 3) + 1);
  }
  state.arenaRank = newRank;

  // 记录历史
  state.arenaHistory.push({
    opponentName: opp.name,
    win: result.win,
    oldRank: oldRank,
    newRank: newRank,
    time: Date.now()
  });
  if (state.arenaHistory.length > 20) state.arenaHistory.shift();

  // 胜利奖励
  if (result.win) {
    const rankBonus = Math.max(5, Math.floor((5000 - newRank) / 200));
    const ticketReward = newRank <= 100 ? 2 : newRank <= 500 ? 1 : 0;
    addReward({ copper: 400 + rankBonus * 30, gold: rankBonus, ...(ticketReward ? { premiumTicket: ticketReward } : {}) });
    result.logs.push(`竞技胜利：铜钱+${400 + rankBonus * 30}，元宝+${rankBonus}${ticketReward ? `，招募令+${ticketReward}` : ''}。`);
  } else {
    result.logs.push(`竞技失败：排名 ${oldRank} → ${newRank}。`);
  }

  state.lastBattle = { title: `竞技场 vs ${opp.name}`, ...result, units: buildBattleUnits(enemyIds, scale) };
  state.page = "battle";
  state.battleAnimStep = 0;
  stopBattleAnim();
  startBattleAnim();
  AudioEngine.playBattle();
  saveGame();
  setState({ ...state });
}

function claimArenaReward() {
  const rank = state.arenaRank;
  let reward = {};
  if (rank <= 10) reward = { gold: 500, premiumTicket: 10, copper: 8000 };
  else if (rank <= 50) reward = { gold: 300, premiumTicket: 6, copper: 5000 };
  else if (rank <= 200) reward = { gold: 150, premiumTicket: 3, copper: 3000 };
  else if (rank <= 500) reward = { gold: 80, premiumTicket: 2, copper: 1500 };
  else reward = { gold: 40, premiumTicket: 1, copper: 800 };

  addReward(reward);
  state.arenaRewardClaimed = true;
  showToast(`周奖励已领取！${formatReward(reward)}`);
  saveGame(); render();
}

// ─────────────────────────────────────────────
// 远征塔战斗
// ─────────────────────────────────────────────

function doTowerFight() {
  if (state.towerStamina <= 0) return;

  const floor = state.towerFloor;
  const enemies = generateTowerEnemies(floor);
  state.towerCurrentEnemies = enemies; // 保存当前层敌人

  // 构建敌方单位并模拟战斗
  const enemyIds = enemies.map(e => e.configId);
  const avgScale = enemies.reduce((s, e) => s + e.scale, 0) / enemies.length;
  const result = simulateBattle(enemyIds, avgScale);

  if (!result) return;

  if (result.win) {
    // 扣体力（胜利才扣）
    state.towerStamina--;

    // 发放奖励
    const isBoss = floor % 10 === 0;
    const towerReward = isBoss
      ? { premiumTicket: 1 + Math.floor(floor / 20), gold: 20 + Math.floor(floor / 5), copper: 600 + floor * 80 }
      : { copper: 300 + floor * 50, ...(floor % 5 === 0 ? { premiumTicket: 1 } : { iron: 30 + floor * 5 }) };
    addReward(towerReward);

    // 随机碎片奖励
    if (Math.random() < (isBoss ? 0.8 : 0.25)) {
      const allHeroes = HEROES.filter(h => !state.heroes.some(o => o.configId === h.id));
      if (allHeroes.length > 0) {
        const randomHero = allHeroes[Math.floor(Math.random() * allHeroes.length)];
        const shardAmt = isBoss ? (randomHero.rarity === 'SSR' ? 20 : randomHero.rarity === 'SR' ? 12 : 4) : 1;
        state.shards[randomHero.id] = (state.shards[randomHero.id] || 0) + shardAmt;
        result.logs.push(`获得 ${randomHero.name}碎片 ×${shardAmt}`);
      }
    }

    result.logs.push(`第 ${floor} 层通关：${formatReward(towerReward)}。`);

    // 进入下一层
    state.towerFloor++;
    if (state.towerFloor > state.towerMaxFloor) {
      state.towerMaxFloor = state.towerFloor;
      state.towerClearedFloors[String(state.towerMaxFloor - 1)] = true;
      if ((state.towerMaxFloor) % 10 === 0) {
        result.logs.push(`🎉 新纪录：突破 ${state.towerMaxFloor} 层！`);
      }
    }
    state.towerCurrentEnemies = null; // 清空，下次重新生成
  } else {
    result.logs.push(`第 ${floor} 层挑战失败，可再次挑战。`);
  }

  state.lastBattle = { title: `远征塔 第${floor}层`, ...result, units: buildBattleUnits(enemyIds, avgScale) };
  state.page = "battle";
  state.battleAnimStep = 0;
  stopBattleAnim();
  startBattleAnim();
  AudioEngine.playBattle();
  saveGame();
  setState({ ...state });
}

function doTowerSweep() {
  const maxF = state.towerMaxFloor;
  if (maxF <= 5 || Object.keys(state.towerClearedFloors).includes(String(maxF))) {
    showToast("暂无可扫荡的层数");
    return;
  }

  // 扫荡奖励（约70%正常奖励）
  const isBoss = maxF % 10 === 0;
  const sweepReward = {};
  const mult = 0.7;

  if (isBoss) {
    sweepReward.premiumTicket = Math.ceil((1 + Math.floor(maxF / 20)) * mult);
    sweepReward.gold = Math.ceil((20 + Math.floor(maxF / 5)) * mult);
  }
  sweepReward.copper = Math.ceil((300 + maxF * 50) * mult);
  if (!isBoss && maxF % 5 === 0) sweepReward.premiumTicket = 1;

  addReward(sweepReward);
  state.towerClearedFloors[String(maxF)] = true;
  showToast(`扫荡完成：获得 ${formatReward(sweepReward)}`);
  saveGame(); render();
}

// ─────────────────────────────────────────────
// 任务系统
// ─────────────────────────────────────────────

function checkTask(taskId) {
  if (taskId === "gov_2") return state.buildings.government.level >= 2;
  if (taskId === "gov_5") return state.buildings.government.level >= 5;
  if (taskId === "barracks_5") return state.buildings.barracks.level >= 5;
  if (taskId === "collect_1") return state.stats.collectedTimes >= 1;
  if (taskId === "collect_5") return state.stats.collectedTimes >= 5;
  if (taskId === "draw_1") return state.stats.drawTimes >= 1;
  if (taskId === "hero_4") return state.heroes.length >= 4;
  if (taskId === "hero_7") return state.heroes.length >= 7;
  if (taskId === "formation_3") return state.formation.filter(Boolean).length >= 3;
  if (taskId === "formation_5") return state.formation.filter(Boolean).length >= 5;
  if (taskId === "stage_101") return !!state.passedStages[101];
  if (taskId === "stage_103") return !!state.passedStages[103];
  if (taskId === "stage_105") return !!state.passedStages[105];
  if (taskId === "world_resource") {
    return WORLD_NODES.some((node) => node.type === "资源点" && state.clearedWorld[node.id]);
  }
  if (taskId === "county_1") {
    return WORLD_NODES.some((node) => node.type === "县城" && state.clearedWorld[node.id]);
  }
  if (taskId === "county_3") {
    return WORLD_NODES.filter((node) => node.type === "县城" && state.clearedWorld[node.id]).length >= 3;
  }
  if (taskId === "world_all") {
    return WORLD_NODES.every((node) => state.clearedWorld[node.id]);
  }
  if (taskId === "power_5000") return formationPower() >= 5000;
  if (taskId === "power_10000") return formationPower() >= 10000;
  if (taskId === "star_3") return state.heroes.some((h) => h.star >= 3);
  return false;
}

function claimTask(taskId) {
  const task = TASKS.find((item) => item.id === taskId);
  if (!task || state.claimedTasks[taskId]) return;
  if (!checkTask(taskId)) {
    showToast("任务尚未完成");
    return;
  }
  state.claimedTasks[taskId] = true;
  addReward(task.reward);
  showToast(`领取：${formatReward(task.reward)}`);
  setState({ ...state });
}

// ─────────────────────────────────────────────
// 工具函数
// ─────────────────────────────────────────────

function formatNum(num) {
  if (num >= 10000) return `${(num / 10000).toFixed(1)}万`;
  return String(Math.floor(num));
}

function formatReward(reward) {
  return Object.entries(reward)
    .map(([key, val]) => `${RESOURCE_LABELS[key] || key}+${val}`)
    .join("，");
}

function showToast(message) {
  toast = message;
  clearTimeout(toastTimer);
  // 直接插入 toast 到 DOM
  const old = document.querySelector('.toast');
  if (old) old.remove();
  const app = document.querySelector('#app');
  if (app) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = message;
    app.appendChild(t);
  }
  toastTimer = setTimeout(() => {
    toast = "";
    const el = document.querySelector('.toast');
    if (el) el.remove();
  }, 2200);
}

function renderStars(star, max = 6) {
  let out = "";
  for (let i = 1; i <= max; i++) {
    out += `<span class="star ${i <= star ? "star-on" : ""}">${i <= star ? "★" : "☆"}</span>`;
  }
  return out;
}

// ─────────────────────────────────────────────
// 渲染：顶层
// ─────────────────────────────────────────────

// ── 渲染追踪，防闪烁 ──
let _renderCount = 0;
let _lastPage = state.page;

function render(skipAnim = false) {
  initAnimVals();
  const app = document.querySelector("#app");
  const pageChanged = state.page !== _lastPage;
  _lastPage = state.page;
  _renderCount++;
  app.innerHTML = state.started ? renderGame() : renderLogin();
  // 仅在页面切换时加过渡动画
  if (pageChanged && !skipAnim) {
    const pageEl = app.querySelector('.page');
    if (pageEl) pageEl.style.animation = 'page-in 0.22s var(--ease-out)';
  }
  bindEvents(app);
}

// 静默更新 — 重渲染时跳过动画
function renderSilent() {
  render(true);
}

function renderLogin() {
  return `
    <main class="app-shell login">
      <div>
        <h1>三国烽火志</h1>
        <p>经营城池、招募名将、布阵征战，在乱世里打出一条自己的路。</p>
        <button class="primary-btn" data-action="start">开始游戏</button>
      </div>
    </main>
  `;
}

function renderGame() {
  return `
    <main class="app-shell">
      ${renderTopbar()}
      ${state.page === 'battle' ? '' : renderHeroBanner()}
      <section class="page">${renderPage()}</section>
      ${renderBottomNav()}
      ${modal ? renderModal() : ""}
      ${toast ? `<div class="toast">${toast}</div>` : ""}
    </main>
  `;
}

function renderTopbar() {
  return `
    <header class="topbar">
      <div class="title-row">
        <h2>${pageTitle()}</h2>
        <div class="topbar-right">
          <span class="topbar-power">战力：${displayNum(animVals.power)}</span>
          <button class="topbar-settings" data-action="settings" title="设置">⚙</button>
        </div>
      </div>
      <div class="resources">
        ${["food", "wood", "iron", "copper", "gold", "premiumTicket"]
          .map((key) => `<div class="resource"><span>${RESOURCE_LABELS[key]}</span><strong class="anim-num">${displayNum(animVals.resources[key])}</strong></div>`)
          .join("")}
      </div>
    </header>
  `;
}

// ── 三国争战氛围横幅 ──
function renderHeroBanner() {
  return `
    <div class="hero-banner">
      <svg viewBox="0 0 430 150" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <!-- 战火天空渐变 -->
          <linearGradient id="hb-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1a1210"/>
            <stop offset="35%" stop-color="#2a1a14"/>
            <stop offset="65%" stop-color="#3d2018"/>
            <stop offset="100%" stop-color="#4a281c"/>
          </linearGradient>
          <!-- 远山渐变 -->
          <linearGradient id="hb-mtn-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1e1815"/>
            <stop offset="100%" stop-color="#151210"/>
          </linearGradient>
          <linearGradient id="hb-mtn-near" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#251c17"/>
            <stop offset="100%" stop-color="#181411"/>
          </linearGradient>
          <!-- 烽火光晕 -->
          <radialGradient id="hb-fire-glow" cx="50%" cy="70%" r="50%">
            <stop offset="0%" stop-color="rgba(210,90,50,0.18)"/>
            <stop offset="60%" stop-color="rgba(180,60,30,0.06)"/>
            <stop offset="100%" stop-color="transparent"/>
          </radialGradient>
          <!-- 旗面渐变 - 魏(蓝) -->
          <linearGradient id="flag-wei" x1="0" y1="0" x2="1" y2="0.3">
            <stop offset="0%" stop-color="#3a6a9a"/>
            <stop offset="100%" stop-color="#5a8ac8"/>
          </linearGradient>
          <!-- 旗面渐变 - 蜀(绿) -->
          <linearGradient id="flag-shu" x1="0" y1="0" x2="1" y2="0.3">
            <stop offset="0%" stop-color="#3a7a4a"/>
            <stop offset="100%" stop-color="#5aaa5a"/>
          </linearGradient>
          <!-- 旗面渐变 - 吴(红) -->
          <linearGradient id="flag-wu" x1="0" y1="0" x2="1" y2="0.3">
            <stop offset="0%" stop-color="#9a4a4a"/>
            <stop offset="100%" stop-color="#c86a5a"/>
          </linearGradient>
          <!-- 烟尘模糊 -->
          <filter id="hb-smoke" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="3"/>
          </filter>
          <filter id="hb-dust" x="-50%" y="-50%" width="200%" height="200%">
            <feTurbulence type="fractalNoise" baseFrequency="0.015" numOctaves="2" result="noise"/>
            <feColorMatrix type="saturate" values="0" in="noise" result="gray"/>
            <feComponentTransfer in="gray" result="alpha">
              <feFuncA type="linear" slope="0.12"/>
            </feComponentTransfer>
          </filter>
        </defs>

        <!-- 天空底色 -->
        <rect width="430" height="150" fill="url(#hb-sky)"/>

        <!-- 远山层 -->
        <path d="M0,95 L40,70 L85,88 L130,58 L175,82 L220,52 L270,78 L320,55 L370,80 L410,62 L430,75 L430,150 L0,150Z"
          fill="url(#hb-mtn-far)" opacity="0.7"/>
        <!-- 近山层 -->
        <path d="M0,110 L55,90 L110,105 L165,85 L230,108 L290,87 L350,106 L400,88 L430,100 L430,150 L0,150Z"
          fill="url(#hb-mtn-near)" opacity="0.85"/>

        <!-- 烽火光晕 -->
        <rect width="430" height="150" fill="url(#hb-fire-glow)"/>

        <!-- ===== 军旗阵列 ===== -->

        <!-- 魏旗（左侧） -->
        <g class="hb-flag hb-flag-wei">
          <line x1="68" y1="148" x2="68" y2="72" stroke="#8a7a6a" stroke-width="1.5"/>
          <path d="M68,72 Q82,76 80,94 Q78,112 84,126 Q78,128 68,126 Q60,128 54,126 Q58,112 56,94 Q54,76 68,72Z"
            fill="url(#flag-wei)" opacity="0.55">
            <animateTransform attributeName="transform" type="skewX"
              values="0;-4;2;-3;1;0" dur="3.2s" repeatCount="indefinite"/>
          </path>
          <text x="68" y="98" fill="rgba(255,240,215,0.45)" font-size="13" font-weight="900" text-anchor="middle">魏</text>
        </g>

        <!-- 蜀旗（中央）-->
        <g class="hb-flag hb-flag-shu">
          <line x1="215" y1="148" x2="215" y2="56" stroke="#8a7a6a" stroke-width="1.8"/>
          <path d="M215,56 Q234,61 232,83 Q228,107 236,125 Q228,127 215,125 Q202,127 196,125 Q202,107 198,83 Q196,61 215,56Z"
            fill="url(#flag-shu)" opacity="0.58">
            <animateTransform attributeName="transform" type="skewX"
              values="0;3;-2;4;-1;0" dur="2.8s" repeatCount="indefinite"/>
          </path>
          <text x="215" y="92" fill="rgba(255,240,215,0.48)" font-size="16" font-weight="900" text-anchor="middle">蜀</text>
        </g>

        <!-- 吴旗（右侧）-->
        <g class="hb-flag hb-flag-wu">
          <line x1="362" y1="148" x2="362" y2="66" stroke="#8a7a6a" stroke-width="1.5"/>
          <path d="M362,66 Q376,70 374,88 Q372,106 378,120 Q372,122 362,120 Q352,122 348,120 Q352,106 348,88 Q346,70 362,66Z"
            fill="url(#flag-wu)" opacity="0.55">
            <animateTransform attributeName="transform" type="skewX"
              values="0;-3;3;-2;2;0" dur="3.5s" repeatCount="indefinite"/>
          </path>
          <text x="362" y="94" fill="rgba(255,240,215,0.45)" font-size="14" font-weight="900" text-anchor="middle">吴</text>
        </g>

        <!-- 小旗帜装饰（远处军阵感） -->
        <g opacity="0.22">
          <line x1="30" y1="148" x2="30" y2="110" stroke="#6a5a4a" stroke-width="0.8"/>
          <path d="M30,110 L38,114 L36,124 L32,126 L28,124 L26,114Z" fill="#8a6a5a"/>
          <line x1="115" y1="148" x2="115" y2="102" stroke="#6a5a4a" stroke-width="0.8"/>
          <path d="M115,102 L123,107 L120,118 L116,121 L112,118 L109,107Z" fill="#6a8a6a"/>
          <line x1="280" y1="148" x2="280" y2="98" stroke="#6a5a4a" stroke-width="0.8"/>
          <path d="M280,98 L289,104 L286,117 L281,120 L277,117 L274,104Z" fill="#8a5a5a"/>
          <line x1="398" y1="148" x2="398" y2="105" stroke="#6a5a4a" stroke-width="0.8"/>
          <path d="M398,105 L406,110 L403,122 L399,125 L395,122 L392,110Z" fill="#7a5a5a"/>
        </g>

        <!-- ===== 烟尘/战火 ===== -->

        <!-- 左侧烟尘 -->
        <g filter="url(#hb-smoke)" opacity="0.15">
          <ellipse cx="50" cy="135" rx="30" ry="10" fill="#a08060">
            <animate attributeName="cx" values="50;46;53;48;50" dur="6s" repeatCount="indefinite"/>
            <animate attributeName="rx" values="30;34;28;33;30" dur="5s" repeatCount="indefinite"/>
            <animate attributeName="opacity" values="0.15;0.08;0.18;0.1;0.15" dur="4.5s" repeatCount="indefinite"/>
          </ellipse>
          <ellipse cx="42" cy="128" rx="20" ry="6" fill="#907048">
            <animate attributeName="cx" values="42;47;41;45;42" dur="5s" repeatCount="indefinite"/>
          </ellipse>
        </g>

        <!-- 右侧烟尘 -->
        <g filter="url(#hb-smoke)" opacity="0.13">
          <ellipse cx="380" cy="138" rx="26" ry="8" fill="#a07858">
            <animate attributeName="cx" values="380;385;377;382;380" dur="5.5s" repeatCount="indefinite"/>
            <animate attributeName="opacity" values="0.13;0.06;0.15;0.09;0.13" dur="5s" repeatCount="indefinite"/>
          </ellipse>
          <ellipse cx="388" cy="132" rx="18" ry="5" fill="#906850">
            <animate attributeName="cx" values="388;382;390;386;388" dur="4.8s" repeatCount="indefinite"/>
          </ellipse>
        </g>

        <!-- 中央远处烽火微光 -->
        <g opacity="0.2">
          <circle cx="215" cy="115" r="3" fill="#d46030">
            <animate attributeName="r" values="3;4;2.5;3.8;3" dur="2s" repeatCount="indefinite"/>
            <animate attributeName="opacity" values="0.2;0.35;0.15;0.3;0.2" dur="1.8s" repeatCount="indefinite"/>
          </circle>
          <circle cx="215" cy="115" r="6" fill="#c45020" opacity="0.12">
            <animate attributeName="r" values="6;8;5;7.5;6" dur="2s" repeatCount="indefinite"/>
          </circle>
        </g>

        <!-- ===== 士兵剪影（地平线处） ===== -->
        <g opacity="0.12" fill="#0d0a08">
          <!-- 左翼步兵线 -->
          <path d="M5,146 l3,-10 l2,4 l3,-8 l2,5 l4,-9 l2,6 l3,-7 l2,4 l4,-6 l2,5 l3,-8 l2,4 l3,-5 l3,10Z"/>
          <!-- 中路骑兵轮廓 -->
          <path d="M185,146 l2,-12 l4,2 l3,-14 l5,3 l4,-12 l4,4 l3,-10 l4,3 l3,-11 l5,2 l4,-9 l3,12 l-4,10 l-5,8l-6,6l-8,4l-10,2Z"/>
          <!-- 右翼步兵线 -->
          <path d="M310,146 l4,-8 l3,5 l3,-9 l2,4 l4,-7 l3,5 l3,-8 l2,4 l4,-6 l3,5 l4,-9 l2,4 l3,-6 l4,8Z"/>
        </g>

        <!-- 地面/战场前线 -->
        <rect x="0" y="144" width="430" height="6" fill="#140f0c" opacity="0.6"/>
        <rect x="0" y="147" width="430" height="3" fill="#0d0a08"/>

        <!-- 底部渐隐遮罩（融合到页面内容） -->
        <defs>
          <linearGradient id="hb-fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#17130f" stop-opacity="0"/>
            <stop offset="70%" stop-color="#17130f" stop-opacity="0.7"/>
            <stop offset="100%" stop-color="#17130f" stop-opacity="1"/>
          </linearGradient>
        </defs>
        <rect x="0" y="100" width="430" height="50" fill="url(#hb-fade)" pointer-events="none"/>

        <!-- 顶部细边框 -->
        <line x1="0" y1="0.5" x2="430" y2="0.5" stroke="rgba(239,202,133,0.1)" stroke-width="0.5"/>
      </svg>
    </div>
  `;
}

function pageTitle() {
  return {
    city: "主城",
    tavern: "酒馆",
    heroes: "将士",
    formation: "阵容",
    campaign: "征战",
    battle: "战报",
    world: "世界地图",
    arena: "竞技场",
    tower: "远征塔",
    tasks: "任务"
  }[state.page] || "三国烽火志";
}

function renderBottomNav() {
  return `
    <nav class="bottom-nav">
      ${NAVS.map(([page, label]) => `
        <button class="nav-btn ${state.page === page ? "active" : ""}" data-page="${page}">
          <strong>${NAV_ICONS[page] || ''}</strong><span>${label}</span>
        </button>
      `).join("")}
    </nav>
  `;
}

// 建造进度悬浮条
function renderBuildBar() {
  const q = state.buildQueue;
  if (!q) return "";
  const remain = buildQueueRemain();
  const building = getBuilding(q.type);
  const totalDuration = buildingUpgradeDuration(q.toLevel - 1);
  const pct = Math.max(0, Math.min(100, ((totalDuration - remain) / totalDuration) * 100));
  return `
    <div class="build-bar">
      <div class="build-bar-inner">
        <span class="build-bar-label">${building.name} 升 ${q.toLevel} 级</span>
        <span class="build-bar-time">${formatDuration(remain / 1000)}</span>
      </div>
      <div class="build-bar-track"><div class="build-bar-fill" style="width:${pct.toFixed(1)}%"></div></div>
    </div>
  `;
}

function renderPage() {
  if (state.page === "city") return renderCity();
  if (state.page === "heroes") return renderHeroesCombined();
  if (state.page === "formation") return renderFormation();
  if (state.page === "campaign") return renderCampaign();
  if (state.page === "world") return renderWorld();
  if (state.page === "tasks") return renderTasks();
  if (state.page === "arena") return renderArena();
  if (state.page === "tower") return renderTower();
  if (state.page === "battle") return renderBattle();
  return "";
}

function renderHeroesCombined() {
  const tab = state.heroesTab || 'list';
  return `
    <div class="tab-row" style="grid-template-columns: repeat(3, 1fr)">
      <button class="tab-btn ${tab === 'list' ? 'active' : ''}" data-action="heroes-tab" data-tab="list">📋 武将列表</button>
      <button class="tab-btn ${tab === 'tavern' ? 'active' : ''}" data-action="heroes-tab" data-tab="tavern">🍺 酒馆招募</button>
      <button class="tab-btn ${tab === 'collection' ? 'active' : ''}" data-action="heroes-tab" data-tab="collection">📖 图鉴</button>
    </div>
    ${tab === 'list' ? renderHeroes() : tab === 'tavern' ? renderTavern() : renderCollection()}
  `;
}

function renderCollection() {
  const ownedIds = new Set(state.heroes.map(h => h.configId));
  const collected = HEROES.filter(h => ownedIds.has(h.id)).length;
  return `
    <div class="section-title">
      <h3>武将图鉴</h3>
      <span class="hint">${collected}/${HEROES.length} 已收集</span>
    </div>
    <div class="collection-progress"><span style="width:${(collected/HEROES.length)*100}%"></span></div>
    <div class="grid">
      ${HEROES.map(cfg => {
        const owned = state.heroes.find(h => h.configId === cfg.id);
        const shard = state.shards[cfg.id] || 0;
        const borderColor = cfg.rarity === 'SSR' ? '#f2cf8c' : cfg.rarity === 'SR' ? '#c48cff' : '#79b4ff';
        return `
          <article class="card collection-card ${owned ? 'collected' : 'uncollected'}">
            <div class="collection-portrait" style="border-color:${borderColor}; ${!owned ? 'opacity:0.35;filter:grayscale(1)' : ''}">
              <img src="${cfg.img}" alt="${cfg.name}" onerror="this.style.display='none'">
              ${!owned ? '<div class="collection-lock">?</div>' : ''}
            </div>
            <div>
              <h4 class="rarity-${cfg.rarity}">${cfg.name}</h4>
              <p>${cfg.faction}国 · ${cfg.rarity} · ${cfg.troop}</p>
              ${owned ? `<p style="color:var(--jade);font-size:11px">✅ 已拥有 Lv.${owned.level}</p>`
                : shard > 0 ? `<p style="color:var(--orange);font-size:11px">碎片 ${shard}/200</p>`
                : `<p style="color:var(--muted);font-size:11px">未获得</p>`}
            </div>
          </article>
        `;
      }).join("")}
    </div>
  `;
}

// ─────────────────────────────────────────────
// 渲染：主城
// ─────────────────────────────────────────────

function renderCity() {
  const checkinAvail = canCheckin();
  const checkinDay = state.checkinDay || 0;
  const event = state.pendingEvent;
  return `
    <div class="city-hero">
      <h3>洛阳以东，一城初立</h3>
      <p>收拢流民，修筑府衙，粮木铁铜会成为你招兵买马的根基。</p>
    </div>
    ${event ? `
      <div class="event-card">
        <div class="event-header"><span class="event-icon">${event.icon}</span> ${event.title}</div>
        <p>${event.text}</p>
        <div class="event-choices">
          ${event.choices.map((c, i) => `
            <button class="event-btn" data-action="event-choice" data-idx="${i}">
              <span>${c.label}</span>
              ${c.check ? `<small>(${formatReward(c.check)})</small>` : c.reward && !c.check ? '<small>(免费)</small>' : ''}
            </button>
          `).join("")}
        </div>
      </div>
    ` : ''}
    ${checkinDay < 7 ? `
      <div class="checkin-bar" ${!checkinAvail ? 'data-action="checkin"' : ''}>
        <span class="checkin-info">
          <strong>📅 签到</strong>
          <em>${checkinDay}/7</em>
        </span>
        <div class="checkin-dots">
          ${CHECKIN_REWARDS.map((r, i) => `
            <span class="checkin-dot ${i < checkinDay ? 'done' : ''} ${i === checkinDay && checkinAvail ? 'today' : ''}" title="${r.label}">
              ${i < checkinDay ? '✓' : r.day}
            </span>
          `).join("")}
        </div>
        ${checkinAvail ? `<button class="small-btn btn-pulse" data-action="checkin">领取</button>` : `<span class="checkin-next">${CHECKIN_REWARDS[checkinDay]?.label || ''}</span>`}
      </div>
    ` : '<div class="checkin-bar done-bar"><span>📅 签到已完成</span></div>'}
    <div class="section-title">
      <h3>城建</h3>
      <button class="small-btn ${hasCollectable() ? 'btn-pulse' : ''}" data-action="collect">收取资源</button>
    </div>
    <div class="grid building-grid">
      ${BUILDINGS.map((building) => renderBuildingCard(building)).join("")}
    </div>
  `;
}

function renderBuildingCard(building) {
  const owned = state.buildings[building.type];
  const queue = state.buildQueue;
  const isBuilding = queue && queue.type === building.type;
  const remain = isBuilding ? buildQueueRemain() : 0;
  const totalDuration = isBuilding ? buildingUpgradeDuration(queue.toLevel - 1) : 1;
  const pct = isBuilding ? Math.max(0, Math.min(100, ((totalDuration - remain) / totalDuration) * 100)) : 0;

  let btnLabel, btnDisabled;
  if (isBuilding) {
    btnLabel = `建造中 ${formatDuration(remain / 1000)}`;
    btnDisabled = "disabled";
  } else if (queue) {
    btnLabel = "队列已满";
    btnDisabled = "disabled";
  } else if (building.type !== "government" && owned.level >= state.buildings.government.level) {
    btnLabel = "升府衙解锁";
    btnDisabled = "disabled";
  } else {
    const output = building.output ? `${RESOURCE_LABELS[building.output]} ${outputPerHour(building)}/时` : "升级建筑";
    btnLabel = output;
    btnDisabled = "";
  }

  return `
    <article class="card building-card ${isBuilding ? "card-building" : ""}" data-building="${building.type}">
      <div>
        <div class="card-head">
          <h4>${building.name}</h4>
          <span class="level ${isBuilding ? "level-pulse" : ""}">
            ${isBuilding ? `Lv.${owned.level}→${queue.toLevel}` : `Lv.${owned.level}`}
          </span>
        </div>
        <p>${building.desc}</p>
        ${isBuilding ? `
          <div class="build-progress">
            <div class="build-progress-fill" style="width:${pct.toFixed(1)}%"></div>
          </div>
        ` : ""}
      </div>
      <button class="small-btn ${isBuilding ? "btn-building" : ""}" ${btnDisabled}
        data-action="building" data-type="${building.type}">${btnLabel}</button>
    </article>
  `;
}

// ─────────────────────────────────────────────
// 渲染：酒馆
// ─────────────────────────────────────────────

function renderTavern() {
  const tavernPage = modal?.tavernTab || "summon";
  // 有碎片的武将
  const shardEntries = Object.entries(state.shards).filter(([, v]) => v > 0);
  // 是否存在可兑换/可升星的碎片：未拥有且 >= 200，或已拥有且可升星
  const hasActionableShard = shardEntries.some(([idStr, count]) => {
    const id = Number(idStr);
    const ownedHero = state.heroes.find((h) => h.configId === id);
    if (!ownedHero) return count >= SHARD_EXCHANGE_COST; // 未拥有且可兑换
    if (ownedHero.star >= 6) return false; // 已满星
    return count >= (STAR_SHARD_COST[getHero(id).rarity] || 9999); // 可升星
  });
  const showShardDot = shardEntries.length > 0 && hasActionableShard;
  // 可操作的碎片数量（用于角标计数）
  const actionableCount = shardEntries.reduce((acc, [idStr, count]) => {
    const id = Number(idStr);
    const ownedHero = state.heroes.find((h) => h.configId === id);
    if (!ownedHero) return acc + (count >= SHARD_EXCHANGE_COST ? 1 : 0);
    if (ownedHero.star >= 6) return acc;
    return acc + (count >= (STAR_SHARD_COST[getHero(id).rarity] || 9999) ? 1 : 0);
  }, 0);

  if (tavernPage === "shards") {
    return `
      <div class="summon-stage">
        <div class="tab-row">
          <button class="tab-btn" data-action="tavern-tab" data-tab="summon">招募</button>
          <button class="tab-btn active" data-action="tavern-tab" data-tab="shards">碎片</button>
        </div>
        ${shardEntries.length === 0 ? `<article class="card"><p style="text-align:center;padding:20px 0">暂无碎片，通过招募获取</p></article>` : `
          <div class="grid">
            ${shardEntries.map(([idStr, count]) => {
              const id = Number(idStr);
              const cfg = getHero(id);
              const owned = state.heroes.some((h) => h.configId === id);
              const ownedHero = state.heroes.find((h) => h.configId === id);
              const starCost = ownedHero ? STAR_SHARD_COST[cfg.rarity] : SHARD_EXCHANGE_COST;
              const canStar = ownedHero && ownedHero.star < 6 && count >= STAR_SHARD_COST[cfg.rarity];
              const canExchange = !owned && count >= SHARD_EXCHANGE_COST;
              return `
                <article class="card shard-card">
                  <div class="portrait rarity-${cfg.rarity} portrait-sm"><img src="${cfg.img}" alt="${cfg.name}" class="hero-img" onerror="this.style.display='none';this.parentElement.textContent='${cfg.name.slice(0,1)}'"></div>
                  <div class="shard-info">
                    <div class="card-head">
                      <h4 class="rarity-${cfg.rarity}">${cfg.name}</h4>
                      <span class="level">${cfg.rarity}</span>
                    </div>
                    <div class="shard-progress-row">
                      <div class="shard-track">
                        <div class="shard-fill" style="width:${Math.min(100, (count / starCost) * 100).toFixed(0)}%"></div>
                      </div>
                      <span class="shard-count">${count}/${starCost}</span>
                    </div>
                    ${owned ? `
                      <p style="font-size:11px;color:var(--muted);margin:4px 0 0">
                        升星消耗 ${STAR_SHARD_COST[cfg.rarity]} 片·当前 ${ownedHero.star} 星
                      </p>
                    ` : `<p style="font-size:11px;color:var(--muted);margin:4px 0 0">兑换需 ${SHARD_EXCHANGE_COST} 片</p>`}
                  </div>
                  ${owned
                    ? `<button class="small-btn" data-action="star-up" data-uid="${ownedHero.uid}" ${canStar ? "" : "disabled"}>升星</button>`
                    : `<button class="small-btn" data-action="exchange-shard" data-id="${id}" ${canExchange ? "" : "disabled"}>兑换</button>`
                  }
                </article>
              `;
            }).join("")}
          </div>
        `}
      </div>
    `;
  }

  return `
    <div class="summon-stage">
      <div class="tab-row">
        <button class="tab-btn active" data-action="tavern-tab" data-tab="summon">招募</button>
        <button class="tab-btn ${showShardDot ? "tab-badge" : ""}" data-action="tavern-tab" data-tab="shards">碎片${showShardDot ? `<span class="badge-num">${actionableCount > 9 ? '9+' : actionableCount}</span>` : ''}</button>
      </div>

      <!-- 免费招募（独立行，醒目位置） -->
      ${(() => {
        const now = Date.now();
        const freeReady = !state.freeDrawAt || now >= state.freeDrawAt;
        const remain = freeReady ? 0 : Math.max(0, state.freeDrawAt - now);
        return `
          <div class="free-draw-row ${freeReady ? 'ready' : ''}">
            ${freeReady
              ? `<button class="secondary-btn btn-free" data-action="draw-free">🎁 免费招募</button>`
              : `<span class="free-countdown"><em>🕐 下次免费</em><strong>${formatCountdown(remain)}</strong></span>`
            }
          </div>
        `;
      })()}

      <div class="summon-banner">
        <h3>煮酒招贤</h3>
        <p>高级招募有概率获得 SSR 名将，十连至少获得 SR 以上。</p>
      </div>

      <!-- 招募按钮：并排 -->
      <div class="summon-actions-row">
        <button class="secondary-btn summon-btn-flex" data-action="draw-one">
          <span class="summon-btn-label">招募一次</span>
          <span class="summon-btn-cost">🎫×1</span>
        </button>
        <button class="primary-btn summon-btn-flex" data-action="draw-ten">
          <span class="summon-btn-label">招募十次</span>
          <span class="summon-btn-cost">🎫×10</span>
        </button>
      </div>
      <article class="card">
        <h4>卡池概率</h4>
        <p>SSR 3%，SR 15%，R 82%。重复武将自动转化为碎片（SSR=80片，SR=30片，R=10片）。</p>
        <p style="margin-top:6px">积累 200 片碎片可兑换对应武将；拥有武将后消耗碎片可升星（最高 6 星）。</p>
      </article>
    </div>
  `;
}

// ─────────────────────────────────────────────
// 渲染：武将列表
// ─────────────────────────────────────────────

function renderHeroes() {
  const sort = state.heroSort || 'power';
  const sorts = [
    ['power', '战力'],
    ['level', '等级'],
    ['rarity', '品质'],
    ['faction', '势力']
  ];
  const sorted = state.heroes.slice().sort((a, b) => {
    const cfgA = getHero(a.configId), cfgB = getHero(b.configId);
    if (sort === 'power') return heroPower(b) - heroPower(a);
    if (sort === 'level') return b.level - a.level || heroPower(b) - heroPower(a);
    if (sort === 'rarity') {
      const r = { SSR: 3, SR: 2, R: 1 };
      return (r[cfgB.rarity]||0) - (r[cfgA.rarity]||0) || heroPower(b) - heroPower(a);
    }
    if (sort === 'faction') return cfgA.faction.localeCompare(cfgB.faction) || heroPower(b) - heroPower(a);
    return heroPower(b) - heroPower(a);
  });
  // 计算最大兵力用于进度条比例
  const maxHp = state.heroes.reduce((max, h) => Math.max(max, heroStats(h).hp), 0) || 1;
  return `
    <div class="section-title">
      <h3>已拥有 ${state.heroes.length} 名武将</h3>
      <span class="hint">点击头像查看详情</span>
    </div>
    <div class="hero-sort">
      ${sorts.map(([key, label]) => `
        <button class="sort-btn ${sort === key ? 'active' : ''}" data-action="hero-sort" data-sort="${key}">${label}</button>
      `).join("")}
    </div>
    <div class="grid hero-list">
      ${sorted.map((owned) => renderHeroCard(owned, "level", maxHp)).join("")}
    </div>
  `;
}

function renderHeroCard(owned, action, maxHp) {
  const cfg = getHero(owned.configId);
  const stats = heroStats(owned);
  const shardCount = state.shards[cfg.id] || 0;
  const starCost = STAR_SHARD_COST[cfg.rarity];
  const canStar = owned.star < 6 && shardCount >= starCost;
  const hpPct = Math.max(4, Math.min(100, (stats.hp / (maxHp || 1)) * 100));
  return `
    <article class="card hero-card">
      <div class="portrait rarity-${cfg.rarity}" data-action="hero-detail" data-uid="${owned.uid}" data-stop><img src="${cfg.img}" alt="${cfg.name}" class="hero-img" onerror="this.style.display='none';this.parentElement.textContent='${cfg.name.slice(0,1)}'"></div>
      <div>
        <div class="card-head">
          <h4 class="rarity-${cfg.rarity}">${cfg.name}</h4>
          <span class="level">Lv.${owned.level}</span>
        </div>
        <div class="star-row">${renderStars(owned.star)}</div>
        <div class="meta-line">
          <span class="tag">${cfg.faction}</span>
          <span class="tag">${cfg.rarity}</span>
          <span class="tag">${cfg.troop}</span>
          <span class="tag">战力 ${formatNum(heroPower(owned))}</span>
        </div>
        <p>攻 ${stats.attack} 防 ${stats.defense} 兵 ${stats.hp} ｜ ${getSkill(cfg.skillId).name}</p>
        <div class="hero-mini-hp" title="兵力 ${stats.hp}"><span style="width:${hpPct.toFixed(0)}%"></span></div>
        ${shardCount > 0 ? `<div class="mini-shard-row"><span class="shard-badge">${cfg.name}碎片 ×${shardCount}</span>${canStar ? '<span class="shard-ready">可升星</span>' : ""}</div>` : ""}
      </div>
      <div class="hero-actions">
        ${action === "level" ? `<button class="small-btn" data-action="level-hero" data-uid="${owned.uid}">升级</button>` : ""}
        ${action === "level" ? `<button class="small-btn ${canStar ? "btn-star" : ""}" data-action="star-up" data-uid="${owned.uid}" ${owned.star >= 6 ? "disabled" : ""}>升星</button>` : ""}
      </div>
    </article>
  `;
}

// ─────────────────────────────────────────────
// 渲染：阵容
// ─────────────────────────────────────────────

function renderFormation() {
  const tactic = state.tactic || 'balanced';
  return `
    <div class="section-title">
      <h3>五军布阵</h3>
      <span class="hint">前二格承伤更高</span>
    </div>
    <div class="tactic-row">
      <button class="tactic-btn attack ${tactic === 'attack' ? 'active' : ''}" data-action="set-tactic" data-tactic="attack"><strong>⚔ 强攻</strong>+15%伤害 / -10%防御</button>
      <button class="tactic-btn defense ${tactic === 'defense' ? 'active' : ''}" data-action="set-tactic" data-tactic="defense"><strong>🛡 坚守</strong>+15%防御 / -10%伤害</button>
      <button class="tactic-btn speed ${tactic === 'speed' ? 'active' : ''}" data-action="set-tactic" data-tactic="speed"><strong>🏇 突袭</strong>+12%速度 / -10%兵力</button>
      <button class="tactic-btn ${tactic === 'balanced' ? 'active' : ''}" data-action="set-tactic" data-tactic="balanced"><strong>⚖ 均衡</strong>无加成无惩罚</button>
    </div>
    <div class="formation-grid">
      ${state.formation.map((uid, index) => {
        const owned = uid ? getOwnedHero(uid) : null;
        const cfg = owned ? getHero(owned.configId) : null;
        return `
          <button class="card slot ${owned ? "" : "empty"}" data-action="slot" data-slot="${index}">
            ${owned ? `<div><div class="portrait rarity-${cfg.rarity}"><img src="${cfg.img}" alt="${cfg.name}" class="hero-img" onerror="this.style.display='none';this.parentElement.textContent='${cfg.name.slice(0,1)}'"></div><p>${cfg.name} <span class="troop-icon troop-${cfg.troop}">${cfg.troop === '步兵' ? '🛡' : cfg.troop === '骑兵' ? '🐴' : '🏹'}</span><br />Lv.${owned.level} ${renderStars(owned.star, 3)}</p></div>` : `<div>${index < 2 ? "前排" : "后排"}<br />点击上阵</div>`}
          </button>
        `;
      }).join("")}
    </div>

    ${renderBondPanel()}

    <article class="card" style="margin-top: 12px;">
      <h4>当前总战力 ${displayNum(animVals.power)}</h4>
      <p>兵种克制：步兵克弓兵，弓兵克骑兵，骑兵克步兵。升星可提升武将攻防。</p>
    </article>
  `;
}

// ── 羁绊面板 ──
function renderBondPanel() {
  const bonds = getActiveBonds();
  const activeCount = bonds.filter(b => b.active).length;
  return `
    <div class="bond-panel" style="margin-top:12px">
      <div class="section-title" style="margin-bottom:8px">
        <h3>武将羁绊</h3>
        <span class="bond-count">${activeCount}/${bonds.length} 激活</span>
      </div>
      ${bonds.length === 0 ? '<p style="color:var(--muted);font-size:12px;text-align:center">暂无羁绊数据</p>' : `
        <div class="bond-list">
          ${bonds.map(bond => `
            <div class="bond-item ${bond.active ? 'active' : ''}" data-bond="${bond.id}">
              <div class="bond-icon">${bond.icon}</div>
              <div class="bond-info">
                <div class="bond-name-row">
                  <strong class="${bond.rarity === 'SSR' ? 'rarity-SSR' : bond.rarity === 'SR' ? 'rarity-SR' : ''}">${bond.name}</strong>
                  <span class="bond-rarity">${bond.rarity}</span>
                </div>
                <p class="bond-desc">${bond.desc}</p>
                <div class="bond-members">
                  ${bond.members.map(mid => {
                    const cfg = getHero(mid);
                    const formIds = new Set(state.formation.filter(Boolean).map(uid => { const h = getOwnedHero(uid); return h ? h.configId : null; }));
                    const onField = formIds.has(mid);
                    return `<span class="bond-member ${onField ? 'on-field' : ''}">${cfg.name.slice(0,1)}</span>`;
                  }).join('')}
                </div>
                ${bond.active ? `<span class="bond-active-tag">✓ 已激活 · +${(bond.bonus.atkPct * 100).toFixed(0)}%攻 ${(bond.bonus.defPct * 100).toFixed(0)}%防</span>` : `<span class="bond-progress">需要 ${bond.match}/${bond.need} 人上阵</span>`}
              </div>
            </div>
          `).join("")}
        </div>
      `}
    </div>
  `;
}

// ─────────────────────────────────────────────
// 渲染：竞技场
// ─────────────────────────────────────────────

function renderArena() {
  // 重置每日挑战次数
  const now = Date.now();
  const todayStart = new Date().setHours(0, 0, 0, 0);
  if (state.arenaResetAt < todayStart) {
    state.arenaBattles = 5;
    state.arenaResetAt = now;
    state.arenaRewardClaimed = false;
  }

  // 生成竞技场对手（基于排名）
  const opponents = generateArenaOpponents();
  const rankBadge = getArenaRankBadge(state.arenaRank);

  return `
    <div class="section-title"><h3>⚔ 竞技场</h3></div>

    <!-- 我的排名 -->
    <article class="card arena-my-rank">
      <div class="arena-rank-info">
        <div class="rank-badge ${rankBadge.cls}">${rankBadge.icon}</div>
        <div>
          <h4>${state.player.name}</h4>
          <p>当前排名：<strong class="${rankBadge.cls}">#${state.arenaRank}</strong> · 战力 ${displayNum(animVals.power)}</p>
        </div>
      </div>
      <div class="arena-stats-row">
        <span>🔄 剩余挑战 <strong>${state.arenaBattles}</strong>/5</span>
        ${!state.arenaRewardClaimed ? `<button class="small-btn" data-action="claim-arena-reward">领取周奖励</button>` : '<span style="color:var(--jade);font-size:11px">✓ 周奖励已领</span>'}
      </div>
    </article>

    <!-- 对手列表 -->
    <div class="arena-opponents">
      ${opponents.map((opp, i) => `
        <article class="card arena-opp-card">
          <div class="arena-opp-header">
            <span class="rank-badge sm ${getArenaRankBadge(opp.rank).cls}">#${opp.rank}</span>
            <strong>${opp.name}</strong>
            <span class="arena-opp-power">战力 ${formatNum(opp.power)}</span>
          </div>
          <div class="arena-opp-team">
            ${opp.team.map(h => `
              <div class="arena-mini-hero rarity-${h.rarity}">
                <img src="${h.img}" alt="${h.name}" class="hero-img" onerror="this.style.display='none'"/>
              </div>
            `).join('')}
          </div>
          <div class="arena-opp-actions">
            ${state.arenaBattles > 0
              ? `<button class="primary-btn btn-sm" data-action="arena-fight" data-opp-index="${i}">挑战</button>`
              : `<button class="secondary-btn btn-sm" disabled>次数不足</button>`}
            ${state.arenaRank < opp.rank ? '' : `<span style="font-size:10px;color:var(--muted)">↓ 排名更低</span>`}
          </div>
        </article>
      `).join('')}
    </div>

    <!-- 防守阵容 -->
    <article class="card" style="margin-top:12px">
      <h4>🛡 防守阵容</h4>
      <p style="font-size:11px;color:var(--muted);margin-bottom:8px">设置防守阵容，其他玩家挑战时使用此阵容迎战</p>
      <div class="formation-grid" style="grid-template-columns: repeat(5,1fr)">
        ${(state.arenaDefendFormation || state.formation).map((uid, i) => {
          const owned = uid ? getOwnedHero(uid) : null;
          const cfg = owned ? getHero(owned.configId) : null;
          return `<div class="slot ${owned?'':'empty'}" style="text-align:center;padding:10px 4px;font-size:11px">
            ${owned?`<div class="portrait rarity-${cfg.rarity}" style="width:40px;height:40px;margin:0 auto 4px"><img src="${cfg.img}" class="hero-img"/></div><p>${cfg.name.slice(0,2)}</p>`:`<em style="color:var(--muted)">空${i+1}</em>`}
          </div>`;
        }).join('')}
      </div>
      <button class="secondary-btn" data-action="set-defend-formation" style="margin-top:8px;width:100%">使用当前上阵阵容</button>
    </article>

    <!-- 对战记录 -->
    ${state.arenaHistory.length > 0 ? `
      <article class="card" style="margin-top:12px">
        <h4>📜 近期战绩</h4>
        <div class="arena-history-list">
          ${state.arenaHistory.slice(-5).reverse().map(h => `
            <div class="arena-history-item ${h.win ? 'win' : 'lose'}">
              <span>${h.win ? '🏆' : '💀'} vs ${h.opponentName}</span>
              <span>#${h.oldRank} → #${h.newRank}</span>
            </div>
          `).join('')}
        </div>
      </article>
    ` : ''}
  `;
}

function generateArenaOpponents() {
  const myRank = state.arenaRank;
  const myPower = animVals.power;
  const allHeroIds = [1006,1007,1008,1022,1016,1009,1010,1017,1004,1005,1002,1003,1018,1019,1011,1012];
  const names = ["曹魏虎豹骑","江东水军","西凉铁骑","蜀汉精锐","并州狼骑","荆州义兵","河北勇卒","洛阳禁军"];
  const opponents = [];

  for (let i = 0; i < 5; i++) {
    // 根据我的排名和战力动态生成对手
    const rankOffset = Math.floor(Math.random() * 20) - (i * 5);
    let oppRank = Math.max(1, myRank + rankOffset + (i < 2 ? -3 : 2));
    if (i === 0) oppRank = Math.max(1, myRank - Math.floor(Math.random() * 5 + 1));
    
    const powerMult = 0.85 + (Math.random() * 0.35) - (i * 0.04);
    const oppPower = Math.floor(myPower * powerMult);
    
    // 随机选3-5个武将作为对手队伍
    const teamCount = 3 + Math.floor(Math.random() * 3);
    const shuffled = [...allHeroIds].sort(() => Math.random() - 0.5);
    const teamIds = shuffled.slice(0, teamCount).map(id => getHero(id));
    
    opponents.push({
      rank: oppRank,
      name: names[i] || `诸侯军${i+1}`,
      power: oppPower,
      team: teamIds.map(cfg => ({ ...cfg, id: undefined })) // 简化对象
    });
  }
  
  return opponents.sort((a, b) => a.rank - b.rank);
}

function getArenaRankBadge(rank) {
  if (rank <= 10) return { icon: "👑", cls: "legend" };
  if (rank <= 50) return { icon: "💎", cls: "diamond" };
  if (rank <= 200) return { icon: "🥇", cls: "gold" };
  if (rank <= 500) return { icon: "🥈", cls: "silver" };
  return { icon: "🥉", cls: "bronze" };
}

// ─────────────────────────────────────────────
// 渲染：远征塔
// ─────────────────────────────────────────────

function renderTower() {
  // 每日体力重置
  const now = Date.now();
  const todayStart = new Date().setHours(0, 0, 0, 0);
  if (state.towerResetAt < todayStart) {
    state.towerStamina = 10;
    state.towerResetAt = now;
  }

  const floor = state.towerFloor;
  const maxFloor = state.towerMaxFloor;
  const isBoss = floor % 10 === 0;
  const enemies = state.towerCurrentEnemies || generateTowerEnemies(floor);

  return `
    <div class="section-title">
      <h3>🗼 远征塔</h3>
      <span class="hint">第 ${floor} 层 / 最高 ${maxFloor} 层</span>
    </div>

    <!-- 进度条 -->
    <div class="tower-progress-wrap">
      <div class="tower-progress-bar">
        <div class="tower-progress-fill" style="width:${Math.min(100, (floor / (maxFloor + 10)) * 100)}%"></div>
      </div>
      <div class="tower-floor-markers">
        ${[10,20,30,40,50].map(f => `<span class="${floor >= f ? 'cleared' : ''}">${f}F</span>`).join('')}
      </div>
    </div>

    <!-- 当前层信息 -->
    <article class="card tower-floor-card ${isBoss ? 'boss-floor' : ''}">
      <div class="tower-floor-header">
        <h4>${isBoss ? '🔥 BOSS 层' : '⚔ 第 ' + floor + ' 层'}</h4>
        <span class="tower-stamina">⚡ 剩余体力 ${state.towerStamina}/10</span>
      </div>
      <p style="font-size:12px;color:var(--muted);margin:4px 0">${isBoss ? '强力BOSS把守此层，击败可获得丰厚奖励！' : '击败敌人即可进入下一层。每10层出现BOSS。'}</p>

      <!-- 敌人列表 -->
      <div class="tower-enemies">
        ${enemies.map((e, i) => {
          const cfg = getHero(e.configId);
          const scalePct = Math.round(e.scale * 100);
          return `
            <div class="tower-enemy">
              <div class="portrait rarity-${cfg.rarity}" style="width:48px;height:48px;margin:0 auto 4px">
                <img src="${cfg.img}" class="hero-img"/>
              </div>
              <p style="font-size:11px">${cfg.name}</p>
              <span style="font-size:9px;color:var(--orange)">${scalePct}%强度</span>
            </div>
          `;
        }).join('')}
      </div>

      <div class="tower-actions">
        ${state.towerStamina > 0
          ? `<button class="primary-btn" data-action="tower-fight">出战 (-1⚡)</button>`
          : `<button class="secondary-btn" disabled>体力不足</button>`}
        ${maxFloor > 5 && !Object.keys(state.towerClearedFloors).includes(String(maxFloor))
          ? `<button class="secondary-btn btn-sm" data-action="tower-sweep" title="扫荡已通关的最高层">扫荡</button>`
          : ''}
      </div>
    </article>

    <!-- 本层掉落预览 -->
    <article class="card" style="margin-top:10px">
      <h4 style="font-size:13px">📦 本层掉落</h4>
      <div class="tower-rewards-preview">
        ${isBoss
          ? `<span>招募令 ×${1 + Math.floor(floor/20)}</span><span>元宝 ×${20 + Math.floor(floor/5)}</span><span>随机武将碎片 ×${2 + Math.floor(floor/15)}</span>`
          : `<span>铜钱 ×${300 + floor * 50}</span><span>${floor % 5 === 0 ? '招募令 ×1' : '铁矿 ×' + (30 + floor * 5)}</span><span>${Math.random()>0.5?'随机碎片 ×1':''}</span>`
        }
      </div>
    </article>

    <!-- 远征说明 -->
    <article class="card" style="margin-top:10px">
      <h4 style="font-size:13px">📖 远征规则</h4>
      <ul style="font-size:11px;color:var(--muted);padding-left:16px;line-height:1.8">
        <li>每层消耗 1 点体力，每日自动恢复至 10 点</li>
        <li>每 10 层出现 BOSS，BOSS 层奖励翻倍</li>
        <li>失败不消耗体力，可重复挑战</li>
        <li>远征为自动战斗，无需手动操作</li>
        <li>最高层数越高，每周任务奖励越丰厚</li>
      </ul>
    </article>
  `;
}

function generateTowerEnemies(floor) {
  // 远征塔敌人配置：难度随层数递增
  const baseScale = 0.6 + (floor * 0.04); // 起始60%，每层+4%
  const scale = Math.min(baseScale, 3.5);   // 上限350%

  // 敌人池：根据楼层选择不同难度的武将
  const poolEasy = [1013, 1014, 1015, 1020, 1021];       // R卡
  const poolMid = [1003, 1007, 1008, 1010, 1012, 1017, 1018, 1022];  // SR
  const poolHard = [1002, 1004, 1006, 1009, 1011, 1016, 1019];         // SSR

  let enemyPool;
  if (floor <= 10) enemyPool = poolEasy;
  else if (floor <= 25) enemyPool = [...poolMid, ...poolEasy];
  else if (floor <= 45) enemyPool = [...poolHard, ...poolMid];
  else enemyPool = poolHard;

  const isBoss = floor % 10 === 0;
  const count = isBoss ? 1 : Math.min(2 + Math.floor(floor / 15), 4);

  const shuffled = [...enemyPool].sort(() => Math.random() - 0.5);
  const ids = shuffled.slice(0, count);

  // Boss层额外加强
  const bossScale = isBoss ? scale * 1.5 : scale;

  return ids.map(id => ({
    configId: id,
    scale: bossScale
  }));
}

// ─────────────────────────────────────────────
// 渲染：征战 / 世界 / 任务 / 战报
// ─────────────────────────────────────────────

function renderCampaign() {
  const chapters = [
    { id: 1, name: "黄巾之乱", prefix: 1 },
    { id: 2, name: "讨伐董卓", prefix: 2 },
    { id: 3, name: "官渡之战", prefix: 3 },
    { id: 4, name: "赤壁鏖兵", prefix: 4 }
  ];
  const chap = state.campaignChapter || 1;
  const stages = STAGES.filter(s => Math.floor(s.id / 100) === chap);

  return `
    <!-- 世界地图入口 -->
    <div class="card world-entry-card" data-action="navigate-to-world">
      <div class="world-entry-left">
        <span class="world-entry-icon">🗺</span>
        <div>
          <strong>天下形势</strong>
          <p>${state.clearedWorld ? Object.keys(state.clearedWorld).filter(id => state.clearedWorld[id]).length : 0}/${WORLD_NODES.length} 已攻占 · 点击查看势力地图</p>
        </div>
      </div>
      <span class="settings-arrow">›</span>
    </div>
    <!-- 军令任务入口 -->
    <div class="card world-entry-card task-entry-card" data-action="navigate-to-tasks">
      <div class="world-entry-left">
        <span class="world-entry-icon">📜</span>
        <div>
          <strong>军令任务</strong>
          <p>${Object.keys(state.claimedTasks).length}/${TASKS.length} 已完成 · 领取丰厚奖励</p>
        </div>
      </div>
      <span class="settings-arrow">›</span>
    </div>
    <div class="tab-row" style="grid-template-columns: repeat(4, 1fr)">
      ${chapters.map(c => `
        <button class="tab-btn ${chap === c.id ? 'active' : ''}" data-action="campaign-chapter" data-chapter="${c.id}">
          第${c.id}章<br><small>${c.name}</small>
        </button>
      `).join("")}
    </div>
    ${dailyBossAvailable() ? `
      <div class="daily-boss-card">
        <div class="daily-boss-left">
          <span class="daily-boss-icon">👹</span>
          <div>
            <strong>每日 Boss · ${getDailyBoss().name}</strong>
            <p>推荐战力 ${formatNum(getDailyBoss().power)} · 奖励 ${formatReward(getDailyBoss().reward)}</p>
          </div>
        </div>
        <button class="small-btn btn-pulse" data-action="daily-boss">挑战</button>
      </div>
    ` : `<div class="daily-boss-card done"><span>✅ 今日 Boss 已击败，明日再来</span></div>`}
    <div class="section-title">
      <h3>第${chap}章 ${chapters[chap-1].name}</h3>
      <span class="hint">胜利可获得资源</span>
    </div>
    <div class="grid">
      ${stages.map((item) => {
        const firstInChap = stages[0].id;
        const isFirst = item.id === firstInChap;
        const prevChapLast = chap > 1 ? STAGES.find(s => Math.floor(s.id / 100) === chap - 1 && s.index === 5) : null;
        const unlocked = (isFirst && chap === 1)
          || (isFirst && prevChapLast && state.passedStages[prevChapLast.id])
          || (!isFirst && state.passedStages[item.id - 1]);
        const powerDiff = formationPower() / item.power;
        const diffClass = powerDiff >= 1.1 ? 'easy' : powerDiff >= 0.85 ? 'fair' : 'hard';
        return `
          <article class="card stage-card ${unlocked ? "" : "locked"}">
            <div>
              <h4>${chap}-${item.index} ${item.name}</h4>
              <p>推荐战力 ${formatNum(item.power)} ${unlocked ? `<span class="power-diff ${diffClass}">${powerDiff >= 1 ? '优势' : powerDiff >= 0.85 ? '均势' : '劣势'}</span>` : ''} ｜ 奖励 ${formatReward(item.reward)}</p>
            </div>
            <button class="small-btn" ${unlocked ? "" : "disabled"} data-action="stage" data-id="${item.id}">
              ${state.passedStages[item.id] ? "再战" : "挑战"}
            </button>
          </article>
        `;
      }).join("")}
    </div>
  `;
}

function renderWorld() {
  return `
    <div class="section-title">
      <h3>天下形势</h3>
      <span class="hint">${state.clearedWorld ? Object.keys(state.clearedWorld).filter(id => state.clearedWorld[id]).length : 0}/${WORLD_NODES.length} 已攻占</span>
    </div>
    <div class="world-map-wrap">
      <svg viewBox="0 0 440 480" class="world-map world-map-anim" xmlns="http://www.w3.org/2000/svg">
        <!-- 羊皮纸背景 -->
        <defs>
          <filter id="parchment">
            <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="3" result="noise"/>
            <feColorMatrix type="saturate" values="0" in="noise" result="gray"/>
            <feBlend in="SourceGraphic" in2="gray" mode="multiply" result="blended"/>
          </filter>
          <radialGradient id="glow-wei" cx="50%" cy="50%"><stop offset="0%" stop-color="#4a8ac8" stop-opacity="0.25"/><stop offset="100%" stop-color="transparent"/></radialGradient>
          <radialGradient id="glow-shu" cx="50%" cy="50%"><stop offset="0%" stop-color="#5aaa5a" stop-opacity="0.25"/><stop offset="100%" stop-color="transparent"/></radialGradient>
          <radialGradient id="glow-wu" cx="50%" cy="50%"><stop offset="0%" stop-color="#c87070" stop-opacity="0.25"/><stop offset="100%" stop-color="transparent"/></radialGradient>
        </defs>
        <rect width="440" height="480" fill="#1e1812" rx="8"/>
        <!-- 网格暗纹 -->
        <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="none"/><path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(255,240,215,0.03)" stroke-width="0.5"/></pattern>
        <rect width="440" height="480" fill="url(#grid)" rx="8"/>

        <!-- 势力光环（呼吸） -->
        <ellipse cx="230" cy="140" rx="160" ry="100" fill="url(#glow-wei)" class="faction-glow"/>
        <ellipse cx="110" cy="310" rx="100" ry="120" fill="url(#glow-shu)" class="faction-glow" style="animation-delay:0.5s"/>
        <ellipse cx="340" cy="330" rx="100" ry="110" fill="url(#glow-wu)" class="faction-glow" style="animation-delay:1s"/>

        <!-- 魏国领土（行军蚁边框） -->
        <path d="M120,80 L380,80 L400,130 L410,160 L390,220 L360,250 L330,240 L310,210 L280,200 L240,210 L210,195 L180,210 L160,195 L130,180 L100,160 L90,130 Z"
          fill="rgba(42,58,92,0.3)" stroke="#4a8ac8" stroke-width="1.5" class="world-territory" opacity="0.7"/>
        <!-- 蜀国领土 -->
        <path d="M60,200 L80,180 L130,195 L160,215 L180,240 L210,260 L230,290 L240,330 L220,380 L180,410 L130,420 L80,410 L50,380 L40,330 L50,280 L30,240 Z"
          fill="rgba(42,74,42,0.3)" stroke="#5aaa5a" stroke-width="1.5" class="world-territory" opacity="0.7"/>
        <!-- 吴国领土 -->
        <path d="M240,230 L280,210 L340,220 L380,240 L410,270 L420,310 L400,370 L360,400 L310,410 L260,400 L230,370 L220,340 L230,290 Z"
          fill="rgba(74,42,42,0.3)" stroke="#c87070" stroke-width="1.5" class="world-territory" opacity="0.7"/>

        <!-- 魏蜀吴大字（呼吸） -->
        <text x="240" y="120" fill="#5a8ac8" font-size="32" font-weight="900" text-anchor="middle" class="world-faction-label" opacity="0.35" letter-spacing="12">魏</text>
        <text x="115" y="315" fill="#5aaa5a" font-size="32" font-weight="900" text-anchor="middle" class="world-faction-label" opacity="0.35" letter-spacing="12" style="animation-delay:0.5s">蜀</text>
        <text x="350" y="340" fill="#c87070" font-size="32" font-weight="900" text-anchor="middle" class="world-faction-label" opacity="0.35" letter-spacing="12" style="animation-delay:1s">吴</text>

        <!-- 黄河（流动光点） -->
        <path d="M60,180 Q150,168 220,182 Q290,192 350,172 Q390,160 430,162" fill="none" stroke="rgba(80,130,160,0.4)" stroke-width="5" stroke-linecap="round"/>
        <path d="M60,180 Q150,168 220,182 Q290,192 350,172 Q390,160 430,162" fill="none" stroke="rgba(130,170,200,0.15)" stroke-width="8" stroke-linecap="round"/>
        <circle r="2" fill="#5a9ac8" class="river-dot" style="animation-delay:0s"/>
        <circle r="2" fill="#5a9ac8" class="river-dot" style="animation-delay:1s"/>
        <circle r="2" fill="#5a9ac8" class="river-dot" style="animation-delay:2s"/>
        <text x="425" y="172" fill="rgba(130,170,200,0.5)" font-size="7">黄河</text>
        
        <!-- 长江（流动光点） -->
        <path d="M170,245 Q230,265 270,295 Q310,318 350,300 Q390,278 430,290" fill="none" stroke="rgba(90,140,100,0.35)" stroke-width="5" stroke-linecap="round"/>
        <path d="M170,245 Q230,265 270,295 Q310,318 350,300 Q390,278 430,290" fill="none" stroke="rgba(130,180,140,0.12)" stroke-width="9" stroke-linecap="round"/>
        <circle r="2" fill="#6ab86a" class="river-dot river-dot-yang" style="animation-delay:0.5s"/>
        <circle r="2" fill="#6ab86a" class="river-dot river-dot-yang" style="animation-delay:1.5s"/>
        <circle r="2" fill="#6ab86a" class="river-dot river-dot-yang" style="animation-delay:2.5s"/>
        <text x="425" y="296" fill="rgba(130,180,140,0.45)" font-size="7">长江</text>

        <!-- 山峦装饰 -->
        <path d="M70,440 L80,420 L90,440 M100,440 L108,415 L116,440 M370,70 L380,55 L390,70 M130,70 L138,50 L146,70" fill="none" stroke="rgba(255,240,215,0.1)" stroke-width="1.5"/>

        <!-- 节点标记（带入场延迟） -->
        ${WORLD_NODES.map((node) => {
          const conquered = state.clearedWorld[node.id];
          const wallRemain = node.wall && !conquered ? (state.worldWalls[node.id] ?? node.wall) : null;
          const underAttack = wallRemain !== null && wallRemain < node.wall;
          const r = node.wall ? 12 : 9;
          const fill = conquered ? "#f2cf8c" : underAttack ? "#d24d3d" : "#4a4a4a";
          const stroke = conquered ? "#be8742" : underAttack ? "#ff746a" : "#6a6a6a";
          const pulse = underAttack ? ' class="node-pulse"' : '';
          return `
            <g data-action="world" data-id="${node.id}" class="map-node ${conquered ? 'conquered' : ''}" style="cursor:pointer;--i:${node.id % 20}" ${pulse}>
              <circle cx="${node.x}" cy="${node.y}" r="${conquered ? r+4 : r}" fill="${fill}" stroke="${stroke}" stroke-width="2"
                class="${conquered ? 'node-conquered-ring' : ''}"
                opacity="${conquered ? 1 : 0.85}"/>
              ${conquered
                ? `<text x="${node.x}" y="${node.y+1}" fill="#2a1712" font-size="12" font-weight="900" text-anchor="middle" dominant-baseline="middle">✓</text>`
                : `<text x="${node.x}" y="${node.y+1}" fill="${stroke}" font-size="8" font-weight="700" text-anchor="middle" dominant-baseline="middle">${node.type === '县城' ? '城' : node.type === '黄巾据点' ? '匪' : '资'}</text>`
              }
              <text x="${node.x}" y="${node.y + (conquered ? r+8 : r+6)}" fill="${conquered ? '#f2cf8c' : '#b7a282'}" font-size="10" text-anchor="middle">${node.name}</text>
              ${wallRemain !== null && wallRemain > 0
                ? `<text x="${node.x}" y="${node.y + (conquered ? r+20 : r+18)}" fill="#ff746a" font-size="9" text-anchor="middle">城防 ${wallRemain}/${node.wall}</text>`
                : ""}
            </g>
          `;
        }).join("")}

        <!-- 图例 -->
        <g transform="translate(10, 455)">
          <circle cx="8" cy="0" r="5" fill="#f2cf8c" stroke="#be8742" stroke-width="1.5"/>
          <text x="18" y="4" fill="#b7a282" font-size="9">已攻占</text>
          <circle cx="80" cy="0" r="5" fill="#d24d3d" stroke="#ff746a" stroke-width="1.5"/>
          <text x="90" y="4" fill="#b7a282" font-size="9">攻城战中</text>
          <circle cx="170" cy="0" r="5" fill="#4a4a4a" stroke="#6a6a6a" stroke-width="1.5"/>
          <text x="180" y="4" fill="#b7a282" font-size="9">待攻占</text>
          <rect x="260" y="-4" width="12" height="8" fill="#2a3a5c" stroke="#4a6a9c" stroke-width="1" rx="1"/>
          <text x="278" y="4" fill="#b7a282" font-size="9">魏</text>
          <rect x="305" y="-4" width="12" height="8" fill="#2a4a2a" stroke="#4a8a4a" stroke-width="1" rx="1"/>
          <text x="323" y="4" fill="#b7a282" font-size="9">蜀</text>
          <rect x="348" y="-4" width="12" height="8" fill="#4a2a2a" stroke="#8a4a4a" stroke-width="1" rx="1"/>
          <text x="366" y="4" fill="#b7a282" font-size="9">吴</text>
        </g>
      </svg>
    </div>

    <!-- 节点列表 -->
    <div class="section-title" style="margin-top:14px">
      <h3>据点详情</h3>
      <span class="hint">县城需击破城防</span>
    </div>
    <div class="grid">
      ${WORLD_NODES.map((node) => {
        const conquered = state.clearedWorld[node.id];
        const wallRemain = node.wall && !conquered ? (state.worldWalls[node.id] ?? node.wall) : null;
        const wallText = wallRemain && wallRemain > 0
          ? ` ｜ 城防 ${wallRemain}/${node.wall}`
          : "";
        return `
          <article class="card world-card ${conquered ? "locked" : ""}">
            <div>
              <h4><span class="faction-tag faction-${node.faction}">${node.faction}</span> ${node.name}</h4>
              <p>${node.type} ｜ 守军 ${formatNum(node.power)}${wallText} ｜ ${formatReward(node.reward)}</p>
            </div>
            <button class="small-btn" data-action="world" data-id="${node.id}" ${conquered ? "disabled" : ""}>
              ${conquered ? "已攻破" : node.wall ? "攻城" : "进攻"}
            </button>
          </article>
        `;
      }).join("")}
    </div>
  `;
}

function renderTasks() {
  const doneCount = TASKS.filter((task) => state.claimedTasks[task.id]).length;
  const difficulties = ["新手", "进阶", "高级"];
  const diffColors = { "新手": "#5aaa5a", "进阶": "#c8b040", "高级": "#c84a4a" };

  return `
    <div class="section-title">
      <h3>军令</h3>
      <span class="hint">${doneCount}/${TASKS.length} 已领取</span>
    </div>
    <div class="task-progress">
      <span style="width: ${(doneCount / TASKS.length) * 100}%"></span>
    </div>
    ${difficulties.map((diff) => {
      const tasks = TASKS.filter((t) => t.difficulty === diff);
      if (tasks.length === 0) return "";
      return `
        <div class="section-title" style="margin-top:14px">
          <h3 style="color:${diffColors[diff]}">▸ ${diff}军令</h3>
          <span class="hint">${tasks.filter((t) => state.claimedTasks[t.id]).length}/${tasks.length}</span>
        </div>
        <div class="grid">
          ${tasks.map((task) => {
            const done = checkTask(task.id);
            const claimed = state.claimedTasks[task.id];
            return `
              <article class="card task-card ${claimed ? "locked" : ""}">
                <div>
                  <div class="card-head">
                    <h4>${task.title}</h4>
                    <span class="task-status ${done ? "success" : ""}">${claimed ? "已领" : done ? "完成" : "进行中"}</span>
                  </div>
                  <p>${task.desc}</p>
                  <p>奖励：${formatReward(task.reward)}</p>
                </div>
                <button class="small-btn" data-action="claim-task" data-id="${task.id}" ${done && !claimed ? "" : "disabled"}>
                  ${claimed ? "已领取" : "领取"}
                </button>
              </article>
            `;
          }).join("")}
        </div>
      `;
    }).join("")}
  `;
}

function renderBattle() {
  const battle = state.lastBattle;
  if (!battle) return `<article class="card"><h4>暂无战报</h4><p>去征战或世界地图发起一次战斗。</p></article>`;

  const step = state.battleAnimStep || 0;
  const replay = battle.replay || [];
  const done = step >= replay.length && replay.length > 0;
  const units = battle.units || { attackers: [], defenders: [], atkMaxHp: 1000, defMaxHp: 1000 };

  // 累积伤害追踪 — 用于动画HP条
  let atkHpRemain = units.atkMaxHp;
  let defHpRemain = units.defMaxHp;
  const atkHpMap = {};
  const defHpMap = {};
  units.attackers.forEach(u => { atkHpMap[u.name] = u.maxHp; });
  units.defenders.forEach(u => { defHpMap[u.name] = u.maxHp; });

  // 应用已播放的事件
  for (let i = 0; i < step; i++) {
    const ev = replay[i];
    if (ev.type === "heal") {
      // 治疗：目标在同一边
      if (ev.side === "attacker") {
        atkHpMap[ev.target] = Math.min((atkHpMap[ev.target] || 0) + ev.damage, units.attackers.find(a => a.name === ev.target)?.maxHp || 9999);
        atkHpRemain = Math.min(units.atkMaxHp, atkHpRemain + ev.damage);
      } else {
        defHpMap[ev.target] = Math.min((defHpMap[ev.target] || 0) + ev.damage, units.defenders.find(d => d.name === ev.target)?.maxHp || 9999);
        defHpRemain = Math.min(units.defMaxHp, defHpRemain + ev.damage);
      }
    } else if (ev.type === "skill_all") {
      if (ev.side === "attacker" && ev.targets) {
        ev.targets.forEach(t => { defHpMap[t.name] = Math.max(0, (defHpMap[t.name] || 0) - t.dmg); defHpRemain -= t.dmg; });
      }
    } else {
      const dmg = ev.damage || 0;
      if (ev.targetSide === "defender") { defHpMap[ev.target] = Math.max(0, (defHpMap[ev.target] || 0) - dmg); defHpRemain -= dmg; }
      else { atkHpMap[ev.target] = Math.max(0, (atkHpMap[ev.target] || 0) - dmg); atkHpRemain -= dmg; }
    }
  }

  // 当前播放事件
  const currentEv = (step < replay.length) ? replay[step] : null;
  const currentSide = currentEv ? currentEv.side : null;
  const currentTarget = currentEv ? (currentEv.target || (currentEv.targets ? currentEv.targets.map(t => t.name).join(',') : '')) : null;

  const atkPct = Math.max(0, Math.min(100, (atkHpRemain / units.atkMaxHp) * 100));
  const defPct = Math.max(0, Math.min(100, (defHpRemain / units.defMaxHp) * 100));

  return `
    <div class="battle-scene ${done ? (battle.win ? 'battle-win' : 'battle-lose') : ''}">
      <!-- 对战双方 -->
      <div class="battle-teams">
        <div class="battle-side battle-our">
          <div class="battle-side-hp"><span style="width:${atkPct}%"></span></div>
          <div class="battle-side-label">我方 · ${formatNum(atkHpRemain)}/${formatNum(units.atkMaxHp)}</div>
          <div class="battle-units">
            ${units.attackers.map((u, i) => {
              const pct = Math.max(0, Math.min(100, ((atkHpMap[u.name] || 0) / u.maxHp) * 100));
              const dead = (atkHpMap[u.name] || 0) <= 0;
              const isTargeted = currentEv && currentEv.targetSide === 'attacker' && currentEv.target === u.name;
              return `
                <div class="battle-unit ${dead ? 'dead' : ''} ${currentSide === 'attacker' && currentEv && currentEv.name === u.name ? 'acting' : ''} ${isTargeted ? 'targeted' : ''}">
                  <div class="battle-portrait"><img src="${u.img}" alt="${u.name}" onerror="this.style.display='none'"></div>
                  <div class="battle-name">${u.name} <span class="troop-icon troop-${u.troop}">${u.troop === '步兵' ? '🛡' : u.troop === '骑兵' ? '🐴' : '🏹'}</span></div>
                  <div class="battle-hp-bar"><span class="${pct < 25 ? 'low' : ''}" style="width:${pct}%"></span></div>
                </div>
              `;
            }).join("")}
          </div>
        </div>
        <div class="battle-vs">VS</div>
        <div class="battle-side battle-enemy">
          <div class="battle-side-hp"><span style="width:${defPct}%"></span></div>
          <div class="battle-side-label">敌方 · ${formatNum(defHpRemain)}/${formatNum(units.defMaxHp)}</div>
          <div class="battle-units">
            ${units.defenders.map((u, i) => {
              const pct = Math.max(0, Math.min(100, ((defHpMap[u.name] || 0) / u.maxHp) * 100));
              const dead = (defHpMap[u.name] || 0) <= 0;
              const isTargeted = currentEv && (
                currentEv.target === u.name ||
                (currentEv.targets && currentEv.targets.some(t => t.name === u.name))
              );
              return `
                <div class="battle-unit ${dead ? 'dead' : ''} ${currentSide === 'defender' && currentEv && currentEv.name === u.name ? 'acting' : ''} ${isTargeted ? 'targeted' : ''}">
                  <div class="battle-portrait"><img src="${u.img}" alt="${u.name}" onerror="this.style.display='none'"></div>
                  <div class="battle-name">${u.name} <span class="troop-icon troop-${u.troop}">${u.troop === '步兵' ? '🛡' : u.troop === '骑兵' ? '🐴' : '🏹'}</span></div>
                  <div class="battle-hp-bar"><span class="${pct < 25 ? 'low' : ''}" style="width:${pct}%"></span></div>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      </div>

      <!-- 当前动作提示 -->
      <div class="battle-action ${currentEv ? 'show' : ''}">
        ${currentEv ? `
          <span class="action-name ${currentEv.type === 'skill' || currentEv.type === 'skill_all' ? 'skill' : ''}">
            ${currentEv.name}
          </span>
          ${currentEv.type === 'skill' || currentEv.type === 'skill_all'
            ? `<span class="action-skill">⚡ ${currentEv.skillName}</span>`
            : `<span class="action-attack">⚔ 攻击</span>`
          }
          <span class="action-arrow">→</span>
          <span class="action-target">${currentEv.type === 'skill_all' ? '敌方全体' : currentTarget}</span>
          ${currentEv.type === 'heal'
            ? `<span class="action-damage heal">+${currentEv.damage}</span>`
            : currentEv.type !== 'skill_all'
              ? `<span class="action-damage${currentEv.crit ? ' crit' : ''}">${currentEv.crit ? '💥' : ''}-${currentEv.damage}</span>`
              : ''
          }
        ` : (done ? `<span class="action-result ${battle.win ? 'win' : 'lose'}">${battle.win ? '🏆 大获全胜！' : '💀 兵败如山…'}</span>` : '')}
      </div>

      <!-- 战报日志（仅显示最近3条） -->
      <div class="battle-log">
        ${battle.logs.slice(-3).map((line, i) => {
          const absIdx = battle.logs.length - 3 + i;
          const isCurrent = absIdx === step;
          const isPast = absIdx < step;
          return `<div class="log-item ${isCurrent ? 'current' : isPast ? 'past' : ''}">${line}</div>`;
        }).join("")}
      </div>

      <!-- 胜利庆祝 -->
      ${done && battle.win ? `<div class="victory-celebrate"><span>🏆</span><p>大获全胜</p></div>` : ''}
      ${done && !battle.win ? `<div class="victory-celebrate defeat"><span>💀</span><p>铩羽而归</p></div>` : ''}

      <!-- 跳过/返回 -->
      <div class="battle-retry">
        ${!done ? `<button class="secondary-btn" data-action="skip-battle">⏭ 跳过动画</button>` : ''}
        ${done ? `<button class="primary-btn" data-page="campaign">返回征战</button>` : ''}
      </div>
    </div>
  `;
}

// 战斗动画计时器
let battleAnimTimer = null;

function startBattleAnim() {
  if (battleAnimTimer) return;
  function advance() {
    if (state.page !== 'battle' || !state.lastBattle) {
      battleAnimTimer = null;
      return;
    }
    const step = state.battleAnimStep || 0;
    const total = (state.lastBattle.replay || []).length;
    if (step >= total) {
      battleAnimTimer = null;
      return;
    }
    const currentEv = (state.lastBattle.replay || [])[step];
    if (currentEv) {
      if (currentEv.crit) AudioEngine.playCrit();
      else if (currentEv.type === 'skill' || currentEv.type === 'skill_all') AudioEngine.playSkill();
      else if (currentEv.type === 'attack') AudioEngine.playAttack();
    }
    state.battleAnimStep = step + 1;
    render(true);
    // 根据事件类型动态延迟：技能慢一点，普攻快
    const nextEv = (state.lastBattle.replay || [])[step + 1];
    const delay = nextEv && (nextEv.type === 'skill' || nextEv.type === 'skill_all') ? 400 : 200;
    battleAnimTimer = setTimeout(advance, delay);
  }
  battleAnimTimer = setTimeout(advance, 100);
}

function stopBattleAnim() {
  if (battleAnimTimer) {
    clearTimeout(battleAnimTimer);
    battleAnimTimer = null;
  }
}

// 抽卡动画计时器
let summonAnimTimer = null;

function startSummonAnim() {
  if (summonAnimTimer) clearInterval(summonAnimTimer);
  summonAnimTimer = setInterval(() => {
    if (!modal || modal.type !== 'summon') {
      clearInterval(summonAnimTimer);
      summonAnimTimer = null;
      return;
    }
    modal.animStep += 1;
    // 总步数：每张卡2步（出现1+翻转1），最后再加1步展示
    const totalSteps = modal.totalCards * 2 + 1;
    if (modal.animStep >= totalSteps) {
      clearInterval(summonAnimTimer);
      summonAnimTimer = null;
    }
    render(true);
  }, modal.totalCards > 1 ? 300 : 450);
}

// ─────────────────────────────────────────────
// 渲染：弹窗
// ─────────────────────────────────────────────

function renderModal() {
  if (modal.type === "building") {
    const building = getBuilding(modal.typeId);
    const owned = state.buildings[modal.typeId];
    const cost = buildingCost(owned.level);
    const duration = buildingUpgradeDuration(owned.level);
    const queueFull = !!state.buildQueue;
    const canAfford = Object.entries(cost).every(([k, v]) => (state.resources[k] || 0) >= v);
    const disabled = queueFull || !canAfford;
    // 当前建筑是否正在建造
    const isBuildingThis = state.buildQueue && state.buildQueue.type === modal.typeId;
    const remain = isBuildingThis ? buildQueueRemain() : 0;
    const totalDur = isBuildingThis ? buildingUpgradeDuration(state.buildQueue.toLevel - 1) : duration;
    const pct = isBuildingThis ? Math.max(0, Math.min(100, ((totalDur - remain) / totalDur) * 100)) : 0;

    return `
      <div class="modal-backdrop" data-action="close-modal">
        <div class="modal" data-stop>
          <h3>${building.name} Lv.${owned.level}${isBuildingThis ? ` → ${state.buildQueue.toLevel}` : ` → ${owned.level + 1}`}</h3>
          <p>${building.desc}</p>
          ${isBuildingThis ? `
            <div class="build-progress" style="margin:10px 0">
              <div class="build-progress-fill" style="width:${pct.toFixed(1)}%"></div>
            </div>
            <p style="color:var(--orange);font-size:13px;font-weight:600;text-align:center;margin:4px 0">
              🏗 建造中 · 剩余 <span style="font-variant-numeric:tabular-nums">${formatDuration(remain / 1000)}</span>
            </p>
          ` : `
          <div class="cost-list">
            ${Object.entries(cost).map(([key, val]) => {
              const has = state.resources[key] || 0;
              const enough = has >= val;
              return `<div class="resource"><span>${RESOURCE_LABELS[key]}</span><strong class="${enough ? "" : "danger"}">${val}</strong></div>`;
            }).join("")}
          </div>
          <p style="margin-top:10px;color:var(--muted);font-size:12px">⏱ 建造耗时：${formatDuration(duration / 1000)}</p>
          `}
          ${queueFull && !isBuildingThis ? `<p style="color:var(--danger);font-size:12px;margin-top:4px">⚠ 建造队列已有工程进行中</p>` : ""}
          ${!canAfford && !queueFull && !isBuildingThis ? `<p style="color:var(--danger);font-size:12px;margin-top:4px">⚠ 资源不足，无法建造</p>` : ""}
          <div class="modal-actions">
            <button class="secondary-btn" data-action="close-modal">${isBuildingThis ? '关闭' : '取消'}</button>
            ${!isBuildingThis ? `<button class="primary-btn" data-action="upgrade" data-type="${building.type}" ${disabled ? "disabled" : ""}>开始建造</button>` : ''}
          </div>
        </div>
      </div>
    `;
  }

  if (modal.type === "summon") {
    const step = modal.animStep || 0;
    const total = modal.totalCards || 1;
    const allRevealed = step >= total * 2 + 1;
    const burstColors = { SSR: '#f2cf8c', SR: '#c48cff', R: '#79b4ff' };
    const glows = { SSR: 'rgba(242,207,140,0.6)', SR: 'rgba(196,140,255,0.6)', R: 'rgba(121,180,255,0.5)' };
    // 找出最高稀有度
    const highestRarity = modal.results.reduce((best, {cfg}) => {
      const r = {SSR:3,SR:2,R:1}; return (r[cfg.rarity]||0) > (r[best]||0) ? cfg.rarity : best;
    }, 'R');
    const beamColor = burstColors[highestRarity];
    const beamGlow = glows[highestRarity];

    // 单抽特殊动画
    const singleResult = total === 1 ? modal.results[0] : null;
    const showBeam = step === 0;
    const showCard = total === 1 ? step >= 1 : step >= 1;

    return `
      <div class="modal-backdrop summon-backdrop" data-action="close-modal">
        <div class="summon-stage ${showBeam ? 'beam-active' : ''} ${allRevealed ? 'reveal-done' : ''}" data-stop style="border-color:${beamColor}; --beam-color:${beamColor}; --beam-glow:${beamGlow}">
          <!-- 光束 -->
          <div class="summon-beam" style="background:radial-gradient(ellipse at 50% 0%, ${beamGlow}, transparent 70%)"></div>
          
          ${!allRevealed ? `
            <div class="summon-anim-inner">
              <!-- 标题 -->
              <div class="summon-title">${step === 0 ? '天降祥瑞' : step <= total ? '名将现世' : '武将降临'}</div>
              
              ${total === 1 ? `
                <!-- 单抽：居中大卡 -->
                <div class="summon-single-wrap ${step >= 1 ? 'appear' : ''} ${step >= 2 ? 'reveal' : ''}" style="--card-color:${burstColors[singleResult.cfg.rarity]}">
                  <div class="summon-single-glow"></div>
                  <div class="summon-single-card">
                    <div class="summon-card-back">?</div>
                    <div class="summon-card-front" style="border-color:${burstColors[singleResult.cfg.rarity]}">
                      <img src="${singleResult.cfg.img}" alt="${singleResult.cfg.name}" onerror="this.style.display='none'">
                      <div class="summon-card-name rarity-${singleResult.cfg.rarity}">${singleResult.cfg.name}</div>
                      <div class="summon-card-rarity" style="color:${burstColors[singleResult.cfg.rarity]}">${singleResult.cfg.rarity}</div>
                      ${singleResult.shard ? '<div class="summon-card-shard">碎片 +'+singleResult.shard+'</div>' : '<div class="summon-card-new">NEW</div>'}
                    </div>
                  </div>
                  ${step >= 2 ? '<div class="summon-rings"></div><div class="summon-sparkles"></div>' : ''}
                </div>
              ` : `
                <!-- 多抽：卡片网格 -->
                <div class="summon-multi-grid">
                  ${modal.results.map(({ cfg, shard }, i) => {
                    const cardStep = step - i;
                    const appeared = cardStep >= 1;
                    const revealed = cardStep >= 2;
                    const bc = burstColors[cfg.rarity];
                    return `
                      <div class="summon-multi-card ${appeared ? 'appear' : ''} ${revealed ? 'reveal' : ''}" style="--i:${i};--card-color:${bc};transition-delay:${i*0.08}s">
                        <div class="summon-card-inner">
                          <div class="summon-card-back">?</div>
                          <div class="summon-card-front" style="border-color:${bc}">
                            <img src="${cfg.img}" alt="${cfg.name}" onerror="this.style.display='none'">
                            <div class="summon-card-name rarity-${cfg.rarity}">${cfg.name}</div>
                            <div class="summon-card-rarity" style="color:${bc}">${cfg.rarity}</div>
                            ${shard ? '<div class="summon-card-shard">碎片 +'+shard+'</div>' : '<div class="summon-card-new">NEW</div>'}
                          </div>
                        </div>
                        ${revealed ? `<div class="summon-burst-ring" style="border-color:${bc}"></div>` : ''}
                      </div>
                    `;
                  }).join("")}
                </div>
              `}
            </div>
          ` : `
            <h3 style="margin:0 0 8px;text-align:center;font-size:20px;color:var(--gold)">招募结果</h3>
            <div class="grid">
              ${modal.results.map(({ cfg, shard }) => `
                <article class="card hero-card">
                  <div class="portrait rarity-${cfg.rarity}"><img src="${cfg.img}" alt="${cfg.name}" class="hero-img" onerror="this.style.display='none';this.parentElement.textContent='${cfg.name.slice(0,1)}'"></div>
                  <div>
                    <h4 class="rarity-${cfg.rarity}">${cfg.name}</h4>
                    <p>${cfg.faction} ｜ ${cfg.rarity} ｜ ${cfg.role}${shard ? ` ｜ 重复转碎片 +${shard}` : ""}</p>
                  </div>
                </article>
              `).join("")}
            </div>
            <div class="modal-actions">
              <button class="secondary-btn" data-action="close-modal">收下</button>
              <button class="primary-btn" data-page="heroes">去武将</button>
            </div>
          `}
        </div>
      </div>
    `;
  }

  if (modal.type === "slot") {
    return `
      <div class="modal-backdrop" data-action="close-modal">
        <div class="modal" data-stop>
          <h3>选择上阵武将</h3>
          <div class="grid">
            ${state.heroes.map((owned) => {
              const cfg = getHero(owned.configId);
              return `
                <button class="card hero-card" data-action="choose-hero" data-slot="${modal.slot}" data-uid="${owned.uid}">
                  <div class="portrait rarity-${cfg.rarity}"><img src="${cfg.img}" alt="${cfg.name}" class="hero-img" onerror="this.style.display='none';this.parentElement.textContent='${cfg.name.slice(0,1)}'"></div>
                  <div>
                    <h4 class="rarity-${cfg.rarity}">${cfg.name} <span class="troop-tag troop-${cfg.troop}">${cfg.troop === '步兵' ? '🛡' : cfg.troop === '骑兵' ? '🐴' : '🏹'} ${cfg.troop}</span></h4>
                    <p>Lv.${owned.level} ${renderStars(owned.star, 3)} ｜ 战力 ${formatNum(heroPower(owned))}</p>
                  </div>
                </button>
              `;
            }).join("")}
          </div>
        </div>
      </div>
    `;
  }

  if (modal.type === "hero-detail") {
    const owned = getOwnedHero(modal.uid);
    if (!owned) return "";
    const cfg = getHero(owned.configId);
    const stats = heroStats(owned);
    const skill = getSkill(cfg.skillId);
    const shardCount = state.shards[cfg.id] || 0;
    const borderColor = cfg.rarity === 'SSR' ? '#f2cf8c' : cfg.rarity === 'SR' ? '#c48cff' : '#79b4ff';
    const eq = owned.equips || { weapon: 0, armor: 0, book: 0 };
    const sl = owned.skillLevel || 1;
    const slCost = 500 + sl * 200;
    const slTriggerBonus = (sl - 1) * 2;
    const slRateBonus = (sl - 1) * 8;
    const faction = factionBonus();
    const factionNames = getFactionNames();
    return `
      <div class="modal-backdrop" data-action="close-modal">
        <div class="modal hero-detail-modal" data-stop>
          <div class="hd-portrait-wrap" style="border-color:${borderColor}; box-shadow: 0 0 20px ${borderColor}44;">
            <img src="${cfg.img}" alt="${cfg.name}" class="hd-portrait" onerror="this.style.display='none'">
          </div>
          <div class="hd-header">
            <h2 class="rarity-${cfg.rarity}">${cfg.name}</h2>
            <span class="level">Lv.${owned.level}</span>
          </div>
          <div class="star-row" style="justify-content:center;margin:6px 0">${renderStars(owned.star)}</div>
          <div class="hd-tags">
            <span class="tag">${cfg.faction}国</span>
            <span class="tag rarity-${cfg.rarity}">${cfg.rarity}</span>
            <span class="tag">${cfg.troop}</span>
            <span class="tag">${cfg.role}</span>
          </div>
          ${faction > 0 ? `<div class="hd-faction"><span>势力羁绊</span><strong>${factionNames} · 全属性 +${(faction * 100).toFixed(0)}%</strong></div>` : ''}
          <div class="hd-stats">
            <div class="hd-stat"><span>攻击</span><strong>${stats.attack}</strong></div>
            <div class="hd-stat"><span>防御</span><strong>${stats.defense}</strong></div>
            <div class="hd-stat"><span>兵力</span><strong>${stats.hp}</strong></div>
            <div class="hd-stat"><span>速度</span><strong>${cfg.speed}</strong></div>
            <div class="hd-stat"><span>战力</span><strong style="color:var(--gold)">${formatNum(heroPower(owned))}</strong></div>
          </div>
          <!-- 装备 -->
          <div class="hd-equips">
            ${['weapon','armor','book'].map(type => {
              const lv = eq[type];
              const cost = Math.floor(EQUIP_COST_BASE[type] * Math.pow(1.4, lv));
              return `
                <div class="hd-equip-item" data-action="equip-up" data-uid="${owned.uid}" data-type="${type}" ${lv >= 10 ? 'style="opacity:0.5"' : ''}>
                  <span>${type === 'weapon' ? '⚔' : type === 'armor' ? '🛡' : '📖'} ${EQUIP_NAMES[type]} Lv.${lv}</span>
                  ${lv < 10 ? `<span class="hd-equip-cost">升级 ${cost}💰</span>` : '<span>满级</span>'}
                </div>
              `;
            }).join("")}
          </div>
          <!-- 技能 -->
          <div class="hd-skill">
            <span class="hd-skill-icon">⚡</span>
            <div>
              <strong>${skill.name} Lv.${sl}</strong>
              <p>${skill.text}｜触发率 ${skill.trigger + slTriggerBonus}%｜倍率 ${skill.rate + slRateBonus}%</p>
            </div>
            ${sl < 10 ? `<button class="small-btn" data-action="skill-up" data-uid="${owned.uid}">↑${slCost}💰</button>` : ''}
          </div>
          ${shardCount > 0 ? `<div class="hd-shards"><span>${cfg.name}碎片</span><strong>${shardCount}</strong></div>` : ''}
          <div class="modal-actions">
            <button class="secondary-btn" data-action="close-modal">关闭</button>
            <button class="primary-btn" data-action="level-hero" data-uid="${owned.uid}">升级武将</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal.type === "settings") {
    const muted = state.audioMuted;
    return `
      <div class="modal-backdrop" data-action="close-modal">
        <div class="modal settings-modal" data-stop>
          <h3>⚙ 游戏设置</h3>
          <div class="settings-list">
            <div class="settings-item" data-action="toggle-audio">
              <div class="settings-item-left">
                <span class="settings-icon">${muted ? '🔇' : '🔊'}</span>
                <div>
                  <strong>背景音乐</strong>
                  <p>${muted ? '已关闭' : '正在播放'}</p>
                </div>
              </div>
              <div class="settings-toggle ${muted ? 'off' : 'on'}">
                <span></span>
              </div>
            </div>

            <!-- 存档管理 -->
            <div class="settings-item settings-group-title">
              <strong>📦 存档管理</strong>
            </div>
            <div class="settings-item save-export-btn" data-action="export-save">
              <div class="settings-item-left">
                <span class="settings-icon">📤</span>
                <div>
                  <strong>导出存档</strong>
                  <p>复制存档代码备份进度</p>
                </div>
              </div>
              <span class="settings-arrow">›</span>
            </div>
            <div class="settings-item save-import-btn" data-action="import-save">
              <div class="settings-item-left">
                <span class="settings-icon">📥</span>
                <div>
                  <strong>导入存档</strong>
                  <p>粘贴存档代码恢复进度</p>
                </div>
              </div>
              <span class="settings-arrow">›</span>
            </div>

            <!-- 关于 -->
            <div class="settings-item settings-group-title" style="margin-top:8px">
              <strong>ℹ 关于</strong>
            </div>
            <div class="settings-item about-credits">
              <div class="settings-item-left">
                <span class="settings-icon">👨‍💻</span>
                <div>
                  <strong>制作人员</strong>
                  <p style="color:var(--gold)">Sean · 张蓝清</p>
                </div>
              </div>
            </div>
          </div>
          <p style="text-align:center;color:var(--muted);font-size:11px;margin-top:14px">
            三国烽火志 v1.0 · 音乐由 Web Audio 合成
          </p>
          <div class="modal-actions">
            <button class="primary-btn" data-action="close-modal">关闭</button>
          </div>
        </div>
      </div>
    `;
  }

  // ── 导出存档弹窗 ──
  if (modal.type === "export-save") {
    return `
      <div class="modal-backdrop" data-action="close-modal">
        <div class="modal settings-modal" data-stop style="max-width:380px">
          <h3>📤 导出存档</h3>
          <p style="font-size:12px;color:var(--muted);margin-bottom:10px">长按下方代码全选复制，妥善保管</p>
          <textarea id="export-code" readonly class="save-code-textarea">${modal.code}</textarea>
          <div style="display:flex;gap:8px;margin-top:12px">
            <button class="primary-btn" data-action="copy-save-code" style="flex:1">复制存档码</button>
            <button class="secondary-btn" data-action="close-modal" style="flex:1">关闭</button>
          </div>
        </div>
      </div>
    `;
  }

  // ── 导入存档弹窗 ──
  if (modal.type === "import-save") {
    return `
      <div class="modal-backdrop" data-action="close-modal">
        <div class="modal settings-modal" data-stop style="max-width:380px">
          <h3>📥 导入存档</h3>
          <p style="font-size:12px;color:var(--muted);margin-bottom:10px">粘贴存档码将覆盖当前进度，请谨慎操作</p>
          <textarea id="import-code" class="save-code-textarea" placeholder="在此粘贴存档代码..."></textarea>
          <p style="font-size:11px;color:#e04535;text-align:center;margin:6px 0">⚠ 导入后当前进度将被替换</p>
          <div style="display:flex;gap:8px;margin-top:8px">
            <button class="danger-btn" data-action="do-import-save" style="flex:1">确认导入</button>
            <button class="secondary-btn" data-action="close-modal" style="flex:1">取消</button>
          </div>
        </div>
      </div>
    `;
  }

  return "";
}

// ─────────────────────────────────────────────
// 事件绑定
// ─────────────────────────────────────────────

function bindEvents(root) {
  root.onclick = (event) => {
    const stop = event.target.closest("[data-stop]");
    const el = event.target.closest("[data-action], [data-page]");
    if (stop && (!el || !stop.contains(el))) return;
    if (!el) return;
    const action = el.dataset.action;

    if (el.dataset.page) {
      navigateTo(el.dataset.page);
      return;
    }
    if (action === "start") {
      state.started = true;
      setState({ ...state });
    }
    if (action === "checkin") { AudioEngine.playCollect(); doCheckin(); }
    if (action === "collect") { AudioEngine.playCollect(); collectResources(); }
    if (action === "event-choice") {
      const ev = state.pendingEvent;
      if (ev) handleEventChoice(ev, Number(el.dataset.idx));
    }
    if (action === "building") {
      modal = { type: "building", typeId: el.dataset.type };
      render();
    }
    if (action === "upgrade") upgradeBuilding(el.dataset.type);
    if (action === "draw-one") { AudioEngine.playDraw(); draw(1); }
    if (action === "draw-ten") { AudioEngine.playDraw(); draw(10); }
    if (action === "draw-free") {
      const now = Date.now();
      if (state.freeDrawAt && now < state.freeDrawAt) return;
      AudioEngine.playDraw();
      draw(1, true, true);
    }
    if (action === "level-hero") { AudioEngine.playLevelUp(); levelUpHero(el.dataset.uid); }
    if (action === "star-up") { AudioEngine.playLevelUp(); starUpHero(el.dataset.uid); }
    if (action === "equip-up") equipUp(el.dataset.uid, el.dataset.type);
    if (action === "skill-up") skillUp(el.dataset.uid);
    if (action === "exchange-shard") exchangeShard(Number(el.dataset.id));
    if (action === "hero-sort") {
      state.heroSort = el.dataset.sort;
      saveGame();
      render();
    }
    if (action === "heroes-tab") {
      state.heroesTab = el.dataset.tab;
      modal = null;
      saveGame();
      render();
    }
    if (action === "campaign-chapter") {
      state.campaignChapter = Number(el.dataset.chapter);
      saveGame();
      render();
    }
    if (action === "navigate-to-world") {
      navigateTo('world');
    }
    if (action === "navigate-to-tasks") {
      navigateTo('tasks');
    }
    if (action === "set-tactic") {
      state.tactic = el.dataset.tactic;
      saveGame();
      render();
    }
    if (action === "tavern-tab") {
      // 酒馆 tab 切换，不打开弹窗，直接改 page
      modal = { tavernTab: el.dataset.tab };
      render();
    }
    if (action === "slot") {
      modal = { type: "slot", slot: Number(el.dataset.slot) };
      render();
    }
    if (action === "choose-hero") setFormation(Number(el.dataset.slot), el.dataset.uid);
    if (action === "skip-battle") {
      if (state.lastBattle && state.lastBattle.replay) {
        state.battleAnimStep = state.lastBattle.replay.length;
        stopBattleAnim();
        render();
      }
    }
    if (action === "daily-boss") { AudioEngine.playBattle(); challengeDailyBoss(); }
    if (action === "stage") challengeStage(Number(el.dataset.id));
    if (action === "world") attackWorld(Number(el.dataset.id));
    if (action === "claim-task") claimTask(el.dataset.id);
    if (action === "close-modal") {
      if (summonAnimTimer) { clearInterval(summonAnimTimer); summonAnimTimer = null; }
      modal = null;
      render();
    }
    if (action === "hero-detail") {
      const uid = el.dataset.uid;
      const owned = getOwnedHero(uid);
      if (owned) {
        modal = { type: "hero-detail", uid };
        render();
      }
    }
    if (action === "toggle-audio") {
      state.audioMuted = AudioEngine.toggleMute();
      saveGame();
      render();
    }
    if (action === "settings") {
      modal = { type: "settings" };
      render();
    }
    if (action === "export-save") {
      try {
        const saveData = JSON.stringify(state);
        const encoded = btoa(unescape(encodeURIComponent(saveData)));
        modal = { type: "export-save", code: encoded };
        render();
      } catch (e) {
        showToast("导出失败，存档数据过大");
      }
    }
    if (action === "import-save") {
      modal = { type: "import-save" };
      render();
    }
    if (action === "copy-save-code") {
      const ta = document.getElementById('export-code');
      if (ta) {
        ta.select();
        ta.setSelectionRange(0, 99999);
        navigator.clipboard.writeText(ta.value).then(() => {
          showToast("存档码已复制到剪贴板");
        }).catch(() => {
          // fallback
          document.execCommand('copy');
          showToast("存档码已复制");
        });
      }
    }
    if (action === "do-import-save") {
      const ta = document.getElementById('import-code');
      if (!ta || !ta.value.trim()) { showToast("请粘贴存档代码"); return; }
      try {
        const decoded = decodeURIComponent(escape(atob(ta.value.trim())));
        const imported = JSON.parse(decoded);
        state = normalizeState({ ...createInitialState(), ...imported });
        saveGame();
        modal = null;
        render();
        showToast("存档导入成功！欢迎回来");
        AudioEngine.playCollect();
      } catch (e) {
        showToast("存档码无效，请检查是否完整");
      }
    }

    // ── 竞技场事件 ──
    if (action === "arena-fight") {
      const idx = Number(el.dataset.oppIndex);
      const opponents = generateArenaOpponents();
      const opp = opponents[idx];
      if (state.arenaBattles <= 0) { showToast("今日挑战次数已用尽"); return; }
      state.arenaBattles--;
      doArenaBattle(opp);
    }
    if (action === "claim-arena-reward") {
      if (state.arenaRewardClaimed) { showToast("本周奖励已领取"); return; }
      claimArenaReward();
    }
    if (action === "set-defend-formation") {
      state.arenaDefendFormation = [...state.formation];
      showToast("防守阵容已更新");
      saveGame(); render();
    }

    // ── 远征塔事件 ──
    if (action === "tower-fight") {
      if (state.towerStamina <= 0) { showToast("体力不足，明日再来"); return; }
      doTowerFight();
    }
    if (action === "tower-sweep") {
      doTowerSweep();
    }
  };
}

// ─────────────────────────────────────────────
// 启动
// ─────────────────────────────────────────────

// 若存档中有未完成的建造队列，立即启动 tick
if (state.buildQueue) startBuildTick();

// 启动数值动画
startAnimTick();

// 初始化音频引擎（首次点击后自动播放）
AudioEngine.init();
if (state.audioMuted) AudioEngine.toggleMute();

// ── 移动端交互增强 ──

// 记录页面切换方向用于过渡动画
let pageHistory = [state.page];
let pageDirection = 0; // -1: 返回, 1: 前进

// 浏览器返回键支持
window.addEventListener('popstate', (e) => {
  if (e.state && e.state.page) {
    pageDirection = -1;
    state.page = e.state.page;
    pageHistory = e.state.history || [state.page];
    modal = null;
    setState({ ...state });
  }
});

function navigateTo(page) {
  if (page === state.page) return;
  pageDirection = (pageHistory.indexOf(page) >= 0) ? -1 : 1;
  pageHistory.push(page);
  if (pageHistory.length > 20) pageHistory.shift();
  const prevPage = state.page;
  state.page = page;
  modal = null;
  if (summonAnimTimer) { clearInterval(summonAnimTimer); summonAnimTimer = null; }
  setState({ ...state });
  window.history.pushState({ page, history: [...pageHistory] }, '', '#');
  if (prevPage === 'battle' && state.page !== 'battle') {
    stopBattleAnim();
    AudioEngine.playMain();
  }
  if (state.page === 'battle' && state.lastBattle && state.lastBattle.replay) {
    state.battleAnimStep = 0;
    startBattleAnim();
  }
  if (state.page === 'city' && !state.pendingEvent && Math.random() < 0.25) {
    generateEvent();
  }
  // 滚动记忆：切换页面前保存滚动位置
  const pageEl = document.querySelector('.page');
  if (pageEl) state._scrollY = pageEl.scrollTop;
}

// 模态滑动关闭
document.addEventListener('touchstart', (e) => {
  if (!modal) return;
  const backdrop = e.target.closest('.modal-backdrop');
  if (!backdrop) return;
  const modalEl = backdrop.querySelector('.modal');
  const startY = e.touches[0].clientY;
  const startTime = Date.now();
  function onMove(ev) {
    const dy = ev.touches[0].clientY - startY;
    if (dy > 0 && modalEl) {
      modalEl.style.transform = `translateY(${dy}px)`;
      modalEl.style.opacity = Math.max(0.3, 1 - dy / 300);
    }
  }
  function onEnd(ev) {
    const dy = ev.changedTouches[0].clientY - startY;
    const dt = Date.now() - startTime;
    document.removeEventListener('touchmove', onMove);
    document.removeEventListener('touchend', onEnd);
    if (modalEl) {
      modalEl.style.transform = '';
      modalEl.style.opacity = '';
    }
    if (dy > 100 || (dy > 40 && dt < 300)) {
      modal = null;
      render();
    }
  }
  document.addEventListener('touchmove', onMove, { passive: true });
  document.addEventListener('touchend', onEnd);
});

render();
