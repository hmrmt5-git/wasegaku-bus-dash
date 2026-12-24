export class RaceScene extends Phaser.Scene {
  constructor() {
    super('RaceScene');
  }

  create() {
    const { width, height } = this.scale;
    const data = this.cache.json.get('routesData');
    this.route = data.routes.find(r => r.id === window.GAME_STATE.routeId) || data.routes[0];

    // 疑似3D道路パラメータ（実物比率に最適化）
    this.segLength = 200;
    this.roadWidth = 2200;
    this.cameraHeight = 1050;
    this.cameraDepth = 0.84;
    this.drawDistance = 85;
    this.totalSegments = 700;
    this.trackLength = this.totalSegments * this.segLength;

    // プレイヤー状態
    this.position = 0;
    this.playerX = -0.35; // 日本の左側通行
    this.speed = 0;
    this.maxSpeed = 95;
    this.speedLimit = 60;
    this.brakeHoldTime = 0;
    this.elapsedTime = 0;
    this.score = 0;
    this.safetyScore = 100;
    this.passengers = 0;
    this.totalStudents = this.route.stops.reduce((sum, s) => sum + (s.students || 0), 0);
    this.boostGauge = 0;
    this.boostActive = 0;
    this.isBoarding = false;
    this.boardingTimer = 0;
    this.policeWarningTimer = 0;
    this.announceTimer = 0;

    this.buildRoad();
    this.buildTraffic();

    // 1. 空・遠景パノラマ背景（実写風画像）
    this.skyBg = this.add.image(width / 2, 145, 'bg_sky').setDisplaySize(width + 120, 290).setDepth(0);

    // 飛行機（成田空港エリア上空を飛ぶ）
    this.plane = this.add.image(-120, 95, 'plane_real').setScale(0.75).setDepth(2);

    // 2. 道路＆地面レイヤー
    this.roadGraphics = this.add.graphics().setDepth(5);
    this.spriteLayer = this.add.container(0, 0).setDepth(10);

    // 3. 自車（バス：実物比率に合わせてサイズを適正化）
    this.bus = this.add.image(width / 2, height - 74, 'bus_rear').setScale(0.68).setDepth(20);

    // 4. ラベル・吹き出しは必ずバスの手前（前面レイヤー）に表示！
    this.labelLayer = this.add.container(0, 0).setDepth(32);

    this.createHUD();
    this.createGuideCard();
    this.createAlertAndSubtitle();

    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('W,A,S,D,SPACE');
    this.touchState = { left: false, right: false, accel: false, brake: false, boost: false };
    this.createTouchControls();

    this.showSubtitle('実況：「成田湯川駅を出発！市街地を抜けて多古本校を目指しましょう！」', 3.5);
  }

  buildRoad() {
    this.segments = [];
    this.busStops = [];
    this.signals = [];
    this.items = [];

    for (let i = 0; i < this.totalSegments; i++) {
      let curve = 0;
      let hill = 0;
      if (i > 45 && i < 110) curve = 1.5;
      else if (i > 135 && i < 195) curve = -1.7;
      else if (i > 260 && i < 340) { curve = 1.1; hill = Math.sin((i - 260) / 25) * 40; }
      else if (i > 450 && i < 530) curve = -1.3;
      else if (i > 560 && i < 630) hill = Math.sin((i - 560) / 22) * 55;

      // 沿道のリアルな建物・電柱・街路樹を区間ごとに配置
      const props = [];
      if (i % 8 === 0) {
        props.push({ key: 'pole_real', side: -1.25, scaleMult: 1.5 });
      }
      if (i < 240) {
        // 市街地エリア（成田湯川〜成田駅西口）：駅舎・商業施設・コンビニ・住宅
        if (i === 18) props.push({ key: 'bldg_station', side: -2.1, scaleMult: 2.2, label: '成田湯川駅' });
        else if (i % 14 === 4) props.push({ key: 'bldg_conv', side: 2.0, scaleMult: 1.7 });
        else if (i % 18 === 9) props.push({ key: 'bldg_house', side: -2.0, scaleMult: 1.8 });
        else if (i % 22 === 12) props.push({ key: 'bldg_mall', side: 2.25, scaleMult: 2.3 });
        else if (i % 7 === 0) props.push({ key: 'tree_real', side: 1.45, scaleMult: 1.25 });
      } else if (i < 480) {
        // バイパス＆富里エリア：大型商業施設・並木道・住宅
        if (i === 310) props.push({ key: 'bldg_mall', side: 2.2, scaleMult: 2.4, label: '大型ショッピングモール' });
        else if (i % 16 === 0) props.push({ key: 'bldg_conv', side: -2.0, scaleMult: 1.7 });
        else if (i % 6 === 0) {
          props.push({ key: 'tree_real', side: -1.48, scaleMult: 1.35 });
          props.push({ key: 'tree_real', side: 1.48, scaleMult: 1.35 });
        }
      } else {
        // 多古エリア：田園と森・民家
        if (i % 15 === 5) props.push({ key: 'bldg_house', side: 2.1, scaleMult: 1.8 });
        if (i % 5 === 0) {
          props.push({ key: 'tree_real', side: -1.55, scaleMult: 1.4 });
          props.push({ key: 'tree_real', side: 1.55, scaleMult: 1.4 });
        }
      }

      this.segments.push({
        index: i,
        curve,
        y: hill,
        isStopZone: false,
        stopIndex: -1,
        hasCrosswalk: false,
        signalIndex: -1,
        props
      });
    }

    const activeStops = this.route.stops.filter(s => s.students > 0);
    activeStops.forEach((st, idx) => {
      const segIdx = Math.floor((st.km / this.route.distanceKm) * (this.totalSegments - 60)) + 20;
      this.busStops.push({
        name: st.name,
        segIdx,
        studentsCount: st.students,
        boarded: false
      });
      // 駅前のバス停には駅舎を配置
      if (st.name.includes('駅') && this.segments[segIdx]) {
        this.segments[segIdx].props.push({ key: 'bldg_station', side: -2.2, scaleMult: 2.2, label: st.name });
      }
      for (let k = -3; k <= 3; k++) {
        if (this.segments[segIdx + k]) {
          this.segments[segIdx + k].isStopZone = true;
          this.segments[segIdx + k].stopIndex = idx;
        }
      }
    });

    const signalSegs = [120, 290, 480, 610];
    signalSegs.forEach((segIdx, idx) => {
      this.signals.push({
        segIdx,
        state: idx % 2 === 0 ? 'green' : 'red',
        timer: idx * 2.5,
        violated: false
      });
      if (this.segments[segIdx]) {
        this.segments[segIdx].hasCrosswalk = true;
        this.segments[segIdx].signalIndex = idx;
      }
    });

    const itemSegs = [95, 240, 410, 550];
    const itemNames = this.route.localItems || ['成田うなぎ', '富里スイカ'];
    itemSegs.forEach((segIdx, idx) => {
      this.items.push({
        segIdx,
        x: idx % 2 === 0 ? -0.45 : -0.15,
        name: itemNames[idx % itemNames.length],
        collected: false
      });
    });
  }

  buildTraffic() {
    this.cars = [];
    const types = ['car_white', 'car_blue', 'car_sports'];
    for (let i = 0; i < 14; i++) {
      const isOncoming = i % 3 === 0;
      this.cars.push({
        z: (40 + i * 45) * this.segLength,
        x: isOncoming ? 0.45 : -0.45,
        speed: isOncoming ? -42 : (32 + (i % 3) * 10),
        spriteKey: types[i % types.length],
        isOncoming
      });
    }
  }

  createHUD() {
    const { width } = this.scale;
    this.add.rectangle(width / 2, 30, width - 16, 50, 0x0d1b14, 0.82).setDepth(40).setStrokeStyle(2, 0x4FB848);
    this.hudText = this.add.text(22, 18, '', {
      fontSize: '18px', color: '#ffffff', fontStyle: 'bold'
    }).setDepth(41);

    this.add.circle(width - 175, 30, 19, 0xffffff).setStrokeStyle(4, 0xe53935).setDepth(41);
    this.limitText = this.add.text(width - 175, 30, '60', {
      fontSize: '15px', color: '#111111', fontStyle: 'bold'
    }).setOrigin(0.5).setDepth(42);

    this.add.text(width - 140, 12, 'BOOST', { fontSize: '11px', color: '#FFFCD5', fontStyle: 'bold' }).setDepth(41);
    this.add.rectangle(width - 80, 35, 110, 13, 0x333333).setDepth(41);
    this.boostFill = this.add.rectangle(width - 134, 35, 2, 9, 0xF7941D).setOrigin(0, 0.5).setDepth(42);
  }

  createGuideCard() {
    const { width } = this.scale;
    this.guideContainer = this.add.container(width / 2, 96).setDepth(42).setVisible(false);
    const bg = this.add.rectangle(0, 0, 520, 62, 0x005a2b, 0.92).setStrokeStyle(3, 0xFFFCD5);
    this.guideTitle = this.add.text(0, -14, '', {
      fontSize: '18px', color: '#FFFCD5', fontStyle: 'bold'
    }).setOrigin(0.5);
    this.guideAction = this.add.text(0, 13, '', {
      fontSize: '16px', color: '#ffffff', fontStyle: 'bold'
    }).setOrigin(0.5);
    this.guideContainer.add([bg, this.guideTitle, this.guideAction]);
  }

  createAlertAndSubtitle() {
    const { width, height } = this.scale;
    this.alertText = this.add.text(width / 2, 168, '', {
      fontSize: '24px', color: '#ffffff', fontStyle: 'bold',
      backgroundColor: '#d32f2f', padding: { x: 18, y: 8 }
    }).setOrigin(0.5).setDepth(44).setVisible(false);

    this.subtitleBg = this.add.rectangle(width / 2, height - 136, 720, 34, 0x000000, 0.74).setDepth(42).setVisible(false);
    this.subtitleText = this.add.text(width / 2, height - 136, '', {
      fontSize: '16px', color: '#FFFCD5', fontStyle: 'bold'
    }).setOrigin(0.5).setDepth(43).setVisible(false);
  }

  showSubtitle(msg, sec = 3.0) {
    this.subtitleText.setText(msg).setVisible(true);
    this.subtitleBg.setVisible(true);
    this.announceTimer = sec;
  }

  showAlert(msg, colorHex = '#d32f2f', sec = 2.0) {
    this.alertText.setText(msg).setBackgroundColor(colorHex).setVisible(true);
    this.policeWarningTimer = sec;
  }

  createTouchControls() {
    const { width, height } = this.scale;
    const makeBtn = (x, y, w, h, label, key, color) => {
      const btn = this.add.rectangle(x, y, w, h, color, 0.72)
        .setStrokeStyle(3, 0xffffff)
        .setInteractive()
        .setDepth(48);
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

  update(time, delta) {
    const dt = Math.min(0.05, delta / 1000);
    this.elapsedTime += dt;

    // 上空の飛行機アニメーション
    this.plane.x += 45 * dt;
    this.plane.y = 95 - (this.plane.x / 960) * 35;
    if (this.plane.x > 1100) this.plane.x = -140;

    if (this.announceTimer > 0) {
      this.announceTimer -= dt;
      if (this.announceTimer <= 0) {
        this.subtitleText.setVisible(false);
        this.subtitleBg.setVisible(false);
      }
    }
    if (this.policeWarningTimer > 0) {
      this.policeWarningTimer -= dt;
      if (this.policeWarningTimer <= 0) this.alertText.setVisible(false);
    }

    this.signals.forEach(sig => {
      sig.timer += dt;
      const cycle = sig.timer % 12;
      sig.state = cycle < 6 ? 'green' : (cycle < 7.5 ? 'yellow' : 'red');
    });

    if (this.isBoarding) {
      this.speed = 0;
      this.boardingTimer -= dt;
      this.bus.setTexture('bus_rear_brake');
      if (this.boardingTimer <= 0) {
        this.isBoarding = false;
        this.showSubtitle('解説：「全員乗りました！安全確認して出発しましょう！」', 2.5);
      }
      this.renderWorld();
      this.updateHUD();
      return;
    }

    const accel = this.cursors.up.isDown || this.keys.W.isDown || this.touchState.accel;
    const brake = this.cursors.down.isDown || this.keys.S.isDown || this.touchState.brake;
    const left = this.cursors.left.isDown || this.keys.A.isDown || this.touchState.left;
    const right = this.cursors.right.isDown || this.keys.D.isDown || this.touchState.right;
    const boostKey = this.keys.SPACE.isDown || this.touchState.boost;

    if (boostKey && this.boostGauge >= 100 && this.boostActive <= 0) {
      this.boostActive = 3.0;
      this.boostGauge = 0;
      this.showSubtitle('実況：「安全運転ブースト発動！力強い加速です！」', 2.0);
    }
    if (this.boostActive > 0) this.boostActive -= dt;

    const topSpeed = this.boostActive > 0 ? 115 : this.maxSpeed;
    if (brake) {
      this.bus.setTexture('bus_rear_brake');
      if (this.speed > 1) {
        this.speed = Math.max(0, this.speed - 75 * dt);
        this.brakeHoldTime = 0;
      } else {
        this.speed = 0;
        this.brakeHoldTime += dt;
        if (this.brakeHoldTime > 0.55) this.speed = -18;
      }
    } else {
      this.bus.setTexture('bus_rear');
      this.brakeHoldTime = 0;
      if (accel) {
        this.speed = Math.min(topSpeed, this.speed + (this.boostActive > 0 ? 60 : 34) * dt);
      } else {
        if (this.speed > 0) this.speed = Math.max(0, this.speed - 14 * dt);
        else if (this.speed < 0) this.speed = Math.min(0, this.speed + 30 * dt);
      }
    }

    const currentSegIdx = Math.floor(this.position / this.segLength);
    const currentSeg = this.segments[Math.min(this.totalSegments - 1, Math.max(0, currentSegIdx))];
    const steerSpeed = 1.35 * (Math.abs(this.speed) / 60);
    if (left) this.playerX -= Math.max(0.4, steerSpeed) * dt;
    if (right) this.playerX += Math.max(0.4, steerSpeed) * dt;
    this.playerX -= (currentSeg.curve * 0.0022 * this.speed) * dt;
    this.playerX = Phaser.Math.Clamp(this.playerX, -1.05, 1.05);

    // パララックス：カーブに合わせて空の背景を少し横にずらす
    this.skyBg.x = Phaser.Math.Clamp(this.skyBg.x - currentSeg.curve * this.speed * 0.008 * dt, 420, 540);

    if (Math.abs(this.playerX) > 0.88 && this.speed > 25) {
      this.speed -= 35 * dt;
    }

    if (this.speed > 15 && this.speed <= this.speedLimit + 5 && this.playerX < 0.05) {
      this.boostGauge = Math.min(100, this.boostGauge + 8 * dt);
    }

    this.position = Math.max(0, this.position + this.speed * 18 * dt);

    this.checkTrafficRules(dt, currentSegIdx);
    this.checkBusStops(currentSegIdx);
    this.checkItems(currentSegIdx);
    this.updateTraffic(dt);

    this.renderWorld();
    this.updateHUD();

    if (this.position >= this.trackLength - this.segLength * 5) {
      const allBoardedBonus = (this.passengers >= this.totalStudents && this.totalStudents > 0) ? 1000 : 0;
      window.GAME_STATE.lastResult = {
        routeName: this.route.name,
        timeSec: this.elapsedTime.toFixed(1),
        passengers: this.passengers,
        totalStudents: this.totalStudents,
        safetyScore: Math.max(0, Math.round(this.safetyScore)),
        score: this.score + allBoardedBonus
      };
      this.scene.start('ArrivalScene');
    }
  }

  checkTrafficRules(dt, segIdx) {
    if (this.speed > this.speedLimit + 15 && this.boostActive <= 0) {
      this.safetyScore = Math.max(0, this.safetyScore - 8 * dt);
      if (this.policeWarningTimer <= 0) {
        this.showAlert('🚨 速度超過！パトカーが追尾中！ (-10点)', '#d32f2f', 2.2);
        this.showSubtitle('実況：「おっとスピード出しすぎです！制限速度を守りましょう！」', 2.5);
        this.safetyScore = Math.max(0, this.safetyScore - 10);
      }
    }
    this.signals.forEach(sig => {
      if (!sig.violated && segIdx >= sig.segIdx && segIdx <= sig.segIdx + 2) {
        if (sig.state === 'red' && this.speed > 5) {
          sig.violated = true;
          this.safetyScore = Math.max(0, this.safetyScore - 20);
          this.showAlert('🚨 赤信号無視！安全運転度 -20点', '#c62828', 2.5);
          this.showSubtitle('実況：「ああっと赤信号に入ってしまいました！次は気をつけましょう！」', 2.8);
        }
      }
    });
  }

  checkBusStops(segIdx) {
    const nextStop = this.busStops.find(st => !st.boarded && st.segIdx >= segIdx - 6);
    if (!nextStop) {
      this.guideContainer.setVisible(false);
      return;
    }
    const diffSeg = nextStop.segIdx - segIdx;
    if (diffSeg <= 45 && diffSeg >= -5) {
      this.guideContainer.setVisible(true);
      const distM = Math.max(0, Math.round(diffSeg * 8));
      this.guideTitle.setText(`🚌 次のバス停：${nextStop.name}（あと ${distM}m ／ 生徒${nextStop.studentsCount}人）`);

      if (Math.abs(diffSeg) <= 3) {
        if (this.playerX <= 0.05) {
          this.guideAction.setText('🟢 停車ゾーン内！ブレーキを長押しして完全停止しよう！');
          if (Math.abs(this.speed) < 2) {
            nextStop.boarded = true;
            this.isBoarding = true;
            this.boardingTimer = 1.8;
            this.passengers += nextStop.studentsCount;
            this.score += nextStop.studentsCount * 300;
            this.guideContainer.setVisible(false);
            this.showAlert(`✨ ピタリ停車！生徒${nextStop.studentsCount}人が乗車 (+${nextStop.studentsCount * 300}点)`, '#008C44', 2.2);
            this.showSubtitle(`解説：「${nextStop.name}でピタリ停車！お見事です！」`, 2.5);
          }
        } else {
          this.guideAction.setText('⬅ 左車線（バス停側）へ寄って止まろう！');
        }
      } else if (diffSeg > 3) {
        this.guideAction.setText(`現在 ${Math.round(this.speed)}km/h → 左車線に寄ってスピードを落とそう`);
      } else {
        this.guideAction.setText('⚠ 少し通り過ぎた！ブレーキ長押しでバックできるよ');
      }
    } else {
      this.guideContainer.setVisible(false);
    }
  }

  checkItems(segIdx) {
    this.items.forEach(item => {
      if (!item.collected && Math.abs(item.segIdx - segIdx) <= 2 && Math.abs(this.playerX - item.x) < 0.35) {
        item.collected = true;
        this.score += 800;
        this.boostGauge = Math.min(100, this.boostGauge + 40);
        this.showAlert(`🎁 ${item.name} ゲット！ +800点＆ブースト回復`, '#F7941D', 2.0);
      }
    });
  }

  updateTraffic(dt) {
    this.cars.forEach(car => {
      const distToPlayer = car.z - this.position;
      if (this.isBoarding && !car.isOncoming && distToPlayer < 0 && distToPlayer > -600) return;

      car.z += car.speed * 18 * dt;
      if (car.z > this.trackLength) car.z = 20 * this.segLength;
      if (car.z < 0) car.z = this.trackLength - 20 * this.segLength;

      if (Math.abs(car.z - this.position) < 220 && Math.abs(car.x - this.playerX) < 0.34) {
        if (car.isOncoming) {
          this.speed = 0;
          this.safetyScore = Math.max(0, this.safetyScore - 25);
          this.showAlert('💥 対向車と正面衝突！左車線を走ろう！ (-25点)', '#b71c1c', 2.5);
          car.z -= 500;
        } else {
          this.speed = Math.max(0, this.speed * 0.4);
          this.safetyScore = Math.max(0, this.safetyScore - 10);
          this.showAlert('💥 前の車に接触！車間距離をとろう (-10点)', '#e65100', 1.8);
          car.z += 350;
        }
      }
    });
  }

  renderWorld() {
    const { width, height } = this.scale;
    const gRoad = this.roadGraphics;
    gRoad.clear();
    this.spriteLayer.removeAll(true);
    this.labelLayer.removeAll(true);

    // 地面ベース（落ち着いた自然なアスファルト周辺色・草地色）
    gRoad.fillStyle(0x4c7c48, 1);
    gRoad.fillRect(0, height * 0.5, width, height * 0.5);

    const baseIdx = Math.floor(this.position / this.segLength);
    const basePercent = (this.position % this.segLength) / this.segLength;
    let x = 0;
    let dx = -(this.segments[baseIdx]?.curve || 0) * basePercent;
    let maxY = height;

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

      const x1 = width / 2 + scale1 * (-this.playerX * this.roadWidth - x) * 0.25;
      const x2 = width / 2 + scale2 * (-this.playerX * this.roadWidth - (x + dx)) * 0.25;

      const y1 = height * 0.5 + scale1 * (this.cameraHeight - seg.y) * 0.25;
      const y2 = height * 0.5 + scale2 * (this.cameraHeight - (this.segments[idx + 1]?.y || seg.y)) * 0.25;

      const w1 = scale1 * this.roadWidth * 0.25;
      const w2 = scale2 * this.roadWidth * 0.25;

      x += dx;
      dx += seg.curve;

      if (y1 <= y2 || y2 >= maxY) continue;
      maxY = y2;

      // 隙間ゼロで描画するため y1 を +1.5px 重ねる
      const y1Pad = y1 + 1.5;
      const isLight = Math.floor(idx / 3) % 2 === 0;

      // 地面（市街地は落ち着いたグレー、郊外は自然な草地）
      const groundCol = idx < 240 ? (isLight ? 0x6d7570 : 0x626a65) : (isLight ? 0x558b4e : 0x4b7d44);
      gRoad.fillStyle(groundCol, 1);
      gRoad.fillRect(0, y2, width, y1Pad - y2);

      // 歩道・縁石
      gRoad.fillStyle(isLight ? 0xbdbdbd : 0xa8a8a8, 1);
      this.drawPoly(gRoad, x1 - w1 * 1.22, y1Pad, x1 + w1 * 1.22, y1Pad, x2 + w2 * 1.22, y2, x2 - w2 * 1.22, y2);

      // アスファルト本体（リアルな濃いグレー）
      let roadColor = isLight ? 0x44494e : 0x3c4146;
      if (seg.isStopZone) {
        const blink = Math.floor(this.elapsedTime * 5) % 2 === 0;
        roadColor = blink ? 0x00b248 : 0x007a33;
      }
      gRoad.fillStyle(roadColor, 1);
      this.drawPoly(gRoad, x1 - w1, y1Pad, x1 + w1, y1Pad, x2 + w2, y2, x2 - w2, y2);

      // 路側帯の白線
      gRoad.fillStyle(0xeeeeee, 0.9);
      this.drawPoly(gRoad, x1 - w1 * 0.96, y1Pad, x1 - w1 * 0.92, y1Pad, x2 - w2 * 0.92, y2, x2 - w2 * 0.96, y2);
      this.drawPoly(gRoad, x1 + w1 * 0.92, y1Pad, x1 + w1 * 0.96, y1Pad, x2 + w2 * 0.96, y2, x2 + w2 * 0.92, y2);

      // 中央線（オレンジ・黄色）
      if (isLight) {
        gRoad.fillStyle(0xffca28, 1);
        this.drawPoly(gRoad, x1 - w1 * 0.025, y1Pad, x1 + w1 * 0.025, y1Pad, x2 + w2 * 0.025, y2, x2 - w2 * 0.025, y2);
      }

      // 横断歩道（路面に平らに描画）
      if (seg.hasCrosswalk) {
        gRoad.fillStyle(0xffffff, 0.92);
        for (let s = -0.8; s <= 0.7; s += 0.3) {
          this.drawPoly(
            gRoad,
            x1 + w1 * s, y1Pad,
            x1 + w1 * (s + 0.16), y1Pad,
            x2 + w2 * (s + 0.16), y2,
            x2 + w2 * s, y2
          );
        }
      }

      projected.push({ idx, seg, x1, y1, w1, scale1 });
    }

    // 奥から手前へスプライトを描画（実物と同じ比率に大幅拡大！）
    for (let i = projected.length - 1; i >= 0; i--) {
      const p = projected[i];
      // バスの大きさに合わせたリアルな基準スケール（従来の約3倍）
      const baseScale = Phaser.Math.Clamp(p.scale1 * 0.95, 0.08, 2.8);

      // 沿道の建物・電柱・街路樹
      p.seg.props.forEach(pr => {
        const px = p.x1 + p.w1 * pr.side;
        const img = this.add.image(px, p.y1, pr.key).setOrigin(0.5, 1).setScale(baseScale * pr.scaleMult);
        this.spriteLayer.add(img);
        if (pr.label && baseScale > 0.35) {
          const lx = Phaser.Math.Clamp(px, 100, width - 100);
          const ly = Math.max(70, p.y1 - 160 * baseScale);
          const lbl = this.add.text(lx, ly, pr.label, {
            fontSize: '14px', color: '#ffffff', fontStyle: 'bold',
            backgroundColor: '#1e3a5f', padding: { x: 8, y: 3 }
          }).setOrigin(0.5);
          this.labelLayer.add(lbl);
        }
      });

      // バス停＆待つ生徒（バスの高さの約6〜7割の自然な身長！）
      if (p.seg.isStopZone && p.seg.stopIndex >= 0) {
        const stop = this.busStops[p.seg.stopIndex];
        if (stop.segIdx === p.idx) {
          const sx = p.x1 - p.w1 * 1.12;
          const sign = this.add.image(sx, p.y1, 'bus_stop').setOrigin(0.5, 1).setScale(baseScale * 0.85);
          this.spriteLayer.add(sign);

          if (!stop.boarded) {
            for (let k = 0; k < stop.studentsCount; k++) {
              const stKey = k % 2 === 0 ? 'student_navy' : 'student_gray';
              const stImg = this.add.image(sx - (k + 1) * 32 * baseScale, p.y1, stKey)
                .setOrigin(0.5, 1).setScale(baseScale * 0.72);
              this.spriteLayer.add(stImg);
            }
            if (baseScale > 0.3) {
              const lx = Phaser.Math.Clamp(p.x1 - p.w1 * 0.45, 130, width - 130);
              const ly = Math.max(135, p.y1 - 115 * baseScale);
              const lbl = this.add.text(lx, ly, `▼ ${stop.name}（ここで止まる！）`, {
                fontSize: '16px', color: '#ffffff', fontStyle: 'bold',
                backgroundColor: '#008C44', padding: { x: 10, y: 5 }
              }).setOrigin(0.5);
              this.labelLayer.add(lbl);
            }
          }
        }
      }

      // 信号機
      if (p.seg.signalIndex >= 0) {
        const sig = this.signals[p.seg.signalIndex];
        const sigColor = sig.state === 'green' ? 0x00e676 : (sig.state === 'yellow' ? 0xffeb3b : 0xff1744);
        const pole = this.add.rectangle(p.x1 + p.w1 * 1.12, p.y1 - 90 * baseScale, 10 * baseScale, 180 * baseScale, 0x37474f);
        const box = this.add.rectangle(p.x1 + p.w1 * 0.78, p.y1 - 165 * baseScale, 72 * baseScale, 30 * baseScale, 0x263238);
        const lamp = this.add.circle(p.x1 + p.w1 * 0.78, p.y1 - 165 * baseScale, 11 * baseScale, sigColor);
        this.spriteLayer.add([pole, box, lamp]);
      }

      // ご当地アイテム
      this.items.forEach(item => {
        if (!item.collected && item.segIdx === p.idx) {
          const ix = p.x1 + p.w1 * item.x;
          const img = this.add.image(ix, p.y1 - 24 * baseScale, 'local_item').setScale(baseScale * 0.75);
          this.spriteLayer.add(img);
          if (baseScale > 0.28) {
            const lx = Phaser.Math.Clamp(ix, 90, width - 90);
            const lbl = this.add.text(lx, p.y1 - 68 * baseScale, `★${item.name}`, {
              fontSize: '15px', color: '#222222', fontStyle: 'bold',
              backgroundColor: '#FFFCD5', padding: { x: 8, y: 3 }
            }).setOrigin(0.5);
            this.labelLayer.add(lbl);
          }
        }
      });

      // 他の車両（バスより一回り小さい自然な実車比率！）
      this.cars.forEach(car => {
        const carSegIdx = Math.floor(car.z / this.segLength);
        if (carSegIdx === p.idx) {
          const cx = p.x1 + p.w1 * car.x;
          const cImg = this.add.image(cx, p.y1, car.spriteKey).setOrigin(0.5, 1).setScale(baseScale * 0.82);
          this.spriteLayer.add(cImg);
        }
      });
    }
  }

  drawPoly(g, x1, y1, x2, y2, x3, y3, x4, y4) {
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.lineTo(x3, y3);
    g.lineTo(x4, y4);
    g.closePath();
    g.fillPath();
  }

  updateHUD() {
    const progress = Math.min(1, this.position / this.trackLength);
    const currentKm = progress * this.route.distanceKm;
    const remainKm = Math.max(0, this.route.distanceKm - currentKm).toFixed(1);
    const nextStop = this.route.stops.find(s => s.km > currentKm) || this.route.stops[this.route.stops.length - 1];

    const speedDisp = this.speed < 0 ? `バック ${Math.abs(Math.round(this.speed))}` : Math.round(this.speed);
    this.hudText.setText(
      `速度: ${speedDisp}km/h ｜ 残り: ${remainKm}km ｜ 次: ${nextStop.name} ｜ 乗車: ${this.passengers}/${this.totalStudents}人`
    );
    this.boostFill.width = Math.max(2, (this.boostGauge / 100) * 106);
  }
}
