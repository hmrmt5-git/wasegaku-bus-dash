export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    const { width, height } = this.scale;
    this.add.text(width / 2, height / 2 - 40, 'よみこみちゅう...', {
      fontSize: '28px', color: '#ffffff', fontStyle: 'bold'
    }).setOrigin(0.5);

    this.add.rectangle(width / 2, height / 2 + 10, 400, 24, 0x333333);
    const barFill = this.add.rectangle(width / 2 - 198, height / 2 + 10, 4, 20, 0x4FB848).setOrigin(0, 0.5);

    this.load.on('progress', (value) => {
      barFill.width = Math.max(4, 396 * value);
    });

    this.load.json('routesData', './data/routes.json');

    // 実写・高精細画像アセットを読み込み（差し替えだけで見た目が変わる構造）
    this.load.image('bg_sky', './assets/img/bg_sky.jpg');
    this.load.image('bus_rear', './assets/img/bus_rear.png');
    this.load.image('bus_rear_brake', './assets/img/bus_rear_brake.png');
    this.load.image('bldg_station', './assets/img/bldg_station.png');
    this.load.image('bldg_mall', './assets/img/bldg_mall.png');
    this.load.image('bldg_conv', './assets/img/bldg_conv.png');
    this.load.image('bldg_house', './assets/img/bldg_house.png');
    this.load.image('tree_real', './assets/img/tree_real.png');
    this.load.image('pole_real', './assets/img/pole_real.png');
    this.load.image('car_white', './assets/img/car_white.png');
    this.load.image('car_blue', './assets/img/car_blue.png');
    this.load.image('car_sports', './assets/img/car_sports.png');
    this.load.image('car_police', './assets/img/car_police.png');
    this.load.image('student_navy', './assets/img/student_navy.png');
    this.load.image('student_gray', './assets/img/student_gray.png');
    this.load.image('plane_real', './assets/img/plane_real.png');
  }

  create() {
    // バス停標識とご当地アイテムの補助テクスチャ
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(0x455a64, 1);
    g.fillRect(22, 34, 6, 86);
    g.fillStyle(0xF7941D, 1);
    g.fillCircle(25, 24, 22);
    g.lineStyle(4, 0xffffff, 1);
    g.strokeCircle(25, 24, 22);
    g.fillStyle(0xffffff, 1);
    g.fillRect(14, 19, 22, 10);
    g.generateTexture('bus_stop', 50, 120);
    g.clear();

    g.fillStyle(0xffeb3b, 0.45);
    g.fillCircle(26, 26, 25);
    g.fillStyle(0xF7941D, 1);
    g.fillCircle(26, 26, 18);
    g.lineStyle(3, 0xffffff, 1);
    g.strokeCircle(26, 26, 18);
    g.generateTexture('local_item', 52, 52);
    g.clear();

    this.scene.start('TitleScene');
  }
}
