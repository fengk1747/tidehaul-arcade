/* harbor-rules.js — 潮汐货栈的全部玩法规则与状态机。
   只管“怎么算”，不管“怎么画”；绘制在 draw-harbor.js。 */
(function () {
  var T = (window.Tidehaul = window.Tidehaul || {});

  var W = 960;
  var H = 580;

  /* 场地常量。 */
  var DOCK_X = 78;            /* 泊位交付线：船头越过即算进港 */
  var DOCK_TOP = 60;
  var DOCK_BOTTOM = 520;
  var GATE_X = 600;           /* 潮闸竖线位置 */
  var MAX_CARGO = 3;          /* 船一次最多载货箱数 */
  var CRATES_ON_FIELD = 3;    /* 场上常驻货箱数 */
  var MAX_MINES = 6;
  var BOAT_RADIUS = 16;
  var INVULN_TIME = 1.5;      /* 受击后无敌秒数 */

  /* 交付计分：一次运 1 / 2 / 3 箱的得分。 */
  var DELIVER_SCORE = { 1: 150, 2: 420, 3: 810 };
  var GATE_BONUS = 100;       /* 载货冲过通电潮闸再交付的额外分 */

  /* 工具：夹取与随机数。 */
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function rand(lo, hi) { return lo + Math.random() * (hi - lo); }
  function dist(x1, y1, x2, y2) {
    var dx = x2 - x1, dy = y2 - y1;
    return Math.sqrt(dx * dx + dy * dy);
  }

  /* 第 n 波的交付 quota（按箱数计）。 */
  function waveQuota(n) { return n + 1; }
  /* 第 n 波的潮闸缺口高度，随波次缩窄，下限 110。 */
  function waveGapHeight(n) { return Math.max(110, 210 - (n - 1) * 18); }
  /* 第 n 波的潮闸周期，随波次加快，下限 2.2 秒。 */
  function waveGatePeriod(n) { return Math.max(2.2, 4.2 * Math.pow(0.92, n - 1)); }
  /* 第 n 波的水雷数量，上限 6。 */
  function waveMineCount(n) { return Math.min(MAX_MINES, 1 + n); }

  /* 新开一局：返回全新状态对象。 */
  function newGameState(best) {
    var state = {
      screen: 'title',        /* title | play | pause | over */
      time: 0,
      score: 0,
      best: best || 0,
      hull: 3,
      wave: 1,
      delivered: 0,           /* 本波已交付箱数 */
      quota: waveQuota(1),
      boat: {
        x: 300, y: 290, vx: 0, vy: 0, angle: 0,
        cargo: 0, risked: false,   /* risked：载货冲过通电潮闸 */
        dashTime: 0, dashCool: 0, thrusting: false
      },
      crates: [],
      mines: [],
      gate: {
        powered: false, phase: 0,
        period: waveGatePeriod(1),
        gapY: 190, gapH: waveGapHeight(1)
      },
      particles: [],
      floats: [],             /* 飘字：{x, y, text, life, color} */
      invuln: 0,
      shake: 0,
      banner: '', bannerLife: 0,
      muted: false,
      frozen: false           /* 拍照模式：只画不推进 */
    };
    spawnCrates(state);
    spawnMines(state, waveMineCount(1));
    return state;
  }

  /* 在港区内找一个离船够远、离其他货箱够远的刷新点。 */
  function pickCrateSpot(state) {
    for (var tries = 0; tries < 40; tries++) {
      var x = rand(120, 920);
      var y = rand(70, 530);
      if (dist(x, y, state.boat.x, state.boat.y) < 180) continue;
      var ok = true;
      for (var i = 0; i < state.crates.length; i++) {
        if (dist(x, y, state.crates[i].x, state.crates[i].y) < 70) { ok = false; break; }
      }
      if (ok) return { x: x, y: y };
    }
    return { x: rand(650, 900), y: rand(90, 500) };
  }

  /* 补满场上货箱到 3 个。 */
  function spawnCrates(state) {
    while (state.crates.length < CRATES_ON_FIELD) {
      var spot = pickCrateSpot(state);
      state.crates.push({ x: spot.x, y: spot.y, bob: rand(0, 6.28), taken: false });
    }
  }

  /* 按数量布水雷：随机位置与漂移方向，避开泊位区。 */
  function spawnMines(state, count) {
    state.mines = [];
    for (var i = 0; i < count; i++) {
      var a = rand(0, 6.28);
      state.mines.push({
        x: rand(180, 900), y: rand(70, 520),
        vx: Math.cos(a) * rand(24, 46), vy: Math.sin(a) * rand(24, 46),
        r: 13, spin: rand(0, 6.28)
      });
    }
  }

  /* 飘字。 */
  function addFloat(state, x, y, text, color) {
    state.floats.push({ x: x, y: y, text: text, life: 1.2, color: color || '#f5efdc' });
  }

  /* 粒子：水花 / 火花 / 碎片。 */
  function burst(state, x, y, count, color, speed) {
    for (var i = 0; i < count; i++) {
      var a = rand(0, 6.28);
      var s = rand(speed * 0.3, speed);
      state.particles.push({
        x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: rand(0.3, 0.7), maxLife: 0.7, color: color, size: rand(2, 4)
      });
    }
  }

  /* 船尾水花：按速度在船尾撒一粒。 */
  function wakeDrop(state) {
    var b = state.boat;
    var speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    if (speed < 40) return;
    var bx = b.x - Math.cos(b.angle) * 20;
    var by = b.y - Math.sin(b.angle) * 20;
    state.particles.push({
      x: bx + rand(-4, 4), y: by + rand(-4, 4),
      vx: -Math.cos(b.angle) * 20 + rand(-12, 12),
      vy: -Math.sin(b.angle) * 20 + rand(-12, 12),
      life: rand(0.3, 0.6), maxLife: 0.6, color: '#7fb3c0', size: rand(2, 4)
    });
  }

  /* 潮闸是否通电：周期内前 55% 通电，后 45% 断电。 */
  function gatePoweredNow(gate) {
    var t = gate.phase % gate.period;
    return t < gate.period * 0.55;
  }

  /* 船撞上潮闸实体段（通电时才有伤害；缺口永远可过）。 */
  function boatHitsGate(state) {
    var b = state.boat;
    var g = state.gate;
    if (!g.powered) return false;
    if (Math.abs(b.x - GATE_X) > BOAT_RADIUS + 8) return false;
    if (b.y > g.gapY + BOAT_RADIUS && b.y < g.gapY + g.gapH - BOAT_RADIUS) return false;
    return true;
  }

  /* 船是否正穿过潮闸线（用于冒险加分判定）。 */
  function boatCrossingGate(state, prevX) {
    var b = state.boat;
    return (prevX - GATE_X) * (b.x - GATE_X) < 0;
  }

  /* 造成伤害：扣一格船体、无敌 1.5 秒、震屏与火花；船体耗尽则结算。 */
  function damageBoat(state, cause) {
    if (state.invuln > 0 || state.screen !== 'play') return;
    state.hull -= 1;
    state.invuln = INVULN_TIME;
    state.shake = 0.35;
    state.boat.vx *= -0.4;
    state.boat.vy *= -0.4;
    burst(state, state.boat.x, state.boat.y, 22, '#ff7a4d', 190);
    addFloat(state, state.boat.x, state.boat.y - 30, cause, '#ff8a6a');
    if (state.hull <= 0) {
      state.hull = 0;
      state.screen = 'over';
      if (state.score > state.best) state.best = state.score;
    }
  }

  /* 交付：按载货数计分，冒险加分，检查波次 quota。 */
  function deliverCargo(state) {
    var b = state.boat;
    if (b.cargo <= 0) return false;
    var gained = DELIVER_SCORE[b.cargo] || 150;
    var bonus = 0;
    if (b.risked) { bonus = GATE_BONUS; gained += bonus; }
    state.score += gained;
    state.delivered += b.cargo;
    addFloat(state, b.x + 40, b.y - 24, '+' + gained, '#ffd766');
    if (bonus > 0) addFloat(state, b.x + 40, b.y - 44, 'GATE +' + bonus, '#ff9a5c');
    burst(state, b.x + 10, b.y, 14, '#ffd766', 120);
    b.cargo = 0;
    b.risked = false;
    if (state.delivered >= state.quota) {
      nextWave(state);
    }
    return true;
  }

  /* 进入下一波：quota 提高、缺口缩窄、节奏加快、水雷 +1。 */
  function nextWave(state) {
    state.wave += 1;
    state.delivered = 0;
    state.quota = waveQuota(state.wave);
    state.gate.gapH = waveGapHeight(state.wave);
    state.gate.period = waveGatePeriod(state.wave);
    state.gate.gapY = clamp(
      state.gate.gapY + rand(-40, 40), 60, H - 60 - state.gate.gapH
    );
    var target = waveMineCount(state.wave);
    while (state.mines.length < target) {
      var a = rand(0, 6.28);
      state.mines.push({
        x: rand(300, 900), y: rand(70, 520),
        vx: Math.cos(a) * rand(24, 52), vy: Math.sin(a) * rand(24, 52),
        r: 13, spin: rand(0, 6.28)
      });
    }
    state.banner = 'WAVE ' + state.wave;
    state.bannerLife = 1.8;
    addFloat(state, W / 2, 200, 'WAVE ' + state.wave + ' CLEAR', '#8fe3a0');
  }

  /* 每帧推进：只在 play 画面且未冻结时调用。 */
  function update(state, input, dt) {
    state.time += dt;
    var b = state.boat;

    /* 潮闸相位推进与通断切换。 */
    var wasPowered = state.gate.powered;
    state.gate.phase += dt;
    state.gate.powered = gatePoweredNow(state.gate);
    if (state.gate.powered && !wasPowered) {
      state.gate.flash = 0.2;
    }

    /* 驾驶：方向键/WASD 加速；鼠标按住领航。 */
    var ax = 0, ay = 0;
    if (input.left) ax -= 1;
    if (input.right) ax += 1;
    if (input.up) ay -= 1;
    if (input.down) ay += 1;
    if (input.steer) {
      var dx = input.steerX - b.x, dy = input.steerY - b.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > 12) { ax = dx / d; ay = dy / d; }
    }
    var len = Math.sqrt(ax * ax + ay * ay);
    if (len > 0) {
      ax /= len; ay /= len;
      b.vx += ax * 560 * dt;
      b.vy += ay * 560 * dt;
      b.thrusting = true;
    } else {
      b.thrusting = false;
    }

    /* 冲刺：空格或右键，0.35 秒爆发，1.2 秒冷却。 */
    if (input.dash && b.dashCool <= 0 && b.dashTime <= 0) {
      b.dashTime = 0.35;
      b.dashCool = 1.2;
      burst(state, b.x, b.y, 12, '#bfe8ef', 150);
    }
    if (b.dashTime > 0) {
      b.dashTime -= dt;
      var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      if (sp > 10) {
        b.vx = (b.vx / sp) * 470;
        b.vy = (b.vy / sp) * 470;
      } else if (len > 0) {
        b.vx = ax * 470; b.vy = ay * 470;
      } else {
        b.vx = Math.cos(b.angle) * 470;
        b.vy = Math.sin(b.angle) * 470;
      }
    }
    if (b.dashCool > 0) b.dashCool -= dt;

    /* 阻力与速度上限。 */
    b.vx *= Math.pow(0.35, dt);
    b.vy *= Math.pow(0.35, dt);
    var speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    var maxSpeed = b.dashTime > 0 ? 480 : 215;
    if (speed > maxSpeed) {
      b.vx = (b.vx / speed) * maxSpeed;
      b.vy = (b.vy / speed) * maxSpeed;
    }

    /* 移动与边界：船头不越出港区，泊位一侧留作进港。 */
    var prevX = b.x;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.x = clamp(b.x, 26, W - 26);
    b.y = clamp(b.y, 26, H - 26);
    if (speed > 30) b.angle = Math.atan2(b.vy, b.vx);

    /* 载货冲过通电潮闸：记下冒险标记。 */
    if (b.cargo > 0 && state.gate.powered && boatCrossingGate(state, prevX)) {
      b.risked = true;
      addFloat(state, b.x, b.y - 30, 'RISKY!', '#ff9a5c');
    }

    /* 拾取货箱：船满 3 箱后不再拾取。 */
    for (var i = state.crates.length - 1; i >= 0; i--) {
      var c = state.crates[i];
      c.bob += dt * 2;
      if (b.cargo < MAX_CARGO && dist(b.x, b.y, c.x, c.y) < BOAT_RADIUS + 15) {
        state.crates.splice(i, 1);
        b.cargo += 1;
        burst(state, c.x, c.y, 10, '#ffd766', 110);
        addFloat(state, c.x, c.y - 20, '+1 CRATE', '#ffd766');
      }
    }
    spawnCrates(state);

    /* 交付：船进泊位且载货。 */
    if (b.x < DOCK_X && b.y > DOCK_TOP && b.y < DOCK_BOTTOM && b.cargo > 0) {
      deliverCargo(state);
    }

    /* 潮闸碰撞（通电时）。 */
    if (boatHitsGate(state)) {
      damageBoat(state, 'GATE SHOCK');
      /* 撞闸后把船推回闸的一侧，避免连续扣血。 */
      if (prevX < GATE_X) b.x = GATE_X - BOAT_RADIUS - 10;
      else b.x = GATE_X + BOAT_RADIUS + 10;
      b.vx *= -0.5;
    }

    /* 水雷漂移与碰撞。 */
    for (var m = 0; m < state.mines.length; m++) {
      var mine = state.mines[m];
      mine.x += mine.vx * dt;
      mine.y += mine.vy * dt;
      mine.spin += dt * 2;
      if (mine.x < 110 || mine.x > W - 20) mine.vx *= -1;
      if (mine.y < 40 || mine.y > H - 20) mine.vy *= -1;
      mine.x = clamp(mine.x, 110, W - 20);
      mine.y = clamp(mine.y, 40, H - 20);
      if (dist(b.x, b.y, mine.x, mine.y) < BOAT_RADIUS + mine.r - 2) {
        damageBoat(state, 'MINE HIT');
        mine.vx *= -1;
        mine.vy *= -1;
        if (state.screen !== 'play') break;
      }
    }

    /* 尾迹。 */
    wakeDrop(state);

    /* 粒子与飘字衰减。 */
    for (var p = state.particles.length - 1; p >= 0; p--) {
      var pt = state.particles[p];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(p, 1);
    }
    for (var f = state.floats.length - 1; f >= 0; f--) {
      var fl = state.floats[f];
      fl.y -= 34 * dt;
      fl.life -= dt;
      if (fl.life <= 0) state.floats.splice(f, 1);
    }
    if (state.invuln > 0) state.invuln -= dt;
    if (state.shake > 0) state.shake -= dt;
    if (state.bannerLife > 0) state.bannerLife -= dt;
    if (state.gate.flash > 0) state.gate.flash -= dt;
  }

  T.Rules = {
    W: W, H: H,
    DOCK_X: DOCK_X, DOCK_TOP: DOCK_TOP, DOCK_BOTTOM: DOCK_BOTTOM,
    GATE_X: GATE_X, MAX_CARGO: MAX_CARGO,
    newGameState: newGameState,
    update: update,
    damageBoat: damageBoat,
    deliverCargo: deliverCargo,
    nextWave: nextWave,
    spawnCrates: spawnCrates,
    spawnMines: spawnMines,
    waveQuota: waveQuota,
    waveGapHeight: waveGapHeight,
    waveGatePeriod: waveGatePeriod,
    waveMineCount: waveMineCount,
    addFloat: addFloat,
    burst: burst
  };
})();
