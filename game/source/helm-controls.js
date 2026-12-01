/* helm-controls.js — 键盘与指针输入、帧循环、本地最高分、
   以及 ?shot= 拍照模式（截图用的确定性布景）。 */
(function () {
  var T = (window.Tidehaul = window.Tidehaul || {});

  var BEST_KEY = 'tidehaul-best-score';
  var canvas = null;
  var ctx = null;
  var state = null;
  var selftestEl = null;

  /* 最高分读写：localStorage 不可用时静默 fallback。 */
  function loadBest() {
    try {
      var raw = window.localStorage.getItem(BEST_KEY);
      var n = raw === null ? 0 : parseInt(raw, 10);
      return isNaN(n) ? 0 : n;
    } catch (e) {
      return 0;
    }
  }
  function saveBest(value) {
    try {
      window.localStorage.setItem(BEST_KEY, String(value));
    } catch (e) {
      /* 无痕/禁用存储时忽略 */
    }
  }

  /* 输入状态：每帧由规则层读取。 */
  var input = {
    left: false, right: false, up: false, down: false,
    dash: false, steer: false, steerX: 0, steerY: 0
  };
  var keysDown = {};

  function isPlayKey(code) {
    return code === 'KeyW' || code === 'KeyA' || code === 'KeyS' || code === 'KeyD' ||
      code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight' ||
      code === 'Space';
  }

  function refreshDirection() {
    input.left = !!(keysDown.KeyA || keysDown.ArrowLeft);
    input.right = !!(keysDown.KeyD || keysDown.ArrowRight);
    input.up = !!(keysDown.KeyW || keysDown.ArrowUp);
    input.down = !!(keysDown.KeyS || keysDown.ArrowDown);
    input.dash = !!keysDown.Space;
  }

  function startGame() {
    state = T.Rules.newGameState(loadBest());
    state.screen = 'play';
    state.muted = T.Audio.isMuted();
    T.Audio.unlock();
    T.Audio.click();
  }

  function resumeGame() {
    if (state.screen === 'pause') {
      state.screen = 'play';
      T.Audio.click();
    }
  }

  function togglePause() {
    if (state.screen === 'play') {
      state.screen = 'pause';
      T.Audio.click();
    } else if (state.screen === 'pause') {
      resumeGame();
    }
  }

  function onKeyDown(e) {
    if (isPlayKey(e.code)) e.preventDefault();
    T.Audio.unlock();
    if (e.repeat) return;
    keysDown[e.code] = true;
    refreshDirection();

    if (e.code === 'Enter') {
      if (state.screen === 'title' || state.screen === 'over') startGame();
      else if (state.screen === 'pause') resumeGame();
    } else if (e.code === 'KeyR') {
      if (state.screen === 'over' || state.screen === 'pause') startGame();
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      togglePause();
    } else if (e.code === 'KeyM') {
      state.muted = T.Audio.toggleMute();
    }
  }

  function onKeyUp(e) {
    keysDown[e.code] = false;
    refreshDirection();
  }

  /* 指针：左键按住领航、右键冲刺、单击开始/继续。 */
  function canvasPoint(e) {
    var rect = canvas.getBoundingClientRect();
    var scaleX = T.Rules.W / rect.width;
    var scaleY = T.Rules.H / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  }

  function onPointerDown(e) {
    T.Audio.unlock();
    if (state.screen === 'title' || state.screen === 'over') {
      startGame();
      return;
    }
    if (state.screen === 'pause') {
      resumeGame();
      return;
    }
    var p = canvasPoint(e);
    if (e.button === 2) {
      keysDown.Space = true;
      refreshDirection();
    } else if (e.button === 0) {
      input.steer = true;
      input.steerX = p.x;
      input.steerY = p.y;
    }
  }

  function onPointerMove(e) {
    if (!input.steer) return;
    var p = canvasPoint(e);
    input.steerX = p.x;
    input.steerY = p.y;
  }

  function onPointerUp(e) {
    if (e.button === 2) {
      keysDown.Space = false;
      refreshDirection();
    } else if (e.button === 0) {
      input.steer = false;
    }
  }

  /* 拍照模式：按 ?shot= 值摆确定性布景并冻结逻辑，只画一帧。 */
  function applyShotMode(shot) {
    var best = loadBest();
    state = T.Rules.newGameState(best);
    state.frozen = true;
    state.time = 1.2; /* 定格时刻：波光与浮标位置固定 */
    if (shot === 'cover') {
      state.screen = 'play';
      state.score = 150;
      state.hull = 3;
      state.wave = 1;
      state.boat.x = 470; state.boat.y = 300;
      state.boat.angle = 0; state.boat.cargo = 1;
      state.gate.powered = false;
      state.gate.phase = 2.4; /* 断电区间 */
      state.crates = [
        { x: 700, y: 180, bob: 0.4, taken: false },
        { x: 820, y: 420, bob: 2.1, taken: false },
        { x: 330, y: 470, bob: 4.0, taken: false }
      ];
      state.mines = [{ x: 760, y: 250, vx: 0, vy: 0, r: 13, spin: 0.6 }];
      T.Rules.burst(state, 440, 300, 8, '#7fb3c0', 60);
    } else if (shot === 'dash') {
      state.screen = 'play';
      state.score = 420;
      state.hull = 3;
      state.wave = 2;
      state.boat.x = 520; state.boat.y = 300;
      state.boat.vx = 420; state.boat.vy = 0;
      state.boat.angle = 0; state.boat.cargo = 2;
      state.boat.dashTime = 0.3;
      state.gate.powered = true;
      state.gate.phase = 0.4;
      state.gate.gapY = 210; state.gate.gapH = 190;
      state.crates = [
        { x: 730, y: 160, bob: 0.4, taken: false },
        { x: 850, y: 460, bob: 2.1, taken: false },
        { x: 300, y: 130, bob: 4.0, taken: false }
      ];
      state.mines = [
        { x: 780, y: 480, vx: 0, vy: 0, r: 13, spin: 1.2 },
        { x: 700, y: 90, vx: 0, vy: 0, r: 13, spin: 2.4 }
      ];
      for (var i = 0; i < 14; i++) {
        state.particles.push({
          x: 500 - i * 7, y: 300 + ((i % 3) - 1) * 6,
          vx: -40, vy: 0, life: 0.5, maxLife: 0.5,
          color: '#bfe8ef', size: 3
        });
      }
    } else if (shot === 'wave') {
      state.screen = 'play';
      state.score = 1890;
      state.hull = 2;
      state.wave = 5;
      state.delivered = 2;
      state.quota = 6;
      state.boat.x = 430; state.boat.y = 340;
      state.boat.angle = -0.4; state.boat.cargo = 1;
      state.gate.powered = true;
      state.gate.phase = 0.5;
      state.gate.gapY = 150; state.gate.gapH = 130;
      state.crates = [
        { x: 720, y: 140, bob: 0.4, taken: false },
        { x: 860, y: 300, bob: 2.1, taken: false },
        { x: 250, y: 480, bob: 4.0, taken: false }
      ];
      state.mines = [
        { x: 700, y: 240, vx: 0, vy: 0, r: 13, spin: 0.3 },
        { x: 820, y: 420, vx: 0, vy: 0, r: 13, spin: 1.1 },
        { x: 660, y: 500, vx: 0, vy: 0, r: 13, spin: 2.0 },
        { x: 880, y: 130, vx: 0, vy: 0, r: 13, spin: 2.8 }
      ];
      T.Rules.addFloat(state, 430, 300, '+420', '#ffd766');
    } else if (shot === 'over') {
      state.screen = 'over';
      state.score = 1230;
      state.best = 1890;
      state.hull = 0;
      state.wave = 4;
      state.boat.x = 300; state.boat.y = 290;
      state.boat.angle = 0.3;
      state.gate.powered = false;
      state.crates = [
        { x: 700, y: 200, bob: 0.4, taken: false },
        { x: 830, y: 430, bob: 2.1, taken: false },
        { x: 350, y: 480, bob: 4.0, taken: false }
      ];
      state.mines = [{ x: 760, y: 300, vx: 0, vy: 0, r: 13, spin: 0.6 }];
    }
    T.Draw.draw(ctx, state);
  }

  /* 帧循环：dt 钳制在 1/30 秒内，避免切后台后跳变。 */
  var lastTime = 0;
  var prevDashTime = 0;
  function frame(now) {
    var dt = Math.min((now - lastTime) / 1000, 1 / 30);
    lastTime = now;
    if (state.screen === 'play' && !state.frozen) {
      var prevScore = state.score;
      var prevHull = state.hull;
      var prevScreen = state.screen;
      var prevWave = state.wave;
      T.Rules.update(state, input, dt);
      if (state.score > prevScore) T.Audio.deliver();
      if (state.hull < prevHull) T.Audio.hit();
      if (state.wave > prevWave) T.Audio.waveClear();
      if (state.screen === 'over' && prevScreen === 'play') {
        saveBest(state.best);
        T.Audio.gameOver();
      }
      /* 冲刺刚触发的那一帧（dashTime 从 0.35 开始递减）。 */
      if (prevDashTime <= 0 && state.boat.dashTime > 0) T.Audio.dash();
      prevDashTime = state.boat.dashTime;
    } else if (state.screen === 'title' || state.screen === 'pause' || state.screen === 'over') {
      state.time += dt; /* 标题页背景保持微动 */
    }
    T.Draw.draw(ctx, state);
    window.requestAnimationFrame(frame);
  }

  /* 启动：接线画布、读最高分、处理拍照模式、点亮自检。 */
  function boot() {
    canvas = document.getElementById('game-canvas');
    ctx = canvas.getContext('2d');
    selftestEl = document.getElementById('selftest');
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    var params = new URLSearchParams(window.location.search);
    var shot = params.get('shot');
    if (shot === 'cover' || shot === 'dash' || shot === 'wave' || shot === 'over') {
      applyShotMode(shot);
    } else {
      state = T.Rules.newGameState(loadBest());
      state.screen = 'title';
      lastTime = window.performance.now();
      window.requestAnimationFrame(frame);
    }
    if (selftestEl) selftestEl.textContent = 'BOOT-OK';
  }

  T.Controls = {
    boot: boot,
    loadBest: loadBest,
    saveBest: saveBest
  };
  T.boot = boot;
})();
