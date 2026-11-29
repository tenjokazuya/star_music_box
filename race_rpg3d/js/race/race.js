/* レースシーン: VS演出 → カウントダウン → 走行 → ゴール → リザルト
 * スクリプトからは RR.Race.run('saki1') で呼び、{win, time, ...} を受け取る
 */
(function () {
  'use strict';
  var RR = window.RR, U = RR.U, F = RR.Font, In = RR.Input, C = RR.Course, D = RR.Data, UI = RR.UI;
  var Race = RR.Race = {};
  var COURSE_BGM = { urayama: 'race1', tsuzura: 'race1', hebinose: 'race2', kirigatani: 'race3', yasha: 'race_final', kyudo: 'race3' };

  Race.run = function (id, opt) {
    var cfg = typeof id === 'string' ? Object.assign({ id: id }, D.races[id]) : Object.assign({}, id);
    if (opt) Object.assign(cfg, opt);
    // 検証用: レースを省略して結果だけ反映
    if (RR.DEBUG && RR.Debug && RR.Debug.fakeRace) {
      var win = RR.Debug.fakeRace === 'win', S = RR.State.S;
      var money = win ? (cfg.stake || 0) + (cfg.prize || 0) : -Math.min(cfg.stake || 0, S.money);
      RR.State.addMoney(money);
      if (cfg.rival) { var rec = D.record(cfg.rival); if (win) rec.w++; else rec.l++; }
      S.stats.races++; if (win) S.stats.wins++;
      RR.Debug.log.push('  [レース] ' + cfg.id + ' → ' + (win ? 'かち' : 'まけ') + ' ' + money);
      return Promise.resolve({ win: win, time: 60000, money: money, wear: {} });
    }
    RR.Audio.sfx('swoosh');
    RR.Audio.stopBgm(0.4);
    var scene = Object.create(RaceScene);
    return RR.FX.cover('race', 26).then(function () {
      return RR.wait(2);
    }).then(function () {
      var p = RR.Scene.push(scene, cfg);
      RR.FX.uncover(20);
      return p;
    }).then(function (result) {
      if (RR.Field) RR.Field.restoreAudio();
      return RR.FX.fadeIn(16).then(function () { return result; });
    });
  };

  Race.debugStart = function () {
    var cfg = Object.assign({ id: 'debug' }, D.races[(/race=([a-z_0-9]+)/.exec(location.hash) || [])[1] || 'saki1']);
    var scene = Object.create(RaceScene);
    RR.Scene.set(scene, cfg);
  };

  var RaceScene = {
    opaque: true,
    enter: function (cfg) {
      var S = RR.State.S;
      this.cfg = cfg;
      this.course = C.build(cfg.course);
      var c = this.course;
      this.state = 'intro'; this.t = 0; this.time = 0;
      var st = RR.Settings.data;
      this.mt = !!st.mt;
      var assist = st.assist == null ? 2 : st.assist;
      var carData = D.currentCar();
      this.carData = carData;
      var spec = D.specOf(carData);
      var p0 = C.at(c, c.startS - 3);
      var rx = Math.cos(p0.psi), ry = Math.sin(p0.psi);
      var solo = !cfg.rival;
      var lane = solo ? 0 : -1.7;
      this.player = new RR.Phys.Car(spec, { x: p0.x + rx * lane, y: p0.y + ry * lane, psi: p0.psi, mt: this.mt, assist: [0, 0.6, 1][assist], tcs: [0.15, 0.55, 0.9][assist] });
      this.player.lightsOn = true; this.player.player = true;
      this.rival = null;
      if (!solo) {
        var rv = D.rivals[cfg.rival];
        this.rv = rv;
        var rspec = D.rivalSpec(rv);
        var rc = new RR.Phys.Car(rspec, { x: p0.x - rx * lane, y: p0.y - ry * lane, psi: p0.psi, tcs: 0.9, assist: 1 });
        rc.lightsOn = true;
        this.rival = { car: rc, ai: new RR.AI(rc, c, { skill: rv.skill * (cfg.skillMul || 1), line: rv.line, wobble: rv.wobble, aggr: rv.aggr }) };
      }
      // 発走位置の車を、コース上の位置（s, 横位置）に着地させる（カウントダウン中は物理が動かないため、ここで決めておく）
      var seat = function (car) { var loc = C.locate(c, car.x, car.y, null); car.idx = loc.i; car.s = loc.s; car.d = loc.d; };
      seat(this.player);
      if (this.rival) seat(this.rival.car);
      this.view = { x: this.player.x, y: this.player.y, ang: p0.psi, k: 4.3, amb: 0.2, cars: [] };
      this.parts = [];
      this.thrIn = 0; this.brkIn = 0; this.stIn = 0;
      this.finish = null;
      this.bgm = cfg.bgm || COURSE_BGM[cfg.course] || 'race1';
      this.eng = null; this.reng = null;
      this.best = S && S.best[cfg.course];
      this.msg = null;
      this.r3 = RR.Race3D.create(c, this);
      RR.Audio.ambient(c.fog ? 'fog' : 'pass');
    },
    exit: function () {
      if (this.eng) this.eng.stop();
      if (this.reng) this.reng.stop();
      this.eng = this.reng = null;
      if (this.r3) { this.r3.dispose(); this.r3 = null; }
    },

    update: function (dt) {
      this.t++;
      if (RR.UI.busy()) { this.quietEngines(); return; } // ポーズ中はアイドリングの音だけにする
      this.muted = false;
      var self = this;
      // デモは何か押すか一定時間で終了
      if (this.cfg.demo && !this.demoEnd && ((this.state !== 'intro' && In.anyPressed()) || (this.state === 'run' && this.time > 32) || this.state === 'goal')) {
        this.demoEnd = true;
        RR.FX.fadeOut(30).then(function () { RR.Scene.pop({ demo: true }); });
      }
      if (this.state === 'intro') {
        if (this.t === 1) RR.Audio.sfx('banner');
        if (this.t > 30 && (In.pressed('a') || this.t > (this.cfg.demo ? 120 : 200))) { this.state = 'count'; this.t = 0; RR.Audio.sfx('ok'); this.startEngines(); }
        return;
      }
      if (this.state === 'count') {
        this.readInput(dt);
        this.player.rpm = U.lerp(this.player.rpm, this.player.sp.idle + this.thrIn * 5200, 0.15);
        if (this.rival) this.rival.car.rpm = U.lerp(this.rival.car.rpm, 1500 + Math.sin(this.t * 0.3) * 800 + 1200, 0.1);
        if (this.t === 40 || this.t === 80 || this.t === 120) RR.Audio.sfx('beep');
        if (this.t === 160) {
          RR.Audio.sfx('go'); this.state = 'run'; this.t = 0; RR.Audio.bgm(this.bgm);
          if (this.rival) this.rival.ai.started = true;
          this.autoDrive = RR.DEBUG && RR.Debug && RR.Debug.autoDrive;
          if (this.cfg.demo || this.autoDrive) { this.autopilot = new RR.AI(this.player, this.course, { skill: 0.93 }); this.autopilot.started = true; }
        }
        this.sound();
        this.camera(dt);
        return;
      }
      if (this.state === 'result') {
        if (this.t > 40 && In.pressed('a')) { RR.Audio.sfx('ok'); this.state = 'done'; this.end(); }
        return;
      }
      if (this.state === 'done') return;
      if (this.state === 'run' && In.pressed('start')) {
        RR.Audio.sfx('open');
        RR.UI.choice(['つづける', 'リタイア'], { x: 84, y: 60, def: 0 }).then(function (i) {
          if (i === 1) { self.result(false, true); }
        });
        return;
      }
      // 走行
      if (this.state === 'run') this.time += dt;
      this.readInput(dt);
      var inp = { thr: this.thrIn, brk: this.brkIn, steer: this.stIn, up: this.mt && In.pressed('r'), down: this.mt && In.pressed('l') };
      if ((this.state === 'goal' || this.cfg.demo || this.autoDrive) && this.autopilot) inp = this.autopilot.control(1 / 120);
      var c = this.course;
      for (var sub = 0; sub < 2; sub++) {
        this.player.step(1 / 120, inp, c);
        inp.up = inp.down = false;
        this.handleEvents(this.player, true);
        if (this.rival) {
          var rc = this.rival.car;
          this.rubberBand();
          rc.step(1 / 120, this.rival.ai.control(1 / 120), c);
          this.handleEvents(rc, false);
          var hit = RR.Phys.collideCars(this.player, rc);
          if (hit && hit > 1.5 && !this.carHitT) { RR.Audio.sfx(hit > 5 ? 'crash' : 'scrape'); this.carHitT = 20; if (hit > 5) RR.FX.shake(2, 8); }
        }
        if (this.state === 'goal' && this.autopilot && this.player.u < 2) { this.player.u = U.approach(this.player.u, 0, 0.2); }
      }
      if (this.carHitT) this.carHitT--;
      this.effects(this.player); if (this.rival) this.effects(this.rival.car);
      this.updateParticles(dt);
      this.sound();
      this.camera(dt);
      this.checkFinish();
      if (this.state === 'goal' && this.t > 150) { this.state = 'result'; this.t = 0; this.stopEngines(); }
      if (this.msgT > 0) this.msgT--;
    },

    readInput: function (dt) {
      var a = In.held('a'), b = In.held('b');
      this.thrIn = U.approach(this.thrIn, a ? 1 : 0, a ? dt * 6 : dt * 12);
      this.brkIn = U.approach(this.brkIn, b ? 1 : 0, b ? dt * 9 : dt * 14);
      var st = (In.held('right') ? 1 : 0) - (In.held('left') ? 1 : 0);
      var rate = st !== 0 ? (U.sign(st) !== U.sign(this.stIn) && this.stIn !== 0 ? dt * 10 : dt * 5) : dt * 9;
      this.stIn = U.approach(this.stIn, st, rate);
    },
    rubberBand: function () {
      // ゴール後は ゆっくり 速度を落とす
      if (this.state !== 'run') { this.rival.ai.pace = Math.max(0.45, this.rival.ai.pace - 0.004); return; }
      var gap = this.rival.car.s - this.player.s; // 正=相手が前
      var p = 1;
      if (gap > 30) p = 1 - Math.min(0.05, (gap - 30) / 2000);
      else if (gap < -30) p = 1 + Math.min(0.03, (-gap - 30) / 3000);
      this.rival.ai.pace = p;
    },
    startEngines: function () {
      this.eng = RR.Audio.engine(1, 0);
      if (this.rival) this.reng = RR.Audio.engine(0.5, 0.3);
      RR.Audio.sfx('starter');
    },
    stopEngines: function () {
      if (this.eng) this.eng.stop();
      if (this.reng) this.reng.stop();
      this.eng = this.reng = null;
    },
    quietEngines: function () {
      if (this.muted) return;
      this.muted = true;
      if (this.eng) { this.eng.setVol(0.4); this.eng.update(this.player.sp.idle, 0, 0, 0, 0); }
      if (this.reng) { this.reng.setVol(0); this.reng.update(900, 0, 0, 0, 0); }
    },
    sound: function () {
      var p = this.player;
      if (this.eng) this.eng.setVol(1);
      if (this.eng) this.eng.update(p.rpm, p.thr, p.slipTotal * (p.u > 3 ? 1 : 0), p.speed(), p.boost * (p.sp.turbo > 0 ? 1 : 0));
      if (this.reng && this.rival) {
        var rc = this.rival.car;
        var d = U.dist(p.x, p.y, rc.x, rc.y);
        this.reng.setVol(U.clamp(1 - d / 70, 0, 1) * 0.55);
        this.reng.update(rc.rpm, rc.thr, rc.slipTotal * 0.6, rc.speed(), 0);
      }
    },
    handleEvents: function (car, isPlayer) {
      var self = this;
      car.events.forEach(function (e) {
        if (e === 'shift' && isPlayer) RR.Audio.sfx('shift');
        else if (e === 'overrev' && isPlayer) RR.Audio.sfx('error');
        else if (e === 'crash' || e === 'scrape') {
          if (isPlayer || U.dist(self.player.x, self.player.y, car.x, car.y) < 30) {
            RR.Audio.sfx(e);
            if (e === 'crash' && isPlayer && RR.Settings.data.shake !== false) RR.FX.shake(3, 10);
          }
          for (var i = 0; i < 6; i++) self.spawn('spark', car.x + (Math.random() - 0.5) * 3, car.y + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, 0.3, 0, 0);
        }
      });
    },
    effects: function (car) {
      var c = this.course;
      var fx = Math.sin(car.psi), fy = -Math.cos(car.psi), rx = Math.cos(car.psi), ry = Math.sin(car.psi);
      var sp = car.sp;
      var WP = [[sp.a, -sp.tw / 2], [sp.a, sp.tw / 2], [-(sp.L - sp.a), -sp.tw / 2], [-(sp.L - sp.a), sp.tw / 2]];
      for (var i = 0; i < 4; i++) {
        var wx = car.x + fx * WP[i][0] + rx * WP[i][1], wy = car.y + fy * WP[i][0] + ry * WP[i][1];
        if (car.slide[i] > 0.65 && car.speed() > 4) {
          if (i >= 2 && (RR.Game.frame + i) % 3 === 0) this.spawn('smoke', wx, wy, (Math.random() - 0.5) * 2 - fx * 2, (Math.random() - 0.5) * 2 - fy * 2, 0.9 + car.slide[i] * 0.5, 1, 5);
        }
        if (car.surf[i] >= 2 && car.speed() > 5 && RR.Game.frame % 4 === i) this.spawn('dust', wx, wy, -fx * 3, -fy * 3, 0.8, 1, 4);
      }
    },
    spawn: function (kind, x, y, vx, vy, life, r0, r1) {
      if (this.parts.length > 140) this.parts.shift();
      this.parts.push({ kind: kind, x: x, y: y, vx: vx, vy: vy, t: 0, life: life, r0: r0, r1: r1 });
    },
    updateParticles: function (dt) {
      this.parts = this.parts.filter(function (p) {
        p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96;
        return p.t < p.life;
      });
    },
    camera: function (dt) {
      var p = this.player, v = this.view;
      var beta = U.clamp(Math.atan2(p.v, Math.max(Math.abs(p.u), 3)), -0.7, 0.7);
      var target = p.psi + (p.speed() > 3 ? beta * 0.5 : 0);
      v.ang += U.wrapAngle(target - v.ang) * Math.min(1, dt * 4);
      var kt = U.lerp(4.3, 3.0, U.clamp(p.speed() / 38, 0, 1));
      v.k += (kt - v.k) * Math.min(1, dt * 1.5);
      v.x = p.x; v.y = p.y;
      // 夜明け（最終戦は進むほど空が白む）
      var c = this.course;
      var prog = U.clamp((p.s - c.startS) / (c.finishS - c.startS), 0, 1);
      if (c.def.dawn) {
        v.amb = U.lerp(0.2, 0.62, U.smooth(prog * 1.1 - 0.1));
        v.tint = [U.lerp(0.55, 1.1, prog), U.lerp(0.65, 0.85, prog), U.lerp(1.15, 0.95, prog)];
        v.tint = v.tint.map(function (x) { return Math.round(x * 10) / 10; });
      } else { v.amb = c.fog ? 0.24 : 0.2; v.tint = null; }
    },
    checkFinish: function () {
      if (this.state !== 'run') return;
      var c = this.course;
      var pf = this.player.s >= c.finishS;
      var rf = this.rival && this.rival.car.s >= c.finishS;
      if (pf || rf) {
        this.rivalTime = rf ? this.time : null;
        if (pf && !rf) this.result(true);
        else if (rf && !pf) this.result(false);
        else this.result(this.player.s >= this.rival.car.s);
        return;
      }
      if (!this.rival && this.cfg.target && this.time * 1000 > this.cfg.target + 20000) { this.msg = 'じかん ぎれ'; this.result(false); return; }
      if (this.rival && this.rival.car.s - this.player.s > 320) { this.msg = 'ひきはなされた...'; this.result(false); }
    },
    result: function (win, retire) {
      var cfg = this.cfg;
      if (!this.rival && cfg.target && !retire) win = win && this.time * 1000 <= cfg.target;
      this.win = !!win; this.retire = !!retire;
      this.state = retire ? 'result' : 'goal'; this.t = 0;
      this.finishTime = this.time;
      this.autopilot = new RR.AI(this.player, this.course, { skill: 0.5 });
      this.autopilot.started = true;
      this.autopilot.pace = 0.6;
      if (retire) this.stopEngines();
      RR.Audio.stopBgm(0.6);
      if (!retire) {
        RR.FX.flash(10, this.win ? '#fff8d0' : '#ff4040');
        RR.Audio.sfx(this.win ? 'trophy' : 'lose');
      }
      // 結果の確定（お金・耐久度・記録）
      var S = RR.State.S, cd = this.carData;
      var finished = !this.retire && this.player.s >= this.course.finishS;
      var res = { win: this.win, retire: this.retire, time: finished ? Math.round(this.finishTime * 1000) : null, money: 0, newBest: false, wear: {} };
      if (S) {
        var stake = cfg.stake || 0;
        if (this.win) res.money = stake + (cfg.prize || 0);
        else res.money = -Math.min(stake, S.money);
        RR.State.addMoney(res.money);
        if (!this.retire && this.win && (!S.best[cfg.course] || res.time < S.best[cfg.course])) { S.best[cfg.course] = res.time; res.newBest = true; }
        var w = this.player.wear;
        res.wear = D.applyWear(cd, w);
        cd.dirt = Math.min(100, (cd.dirt || 0) + 6 + Math.round(this.player.offT * 3) + this.player.hits);
        S.stats.races++;
        if (this.win) S.stats.wins++;
        if (cfg.rival) { var rec = D.record(cfg.rival); if (this.win) rec.w++; else rec.l++; }
      }
      this.res = res;
    },
    end: function () {
      var self = this;
      if (this.eng) this.eng.stop();
      if (this.reng) this.reng.stop();
      this.eng = this.reng = null;
      RR.FX.fadeOut(16).then(function () {
        RR.Audio.ambient(null);
        RR.Scene.pop(self.res);
      });
    },

    // ---------- 描画（3D + 高解像度オーバーレイ） ----------
    draw3d: function () {
      if (!this.r3) return;
      this.r3.update(this, 1 / 60);
      this.r3.render();
    },
    draw: function (g) {
      var sc = RR.UI.screen();
      if (this.state === 'intro') { this.drawIntro(g, sc); return; }
      if (this.state !== 'result' && this.state !== 'done') RR.RaceHUD.draw(g, this, sc);
      if (this.state === 'count') this.drawCount(g, sc);
      if (this.state === 'run' && this.t < 50) bigText(g, 'GO!', 120, 62, '#78f878', 3, this.t);
      if (this.state === 'goal') this.drawGoal(g);
      if (this.state === 'result' || this.state === 'done') this.drawResult(g);
    },
    drawIntro: function (g, sc) {
      var t = this.t, cfg = this.cfg, c = this.course;
      var W = sc.w, H = sc.h, x0 = sc.x, y0 = sc.y;
      g.fillStyle = 'rgba(0,0,12,0.42)'; g.fillRect(x0, y0, W, H);
      var s = U.easeOut(Math.min(1, t / 20));
      var S = RR.State.S, cd = this.carData;
      function band(x, y, w, h, c1, c2, rightSlant) {
        var gr = g.createLinearGradient(x, y, x + w, y);
        gr.addColorStop(0, c1); gr.addColorStop(1, c2);
        g.fillStyle = gr; g.beginPath();
        if (rightSlant) { g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w - 14, y + h); g.lineTo(x, y + h); }
        else { g.moveTo(x + 14, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h); g.lineTo(x, y + h); }
        g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(x, y, w, 1);
      }
      var by1 = y0 + H * 0.15, by2 = y0 + H * 0.56, bh = Math.max(50, H * 0.26);
      var ox1 = U.lerp(-W, 0, s), ox2 = U.lerp(W, 0, s);
      band(x0 + ox1 - 20, by1, W * 0.84, bh, 'rgba(128,24,28,0.94)', 'rgba(200,48,48,0.9)', true);
      var cv = RR.Sprites.carView(cd.model, cd.color, cd.dirt, 100, 52);
      RR.Sprites.blit(g, cv, x0 + ox1 + 6, by1 + bh / 2 - 26);
      F.draw(g, S ? S.name : 'YOU', x0 + ox1 + 112, by1 + 8, '#f8f8f8', { scale: 1.9, outline: 'rgba(60,0,0,0.9)' });
      F.draw(g, D.cars[cd.model].name + '  LV ' + D.rating(cd), x0 + ox1 + 112, by1 + 32, '#f8d8d0');
      if (this.rival) {
        var rv = this.rv;
        band(x0 + W * 0.16 + ox2 + 20, by2, W * 0.84, bh, 'rgba(36,52,200,0.9)', 'rgba(20,28,120,0.94)', false);
        var rcv = RR.Sprites.carView(rv.car.model, rv.car.color, 0, 100, 52);
        RR.Sprites.blit(g, rcv, x0 + W - 106 + ox2, by2 + bh / 2 - 26);
        F.draw(g, rv.name, x0 + W * 0.16 + 36 + ox2, by2 + 8, '#f8f8f8', { scale: 1.9, outline: 'rgba(0,0,60,0.9)' });
        F.draw(g, D.cars[rv.car.model].name + '  LV ' + D.rivalRating(cfg.rival), x0 + W * 0.16 + 36 + ox2, by2 + 32, '#d0d8f8');
      } else {
        band(x0 + W * 0.16 + ox2 + 20, by2, W * 0.84, bh, 'rgba(32,96,60,0.94)', 'rgba(20,60,40,0.94)', false);
        F.draw(g, 'タイムアタック', x0 + W * 0.16 + 36 + ox2, by2 + 8, '#f8f8f8', { scale: 1.9 });
        F.draw(g, 'もくひょう ' + U.time(cfg.target), x0 + W * 0.16 + 36 + ox2, by2 + 32, '#d0f8d8');
      }
      if (t > 16) {
        var pop = U.easeOutBack(Math.min(1, (t - 16) / 14));
        bigText(g, this.rival ? 'VS' : 'TA', x0 + W / 2, y0 + H * 0.5 + (1 - pop) * 8, '#f8e060', 3.6, 99);
      }
      // 下部: コース情報
      var gb = g.createLinearGradient(0, y0 + H - 24, 0, y0 + H);
      gb.addColorStop(0, 'rgba(0,0,0,0)'); gb.addColorStop(1, 'rgba(0,0,0,0.85)');
      g.fillStyle = gb; g.fillRect(x0, y0 + H - 26, W, 26);
      var info = c.def.name + '  ' + c.def.kind + ' ' + (Math.round((c.finishS - c.startS) / 100) / 10) + 'KM';
      F.draw(g, info, x0 + 8, y0 + H - 15, '#f8f8f8');
      var stake = cfg.stake ? 'かけきん ¥' + U.money(cfg.stake) : (cfg.prize ? 'しょうきん ¥' + U.money(cfg.prize) : '');
      F.draw(g, stake, x0 + W - 8, y0 + H - 15, '#f8e060', { align: 'right' });
      F.draw(g, cfg.title || '', x0 + W / 2, y0 + 6, '#f8f8f8', { align: 'center', scale: 1.2 });
      if (t > 40 && Math.sin(t * 0.2) > -0.3) F.draw(g, 'A: スタート', x0 + W / 2, y0 + H - 38, '#ffffff', { align: 'center', scale: 1.1 });
    },
    drawCount: function (g, sc) {
      var t = this.t;
      var n = t < 40 ? 0 : t < 80 ? 1 : t < 120 ? 2 : 3;
      var cx = 120, y = sc.y + 22;
      UI.win(g, cx - 40, y - 8, 80, 28, 'dark');
      for (var i = 0; i < 3; i++) {
        var on = n > i;
        var col = n >= 3 ? '#40f060' : on ? '#f83828' : '#401818';
        var x = cx - 24 + i * 24;
        g.fillStyle = '#0a0a10'; g.beginPath(); g.arc(x, y + 6, 8, 0, 7); g.fill();
        g.fillStyle = col; g.beginPath(); g.arc(x, y + 6, 6.5, 0, 7); g.fill();
        if (on || n >= 3) { g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.arc(x - 2, y + 4, 2, 0, 7); g.fill(); }
      }
      if (t >= 40) bigText(g, String(3 - Math.min(2, Math.floor((t - 40) / 40))), 120, 96, '#f8f8f8', 4, (t - 40) % 40);
      // 操作の説明は、車やHUDに重ならない上のほう（信号の下）に出す
      if (t < 40) F.draw(g, 'Aで エンジンを ふかせる', 120, sc.y + 66, '#d0d8f8', { align: 'center', scale: 1.1, outline: '#101018' });
      F.draw(g, 'A:アクセル  B:ブレーキ  ←→:ハンドル', 120, sc.y + 46, '#f8f8f8', { align: 'center', outline: '#101018' });
      F.draw(g, (this.mt ? 'L/R:シフト  ' : '') + 'START:ポーズ', 120, sc.y + 57, '#c0c8e8', { align: 'center', outline: '#101018' });
    },
    drawGoal: function (g) {
      var t = this.t;
      if (this.retire) return;
      bigText(g, this.win ? 'WIN!' : 'LOSE', 120, 56, this.win ? '#f8e060' : '#f86858', 4.2, t);
      F.draw(g, this.msg || (this.win ? 'ゴール!' : 'まけた...'), 120, 92, '#f8f8f8', { align: 'center', scale: 1.4, outline: '#101018' });
    },
    drawResult: function (g) {
      var r = this.res, cfg = this.cfg, c = this.course;
      var t = this.t;
      var s = U.easeOut(Math.min(1, t / 14));
      var y = Math.round(U.lerp(190, 24, s));
      UI.win(g, 24, y, 192, 114, r.win ? 'blue' : 'red');
      F.draw(g, r.retire ? 'リタイア' : r.win ? 'しょうり!' : 'はいぼく', 120, y + 6, r.win ? '#f8e060' : '#f8b0a0', { align: 'center', scale: 2 });
      var ly = y + 30;
      function line(label, val, col) { F.draw(g, label, 34, ly, '#c8d0f0'); F.draw(g, val, 206, ly, col || '#f8f8f8', { align: 'right' }); ly += 12; }
      line(c.def.name, '');
      line('タイム', r.time ? U.time(r.time) : '-');
      if (this.rival) line(this.rv.name + ' の タイム', this.rivalTime ? U.time(this.rivalTime * 1000) : '-');
      else if (cfg.target) line('もくひょう', U.time(cfg.target));
      line('ベスト', U.time(RR.State.S && RR.State.S.best[cfg.course]), r.newBest && Math.sin(t * 0.4) > 0 ? '#f8e060' : '#f8f8f8');
      if (r.money) line(r.money > 0 ? 'てにいれた おかね' : 'はらった おかね', (r.money > 0 ? '+¥' : '-¥') + U.money(Math.abs(r.money)), r.money > 0 ? '#f8e060' : '#f88878');
      var worst = null;
      for (var k in r.wear) if (!worst || r.wear[k] > r.wear[worst]) worst = k;
      if (worst && r.wear[worst] > 0.5) line(D.SLOT_NAMES[worst] + ' の たいきゅう', '-' + Math.round(r.wear[worst]) + '%', '#f8c078');
      if (t > 40 && Math.sin(t * 0.2) > -0.3) F.draw(g, '▼', 202, y + 100, '#f8e060');
    }
  };

  Race._scene = RaceScene;

  // 大きな文字（縁取り付き）。x は中央
  function bigText(g, text, x, y, col, scale, t) {
    var pop = t != null && t >= 0 && t < 8 ? 1 + (8 - t) * 0.08 : 1;
    var sc = scale * pop;
    F.draw(g, text, x, y - 4.2 * sc, col, { scale: sc, align: 'center', outline: '#101018', shadow: 'rgba(0,0,0,0.5)' });
  }
  Race.bigText = bigText;
})();
