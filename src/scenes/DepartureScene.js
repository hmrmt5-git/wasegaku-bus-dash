export class DepartureScene extends Phaser.Scene {
  constructor() {
    super('DepartureScene');
  }

  create() {
    const { width, height } = this.scale;
    const data = this.cache.json.get('routesData');
    const route = data.routes.find(r => r.id === window.GAME_STATE.routeId) || data.routes[0];

    this.add.rectangle(width / 2, height / 2, width, height, 0x87CEEB);
    this.add.rectangle(width / 2, height - 90, width, 180, 0x555555);

    this.add.text(width / 2, 110, `出発地：${route.stops[0].name}`, {
      fontSize: '34px', color: '#ffffff', fontStyle: 'bold', stroke: '#008C44', strokeThickness: 6
    }).setOrigin(0.5);

    this.add.text(width / 2, 170, '「さあ、多古本校へ向けて出発進行です！」', {
      fontSize: '20px', color: '#222222', backgroundColor: '#ffffff', padding: { x: 16, y: 8 }
    }).setOrigin(0.5);

    // バスが右へ走り出す仮演出
    const bus = this.add.image(150, height - 140, 'bus_rear');
    this.tweens.add({
      targets: bus,
      x: width + 100,
      duration: 1800,
      ease: 'Power2',
      onComplete: () => this.scene.start('RaceScene')
    });
  }
}
