export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    const { width, height } = this.scale;

    // 読み込みバーの表示
    this.add.text(width / 2, height / 2 - 40, 'よみこみちゅう...', {
      fontSize: '28px', color: '#ffffff', fontStyle: 'bold'
    }).setOrigin(0.5);

    const barBg = this.add.rectangle(width / 2, height / 2 + 10, 400, 24, 0x333333);
    const barFill = this.add.rectangle(width / 2 - 198, height / 2 + 10, 4, 20, 0x4FB848).setOrigin(0, 0.5);

    this.load.on('progress', (value) => {
      barFill.width = Math.max(4, 396 * value);
    });

    // コースデータを読み込み（相対パス）
    this.load.json('routesData', './data/routes.json');
  }

  create() {
    // 素材が無くても動くように「仮の絵（図形）」を自動生成しておく
    this.createFallbackTextures();

    // 読み込み完了後、タイトル画面へ
    this.scene.start('TitleScene');
  }

  createFallbackTextures() {
    // 白いマイクロバス（後ろ姿の仮絵）
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(0xffffff, 1);
    g.fillRoundedRect(0, 0, 120, 90, 12);
    g.lineStyle(3, 0x333333, 1);
    g.strokeRoundedRect(0, 0, 120, 90, 12);
    // リアガラス
    g.fillStyle(0x2c3e50, 1);
    g.fillRoundedRect(12, 12, 96, 36, 6);
    // テールランプ
    g.fillStyle(0xe53935, 1);
    g.fillRect(10, 62, 22, 14);
    g.fillRect(88, 62, 22, 14);
    // WG赤いワンポイント
    g.fillStyle(0xd32f2f, 1);
    g.fillRect(48, 56, 24, 16);
    g.generateTexture('bus_rear', 120, 90);
    g.clear();

    // バス停の標識（仮絵）
    g.fillStyle(0x555555, 1);
    g.fillRect(18, 25, 4, 55);
    g.fillStyle(0xF7941D, 1);
    g.fillCircle(20, 20, 18);
    g.lineStyle(3, 0xffffff, 1);
    g.strokeCircle(20, 20, 18);
    g.generateTexture('bus_stop', 40, 80);
    g.clear();
  }
}
