export class RaceScene extends Phaser.Scene {
  constructor() {
    super('RaceScene');
  }

  create() {
    const { width, height } = this.scale;
    const data = this.cache.json.get('routesData');
    this.route = data.routes.find(r => r.id === window.GAME_STATE.routeId) || data.routes[0];

    // 疑似3D道路パラメータ
    this.segLength = 200;
    this.roadWidth = 1800;
    this.cameraHeight = 950;
    this.cameraDepth = 0.84;
    this.drawDistance = 90;
    this.totalSegments = 700; // 約24.7kmを気持ちよく走れる長さに凝縮
    this.trackLength = this.totalSegments * this.segLength;

    // プレイヤー状態
    this.position = 0;
    this.playerX = -0.35; // 左側通行（日本の道路：左車線が -0.45 付近、対向車線が +0.45 付近）
    this.speed = 0;       // 内部速度（km/h相当）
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
    this.crashTimer = 0;
    this.announceTimer = 0;

    // コースのセグメント生成（カーブ・坂道・バス停・信号・街路樹・ご当地アイテム）
    this.buildRoad();
    this.buildTraffic();

    // 描画レイヤー
    this.bgGraphics = this.add.graphics();
    this.roadGraphics = this.add.graphics();
    this.spriteLayer = this.add.container(0, 0);
    this.labelLayer = this.add.container(0, 0);

    // 自車（バス）
    this.bus = this.add.image(width / 2, height - 88, 'bus_rear').setDepth(20);

    // 1. 常時表示HUD（速度・残り距離・次の停留所・乗車人数・ブーストゲージのみ）
    this.createHUD();

    // 2. 状況に応じたガイドカード（バス停接近時のみ表示）
    this.createGuideCard();

    // 3. 警告＆実況字幕バー（必要な瞬間のみ表示）
    this.createAlertAndSubtitle();

    // 4. 操作（PCキーボード＋スマホタッチ）
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('W,A,S,D,SPACE');
    this.touchState = { left: false, right: false, accel: false, brake: false, boost: false };
    this.createTouchControls();

    this.showSubtitle('実況：「出発しました！左車線をキープして、まずは最初のバス停を目指しましょう！」', 3.5);
  }

  buildRoad() {
    this.segments = [];
    this.busStops = [];
    this.signals = [];
    this.items = [];

    for (let i = 0; i < this.totalSegments; i++) {
      let curve = 0;
      let hill = 0;
      // 成田・富里コースらしい市街地カーブとバイパス直線
      if (i > 40 && i < 110) curve = 1.6;
      else if (i > 130 && i < 190) curve = -1.8;
      else if (i > 260 && i < 340) { curve = 1.2; hill = Math.sin((i - 260) / 25) * 40; }
      else if (i > 450 && i < 530) curve = -1.4;
      else if (i > 560 && i < 630) hill = Math.sin((i - 560) / 22) * 55;

      const seg = {
        index: i,
        curve,
        y: hill,
        isStopZone: false,
        stopIndex: -1,
        hasCrosswalk: false,
        signalIndex: -1,
        trees: (i % 6 === 0) ? [-1.55, 1.55] : []
      };
      this.segments.push(seg);
    }

    // バス停の配置（スタートとゴール以外）
    const activeStops = this.route.stops.filter(s => s.students > 0);
    activeStops.forEach((st, idx) => {
      const segIdx = Math.floor((st.km / this.route.distanceKm) * (this.totalSegments - 60)) + 20;
      const stopObj = {
        name: st.name,
        segIdx,
        studentsCount: st.students,
        boarded: false,
        speedLimit: 50
      };
      this.busStops.push(stopObj);
      // 停車ゾーン（路面に平らに緑色で塗る区間）
      for (let k = -3; k <= 3; k++) {
        if (this.segments[segIdx + k]) {
          this.segments[segIdx + k].isStopZone = true;
          this.segments[segIdx + k].stopIndex = idx;
        }
      }
    });

    // 交差点（横断歩道＋信号機）の配置
    const signalSegs = [120, 290, 480, 610];
    signalSegs.forEach((segIdx, idx) => {
      const sig = {
        segIdx,
        state: idx % 2 === 0 ? 'green' : 'red',
        timer: idx * 2.5,
        violated: false
      };
      this.signals.push(sig);
      if (this.segments[segIdx]) {
        this.segments[segIdx].hasCrosswalk = true;
        this.segments[segIdx].signalIndex = idx;
      }
    });

    // ご当地アイテムの配置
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
    const types = ['car_sedan_white', 'car_sedan_blue', 'car_sports_red'];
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
    this.add.rectangle(width / 2, 32, width - 16, 54, 0x0d1b14, 0.78).setDepth(30).setStrokeStyle(2, 0x4FB848);
    this.hudText = this.add.text(22, 18, '', {
      fontSize: '18px', color: '#ffffff', fontStyle: 'bold'
    }).setDepth(31);

    // 制限速度標識（HUD右寄り）
    this.add.circle(width - 175, 32, 20, 0xffffff).setStrokeStyle(4, 0xe53935).setDepth(31);
    this.limitText = this.add.text(width - 175, 32, '60', {
      fontSize: '16px', color: '#111111', fontStyle: 'bold'
    }).setOrigin(0.5).setDepth(32);

    // ブーストゲージ
    this.add.text(width - 140, 14, 'BOOST', { fontSize: '11px', color: '#FFFCD5', fontStyle: 'bold' }).setDepth(31);
    this.add.rectangle(width - 80, 38, 110, 14, 0x333333).setDepth(31);
    this.boostFill = this.add.rectangle(width - 134, 38, 2, 10, 0xF7941D).setOrigin(0, 0.5).setDepth(32);
  }

  createGuideCard() {
    const { width } = this.scale;
    this.guideContainer = this.add.container(width / 2, 102).setDepth(35).setVisible(false);
    const bg = this.add.rectangle(0, 0, 520, 64, 0x005a2b, 0.92).setStrokeStyle(3, 0xFFFCD5);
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
    this.alertText = this.add.text(width / 2, 175, '', {
      fontSize: '26px', color: '#ffffff', fontStyle: 'bold',
      backgroundColor: '#d32f2f', padding: { x: 18, y: 8 }
    }).setOrigin(0.5).setDepth(40).setVisible(false);

    this.subtitleBg = this.add.rectangle(width / 2, height - 148, 720, 36, 0x000000, 0.72).setDepth(35).setVisible(false);
    this.subtitleText = this.add.text(width / 2, height - 148, '', {
      fontSize: '16px', color: '#FFFCD5', fontStyle: 'bold'
    }).setOrigin(0.5).setDepth(36).setVisible(false);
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
        .setDepth(45);
      this.add.text(x, y, label, { fontSize: '18px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5).setDepth(46);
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

    // 字幕・警告タイマー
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

    // 信号の切り替え
    this.signals.forEach(sig => {
      sig.timer += dt;
      const cycle = sig.timer % 12;
      sig.state = cycle < 6 ? 'green' : (cycle < 7.5 ? 'yellow' : 'red');
    });

    // 生徒乗車中の処理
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

    // 操作入力
    const accel = this.cursors.up.isDown || this.keys.W.isDown || this.touchState.accel;
    const brake = this.cursors.down.isDown || this.keys.S.isDown || this.touchState.brake;
    const left = this.cursors.left.isDown || this.keys.A.isDown || this.touchState.left;
    const right = this.cursors.right.isDown || this.keys.D.isDown || this.touchState.right;
    const boostKey = this.keys.SPACE.isDown || this.touchState.boost;

    // ブースト発動
    if (boostKey && this.boostGauge >= 100 && this.boostActive <= 0) {
      this.boostActive = 3.0;
      this.boostGauge = 0;
      this.showSubtitle('実況：「安全運転ブースト発動！力強い加速です！」', 2.0);
    }
    if (this.boostActive > 0) this.boostActive -= dt;

    // 加減速＆バック走行
    const topSpeed = this.boostActive > 0 ? 115 : this.maxSpeed;
    if (brake) {
      this.bus.setTexture('bus_rear_brake');
      if (this.speed > 1) {
        this.speed = Math.max(0, this.speed - 75 * dt);
        this.brakeHoldTime = 0;
      } else {
        this.speed = 0;
        this.brakeHoldTime += dt;
        // ブレーキ長押しでバック走行
        if (this.brakeHoldTime > 0.55) {
          this.speed = -18;
        }
      }
    } else {
      this.bus.setTexture('bus_rear');
      this.brakeHoldTime = 0;
      if (accel) {
        this.speed = Math.min(topSpeed, this.speed + (this.boostActive > 0 ? 60 : 34) * dt);
      } else {
        // 自然減速
        if (this.speed > 0) this.speed = Math.max(0, this.speed - 14 * dt);
        else if (this.speed < 0) this.speed = Math.min(0, this.speed + 30 * dt);
      }
    }

    // 左右ハンドル操作＋カーブの遠心力
    const currentSegIdx = Math.floor(this.position / this.segLength);
    const currentSeg = this.segments[Math.min(this.totalSegments - 1, Math.max(0, currentSegIdx))];
    const steerSpeed = 1.35 * (Math.abs(this.speed) / 60);
    if (left) this.playerX -= Math.max(0.4, steerSpeed) * dt;
    if (right) this.playerX += Math.max(0.4, steerSpeed) * dt;
    this.playerX -= (currentSeg.curve * 0.0022 * this.speed) * dt;
    this.playerX = Phaser.Math.Clamp(this.playerX, -1.05, 1.05);

    // 路肩にはみ出すと減速
    if (Math.abs(this.playerX) > 0.88 && this.speed > 25) {
      this.speed -= 35 * dt;
    }

    // 安全運転でブーストゲージが溜まる（左車線キープ＆制限速度内）
    if (this.speed > 15 && this.speed <= this.speedLimit + 5 && this.playerX < 0.05) {
      this.boostGauge = Math.min(100, this.boostGauge + 8 * dt);
    }

    // 進行距離を更新
    this.position = Math.max(0, this.position + this.speed * 18 * dt);

    // 交通ルールのチェック（速度超過・赤信号）
    this.checkTrafficRules(dt, currentSegIdx);

    // バス停のガイドと停車判定
    this.checkBusStops(currentSegIdx);

    // ご当地アイテムの取得判定
    this.checkItems(currentSegIdx);

    // 他の車両の移動と衝突判定
    this.updateTraffic(dt);

    // 疑似3Dワールド描画
    this.renderWorld();
    this.updateHUD();

    // ゴール判定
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
    // 速度超過チェック（制限+15km/h以上でパトカー警告）
    if (this.speed > this.speedLimit + 15 && this.boostActive <= 0) {
      this.safetyScore = Math.max(0, this.safetyScore - 8 * dt);
      if (this.policeWarningTimer <= 0) {
        this.showAlert('🚨 速度超過！パトカーが追尾中！ (-10点)', '#d32f2f', 2.2);
        this.showSubtitle('実況：「おっとスピード出しすぎです！制限速度を守りましょう！」', 2.5);
        this.safetyScore = Math.max(0, this.safetyScore - 10);
      }
    }

    // 赤信号無視チェック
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
        // 停車ゾーン内！
        if (this.playerX <= 0.0) {
          this.guideAction.setText('🟢 停車ゾーン内！ブレーキを長押しして完全停止しよう！');
          if (Math.abs(this.speed) < 2) {
            // ピタリ停車成功！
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
      // 生徒乗車中は後続車が待機して追突しない
      const distToPlayer = car.z - this.position;
      if (this.isBoarding && !car.isOncoming && distToPlayer < 0 && distToPlayer > -600) {
        return;
      }

      car.z += car.speed * 18 * dt;
      if (car.z > this.trackLength) car.z = 20 * this.segLength;
      if (car.z < 0) car.z = this.trackLength - 20 * this.segLength;

      // 衝突判定（すり抜けない）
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
    const gBg = this.bgGraphics;
    const gRoad = this.roadGraphics;
    gBg.clear();
    gRoad.clear();
    this.spriteLayer.removeAll(true);
    this.labelLayer.removeAll(true);

    // 空と遠景（山並み）
    gBg.fillGradientStyle(0x4fc3f7, 0x4fc3f7, 0xb3e5fc, 0xb3e5fc, 1);
    gBg.fillRect(0, 0, width, height * 0.5);
    // 遠景の山
    gBg.fillStyle(0x66bb6a, 1);
    gBg.beginPath();
    gBg.moveTo(0, height * 0.5);
    for (let x = 0; x <= width; x += 80) {
      gBg.lineTo(x, height * 0.5 - 24 - Math.sin(x * 0.015) * 18);
    }
    gBg.lineTo(width, height * 0.5);
    gBg.closePath();
    gBg.fillPath();
    // 地面
    gBg.fillStyle(0x43a047, 1);
    gBg.fillRect(0, height * 0.5, width, height * 0.5);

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

      const isLight = Math.floor(idx / 3) % 2 === 0;
      // 草むら（交互ストライプでスピード感）
      gRoad.fillStyle(isLight ? 0x4caf50 : 0x43a047, 1);
      gRoad.fillRect(0, y2, width, y1 - y2 + 1);

      // 路肩（赤白または白グレー）
      gRoad.fillStyle(isLight ? 0xeeeeee : 0x90a4ae, 1);
      this.drawPoly(gRoad, x1 - w1 * 1.12, y1, x1 + w1 * 1.12, y1, x2 + w2 * 1.12, y2, x2 - w2 * 1.12, y2);

      // アスファルト本体
      let roadColor = isLight ? 0x546e7a : 0x455a64;
      // バス停停車ゾーンは路面に平らに緑色で点滅描画！
      if (seg.isStopZone) {
        const blink = Math.floor(this.elapsedTime * 5) % 2 === 0;
        roadColor = blink ? 0x00c853 : 0x008C44;
      }
      gRoad.fillStyle(roadColor, 1);
      this.drawPoly(gRoad, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2);

      // センターライン（黄色破線）
      if (isLight) {
        gRoad.fillStyle(0xffeb3b, 1);
        this.drawPoly(gRoad, x1 - w1 * 0.03, y1, x1 + w1 * 0.03, y1, x2 + w2 * 0.03, y2, x2 - w2 * 0.03, y2);
      }

      // 横断歩道と停止線（路面に平らに描く！壁のように立たせない）
      if (seg.hasCrosswalk) {
        gRoad.fillStyle(0xffffff, 0.92);
        for (let s = -0.8; s <= 0.7; s += 0.3) {
          this.drawPoly(
            gRoad,
            x1 + w1 * s, y1,
            x1 + w1 * (s + 0.16), y1,
            x2 + w2 * (s + 0.16), y2,
            x2 + w2 * s, y2
          );
        }
      }

      projected.push({ idx, seg, x1, y1, w1, scale1 });
    }

    // 奥から手前へスプライトを描画
    for (let i = projected.length - 1; i >= 0; i--) {
      const p = projected[i];
      const spriteScale = Phaser.Math.Clamp(p.scale1 * 0.36, 0.08, 1.8);

      // 街路樹
      p.seg.trees.forEach(side => {
        const tx = p.x1 + p.w1 * side;
        const tree = this.add.image(tx, p.y1, 'tree').setOrigin(0.5, 1).setScale(spriteScale * 1.1);
        this.spriteLayer.add(tree);
      });

      // バス停＆待つ生徒（乗車済みなら生徒は消える＝二重表示禁止）
      if (p.seg.isStopZone && p.seg.stopIndex >= 0) {
        const stop = this.busStops[p.seg.stopIndex];
        if (stop.segIdx === p.idx) {
          const sx = p.x1 - p.w1 * 1.15;
          const sign = this.add.image(sx, p.y1, 'bus_stop').setOrigin(0.5, 1).setScale(spriteScale);
          this.spriteLayer.add(sign);

          if (!stop.boarded) {
            // 制服を着て手を挙げる生徒たち
            for (let k = 0; k < stop.studentsCount; k++) {
              const stKey = k % 2 === 0 ? 'student_navy' : 'student_gray';
              const stImg = this.add.image(sx - (k + 1) * 24 * spriteScale, p.y1, stKey)
                .setOrigin(0.5, 1).setScale(spriteScale * 0.9);
              this.spriteLayer.add(stImg);
            }
            // 「ここで止まる！」ラベル（画面端で切れないように制御）
            if (spriteScale > 0.25) {
              const lx = Phaser.Math.Clamp(p.x1 - p.w1 * 0.5, 110, width - 110);
              const ly = Math.max(85, p.y1 - 80 * spriteScale);
              const lbl = this.add.text(lx, ly, `▼ ${stop.name}（ここで止まる！）`, {
                fontSize: '15px', color: '#ffffff', fontStyle: 'bold',
                backgroundColor: '#008C44', padding: { x: 8, y: 4 }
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
        const pole = this.add.rectangle(p.x1 + p.w1 * 1.15, p.y1 - 60 * spriteScale, 8 * spriteScale, 120 * spriteScale, 0x37474f);
        const box = this.add.rectangle(p.x1 + p.w1 * 0.85, p.y1 - 110 * spriteScale, 54 * spriteScale, 24 * spriteScale, 0x263238);
        const lamp = this.add.circle(p.x1 + p.w1 * 0.85, p.y1 - 110 * spriteScale, 9 * spriteScale, sigColor);
        this.spriteLayer.add([pole, box, lamp]);
      }

      // ご当地アイテム（前面レイヤーに吹き出しラベル）
      this.items.forEach(item => {
        if (!item.collected && item.segIdx === p.idx) {
          const ix = p.x1 + p.w1 * item.x;
          const img = this.add.image(ix, p.y1 - 18 * spriteScale, 'local_item').setScale(spriteScale * 0.85);
          this.spriteLayer.add(img);
          if (spriteScale > 0.22) {
            const lx = Phaser.Math.Clamp(ix, 90, width - 90);
            const lbl = this.add.text(lx, p.y1 - 52 * spriteScale, `★${item.name}`, {
              fontSize: '14px', color: '#222222', fontStyle: 'bold',
              backgroundColor: '#FFFCD5', padding: { x: 6, y: 3 }
            }).setOrigin(0.5);
            this.labelLayer.add(lbl);
          }
        }
      });

      // 他の車両
      this.cars.forEach(car => {
        const carSegIdx = Math.floor(car.z / this.segLength);
        if (carSegIdx === p.idx) {
          const cx = p.x1 + p.w1 * car.x;
          const cImg = this.add.image(cx, p.y1, car.spriteKey).setOrigin(0.5, 1).setScale(spriteScale * 1.05);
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
