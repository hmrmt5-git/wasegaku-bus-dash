export class TitleScene extends Phaser.Scene {
  constructor() {
    super('TitleScene');
  }

  create() {
    const { width, height } = this.scale;

    // 爽やかな背景
    this.add.rectangle(width / 2, height / 2, width, height, 0x4FB848);
    this.add.rectangle(width / 2, height * 0.35, width, height * 0.7, 0x87CEEB);

    // タイトルロゴ（仮テキスト）
    this.add.text(width / 2, 110, 'わせがく高等学校 多古本校', {
      fontSize: '22px', color: '#005a2b', fontStyle: 'bold', backgroundColor: '#FFFCD5', padding: { x: 14, y: 6 }
    }).setOrigin(0.5);

    this.add.text(width / 2, 180, 'わせがくバス・ダッシュ！', {
      fontSize: '48px', color: '#ffffff', fontStyle: 'bold', stroke: '#008C44', strokeThickness: 8
    }).setOrigin(0.5);

    this.add.text(width / 2, 235, '〜多古本校 爆走チャレンジ〜', {
      fontSize: '24px', color: '#FFFCD5', fontStyle: 'bold', stroke: '#005a2b', strokeThickness: 5
    }).setOrigin(0.5);

    // 仮のバスを表示
    this.add.image(width / 2, 330, 'bus_rear').setScale(1.1);

    // スタートボタン
    const startBtn = this.add.rectangle(width / 2, 435, 280, 64, 0xF7941D)
      .setStrokeStyle(4, 0xffffff)
      .setInteractive({ useHandCursor: true });

    this.add.text(width / 2, 435, '▶ コースをえらぶ', {
      fontSize: '26px', color: '#ffffff', fontStyle: 'bold'
    }).setOrigin(0.5);

    startBtn.on('pointerdown', () => {
      this.scene.start('RouteSelectScene');
    });

    // あそびかたボタン
    const helpBtn = this.add.rectangle(width - 110, 40, 170, 44, 0x008C44)
      .setStrokeStyle(2, 0xffffff)
      .setInteractive({ useHandCursor: true });
    this.add.text(width - 110, 40, '？ あそびかた', {
      fontSize: '18px', color: '#ffffff', fontStyle: 'bold'
    }).setOrigin(0.5);

    helpBtn.on('pointerdown', () => this.showHowToPlay());

    // フェーズ1表示
    this.add.text(16, height - 26, 'フェーズ1：土台テスト版（仮描画）', {
      fontSize: '14px', color: '#ffffff'
    });
  }

  showHowToPlay() {
    const { width, height } = this.scale;
    const container = this.add.container(0, 0);

    const bg = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.7).setInteractive();
    const panel = this.add.rectangle(width / 2, height / 2, 740, 400, 0xffffff).setStrokeStyle(6, 0x008C44);

    const title = this.add.text(width / 2, 110, '🚌 バス停での乗せ方（4ステップ）', {
      fontSize: '28px', color: '#008C44', fontStyle: 'bold'
    }).setOrigin(0.5);

    const steps = [
      '1. アクセル（↑キー または 画面右ボタン）で安全に走ろう！',
      '2. バス停が近づいたら、スピードを落とそう！',
      '3. 「ここで止まる！」ゾーンでブレーキを長押ししてピタリ停車！',
      '4. 生徒が全員乗ったら、多古本校へ安全にゴールしよう！'
    ].join('\n\n');

    const body = this.add.text(width / 2, 265, steps, {
      fontSize: '20px', color: '#222222', lineSpacing: 8
    }).setOrigin(0.5);

    const closeBtn = this.add.rectangle(width / 2, 420, 180, 48, 0xF7941D)
      .setInteractive({ useHandCursor: true });
    const closeTxt = this.add.text(width / 2, 420, 'とじる', {
      fontSize: '22px', color: '#ffffff', fontStyle: 'bold'
    }).setOrigin(0.5);

    closeBtn.on('pointerdown', () => container.destroy());

    container.add([bg, panel, title, body, closeBtn, closeTxt]);
  }
}
