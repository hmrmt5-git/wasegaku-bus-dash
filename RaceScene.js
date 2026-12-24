export class RaceScene extends Phaser.Scene {
  constructor() {
    super('RaceScene');
  }

  create() {
    const { width, height } = this.scale;
    const data = this.cache.json.get('routesData');
    this.route = data.routes.find(r => r.id === window.GAME_STATE.routeId) || data.routes[0];

    // 走行データ（フェーズ1はテストしやすいよう距離を短縮スケールで進行）
    this.totalDistance = 2470; // 24.7km をゲーム内距離に換算
    this.distance = 0;
    this.speed = 0;
    this.maxSpeed = 60;
    this.busX = width / 2;
    this.elapsedTime = 0;
    this.passengers = 0;
    this.boost = 0;
    this.roadOffset = 0;

    // 背景（空と地面）
    this.add.rectangle(width / 2, 120, width, 240, 0x87CEEB);
    this.add.rectangle(width / 2, 390, width, 300, 0x4FB848);

    // 仮の奥行き道路（台形）
    this.roadGraphics = this.add.graphics();

    // 自車（バス）
    this.bus = this.add.image(this.busX, height - 110, 'bus_rear');

    // 常時表示のシンプルなUI（速度・残り距離・次の停留所・乗車人数・ブースト）
    this.hudBg = this.add.rectangle(width / 2, 34, width - 20, 56, 0x000000, 0.55);
    this.hudText = this.add.text(24, 20, '', {
      fontSize: '20px', color: '#ffffff', fontStyle: 'bold'
    });

    // キーボード操作
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keySpace = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

    // スマホ用タッチ操作ボタン
    this.touchState = { left: false, right: false, accel: false, brake: false };
    this.createTouchControls();
  }

  createTouchControls() {
    const { width, height } = this.scale;
    const makeBtn = (x, y, label, key, color) => {
      const btn = this.add.rectangle(x, y, 84, 64, color, 0.75)
        .setStrokeStyle(3, 0xffffff)
        .setInteractive();
      this.add.text(x, y, label, { fontSize: '22px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);
      btn.on('pointerdown', () => { this.touchState[key] = true; });
      btn.on('pointerup', () => { this.touchState[key] = false; });
      btn.on('pointerout', () => { this.touchState[key] = false; });
    };

    makeBtn(70, height - 55, '◀', 'left', 0x333333);
    makeBtn(170, height - 55, '▶', 'right', 0x333333);
    makeBtn(width - 170, height - 55, 'ブレーキ', 'brake', 0xE53935);
    makeBtn(width - 70, height - 55, 'アクセル', 'accel', 0x008C44);
  }

  update(time, delta) {
    const dt = delta / 1000;
    this.elapsedTime += dt;

    const accel = this.cursors.up.isDown || this.touchState.accel;
    const brake = this.cursors.down.isDown || this.touchState.brake;
    const left = this.cursors.left.isDown || this.touchState.left;
    const right = this.cursors.right.isDown || this.touchState.right;

    // 加減速
    if (accel) {
      this.speed = Math.min(this.maxSpeed, this.speed + 35 * dt);
    } else if (brake) {
      this.speed = Math.max(0, this.speed - 60 * dt);
    } else {
      this.speed = Math.max(0, this.speed - 12 * dt);
    }

    // 左右移動
    if (left && this.speed > 1) this.busX = Math.max(260, this.busX - 240 * dt);
    if (right && this.speed > 1) this.busX = Math.min(700, this.busX + 240 * dt);
    this.bus.x = this.busX;

    // 距離を進める
    this.distance += this.speed * 4 * dt;
    this.roadOffset = (this.roadOffset + this.speed * 8 * dt) % 60;

    // 道路の仮描画
    this.drawRoad();

    // 次の停留所を計算
    const currentKm = (this.distance / this.totalDistance) * this.route.distanceKm;
    const nextStop = this.route.stops.find(s => s.km > currentKm) || this.route.stops[this.route.stops.length - 1];
    const remainKm = Math.max(0, this.route.distanceKm - currentKm).toFixed(1);

    this.hudText.setText(
      `速度: ${Math.round(this.speed)}km/h  ｜  残り: ${remainKm}km  ｜  次: ${nextStop.name}  ｜  乗車: ${this.passengers}人`
    );

    // ゴール判定
    if (this.distance >= this.totalDistance) {
      window.GAME_STATE.lastResult = {
        routeName: this.route.name,
        timeSec: this.elapsedTime.toFixed(1),
        passengers: this.passengers,
        safetyScore: 100
      };
      this.scene.start('ArrivalScene');
    }
  }

  drawRoad() {
    const { width, height } = this.scale;
    const g = this.roadGraphics;
    g.clear();

    // 道路本体（台形）
    g.fillStyle(0x555555, 1);
    g.beginPath();
    g.moveTo(width / 2 - 60, 240);
    g.lineTo(width / 2 + 60, 240);
    g.lineTo(width - 140, height);
    g.lineTo(140, height);
    g.closePath();
    g.fillPath();

    // 中央の白線（スピード感）
    g.fillStyle(0xffffff, 1);
    for (let y = 240 + (this.roadOffset % 40); y < height; y += 40) {
      const ratio = (y - 240) / (height - 240);
      const lineW = 4 + ratio * 10;
      const lineH = 12 + ratio * 14;
      g.fillRect(width / 2 - lineW / 2, y, lineW, lineH);
    }
  }
}
