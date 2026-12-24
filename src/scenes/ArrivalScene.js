export class ArrivalScene extends Phaser.Scene {
  constructor() {
    super('ArrivalScene');
  }
  create() {
    const { width, height } = this.scale;
    this.add.image(width / 2, 150, `bg_sky_${window.GAME_STATE.timeOfDay}`).setDisplaySize(width, 300);
    this.add.rectangle(width / 2, height - 120, width, 240, 0xD7CCC8);
    this.add.rectangle(width / 2, 230, 520, 180, 0xE6C39C).setStrokeStyle(4, 0x008C44);
    this.add.text(width / 2, 180, 'WG wasegaku high school', {
      fontSize: '26px', color: '#ffffff', backgroundColor: '#005a2b', padding: { x: 16, y: 6 }
    }).setOrigin(0.5);
    this.add.text(width / 2, 75, '🎉 多古本校に無事到着！', {
      fontSize: '36px', color: '#ffffff', fontStyle: 'bold', stroke: '#008C44', strokeThickness: 6
    }).setOrigin(0.5);
    this.time.delayedCall(1600, () => this.scene.start('ResultScene'));
  }
}
