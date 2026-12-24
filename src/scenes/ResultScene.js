export class ResultScene extends Phaser.Scene {
  constructor() {
    super('ResultScene');
  }

  create() {
    const { width, height } = this.scale;
    const res = window.GAME_STATE.lastResult || {
      routeName: '成田・富里コース', timeSec: '0.0', passengers: 0, totalStudents: 6, safetyScore: 100, score: 0
    };

    const key = `wasegaku_best_${window.GAME_STATE.routeId}`;
    const prevBest = parseFloat(localStorage.getItem(key) || '9999');
    const current = parseFloat(res.timeSec);
    if (current > 0 && current < prevBest) {
      localStorage.setItem(key, current.toFixed(1));
    }
    const bestText = localStorage.getItem(key) || res.timeSec;

    // 総合ランク判定（速いだけではSにならない：安全運転度×乗車人数×タイム）
    let rank = 'C';
    let comment = 'まずは安全運転とバス停での停車を意識してみよう！';
    if (res.passengers >= res.totalStudents && res.safetyScore >= 85) {
      rank = 'S';
      comment = '完璧な安全運転＆全員乗車！最高のスクールバス運転手です✨';
    } else if (res.passengers >= Math.ceil(res.totalStudents * 0.5) && res.safetyScore >= 70) {
      rank = 'A';
      comment = 'とても上手な運転でした！あと少しで最高ランクSです！';
    } else if (res.safetyScore >= 50) {
      rank = 'B';
      comment = '無事に学校へ到着！次は生徒を全員乗せてみよう！';
    }

    this.add.rectangle(width / 2, height / 2, width, height, 0xFFFCD5);

    this.add.text(width / 2, 56, 'ゴール結果発表！', {
      fontSize: '36px', color: '#008C44', fontStyle: 'bold'
    }).setOrigin(0.5);

    this.add.text(width / 2, 128, `総合ランク：${rank}`, {
      fontSize: '46px', color: '#F7941D', fontStyle: 'bold', stroke: '#ffffff', strokeThickness: 6
    }).setOrigin(0.5);

    const summary = [
      `コース：${res.routeName}`,
      `タイム：${res.timeSec} 秒（ベスト：${bestText} 秒）`,
      `安全運転度：${res.safetyScore} 点 ／ 乗車人数：${res.passengers} / ${res.totalStudents} 人`,
      `スコア：${res.score} 点`
    ].join('\n');

    this.add.text(width / 2, 245, summary, {
      fontSize: '21px', color: '#222222', align: 'center', lineSpacing: 10
    }).setOrigin(0.5);

    this.add.text(width / 2, 355, comment, {
      fontSize: '18px', color: '#005a2b', fontStyle: 'bold', backgroundColor: '#ffffff', padding: { x: 14, y: 8 }
    }).setOrigin(0.5);

    const retryBtn = this.add.rectangle(width / 2 - 140, 445, 220, 56, 0xF7941D)
      .setInteractive({ useHandCursor: true });
    this.add.text(width / 2 - 140, 445, 'もう一度あそぶ', {
      fontSize: '22px', color: '#ffffff', fontStyle: 'bold'
    }).setOrigin(0.5);
    retryBtn.on('pointerdown', () => this.scene.start('DepartureScene'));

    const titleBtn = this.add.rectangle(width / 2 + 140, 445, 220, 56, 0x008C44)
      .setInteractive({ useHandCursor: true });
    this.add.text(width / 2 + 140, 445, 'タイトルへ', {
      fontSize: '22px', color: '#ffffff', fontStyle: 'bold'
    }).setOrigin(0.5);
    titleBtn.on('pointerdown', () => this.scene.start('TitleScene'));
  }
}
