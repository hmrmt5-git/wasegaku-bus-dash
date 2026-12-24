export class ResultScene extends Phaser.Scene {
  constructor() {
    super('ResultScene');
  }

  create() {
    const { width, height } = this.scale;
    const res = window.GAME_STATE.lastResult || {
      routeName: '成田・富里コース', timeSec: '0.0', passengers: 0, safetyScore: 100
    };

    // 端末内（localStorage）にベストタイムを保存（個人情報は一切なし）
    const key = `wasegaku_best_${window.GAME_STATE.routeId}`;
    const prevBest = parseFloat(localStorage.getItem(key) || '9999');
    const current = parseFloat(res.timeSec);
    if (current > 0 && current < prevBest) {
      localStorage.setItem(key, current.toFixed(1));
    }
    const bestText = localStorage.getItem(key) || res.timeSec;

    this.add.rectangle(width / 2, height / 2, width, height, 0xFFFCD5);

    this.add.text(width / 2, 70, 'ゴール結果発表！', {
      fontSize: '38px', color: '#008C44', fontStyle: 'bold'
    }).setOrigin(0.5);

    const summary = [
      `コース：${res.routeName}`,
      `タイム：${res.timeSec} 秒（ベスト：${bestText} 秒）`,
      `安全運転度：${res.safetyScore} 点`,
      `乗車人数：${res.passengers} 人（※フェーズ2でバス停停車を実装）`
    ].join('\n\n');

    this.add.text(width / 2, 240, summary, {
      fontSize: '24px', color: '#222222', align: 'center'
    }).setOrigin(0.5);

    // もう一度ボタン
    const retryBtn = this.add.rectangle(width / 2 - 140, 440, 220, 56, 0xF7941D)
      .setInteractive({ useHandCursor: true });
    this.add.text(width / 2 - 140, 440, 'もう一度あそぶ', {
      fontSize: '22px', color: '#ffffff', fontStyle: 'bold'
    }).setOrigin(0.5);
    retryBtn.on('pointerdown', () => this.scene.start('DepartureScene'));

    // タイトルへボタン
    const titleBtn = this.add.rectangle(width / 2 + 140, 440, 220, 56, 0x008C44)
      .setInteractive({ useHandCursor: true });
    this.add.text(width / 2 + 140, 440, 'タイトルへ', {
      fontSize: '22px', color: '#ffffff', fontStyle: 'bold'
    }).setOrigin(0.5);
    titleBtn.on('pointerdown', () => this.scene.start('TitleScene'));
  }
}
