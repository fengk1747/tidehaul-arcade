/* harbor-audio.js — Web Audio 合成的游戏音效，无任何音频文件。
   首次交互时才初始化 AudioContext；M 键开关静音。 */
(function () {
  var T = (window.Tidehaul = window.Tidehaul || {});

  var audioCtx = null;
  var muted = false;
  var masterGain = null;

  /* 懒初始化：等到第一次按键/点击再建，避免浏览器拦截。 */
  function ensureAudio() {
    if (audioCtx) {
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return true;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    audioCtx = new AC();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = muted ? 0 : 0.32;
    masterGain.connect(audioCtx.destination);
    return true;
  }

  /* 一枚短音：正弦/方波振荡器 + 指数衰减包络。 */
  function blip(freqFrom, freqTo, dur, type, vol, delay) {
    if (muted || !ensureAudio()) return;
    var t0 = audioCtx.currentTime + (delay || 0);
    var osc = audioCtx.createOscillator();
    var gain = audioCtx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freqFrom, t0);
    if (freqTo && freqTo !== freqFrom) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(freqTo, 1), t0 + dur);
    }
    gain.gain.setValueAtTime(vol || 0.5, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  /* 一小撮噪声：用于水花与撞击。 */
  function noiseBurst(dur, vol, delay, lowpass) {
    if (muted || !ensureAudio()) return;
    var t0 = audioCtx.currentTime + (delay || 0);
    var len = Math.max(1, Math.floor(audioCtx.sampleRate * dur));
    var buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    var src = audioCtx.createBufferSource();
    src.buffer = buffer;
    var filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass || 1200;
    var gain = audioCtx.createGain();
    gain.gain.setValueAtTime(vol || 0.4, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    src.start(t0);
  }

  var Sounds = {
    /* 初始化（由输入层在首次交互时调用）。 */
    unlock: function () { ensureAudio(); },
    /* 拾取货箱：轻快的两音上扬。 */
    pickup: function () {
      blip(660, 660, 0.07, 'square', 0.35);
      blip(990, 990, 0.09, 'square', 0.3, 0.06);
    },
    /* 交付成功：三音上行，带一点金属感。 */
    deliver: function () {
      blip(523, 523, 0.1, 'triangle', 0.5);
      blip(659, 659, 0.1, 'triangle', 0.5, 0.09);
      blip(784, 784, 0.18, 'triangle', 0.5, 0.18);
    },
    /* 潮闸冒险加分：在交付音后补一枚高音。 */
    bonus: function () {
      blip(1046, 1318, 0.16, 'triangle', 0.45);
    },
    /* 受击：低沉下滑 + 噪声撞击。 */
    hit: function () {
      blip(220, 55, 0.28, 'sawtooth', 0.55);
      noiseBurst(0.2, 0.5, 0, 700);
    },
    /* 冲刺：短促的气流声。 */
    dash: function () {
      noiseBurst(0.18, 0.35, 0, 2400);
      blip(300, 520, 0.14, 'sine', 0.22);
    },
    /* 过波：小号式的上行号角。 */
    waveClear: function () {
      blip(392, 392, 0.11, 'square', 0.35);
      blip(523, 523, 0.11, 'square', 0.35, 0.1);
      blip(659, 659, 0.2, 'square', 0.35, 0.2);
    },
    /* 结算：缓慢下行的三音。 */
    gameOver: function () {
      blip(392, 392, 0.22, 'triangle', 0.5);
      blip(330, 330, 0.22, 'triangle', 0.5, 0.2);
      blip(262, 196, 0.45, 'triangle', 0.5, 0.4);
    },
    /* 界面点击：极短的确认音。 */
    click: function () {
      blip(880, 880, 0.05, 'square', 0.25);
    },
    /* 静音开关，返回当前是否静音。 */
    toggleMute: function () {
      muted = !muted;
      if (masterGain) masterGain.gain.value = muted ? 0 : 0.32;
      return muted;
    },
    isMuted: function () { return muted; }
  };

  T.Audio = Sounds;
})();
