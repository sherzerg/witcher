/* ==========================================================================
   js/sound.js — Торжественный звуковой отклик через Web Audio API (без mp3)
   Многослойная дорийская фанфара с литаврой, колокольным шлейфом и залом.
   ========================================================================== */

(function () {
  'use strict';

  var enabled = true;
  var audioCtx = null;
  var reverbBuffer = null;

  // Получаем или лениво создаём AudioContext (после первого действия пользователя)
  function getContext() {
    var AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      return null;
    }
    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(function () {});
    }
    return audioCtx;
  }

  // Алгоритмический импульс зала (1.5 с) — генерируется один раз в памяти
  function getReverbBuffer(ctx, duration, decay) {
    if (reverbBuffer && reverbBuffer.sampleRate === ctx.sampleRate) {
      return reverbBuffer;
    }
    var length = Math.floor(ctx.sampleRate * duration);
    var buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    var ch;
    var i;
    var env;
    var sample;
    for (ch = 0; ch < 2; ch++) {
      var data = buffer.getChannelData(ch);
      for (i = 0; i < length; i++) {
        env = Math.pow(1 - i / length, decay);
        sample = (Math.random() * 2 - 1) * env;
        // Лёгкое сглаживание шума для тёплого деревянно-каменного хвоста
        data[i] = i > 0 ? data[i - 1] * 0.35 + sample * 0.65 : sample;
      }
    }
    reverbBuffer = buffer;
    return buffer;
  }

  function createBus(ctx, totalDuration, masterPeak, wetLevel) {
    var now = ctx.currentTime;
    var master = ctx.createGain();
    var dryGain = ctx.createGain();
    var wetGain = ctx.createGain();
    var convolver = ctx.createConvolver();

    convolver.buffer = getReverbBuffer(ctx, 1.5, 2.4);

    dryGain.gain.setValueAtTime(1.0, now);
    wetGain.gain.setValueAtTime(wetLevel, now);

    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(masterPeak, now + 0.05);
    master.gain.setValueAtTime(masterPeak, now + Math.max(0.25, totalDuration * 0.52));
    master.gain.exponentialRampToValueAtTime(0.0001, now + totalDuration);

    dryGain.connect(master);
    convolver.connect(wetGain);
    wetGain.connect(master);
    master.connect(ctx.destination);

    return {
      now: now,
      dry: dryGain,
      wet: convolver
    };
  }

  function playTimpani(ctx, bus, startFreq, endFreq, delay, duration, peak) {
    var t0 = bus.now + delay;
    var osc = ctx.createOscillator();
    var sub = ctx.createOscillator();
    var gain = ctx.createGain();
    var filter = ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(startFreq, t0);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + duration * 0.55);

    sub.type = 'sine';
    sub.frequency.setValueAtTime(startFreq * 0.5, t0);
    sub.frequency.exponentialRampToValueAtTime(endFreq * 0.5, t0 + duration * 0.55);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, t0);
    filter.frequency.exponentialRampToValueAtTime(95, t0 + duration);

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(bus.dry);
    gain.connect(bus.wet);

    osc.start(t0);
    sub.start(t0);
    osc.stop(t0 + duration + 0.05);
    sub.stop(t0 + duration + 0.05);
  }

  function playHornVoice(ctx, bus, freq, delay, attack, sustain, release, peak, filterNode) {
    var t0 = bus.now + delay;
    var total = attack + sustain + release;
    var oscA = ctx.createOscillator();
    var oscB = ctx.createOscillator();
    var gain = ctx.createGain();

    // Парные осцилляторы с лёгким расстроем ±6 центов — тёплый тембр валторн/струнных
    oscA.type = 'sawtooth';
    oscA.frequency.setValueAtTime(freq, t0);
    oscA.detune.setValueAtTime(-6, t0);

    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(freq, t0);
    oscB.detune.setValueAtTime(6, t0);

    var gA = ctx.createGain();
    var gB = ctx.createGain();
    gA.gain.setValueAtTime(0.28, t0);
    gB.gain.setValueAtTime(0.72, t0);

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + attack);
    gain.gain.setValueAtTime(peak * 0.9, t0 + attack + sustain);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + total);

    oscA.connect(gA);
    oscB.connect(gB);
    gA.connect(gain);
    gB.connect(gain);
    gain.connect(filterNode);

    oscA.start(t0);
    oscB.start(t0);
    oscA.stop(t0 + total + 0.06);
    oscB.stop(t0 + total + 0.06);
  }

  function playBell(ctx, bus, freq, delay, duration, peak) {
    var t0 = bus.now + delay;
    var osc = ctx.createOscillator();
    var overtone = ctx.createOscillator();
    var gain = ctx.createGain();
    var overGain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t0);

    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, t0);
    overGain.gain.setValueAtTime(0.22, t0);

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    gain.connect(bus.dry);
    gain.connect(bus.wet);

    osc.start(t0);
    overtone.start(t0);
    osc.stop(t0 + duration + 0.05);
    overtone.stop(t0 + duration + 0.05);
  }

  // Торжественная многослойная фанфара открытия места (~2.85 с)
  function playDiscovery() {
    if (!enabled) {
      return;
    }

    var ctx = getContext();
    if (!ctx) {
      return;
    }

    var totalDur = 2.85;
    var bus = createBus(ctx, totalDur, 0.24, 0.42);
    var hornFilter = ctx.createBiquadFilter();

    hornFilter.type = 'lowpass';
    hornFilter.Q.setValueAtTime(1.1, bus.now);
    hornFilter.frequency.setValueAtTime(480, bus.now);
    hornFilter.frequency.linearRampToValueAtTime(2100, bus.now + 0.58);
    hornFilter.frequency.exponentialRampToValueAtTime(650, bus.now + 2.55);
    hornFilter.connect(bus.dry);
    hornFilter.connect(bus.wet);

    // 1. Низкий удар литавры D2 -> 62 Hz
    playTimpani(ctx, bus, 73.42, 62.0, 0.0, 0.85, 0.55);

    // 2. Восходящий дорийский мотив D3 -> A3 -> D4 -> E4 -> A4
    var motif = [
      { freq: 146.83, delay: 0.00, attack: 0.08, sustain: 1.15, release: 1.15, peak: 0.36 },
      { freq: 220.00, delay: 0.14, attack: 0.09, sustain: 1.05, release: 1.10, peak: 0.30 },
      { freq: 293.66, delay: 0.30, attack: 0.09, sustain: 0.90, release: 1.05, peak: 0.28 },
      { freq: 329.63, delay: 0.48, attack: 0.10, sustain: 0.72, release: 1.00, peak: 0.24 },
      { freq: 440.00, delay: 0.66, attack: 0.12, sustain: 0.65, release: 1.05, peak: 0.25 }
    ];

    motif.forEach(function (n) {
      playHornVoice(ctx, bus, n.freq, n.delay, n.attack, n.sustain, n.release, n.peak, hornFilter);
    });

    // 3. Бронзовый колокольный шлейф D5 + A5
    playBell(ctx, bus, 587.33, 0.35, 2.35, 0.18);
    playBell(ctx, bus, 880.00, 0.72, 2.05, 0.12);
  }

  // Расширенная торжественная фанфара зачистки района на 100% (~3.45 с)
  function playDistrictCleared() {
    if (!enabled) {
      return;
    }

    var ctx = getContext();
    if (!ctx) {
      return;
    }

    var totalDur = 3.45;
    var bus = createBus(ctx, totalDur, 0.26, 0.48);
    var hornFilter = ctx.createBiquadFilter();

    hornFilter.type = 'lowpass';
    hornFilter.Q.setValueAtTime(1.2, bus.now);
    hornFilter.frequency.setValueAtTime(520, bus.now);
    hornFilter.frequency.linearRampToValueAtTime(2450, bus.now + 0.75);
    hornFilter.frequency.exponentialRampToValueAtTime(720, bus.now + 3.15);
    hornFilter.connect(bus.dry);
    hornFilter.connect(bus.wet);

    // Двойной глубокий бас D2 + A2
    playTimpani(ctx, bus, 73.42, 68.0, 0.00, 1.00, 0.58);
    playTimpani(ctx, bus, 110.00, 102.0, 0.42, 0.90, 0.42);

    // Мажорное разрешение D3 -> A3 -> D4 -> F#4 -> A4 -> D5
    var fanfare = [
      { freq: 146.83, delay: 0.00, attack: 0.08, sustain: 1.50, release: 1.40, peak: 0.34 },
      { freq: 220.00, delay: 0.14, attack: 0.09, sustain: 1.38, release: 1.38, peak: 0.28 },
      { freq: 293.66, delay: 0.28, attack: 0.09, sustain: 1.25, release: 1.35, peak: 0.27 },
      { freq: 369.99, delay: 0.46, attack: 0.10, sustain: 1.15, release: 1.30, peak: 0.26 },
      { freq: 440.00, delay: 0.64, attack: 0.10, sustain: 1.05, release: 1.30, peak: 0.24 },
      { freq: 587.33, delay: 0.84, attack: 0.12, sustain: 0.90, release: 1.35, peak: 0.22 }
    ];

    fanfare.forEach(function (n) {
      playHornVoice(ctx, bus, n.freq, n.delay, n.attack, n.sustain, n.release, n.peak, hornFilter);
    });

    // Светлый колокольный аккорд F#5 + A5 + D5
    playBell(ctx, bus, 587.33, 0.48, 2.75, 0.16);
    playBell(ctx, bus, 739.99, 0.86, 2.45, 0.14);
    playBell(ctx, bus, 880.00, 1.04, 2.30, 0.12);
  }

  // Короткий мягкий отклик при включении звука кнопкой в HUD (~0.35 с)
  function playToggleOn() {
    if (!enabled) {
      return;
    }

    var ctx = getContext();
    if (!ctx) {
      return;
    }

    var now = ctx.currentTime;
    var master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(0.075, now + 0.02);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    master.connect(ctx.destination);

    [
      { freq: 220.0, delay: 0.0 },
      { freq: 293.66, delay: 0.055 }
    ].forEach(function (n) {
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.delay);
      g.gain.setValueAtTime(0.5, now + n.delay);
      osc.connect(g);
      g.connect(master);
      osc.start(now + n.delay);
      osc.stop(now + 0.38);
    });
  }

  function toggle() {
    enabled = !enabled;
    return enabled;
  }

  function isEnabled() {
    return enabled;
  }

  window.SoundFX = {
    playDiscovery: playDiscovery,
    playDistrictCleared: playDistrictCleared,
    playToggleOn: playToggleOn,
    toggle: toggle,
    isEnabled: isEnabled
  };
})();
