export class RouteSelectScene extends Phaser.Scene {
  constructor() {
    super('RouteSelectScene');
  }

  create() {
    const { width, height } = this.scale;
    const data = this.cache.json.get('routesData');
    const routes = data ? data.routes : [];

    this.add.rectangle(width / 2, height / 2, width, height, 0xFFFCD5);

    this.add.text(width / 2, 40, 'コースとルールをえらぼう！', {
      fontSize: '30px', color: '#008C44', fontStyle: 'bold'
    }).setOrigin(0.5);

    // 4ルート一覧（フェーズ1では成田コースのみ選択可、他は準備中表示）
    routes.forEach((route, i) => {
      const x = i % 2 === 0 ? 250 : 710;
      const y = i < 2 ? 145 : 275;
      const isPlayable = route.id === 'narita';
      const colorInt = parseInt(route.color.replace('#', ''), 16);

      const card = this.add.rectangle(x, y, 420, 108, isPlayable ? colorInt : 0x999999)
        .setStrokeStyle(4, window.GAME_STATE.routeId === route.id ? 0x000000 : 0xffffff);

      if (isPlayable) {
        card.setInteractive({ useHandCursor: true });
        card.on('pointerdown', () => {
          window.GAME_STATE.routeId = route.id;
          this.scene.start('DepartureScene');
        });
      }

      this.add.text(x - 190, y - 36, `${i + 1}. ${route.name}（${route.distanceKm}km）`, {
        fontSize: '21px', color: '#ffffff', fontStyle: 'bold'
      });

      this.add.text(x - 190, y - 4, route.description, {
        fontSize: '14px', color: '#ffffff'
      });

      this.add.text(x - 190, y + 22, isPlayable ? '▶ タップしてスタート！' : '※フェーズ3で開放予定', {
        fontSize: '15px', color: '#FFFCD5', fontStyle: 'bold'
      });
    });

    // 時間帯・難易度・人数の表示（フェーズ3で切替を本格実装）
    this.add.text(width / 2, 380, '時間帯：朝（登校） ｜ 難易度：ふつう ｜ 1人プレイ', {
      fontSize: '18px', color: '#333333', fontStyle: 'bold'
    }).setOrigin(0.5);

    // もどるボタン
    const backBtn = this.add.rectangle(100, height - 45, 140, 44, 0x666666)
      .setInteractive({ useHandCursor: true });
    this.add.text(100, height - 45, '◀ もどる', {
      fontSize: '18px', color: '#ffffff', fontStyle: 'bold'
    }).setOrigin(0.5);
    backBtn.on('pointerdown', () => this.scene.start('TitleScene'));
  }
}
