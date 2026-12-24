export class RaceScene extends Phaser.Scene {
  constructor() {
    super('RaceScene');
  }

  create() {
    const { width, height } = this.scale;
    const data = this.cache.json.get('routesData');
    this.route = data.routes.find(r => r.id === window.GAME_STATE.routeId) || data.routes[0];
    this.timeOfDay = window.GAME_STATE.timeOfDay || 'morning';
    this.difficulty = window.GAME_STATE.difficulty || 'normal';
    this.isTwoPlayer = window.GAME_STATE.players === 2;

    this.segLength = 200;
    this.roadWidth = 2200;
    this.cameraHeight = 1050;
    this.cameraDepth = 0.84;
    this.drawDistance = 75;
    this.totalSegments = Math.round(this.route.distanceKm * 26);
    this.trackLength = this.totalSegments * this.segLength;

    this.elapsedTime = 0;
    this.buildRoad();
    this.buildTraffic();

    // プレイヤー配列（1Pのみ、または2P対戦）
    this.players = [this.createPlayerState(0)];
    if (this.isTwoPlayer) this.players.push(this.createPlayerState(1));

    // 画面描画レイヤー（1Pは全画面、2Pは上下2分割）
    this.viewports = this.players.map((p, idx) => {
      const vh = this.isTwoPlayer ? height / 2 : height;
      const vy = idx * vh;
      const skyKey = this.timeOfDay === 'evening' ? 'bg_sky_evening' : 'bg_sky_real';
      const sky = this.add.image(width / 2, vy + vh * 0.25, skyKey).setDisplaySize(width + 100, vh * 0.52).setDepth(0);
      const roadG = this.add.graphics().setDepth(5);
      const spriteLayer = this.add.container(0, 0).setDepth(10);
      const busKey = this.timeOfDay === 'evening' ? 'bus_rear_evening' : 'bus_rear';
      const bus = this.add.image(width / 2, vy + vh - (this.isTwoPlayer ? 42 : 76), busKey)
        .setScale(this.isTwoPlayer ? 0.44 : 0.68).setDepth(20);
      const labelLayer = this.add.container(0, 0).setDepth(25);

      // HUD
      const hudBg = this.add.rectangle(width / 2, vy + 22, width - 12, 38, 0x0d1b14, 0.82).setDepth(40);
      const hudTxt = this.add.text(16, vy + 12, '', { fontSize: this.isTwoPlayer ? '14px' : '17px', color: '#ffffff', fontStyle: 'bold' }).setDepth(41);
      const alertTxt = this.add.text(width / 2, vy + (this.isTwoPlayer ? 62 : 120), '', {
        fontSize: this.isTwoPlayer ? '16px' : '22px', color: '#ffffff', fontStyle: 'bold',
        backgroundColor: '#d32f2f', padding: { x: 12, y: 4 }
      }).setOrigin(0.5).setDepth(44).setVisible(false);

      // 特徴オブジェクト（飛行機 or 電車）
      let featureObj = null;
      if (this.route.feature === 'plane') {
        featureObj = this.add.image(-100, vy + 55, 'plane_real').setScale(this.isTwoPlayer ? 0.5 : 0.75).setDepth(2);
      } else if (this.route.feature === 'train') {
        featureObj = this.add.image(-150, vy + vh * 0.46, 'train_real').setScale(this.isTwoPlayer ? 0.55 : 0.85).setDepth(3);
      }

      return { vy, vh, sky, roadG, spriteLayer, bus, labelLayer, hudBg, hudTxt, alertTxt, featureObj };
    });

    if (this.isTwoPlayer) {
      this.add.rectangle(width / 2, height / 2, width, 4, 0xffffff).setDepth(50);
    }

    // ミニマップ（右上）
    this.minimapG = this.add.graphics().setDepth(46);

    // 雨天エフェクト（むずかしい）
    this.rainG = this.add.graphics().setDepth(38);

    // キーボード入力
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('W,A,S,D,SPACE,ENTER');
    this.touchState = { left: false, right: false, accel: false, brake: false, boost: false };
    if (!this.isTwoPlayer) this.createTouchControls();
  }

  createPlayerState(idx) {
    const totalStudents = this.route.stops.reduce((sum, s) => sum + (s.students || 0), 0);
    return {
      idx,
      position: 0,
      playerX: -0.35,
      speed: 0,
      brakeHoldTime: 0,
      score: 0,
      safetyScore: 100,
      passengers: 0,
      totalStudents,
      boostGauge: 0,
      boostActive: 0,
      isBoarding: false,
      boardingTimer: 0,
      alertTimer: 0,
      finished: false,
      finishTime: 0,
      boardedStops: new Set(),
      collectedItems: new Set(),
      violatedSignals: new Set()
    };
  }

  buildRoad() {
    this.segments = [];
    this.busStops = [];
    this.signals = [];
    this.items = [];

    for (let i = 0; i < this.totalSegments; i++) {
      let curve = 0;
      let hill = 0;
      if (this.route.id === 'narita') {
        if (i > 40 && i < 110) curve = 1.4;
        else if (i > 140 && i < 200) curve = -1.6;
        else if (i > 300 && i < 380) curve = 1.1;
      } else if (this.route.id === 'sawara') {
        if (i % 160 > 40 && i % 160 < 100) curve = 1.2;
        if (i > this.totalSegments * 0.65) hill = Math.sin(i / 20) * 45;
      } else if (this.route.id === 'yokaichiba') {
        if (i > 200 && i < 260) curve = 0.8;
      } else if (this.route.id === 'togane') {
        curve = Math.sin(i / 35) * 1.8;
        hill = Math.sin(i / 18) * 55;
      }

      const props = [];
      if (i % 7 === 0) {
        props.push({ key: 'tree_real', side: -1.45, scaleMult: 1.25 });
        props.push({ key: 'tree_real', side: 1.45, scaleMult: 1.25 });
      }
      if (i % 19 === 5) {
        props.push({ key: 'bldg_house', side: i % 2 === 0 ? -2.0 : 2.0, scaleMult: 1.7 });
      }

      this.segments.push({ index: i, curve, y: hill, isStopZone: false, stopIndex: -1, hasCrosswalk: false, signalIndex: -1, props });
    }

    const activeStops = this.route.stops.filter(s => s.students > 0);
    activeStops.forEach((st, idx) => {
      const segIdx = Math.floor((st.km / this.route.distanceKm) * (this.totalSegments - 50)) + 20;
      this.busStops.push({ name: st.name, segIdx, studentsCount: st.students });
      for (let k = -3; k <= 3; k++) {
        if (this.segments[segIdx + k]) {
          this.segments[segIdx + k].isStopZone = true;
          this.segments[segIdx + k].stopIndex = idx;
        }
      }
    });

    const sigCount = this.difficulty === 'easy' ? 2 : (this.difficulty === 'hard' ? 6 : 4);
    for (let s = 1; s <= sigCount; s++) {
      const segIdx = Math.floor((this.totalSegments / (sigCount + 1)) * s);
      this.signals.push({ segIdx, state: s % 2 === 0 ? 'green' : 'red', timer: s * 2.2 });
      if (this.segments[segIdx]) {
        this.segments[segIdx].hasCrosswalk = true;
        this.segments[segIdx].signalIndex = s - 1;
      }
    }

    const itemNames = this.route.localItems || ['多古米おにぎり'];
    for (let m = 1; m <= 4; m++) {
      const segIdx = Math.floor((this.totalSegments / 5) * m);
      this.items.push({ segIdx, x: m % 2 === 0 ? -0.42 : -0.15, name: itemNames[m % itemNames.length] });
    }
  }

  buildTraffic() {
    this.cars = [];
    const count = this.difficulty === 'easy' ? 8 : (this.difficulty === 'hard' ? 20 : 13);
    const types = ['car_white', 'car_blue', 'car_sports'];
    for (let i = 0; i < count; i++) {
      const isOncoming = i % 3 === 0;
      this.cars.push({
        z: (35 + i * Math.floor(this.totalSegments / count)) * this.segLength,
        x: isOncoming ? 0.45 : -0.45,
        speed: isOncoming ? -42 : (30 + (i % 3) * 10),
        spriteKey: types[i % types.length],
        isOncoming
      });
    }
  }

  createTouchControls() {
    const { width, height } = this.scale;
    const makeBtn = (x, y, w, h, label, key, color) => {
      const btn = this.add.rectangle(x, y, w, h, color, 0.72).setStrokeStyle(3, 0xffffff).setInteractive().setDepth(48);
      this.add.text(x, y, label, { fontSize: '18px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5).setDepth(49);
      btn.on('pointerdown', () => { this.touchState[key] = true; });
      btn.on('pointerup', () => { this.touchState[key] = false; });
      btn.on('pointerout', () => { this.touchState[key] = false; });
    };
    makeBtn(64, height - 50, 82, 62, '◀', 'left', 0x333333);
    makeBtn(158, height - 50, 82, 62, '▶', 'right', 0x333333);
    makeBtn(width - 246, height - 50, 74, 54, 'BOOST', 'boost', 0xF7941D);
    makeBtn(width - 156, height - 50, 86, 62, 'ブレーキ', 'brake', 0xe53935);
    makeBtn(width - 62, height - 50, 86, 62, 'アクセル', 'accel', 0x008C44);
  }

  showPlayerAlert(p, vp, msg, colorHex = '#d32f2f', sec = 1.8) {
    vp.alertTxt.setText(msg).setBackgroundColor(colorHex).setVisible(true);
    p.alertTimer = sec;
  }

  update(time, delta) {
    const dt = Math.min(0.05, delta / 1000);
    this.elapsedTime += dt;

    this.signals.forEach(sig => {
      sig.timer += dt;
      const cycle = sig.timer % 12;
      sig.state = cycle < 6 ? 'green' : (cycle < 7.5 ? 'yellow' : 'red');
    });

    this.cars.forEach(car => {
      car.z += car.speed * 18 * dt;
      if (car.z > this.trackLength) car.z = 20 * this.segLength;
      if (car.z < 0) car.z = this.trackLength - 20 * this.segLength;
    });

    this.players.forEach((p, idx) => {
      const vp = this.viewports[idx];
      if (vp.featureObj) {
        vp.featureObj.x += (this.route.feature === 'plane' ? 50 : 95) * dt;
        if (vp.featureObj.x > 1120) vp.featureObj.x = -160;
      }

      if (p.alertTimer > 0) {
        p.alertTimer -= dt;
        if (p.alertTimer <= 0) vp.alertTxt.setVisible(false);
      }

      if (!p.finished) {
        this.updatePlayer(p, vp, dt);
      }
      this.renderViewport(p, vp);
    });

    this.drawMinimap();
    this.drawRain();

    if (this.players.every(p => p.finished)) {
      const p1 = this.players[0];
      const p2 = this.players[1];
      window.GAME_STATE.lastResult = {
        routeName: this.route.name,
        timeSec: p1.finishTime.toFixed(1),
        passengers: p1.passengers,
        totalStudents: p1.totalStudents,
        safetyScore: Math.max(0, Math.round(p1.safetyScore)),
        score: p1.score,
        isTwoPlayer: this.isTwoPlayer,
        p2TimeSec: p2 ? p2.finishTime.toFixed(1) : null,
        p2Score: p2 ? p2.score : null
      };
      this.scene.start('ArrivalScene');
    }
  }

  updatePlayer(p, vp, dt) {
    if (p.isBoarding) {
      p.speed = 0;
      p.boardingTimer -= dt;
      vp.bus.setTexture('bus_rear_brake');
      if (p.boardingTimer <= 0) p.isBoarding = false;
      return;
    }

    let accel, brake, left, right, boostKey;
    if (!this.isTwoPlayer) {
      accel = this.cursors.up.isDown || this.keys.W.isDown || this.touchState.accel;
      brake = this.cursors.down.isDown || this.keys.S.isDown || this.touchState.brake;
      left = this.cursors.left.isDown || this.keys.A.isDown || this.touchState.left;
      right = this.cursors.right.isDown || this.keys.D.isDown || this.touchState.right;
      boostKey = this.keys.SPACE.isDown || this.touchState.boost;
    } else if (p.idx === 0) {
      accel = this.keys.W.isDown; brake = this.keys.S.isDown;
      left = this.keys.A.isDown; right = this.keys.D.isDown;
      boostKey = this.keys.SPACE.isDown;
    } else {
      accel = this.cursors.up.isDown; brake = this.cursors.down.isDown;
      left = this.cursors.left.isDown; right = this.cursors.right.isDown;
      boostKey = this.keys.ENTER.isDown;
    }

    if (boostKey && p.boostGauge >= 100 && p.boostActive <= 0) {
      p.boostActive = 3.0;
      p.boostGauge = 0;
      this.showPlayerAlert(p, vp, '🔥 安全運転ブースト発動！', '#F7941D', 1.6);
    }
    if (p.boostActive > 0) p.boostActive -= dt;

    const topSpeed = p.boostActive > 0 ? 115 : 95;
    const brakePower = this.difficulty === 'hard' ? 52 : 75; // 雨天は制動距離が伸びる
    if (brake) {
      vp.bus.setTexture('bus_rear_brake');
      if (p.speed > 1) {
        p.speed = Math.max(0, p.speed - brakePower * dt);
        p.brakeHoldTime = 0;
      } else {
        p.speed = 0;
        p.brakeHoldTime += dt;
        if (p.brakeHoldTime > 0.5) p.speed = -18;
      }
    } else {
      vp.bus.setTexture(this.timeOfDay === 'evening' ? 'bus_rear_evening' : 'bus_rear');
      p.brakeHoldTime = 0;
      if (accel) p.speed = Math.min(topSpeed, p.speed + (p.boostActive > 0 ? 60 : 36) * dt);
      else if (p.speed > 0) p.speed = Math.max(0, p.speed - 14 * dt);
      else if (p.speed < 0) p.speed = Math.min(0, p.speed + 30 * dt);
    }

    const segIdx = Math.floor(p.position / this.segLength);
    const seg = this.segments[Math.min(this.totalSegments - 1, Math.max(0, segIdx))];
    const slip = this.difficulty === 'hard' ? 1.35 : 1.0;
    const steer = 1.3 * (Math.abs(p.speed) / 60);
    if (left) p.playerX -= Math.max(0.4, steer) * dt;
    if (right) p.playerX += Math.max(0.4, steer) * dt;
    p.playerX -= (seg.curve * 0.0022 * slip * p.speed) * dt;
    p.playerX = Phaser.Math.Clamp(p.playerX, -1.05, 1.05);

    if (Math.abs(p.playerX) > 0.88 && p.speed > 25) p.speed -= 35 * dt;
    if (p.speed > 15 && p.speed <= 65 && p.playerX < 0.05) p.boostGauge = Math.min(100, p.boostGauge + 8 * dt);

    p.position = Math.max(0, p.position + p.speed * 18 * dt);

    // 速度超過
    if (p.speed > 75 && p.boostActive <= 0) {
      p.safetyScore = Math.max(0, p.safetyScore - 8 * dt);
      if (p.alertTimer <= 0) {
        p.safetyScore = Math.max(0, p.safetyScore - 10);
        this.showPlayerAlert(p, vp, '🚨 速度超過！ (-10点)', '#d32f2f', 1.8);
      }
    }

    // 信号無視
    this.signals.forEach((sig, sIdx) => {
      if (!p.violatedSignals.has(sIdx) && segIdx >= sig.segIdx && segIdx <= sig.segIdx + 2 && sig.state === 'red' && p.speed > 5) {
        p.violatedSignals.add(sIdx);
        p.safetyScore = Math.max(0, p.safetyScore - 20);
        this.showPlayerAlert(p, vp, '🚨 赤信号無視！ (-20点)', '#c62828', 2.0);
      }
    });

    // バス停停車
    this.busStops.forEach((st, stIdx) => {
      if (!p.boardedStops.has(stIdx) && Math.abs(st.segIdx - segIdx) <= 3 && p.playerX <= 0.08 && Math.abs(p.speed) < 2) {
        p.boardedStops.add(stIdx);
        p.isBoarding = true;
        p.boardingTimer = 1.4;
        p.passengers += st.studentsCount;
        p.score += st.studentsCount * 300;
        this.showPlayerAlert(p, vp, `✨ ${st.name} 乗車完了！ (+${st.studentsCount * 300}点)`, '#008C44', 1.8);
      }
    });

    // ご当地アイテム
    this.items.forEach((item, iIdx) => {
      if (!p.collectedItems.has(iIdx) && Math.abs(item.segIdx - segIdx) <= 2 && Math.abs(p.playerX - item.x) < 0.35) {
        p.collectedItems.add(iIdx);
        p.score += 800;
        p.boostGauge = Math.min(100, p.boostGauge + 40);
        this.showPlayerAlert(p, vp, `🎁 ${item.name} ゲット！ +800点`, '#F7941D', 1.6);
      }
    });

    // 車両衝突
    this.cars.forEach(car => {
      if (Math.abs(car.z - p.position) < 220 && Math.abs(car.x - p.playerX) < 0.34) {
        p.speed = car.isOncoming ? 0 : Math.max(0, p.speed * 0.4);
        p.safetyScore = Math.max(0, p.safetyScore - (car.isOncoming ? 25 : 10));
        this.showPlayerAlert(p, vp, car.isOncoming ? '💥 正面衝突！ (-25点)' : '💥 接触！ (-10点)', '#b71c1c', 1.8);
        car.z += car.isOncoming ? -450 : 350;
      }
    });

    if (p.position >= this.trackLength - this.segLength * 5) {
      p.finished = true;
      p.finishTime = this.elapsedTime;
      if (p.passengers >= p.totalStudents && p.totalStudents > 0) p.score += 1000;
      this.showPlayerAlert(p, vp, '🎉 ゴール！', '#008C44', 3.0);
    }
  }

  renderViewport(p, vp) {
    const { width } = this.scale;
    const { vy, vh, roadG, spriteLayer, labelLayer } = vp;
    const horizonY = vy + vh * 0.48;
    roadG.clear();
    spriteLayer.removeAll(true);
    labelLayer.removeAll(true);

    const groundBase = this.timeOfDay === 'evening' ? 0x384d34 : 0x4c7c48;
    roadG.fillStyle(groundBase, 1);
    roadG.fillRect(0, horizonY, width, vh * 0.52);

    const baseIdx = Math.floor(p.position / this.segLength);
    const basePercent = (p.position % this.segLength) / this.segLength;
    let x = 0;
    let dx = -(this.segments[baseIdx]?.curve || 0) * basePercent;
    let maxY = vy + vh;
    const projected = [];

    for (let n = 0; n < this.drawDistance; n++) {
      const idx = baseIdx + n;
      if (idx >= this.totalSegments) break;
      const seg = this.segments[idx];
      const z1 = (n - basePercent) * this.segLength;
      const z2 = (n + 1 - basePercent) * this.segLength;
      if (z1 <= 10) { x += dx; dx += seg.curve; continue; }

      const scale1 = this.cameraDepth / (z1 / 1000);
      const scale2 = this.cameraDepth / (z2 / 1000);
      const yScale = this.isTwoPlayer ? 0.13 : 0.25;

      const x1 = width / 2 + scale1 * (-p.playerX * this.roadWidth - x) * 0.25;
      const x2 = width / 2 + scale2 * (-p.playerX * this.roadWidth - (x + dx)) * 0.25;
      const y1 = horizonY + scale1 * (this.cameraHeight - seg.y) * yScale;
      const y2 = horizonY + scale2 * (this.cameraHeight - (this.segments[idx + 1]?.y || seg.y)) * yScale;
      const w1 = scale1 * this.roadWidth * 0.25;
      const w2 = scale2 * this.roadWidth * 0.25;

      x += dx; dx += seg.curve;
      if (y1 <= y2 || y2 >= maxY) continue;
      maxY = y2;

      const y1Pad = Math.min(vy + vh, y1 + 1.5);
      const isLight = Math.floor(idx / 3) % 2 === 0;
      const gCol = this.timeOfDay === 'evening' ? (isLight ? 0x455a3e : 0x3b4d35) : (isLight ? 0x558b4e : 0x4b7d44);
      roadG.fillStyle(gCol, 1);
      roadG.fillRect(0, y2, width, y1Pad - y2);

      let rCol = isLight ? 0x44494e : 0x3c4146;
      if (seg.isStopZone) rCol = Math.floor(this.elapsedTime * 5) % 2 === 0 ? 0x00b248 : 0x007a33;
      roadG.fillStyle(rCol, 1);
      this.drawPoly(roadG, x1 - w1, y1Pad, x1 + w1, y1Pad, x2 + w2, y2, x2 - w2, y2);

      if (isLight) {
        roadG.fillStyle(0xffca28, 1);
        this.drawPoly(roadG, x1 - w1 * 0.025, y1Pad, x1 + w1 * 0.025, y1Pad, x2 + w2 * 0.025, y2, x2 - w2 * 0.025, y2);
      }
      if (seg.hasCrosswalk) {
        roadG.fillStyle(0xffffff, 0.9);
        for (let s = -0.8; s <= 0.7; s += 0.3) {
          this.drawPoly(roadG, x1 + w1 * s, y1Pad, x1 + w1 * (s + 0.16), y1Pad, x2 + w2 * (s + 0.16), y2, x2 + w2 * s, y2);
        }
      }
      projected.push({ idx, seg, x1, y1, w1, scale1 });
    }

    const mult = this.isTwoPlayer ? 0.55 : 0.9;
    for (let i = projected.length - 1; i >= 0; i--) {
      const pr = projected[i];
      const sc = Phaser.Math.Clamp(pr.scale1 * mult, 0.06, 2.2);

      pr.seg.props.forEach(o => {
        const img = this.add.image(pr.x1 + pr.w1 * o.side, pr.y1, o.key).setOrigin(0.5, 1).setScale(sc * o.scaleMult);
        spriteLayer.add(img);
      });

      if (pr.seg.isStopZone && pr.seg.stopIndex >= 0) {
        const st = this.busStops[pr.seg.stopIndex];
        if (st.segIdx === pr.idx) {
          const sx = pr.x1 - pr.w1 * 1.12;
          spriteLayer.add(this.add.image(sx, pr.y1, 'bus_stop').setOrigin(0.5, 1).setScale(sc * 0.85));
          if (!p.boardedStops.has(pr.seg.stopIndex)) {
            for (let k = 0; k < st.studentsCount; k++) {
              spriteLayer.add(this.add.image(sx - (k + 1) * 28 * sc, pr.y1, k % 2 === 0 ? 'student_navy' : 'student_gray').setOrigin(0.5, 1).setScale(sc * 0.72));
            }
            if (sc > 0.25) {
              const lbl = this.add.text(Phaser.Math.Clamp(pr.x1 - pr.w1 * 0.4, 120, width - 120), Math.max(vy + 50, pr.y1 - 95 * sc), `▼ ${st.name}（ここで止まる！）`, {
                fontSize: '14px', color: '#ffffff', fontStyle: 'bold', backgroundColor: '#008C44', padding: { x: 6, y: 3 }
              }).setOrigin(0.5);
              labelLayer.add(lbl);
            }
          }
        }
      }

      if (pr.seg.signalIndex >= 0) {
        const sig = this.signals[pr.seg.signalIndex];
        const col = sig.state === 'green' ? 0x00e676 : (sig.state === 'yellow' ? 0xffeb3b : 0xff1744);
        spriteLayer.add([
          this.add.rectangle(pr.x1 + pr.w1 * 1.12, pr.y1 - 80 * sc, 8 * sc, 160 * sc, 0x37474f),
          this.add.circle(pr.x1 + pr.w1 * 0.8, pr.y1 - 145 * sc, 11 * sc, col)
        ]);
      }

      this.items.forEach((item, iIdx) => {
        if (!p.collectedItems.has(iIdx) && item.segIdx === pr.idx) {
          const ix = pr.x1 + pr.w1 * item.x;
          spriteLayer.add(this.add.image(ix, pr.y1 - 20 * sc, 'local_item').setScale(sc * 0.7));
          if (sc > 0.25) {
            labelLayer.add(this.add.text(Phaser.Math.Clamp(ix, 80, width - 80), pr.y1 - 56 * sc, `★${item.name}`, {
              fontSize: '13px', color: '#222222', fontStyle: 'bold', backgroundColor: '#FFFCD5', padding: { x: 5, y: 2 }
            }).setOrigin(0.5));
          }
        }
      });

      this.cars.forEach(car => {
        if (Math.floor(car.z / this.segLength) === pr.idx) {
          spriteLayer.add(this.add.image(pr.x1 + pr.w1 * car.x, pr.y1, car.spriteKey).setOrigin(0.5, 1).setScale(sc * 0.85));
        }
      });
    }

    const progress = Math.min(1, p.position / this.trackLength);
    const remainKm = Math.max(0, this.route.distanceKm * (1 - progress)).toFixed(1);
    const tag = this.isTwoPlayer ? `[${p.idx + 1}P] ` : '';
    vp.hudTxt.setText(`${tag}速度: ${Math.round(p.speed)}km/h ｜ 残り: ${remainKm}km ｜ 乗車: ${p.passengers}/${p.totalStudents}人 ｜ BOOST: ${Math.round(p.boostGauge)}%`);
  }

  drawMinimap() {
    const g = this.minimapG;
    g.clear();
    const mx = 835, my = 58, mw = 110, mh = 110;
    g.fillStyle(0x000000, 0.55);
    g.fillRoundedRect(mx, my, mw, mh, 10);
    g.lineStyle(2, 0xffffff, 0.7);
    g.strokeRoundedRect(mx, my, mw, mh, 10);

    const pts = this.route.mapPoints || [[0.15, 0.8], [0.85, 0.2]];
    const routeCol = parseInt(this.route.color.replace('#', ''), 16);
    g.lineStyle(4, routeCol, 1);
    g.beginPath();
    pts.forEach((pt, idx) => {
      const px = mx + 12 + pt[0] * (mw - 24);
      const py = my + 12 + pt[1] * (mh - 24);
      if (idx === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    });
    g.strokePath();

    // 各プレイヤーの現在地ドット
    this.players.forEach((p, idx) => {
      const prog = Math.min(0.999, p.position / this.trackLength);
      const segF = prog * (pts.length - 1);
      const i0 = Math.floor(segF);
      const i1 = Math.min(pts.length - 1, i0 + 1);
      const t = segF - i0;
      const px = mx + 12 + (pts[i0][0] + (pts[i1][0] - pts[i0][0]) * t) * (mw - 24);
      const py = my + 12 + (pts[i0][1] + (pts[i1][1] - pts[i0][1]) * t) * (mh - 24);
      g.fillStyle(idx === 0 ? 0xffeb3b : 0x00e5ff, 1);
      g.fillCircle(px, py, 5);
    });
  }

  drawRain() {
    const g = this.rainG;
    g.clear();
    if (this.difficulty !== 'hard') return;
    g.lineStyle(1.5, 0xcceeff, 0.45);
    for (let i = 0; i < 45; i++) {
      const rx = (Math.random() * 960);
      const ry = (Math.random() * 540);
      g.lineBetween(rx, ry, rx - 8, ry + 22);
    }
  }

  drawPoly(g, x1, y1, x2, y2, x3, y3, x4, y4) {
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineTo(x3, y3); g.lineTo(x4, y4); g.closePath(); g.fillPath();
  }
}
