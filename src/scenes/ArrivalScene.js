export class ArrivalScene extends Phaser.Scene {
  constructor() {
    super('ArrivalScene');
  }
  create() {
    const { width, height } = this.scale;
    this.add.image(width / 2, height / 2, 'arrival_school').setDisplaySize(width, height);
    this.add.rectangle(width / 2, 78, 560, 68, 0x005a2b, 0.85).setStrokeStyle(3, 0xFFFCD5);
    this.add.text(width / 2, 78, '🎉 多古本校に無事到着！', {
      fontSize: '34px', color: '#ffffff', fontStyle: 'bold'
    }).setOrigin(0.5);
    this.time.delayedCall(2000, () => this.scene.start('ResultScene'));
  }
}
