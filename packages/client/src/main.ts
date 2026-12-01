import Phaser from 'phaser';
import { App } from './app.ts';
import { BackdropScene } from './scenes/Backdrop.ts';
import { GameScene } from './scenes/Game.ts';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#58b4e0',
  antialias: true,
  scale: {
    mode: Phaser.Scale.RESIZE,
    width: window.innerWidth,
    height: window.innerHeight,
  },
  scene: [BackdropScene, GameScene],
});

game.events.once(Phaser.Core.Events.READY, () => {
  const app = new App(game);
  // Dev-only hook for debugging from the browser console.
  if (import.meta.env.DEV) (window as unknown as { __app: App }).__app = app;
  app.start();
});
