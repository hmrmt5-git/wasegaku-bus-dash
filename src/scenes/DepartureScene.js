export class DepartureScene extends Phaser.Scene {
  constructor() {
    super('DepartureScene');
  }

  create() {
    const { width, height } = this.scale;
    const data = this.cache.json.get('routesData');
    const route = data.routes.find(r => r.id === window.GAME_STATE.routeId) || data.routes[0];
    const skyKey = `bg_sky_${window.GAME_STATE.timeOfDay}`;

    this.add.image(width / 2, 150, skyKey).setDisplaySize(width, 300);
    this.add.rectangle(width / 2, height - 120, width, 240, 0x555555);

    this.add.text(width / 2, 95, `${route.name} ／ 出発地：${route.stops[0].name}`, {
      fontSize: '30px', color: '#ffffff', fontStyle: 'bold', stroke: '#008C44', strokeThickness: 6
    }).setOrigin(0.5);

    const modeLabel = window.GAME_STATE.players === 2 ? '2人対戦モード（上:1P WASD / 下:2P 矢印）' : '1人プレイモード';
    this.add.text(width / 2, 155, modeLabel, {
      fontSize: '18px', color: '#222222', backgroundColor: '#FFFCD5', padding: { x: 14, y: 6 }
    }).setOrigin(0.5);

    const bus = this.add.image(150, height - 130, 'bus_rear');
    this.tweens.add({
      targets: bus,
      x: width + 100,
      duration: 1400,
      ease: 'Power2',
      onComplete: () => this.scene.start('RaceScene')
    });
  }
}
