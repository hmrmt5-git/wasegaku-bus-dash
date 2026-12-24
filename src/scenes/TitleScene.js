export class TitleScene extends Phaser.Scene {
  constructor() {
    super('TitleScene');
  }

  create() {
    const { width, height } = this.scale;
    this.add.image(width / 2, 150, 'bg_sky_morning').setDisplaySize(width, 300);
    this.add.rectangle(width / 2, 420, width, 240, 0x4FB848);

    this.add.text(width / 2, 90, 'わせがく高等学校 多古本校', {
      fontSize: '22px', color: '#005a2b', fontStyle: 'bold', backgroundColor: '#FFFCD5', padding: { x: 14, y: 6 }
    }).setOrigin(0.5);

    this.add.text(width / 2, 160, 'わせがくバス・ダッシュ！', {
      fontSize: '48px', color: '#ffffff', fontStyle: 'bold', stroke: '#008C44', strokeThickness: 8
    }).setOrigin(0.5);

    this.add.text(width / 2, 215, '〜多古本校 爆走チャレンジ〜', {
      fontSize: '24px', color: '#FFFCD5', fontStyle: 'bold', stroke: '#005a2b', strokeThickness: 5
    }).setOrigin(0.5);

    this.add.image(width / 2, 320, 'bus_rear').setScale(0.95);

    const startBtn = this.add.rectangle(width / 2, 435, 290, 64, 0xF7941D)
      .setStrokeStyle(4, 0xffffff)
      .setInteractive({ useHandCursor: true });

    this.add.text(width / 2, 435, '▶ コース・モードをえらぶ', {
      fontSize: '22px', color: '#ffffff', fontStyle: 'bold'
    }).setOrigin(0.5);

    startBtn.on('pointerdown', () => this.scene.start('RouteSelectScene'));

    const helpBtn = this.add.rectangle(width - 110, 40, 170, 44, 0x008C44)
      .setStrokeStyle(2, 0xffffff)
      .setInteractive({ useHandCursor: true });
    this.add.text(width - 110, 40, '？ あそびかた', {
      fontSize: '18px', color: '#ffffff', fontStyle: 'bold'
    }).setOrigin(0.5);
    helpBtn.on('pointerdown', () => this.showHowToPlay());

    this.add.text(16, height - 26, 'フェーズ3：全4ルート・朝昼夕・難易度・2人対戦・ミニマップ実装版', {
      fontSize: '14px', color: '#ffffff'
    });
  }

  showHowToPlay() {
    const { width, height } = this.scale;
    const container = this.add.container(0, 0);
    const bg = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.72).setInteractive();
    const panel = this.add.rectangle(width / 2, height / 2, 780, 420, 0xffffff).setStrokeStyle(6, 0x008C44);
    const title = this.add.text(width / 2, 100, '🚌 バス停での乗せ方とルール（4ステップ）', {
      fontSize: '26px', color: '#008C44', fontStyle: 'bold'
    }).setOrigin(0.5);
    const steps = [
      '1. アクセル（1P: W / 2P: ↑）で発進！制限速度と赤信号を守ろう',
      '2. バス停が近づいたら左車線へ寄り、ガイドを見てスピードを落とそう',
      '3. 緑の「ここで止まる！」ゾーン内でブレーキ長押ししてピタリ停車！',
      '4. 全員乗せて多古本校へゴール！2人対戦はPC画面2分割で同時レース！'
    ].join('\n\n');
    const body = this.add.text(width / 2, 260, steps, {
      fontSize: '18px', color: '#222222', lineSpacing: 8, wordWrap: { width: 720 }
    }).setOrigin(0.5);
    const closeBtn = this.add.rectangle(width / 2, 425, 180, 48, 0xF7941D).setInteractive({ useHandCursor: true });
    const closeTxt = this.add.text(width / 2, 425, 'とじる', { fontSize: '22px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);
    closeBtn.on('pointerdown', () => container.destroy());
    container.add([bg, panel, title, body, closeBtn, closeTxt]);
  }
}
