/* draw-harbor.js — 全部画面绘制：拖船、货箱、泊位、潮闸、水雷、
   尾迹粒子、HUD 与标题/暂停/结算页。只画画，不算规则。 */
(function () {
  var T = (window.Tidehaul = window.Tidehaul || {});

  var W = 960;
  var H = 580;
  var INK = '#f5efdc';      /* 米白主文字色 */
  var GOLD = '#ffd766';
  var RED = '#ff5a3c';
  var GREEN = '#59e389';

  function fillPx(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  /* 泊位：左侧码头平台、系船柱与绿灯。绿灯常亮，交付时更亮。 */
  function drawDock(ctx, state) {
    var R = T.Rules;
    var dockGlow = state.boat.cargo > 0 && state.boat.x < 220;
    /* 码头平台。 */
    fillPx(ctx, 0, 40, 44, H - 80, '#274b5e');
    fillPx(ctx, 44, 40, 8, H - 80, '#1d3a49');
    fillPx(ctx, 0, 40, 52, 6, '#3a6478');
    fillPx(ctx, 0, H - 46, 52, 6, '#3a6478');
    /* 系船柱。 */
    var posts = [90, 190, 290, 390, 490];
    for (var i = 0; i < posts.length; i++) {
      fillPx(ctx, 20, posts[i], 10, 14, '#12242e');
      fillPx(ctx, 18, posts[i] - 4, 14, 6, '#0d1b24');
    }
    /* 泊位灯柱与绿灯。 */
    fillPx(ctx, 52, 52, 6, 44, '#12242e');
    var lampOn = dockGlow || (Math.floor(state.time * 2) % 2 === 0);
    var lampColor = lampOn ? GREEN : '#2c7a4e';
    fillPx(ctx, 50, 40, 10, 10, lampColor);
    if (lampOn) {
      ctx.fillStyle = 'rgba(89, 227, 137, 0.18)';
      ctx.fillRect(36, 26, 38, 38);
    }
    /* 泊位标识 DOCK。 */
    T.Pixel.drawPixelText(ctx, 'DOCK', 8, 500, 2, '#8fe3a0', 'left');
    /* 交付区虚线（船进港的提示）。 */
    ctx.fillStyle = 'rgba(89, 227, 137, 0.5)';
    for (var y = 60; y < H - 60; y += 18) {
      ctx.fillRect(R.DOCK_X, y, 2, 9);
    }
  }

  /* 潮闸：竖向红色屏障，中间留缺口；通电时红光大作并冒电弧。 */
  function drawGate(ctx, state) {
    var R = T.Rules;
    var g = state.gate;
    var x = R.GATE_X;
    var powered = g.powered;
    var barColor = powered ? '#ff3b1f' : '#7a2d24';
    var edgeColor = powered ? '#ffb199' : '#5c231c';
    /* 上下两段闸体。 */
    fillPx(ctx, x - 7, 0, 14, g.gapY, barColor);
    fillPx(ctx, x - 7, g.gapY + g.gapH, 14, H - (g.gapY + g.gapH), barColor);
    /* 闸体边缘高光与铆钉。 */
    fillPx(ctx, x - 9, 0, 2, g.gapY, edgeColor);
    fillPx(ctx, x - 9, g.gapY + g.gapH, 2, H - (g.gapY + g.gapH), edgeColor);
    for (var y = 14; y < H - 10; y += 34) {
      if (y < g.gapY - 8 || y > g.gapY + g.gapH + 8) {
        fillPx(ctx, x - 2, y, 4, 4, powered ? '#ffd0c2' : '#3d1512');
      }
    }
    /* 缺口两端的警示灯。 */
    var warnOn = powered || (Math.floor(state.time * 3) % 2 === 0);
    fillPx(ctx, x - 5, g.gapY - 8, 10, 6, warnOn ? '#ffcf3d' : '#8a6d1f');
    fillPx(ctx, x - 5, g.gapY + g.gapH + 2, 10, 6, warnOn ? '#ffcf3d' : '#8a6d1f');
    /* 通电时的红光晕与电弧。 */
    if (powered) {
      ctx.fillStyle = 'rgba(255, 59, 31, 0.13)';
      ctx.fillRect(x - 34, 0, 68, g.gapY);
      ctx.fillRect(x - 34, g.gapY + g.gapH, 68, H - (g.gapY + g.gapH));
      var t = state.time;
      var ax = x - 7 + ((t * 97) % 14);
      fillPx(ctx, ax, 20 + ((t * 61) % (g.gapY - 40)), 3, 14, '#ffe9d6');
      fillPx(ctx, x - 4, g.gapY + g.gapH + 30 + ((t * 53) % 60), 3, 12, '#ffe9d6');
    }
    /* 闸顶标识。 */
    T.Pixel.drawPixelText(ctx, 'TIDE GATE', x - 34, 8, 1, powered ? '#ffb199' : '#8a5a4a', 'left');
  }

  /* 水雷：红色带刺圆球，尖刺随旋转摆动。 */
  function drawMine(ctx, mine) {
    var spikes = 8;
    ctx.fillStyle = '#c22e1d';
    for (var i = 0; i < spikes; i++) {
      var a = mine.spin + (i * Math.PI * 2) / spikes;
      var sx = mine.x + Math.cos(a) * (mine.r + 4);
      var sy = mine.y + Math.sin(a) * (mine.r + 4);
      ctx.beginPath();
      ctx.moveTo(mine.x + Math.cos(a - 0.18) * mine.r * 0.7, mine.y + Math.sin(a - 0.18) * mine.r * 0.7);
      ctx.lineTo(sx, sy);
      ctx.lineTo(mine.x + Math.cos(a + 0.18) * mine.r * 0.7, mine.y + Math.sin(a + 0.18) * mine.r * 0.7);
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(mine.x, mine.y, mine.r, 0, Math.PI * 2);
    ctx.fillStyle = '#e0402a';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(mine.x - 3, mine.y - 4, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#ff7a5c';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(mine.x, mine.y, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#7a130a';
    ctx.fill();
  }

  /* 金色货箱：像素风木箱 + 金色绑带，上下浮动。 */
  function drawCrate(ctx, crate, time) {
    var bobY = Math.sin(crate.bob + time) * 2;
    var x = crate.x - 11;
    var y = crate.y - 11 + bobY;
    fillPx(ctx, x, y, 22, 22, '#8a6a2f');
    fillPx(ctx, x + 2, y + 2, 18, 18, GOLD);
    fillPx(ctx, x + 2, y + 2, 18, 3, '#ffe9a8');
    fillPx(ctx, x + 2, y + 10, 18, 2, '#c99a2e');
    fillPx(ctx, x + 10, y + 2, 2, 18, '#c99a2e');
    fillPx(ctx, x + 2, y + 2, 3, 3, '#fff3c4');
    ctx.fillStyle = 'rgba(255, 215, 102, 0.16)';
    ctx.fillRect(x - 4, y - 4, 30, 30);
  }

  /* 拖船：像素风船体，可转向；船上叠放已载货箱；冲刺时船头压低。 */
  function drawBoat(ctx, state) {
    var b = state.boat;
    var blink = state.invuln > 0 && Math.floor(state.time * 12) % 2 === 0;
    if (blink) return; /* 受击无敌闪烁 */
    ctx.save();
    ctx.translate(Math.round(b.x), Math.round(b.y));
    ctx.rotate(b.angle);
    var pitch = b.dashTime > 0 ? 0.06 : 0;
    ctx.rotate(pitch);
    /* 船体：深红船身 + 米白甲板。 */
    fillPx(ctx, -24, -9, 44, 18, '#a83a2a');
    fillPx(ctx, -24, -9, 44, 4, '#c9503c');
    fillPx(ctx, -24, 5, 44, 4, '#7c281d');
    fillPx(ctx, 14, -9, 10, 18, '#8a2f22');
    /* 船头。 */
    fillPx(ctx, 20, -7, 6, 14, '#c9503c');
    fillPx(ctx, 26, -4, 4, 8, '#e0705a');
    /* 驾驶舱。 */
    fillPx(ctx, -8, -15, 16, 8, '#274b5e');
    fillPx(ctx, -6, -13, 12, 4, '#9fd8e8');
    /* 烟囱。 */
    fillPx(ctx, -16, -17, 6, 10, '#f5efdc');
    fillPx(ctx, -16, -17, 6, 3, '#3a3a3a');
    /* 载货小箱：画在船尾甲板上，逐个叠高。 */
    for (var k = 0; k < b.cargo; k++) {
      var bx = -22;
      var by = -16 - k * 9;
      fillPx(ctx, bx, by, 9, 8, GOLD);
      fillPx(ctx, bx, by, 9, 2, '#ffe9a8');
      fillPx(ctx, bx + 4, by, 1, 8, '#c99a2e');
    }
    /* 冲刺火焰。 */
    if (b.dashTime > 0) {
      fillPx(ctx, -32, -5, 10, 4, '#ffcf3d');
      fillPx(ctx, -36, -3, 6, 6, '#ff8a3d');
      fillPx(ctx, -28, -2, 8, 3, '#fff3c4');
    }
    ctx.restore();
    /* 船下水线倒影。 */
    ctx.fillStyle = 'rgba(127, 179, 192, 0.25)';
    ctx.fillRect(Math.round(b.x - 20), Math.round(b.y + 12), 40, 3);
  }

  /* 粒子与飘字。 */
  function drawParticles(ctx, state) {
    for (var i = 0; i < state.particles.length; i++) {
      var p = state.particles[i];
      var alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      fillPx(ctx, p.x - p.size / 2, p.y - p.size / 2, p.size, p.size, p.color);
    }
    ctx.globalAlpha = 1;
    for (var j = 0; j < state.floats.length; j++) {
      var f = state.floats[j];
      ctx.globalAlpha = Math.min(1, f.life);
      T.Pixel.drawPixelText(ctx, f.text, f.x, f.y, 2, f.color, 'center');
    }
    ctx.globalAlpha = 1;
  }

  /* HUD：分数顶部居中、生命左上、波次右上、载货与 quota 在底部。 */
  function drawHUD(ctx, state) {
    var R = T.Rules;
    /* 顶部暗条，托住分数。 */
    ctx.fillStyle = 'rgba(6, 18, 26, 0.55)';
    ctx.fillRect(0, 0, W, 44);
    /* 分数：顶部居中。 */
    T.Pixel.drawPixelText(ctx, 'SCORE', W / 2, 6, 2, '#9fc6cf', 'center');
    T.Pixel.drawPixelText(ctx, String(state.score), W / 2, 20, 3, INK, 'center');
    /* 生命：左上角船体格数。 */
    T.Pixel.drawPixelText(ctx, 'HULL', 14, 8, 2, '#9fc6cf', 'left');
    for (var i = 0; i < 3; i++) {
      var hx = 14 + i * 26;
      var hy = 24;
      if (i < state.hull) {
        fillPx(ctx, hx, hy, 20, 10, '#e0705a');
        fillPx(ctx, hx + 2, hy + 2, 16, 3, '#f2a08e');
        fillPx(ctx, hx + 14, hy - 4, 4, 4, '#f5efdc');
      } else {
        ctx.fillStyle = 'rgba(245, 239, 220, 0.25)';
        ctx.fillRect(hx, hy, 20, 10);
      }
    }
    /* 波次：右上角数字。 */
    T.Pixel.drawPixelText(ctx, 'WAVE', W - 96, 8, 2, '#9fc6cf', 'left');
    T.Pixel.drawPixelText(ctx, String(state.wave), W - 44, 6, 3, INK, 'left');
    /* 底部：载货数（左）与本波 quota（右）。 */
    T.Pixel.drawPixelText(ctx, 'CARGO ' + state.boat.cargo + '/' + R.MAX_CARGO, 14, H - 26, 2, GOLD, 'left');
    var quotaText = 'QUOTA ' + Math.min(state.delivered, state.quota) + '/' + state.quota;
    T.Pixel.drawPixelText(ctx, quotaText, W - 14, H - 26, 2, '#8fe3a0', 'right');
    /* 冲刺冷却条：船下方小横条。 */
    if (state.boat.dashCool > 0) {
      var cw = 36 * (1 - state.boat.dashCool / 1.2);
      fillPx(ctx, state.boat.x - 18, state.boat.y + 22, 36, 3, 'rgba(245,239,220,0.25)');
      fillPx(ctx, state.boat.x - 18, state.boat.y + 22, cw, 3, '#9fd8e8');
    }
    /* 波次横幅。 */
    if (state.bannerLife > 0) {
      ctx.globalAlpha = Math.min(1, state.bannerLife);
      T.Pixel.drawPixelText(ctx, state.banner, W / 2, 120, 4, '#8fe3a0', 'center');
      ctx.globalAlpha = 1;
    }
  }

  /* 半透明遮罩 + 居中大字，用于标题/暂停/结算页。 */
  function drawOverlay(ctx, title, lines, accent) {
    ctx.fillStyle = 'rgba(5, 15, 22, 0.72)';
    ctx.fillRect(0, 0, W, H);
    var y = 150;
    T.Pixel.drawPixelText(ctx, title, W / 2, y, 6, accent || INK, 'center');
    y += 66;
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      T.Pixel.drawPixelText(ctx, line.text, W / 2, y, line.scale || 2, line.color || INK, 'center');
      y += (line.scale || 2) * 11 + 8;
    }
  }

  /* 标题页。 */
  function drawTitle(ctx, state) {
    drawOverlay(ctx, 'TIDEHAUL', [
      { text: 'DUSK HARBOR CARGO RUN', scale: 2, color: GOLD },
      { text: '', scale: 2 },
      { text: 'HAUL GOLD CRATES BACK TO THE GREEN DOCK', scale: 2 },
      { text: 'WASD / ARROWS TO STEER - SPACE TO DASH', scale: 2 },
      { text: 'DASH THROUGH A LIVE GATE FOR +100 BONUS', scale: 2 },
      { text: 'DODGE THE RED MINES - 3 HULLS ONLY', scale: 2 },
      { text: '', scale: 2 },
      { text: 'PRESS ENTER TO SET SAIL', scale: 3, color: GREEN },
      { text: '', scale: 2 },
      { text: 'BEST ' + state.best, scale: 2, color: '#9fc6cf' }
    ]);
  }

  /* 暂停页。 */
  function drawPause(ctx) {
    drawOverlay(ctx, 'PAUSED', [
      { text: 'TAKE A BREATH, CAPTAIN', scale: 2, color: GOLD },
      { text: '', scale: 2 },
      { text: 'PRESS P OR CLICK TO RESUME', scale: 2 },
      { text: 'M TO MUTE', scale: 2 }
    ]);
  }

  /* 结算页：最终分数与本地最高分。 */
  function drawGameOver(ctx, state) {
    drawOverlay(ctx, 'GAME OVER', [
      { text: 'THE HARBOR KEEPS YOUR CARGO', scale: 2, color: GOLD },
      { text: '', scale: 2 },
      { text: 'FINAL SCORE', scale: 2, color: '#9fc6cf' },
      { text: String(state.score), scale: 5, color: INK },
      { text: '', scale: 2 },
      { text: 'BEST ' + state.best, scale: 3, color: GREEN },
      { text: 'WAVE ' + state.wave, scale: 2, color: '#9fc6cf' },
      { text: '', scale: 2 },
      { text: 'PRESS R OR ENTER TO SAIL AGAIN', scale: 2 }
    ]);
  }

  /* 主绘制入口：背景 -> 泊位 -> 潮闸 -> 货箱 -> 水雷 -> 船 -> 粒子 -> HUD -> 遮罩。 */
  function draw(ctx, state) {
    ctx.save();
    if (state.shake > 0) {
      var mag = state.shake * 14;
      ctx.translate(
        Math.round((Math.random() - 0.5) * mag),
        Math.round((Math.random() - 0.5) * mag)
      );
    }
    T.Pixel.drawHarborScene(ctx, W, H, state.time);
    drawDock(ctx, state);
    drawGate(ctx, state);
    for (var i = 0; i < state.crates.length; i++) {
      drawCrate(ctx, state.crates[i], state.time);
    }
    for (var m = 0; m < state.mines.length; m++) {
      drawMine(ctx, state.mines[m]);
    }
    drawBoat(ctx, state);
    drawParticles(ctx, state);
    ctx.restore();
    drawHUD(ctx, state);
    if (state.screen === 'title') drawTitle(ctx, state);
    else if (state.screen === 'pause') drawPause(ctx);
    else if (state.screen === 'over') drawGameOver(ctx, state);
  }

  T.Draw = {
    draw: draw,
    drawDock: drawDock,
    drawGate: drawGate,
    drawMine: drawMine,
    drawCrate: drawCrate,
    drawBoat: drawBoat,
    drawHUD: drawHUD
  };
})();
