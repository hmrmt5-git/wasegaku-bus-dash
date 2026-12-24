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
    this.load.image('bg_sky_morning', './assets/img/bg_sky_morning.jpg');
    this.load.image('bg_sky_noon', './assets/img/bg_sky_noon.jpg');
    this.load.image('bg_sky_evening', './assets/img/bg_sky_evening.jpg');
    this.load.image('bg_sky_real', './assets/img/bg_sky_real.jpg');
    this.load.image('title_bg', './assets/img/title_bg.jpg');
    this.load.image('arrival_school', './assets/img/arrival_school.jpg');
    this.load.image('wg_logo', './assets/img/wg_logo.png');
  }

  create() {
    this.createTextures();
    this.scene.start('TitleScene');
  }

  createTextures() {
    const makeBus = (key, braking, lightsOn) => {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0x000000, 0.35);
      g.fillEllipse(80, 126, 148, 22);
      g.fillStyle(0x222222, 1);
      g.fillRoundedRect(14, 102, 24, 24, 4);
      g.fillRoundedRect(122, 102, 24, 24, 4);
      g.fillStyle(0xf8f9fa, 1);
      g.fillRoundedRect(12, 8, 136, 106, 16);
      g.lineStyle(3, 0x99a3a4, 1);
      g.strokeRoundedRect(12, 8, 136, 106, 16);
      g.fillStyle(0x1f2d3d, 1);
      g.fillRoundedRect(22, 22, 116, 42, 8);
      g.fillStyle(0x6e7f71, 0.65);
      for (let i = 0; i < 4; i++) g.fillRoundedRect(32 + i * 26, 44, 18, 16, 4);
      g.fillStyle(0x008C44, 1);
      g.fillRect(36, 67, 14, 8);
      g.fillStyle(0x333333, 1);
      g.fillRect(54, 69, 68, 5);
      g.fillStyle(0xffffff, 1);
      g.fillRect(64, 86, 32, 16);
      g.lineStyle(1.5, 0x008C44, 1);
      g.strokeRect(64, 86, 32, 16);
      const lampColor = (braking || lightsOn) ? 0xff1744 : 0xc62828;
      g.fillStyle(lampColor, 1);
      g.fillRoundedRect(16, 86, 26, 16, 3);
      g.fillRoundedRect(118, 86, 26, 16, 3);
      if (braking || lightsOn) {
        g.fillStyle(0xff5252, braking ? 0.55 : 0.3);
        g.fillCircle(29, 94, 18);
        g.fillCircle(131, 94, 18);
      }
      g.fillStyle(0xeceff1, 1);
      g.fillRoundedRect(10, 104, 140, 12, 4);
      g.generateTexture(key, 160, 138);
      g.clear();
    };
    makeBus('bus_rear', false, false);
    makeBus('bus_rear_brake', true, false);
    makeBus('bus_rear_evening', false, true);

    const makeCar = (key, bodyColor, isPolice = false, isSports = false) => {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0x000000, 0.35);
      g.fillEllipse(50, 74, 92, 16);
      g.fillStyle(0x1a1a1a, 1);
      g.fillRect(10, 56, 16, 16);
      g.fillRect(74, 56, 16, 16);
      const h = isSports ? 28 : 34;
      const yTop = isSports ? 34 : 28;
      g.fillStyle(isPolice ? 0x111111 : bodyColor, 1);
      g.fillRoundedRect(8, yTop, 84, h, 8);
      g.fillStyle(isPolice ? 0xffffff : bodyColor, 1);
      g.fillRoundedRect(18, isSports ? 20 : 12, 64, 24, 8);
      g.fillStyle(0x263238, 1);
      g.fillRoundedRect(23, isSports ? 23 : 16, 54, 16, 4);
      if (isPolice) {
        g.fillStyle(0xff1744, 1);
        g.fillRoundedRect(38, 4, 24, 10, 3);
      }
      g.fillStyle(0xe53935, 1);
      g.fillRect(12, yTop + 10, 16, 8);
      g.fillRect(72, yTop + 10, 16, 8);
      g.generateTexture(key, 100, 84);
      g.clear();
    };
    makeCar('car_white', 0xeceff1);
    makeCar('car_blue', 0x1e88e5);
    makeCar('car_sports', 0xe53935, false, true);
    makeCar('car_police', 0xffffff, true, false);

    const makeStudent = (key, blazerColor, tieColor) => {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0x000000, 0.3);
      g.fillEllipse(24, 76, 26, 8);
      g.fillStyle(0x37474f, 1);
      g.fillRect(16, 52, 6, 22);
      g.fillRect(26, 52, 6, 22);
      g.fillStyle(blazerColor, 1);
      g.fillRoundedRect(13, 28, 22, 26, 5);
      g.fillStyle(0xffffff, 1);
      g.fillTriangle(20, 28, 28, 28, 24, 38);
      g.fillStyle(tieColor, 1);
      g.fillRect(22, 31, 4, 9);
      g.lineStyle(5, blazerColor, 1);
      g.beginPath(); g.moveTo(33, 32); g.lineTo(42, 12); g.strokePath();
      g.fillStyle(0xffccbc, 1);
      g.fillCircle(42, 10, 4);
      g.fillStyle(0xffccbc, 1);
      g.fillCircle(24, 18, 9);
      g.fillStyle(0x212121, 1);
      g.fillCircle(24, 14, 9);
      g.fillStyle(0xffccbc, 1);
      g.fillCircle(24, 19, 7);
      g.generateTexture(key, 48, 82);
      g.clear();
    };
    makeStudent('student_navy', 0x1a237e, 0x1e88e5);
    makeStudent('student_gray', 0x455a64, 0x8e0000);

    const g = this.make.graphics({ x: 0, y: 0, add: false });
    // Bus stop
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

    // Tree
    g.fillStyle(0x5d4037, 1);
    g.fillRect(34, 70, 16, 48);
    g.fillStyle(0x2e7d32, 1);
    g.fillCircle(42, 48, 34);
    g.fillStyle(0x4caf50, 1);
    g.fillCircle(34, 38, 22);
    g.generateTexture('tree_real', 84, 120);
    g.clear();

    // Building
    g.fillStyle(0xe0dcd5, 1);
    g.fillRect(4, 10, 112, 110);
    g.fillStyle(0x546e7a, 1);
    g.fillRect(0, 4, 120, 12);
    g.fillStyle(0x37474f, 1);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        g.fillRect(14 + c * 25, 24 + r * 26, 16, 16);
      }
    }
    g.generateTexture('bldg_house', 120, 120);
    g.clear();

    // Local item
    g.fillStyle(0xffeb3b, 0.45);
    g.fillCircle(26, 26, 25);
    g.fillStyle(0xF7941D, 1);
    g.fillCircle(26, 26, 18);
    g.lineStyle(3, 0xffffff, 1);
    g.strokeCircle(26, 26, 18);
    g.generateTexture('local_item', 52, 52);
    g.clear();

    // Plane
    g.fillStyle(0xffffff, 1);
    g.fillEllipse(60, 22, 110, 16);
    g.fillStyle(0xd32f2f, 1);
    g.fillTriangle(10, 22, 26, 22, 6, 4);
    g.fillStyle(0xcfd8dc, 1);
    g.fillTriangle(46, 24, 76, 24, 34, 42);
    g.generateTexture('plane_real', 120, 46);
    g.clear();

    // Train (for Sawara course)
    g.fillStyle(0xdce1e5, 1);
    g.fillRoundedRect(0, 6, 180, 44, 6);
    g.fillStyle(0x1565c0, 1);
    g.fillRect(0, 34, 180, 8);
    g.fillStyle(0xfff59d, 1);
    g.fillRect(0, 30, 180, 4);
    g.fillStyle(0x263238, 1);
    for (let i = 0; i < 5; i++) g.fillRect(14 + i * 33, 12, 22, 15);
    g.generateTexture('train_real', 180, 52);
    g.clear();
  }
}
