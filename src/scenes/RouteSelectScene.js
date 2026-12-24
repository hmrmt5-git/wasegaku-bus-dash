export class RouteSelectScene extends Phaser.Scene {
  constructor() {
    super('RouteSelectScene');
  }

  create() {
    const { width, height } = this.scale;
    const data = this.cache.json.get('routesData');
    this.routes = data ? data.routes : [];

    this.add.rectangle(width / 2, height / 2, width, height, 0xFFFCD5);
    this.add.text(width / 2, 32, 'コースとモードをえらぼう！', {
      fontSize: '28px', color: '#008C44', fontStyle: 'bold'
    }).setOrigin(0.5);

    this.routeCards = [];
    this.routes.forEach((route, i) => {
      const x = i % 2 === 0 ? 250 : 710;
      const y = i < 2 ? 120 : 228;
      const colorInt = parseInt(route.color.replace('#', ''), 16);

      const card = this.add.rectangle(x, y, 420, 94, colorInt)
        .setStrokeStyle(5, window.GAME_STATE.routeId === route.id ? 0x111111 : 0xffffff)
        .setInteractive({ useHandCursor: true });

      card.on('pointerdown', () => {
        window.GAME_STATE.routeId = route.id;
        this.refreshHighlights();
      });

      this.add.text(x - 195, y - 34, `${i + 1}. ${route.name}（${route.distanceKm}km）`, {
        fontSize: '20px', color: '#ffffff', fontStyle: 'bold'
      });
      this.add.text(x - 195, y - 4, route.description, {
        fontSize: '13px', color: '#ffffff'
      });
      const best = localStorage.getItem(`wasegaku_best_${route.id}`);
      this.add.text(x - 195, y + 18, best ? `🏆 ベストタイム: ${best}秒` : '🆕 未挑戦コース', {
        fontSize: '13px', color: '#FFFCD5', fontStyle: 'bold'
      });

      this.routeCards.push({ id: route.id, card });
    });

    // オプション選択（時間帯・難易度・人数）
    this.optionButtons = [];
    this.createOptionRow(315, '時間帯：', 'timeOfDay', [
      { value: 'morning', label: '🌅 朝（登校）' },
      { value: 'noon', label: '☀️ 昼（快晴）' },
      { value: 'evening', label: '🌇 夕方（下校）' }
    ]);
    this.createOptionRow(368, '難易度：', 'difficulty', [
      { value: 'easy', label: 'かんたん' },
      { value: 'normal', label: 'ふつう' },
      { value: 'hard', label: 'むずかしい（雨）' }
    ]);
    this.createOptionRow(421, '人数：', 'players', [
      { value: 1, label: '1人プレイ' },
      { value: 2, label: '2人対戦（画面2分割）' }
    ]);

    // スタート＆もどる
    const backBtn = this.add.rectangle(100, height - 42, 140, 44, 0x666666).setInteractive({ useHandCursor: true });
    this.add.text(100, height - 42, '◀ もどる', { fontSize: '18px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);
    backBtn.on('pointerdown', () => this.scene.start('TitleScene'));

    const goBtn = this.add.rectangle(width - 150, height - 42, 240, 50, 0x008C44)
      .setStrokeStyle(3, 0xffffff)
      .setInteractive({ useHandCursor: true });
    this.add.text(width - 150, height - 42, '🚌 出発する！', { fontSize: '22px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);
    goBtn.on('pointerdown', () => this.scene.start('DepartureScene'));

    this.refreshHighlights();
  }

  createOptionRow(y, title, stateKey, choices) {
    this.add.text(60, y, title, { fontSize: '18px', color: '#222222', fontStyle: 'bold' }).setOrigin(0, 0.5);
    let x = 230;
    choices.forEach(ch => {
      const w = ch.label.length > 8 ? 220 : 155;
      const btn = this.add.rectangle(x, y, w, 38, 0xffffff)
        .setStrokeStyle(3, 0x008C44)
        .setInteractive({ useHandCursor: true });
      const txt = this.add.text(x, y, ch.label, { fontSize: '16px', color: '#222222', fontStyle: 'bold' }).setOrigin(0.5);
      btn.on('pointerdown', () => {
        window.GAME_STATE[stateKey] = ch.value;
        this.refreshHighlights();
      });
      this.optionButtons.push({ stateKey, value: ch.value, btn, txt });
      x += w + 18;
    });
  }

  refreshHighlights() {
    this.routeCards.forEach(rc => {
      rc.card.setStrokeStyle(5, window.GAME_STATE.routeId === rc.id ? 0x111111 : 0xffffff);
    });
    this.optionButtons.forEach(ob => {
      const active = window.GAME_STATE[ob.stateKey] === ob.value;
      ob.btn.setFillStyle(active ? 0x008C44 : 0xffffff);
      ob.txt.setColor(active ? '#ffffff' : '#222222');
    });
  }
}
