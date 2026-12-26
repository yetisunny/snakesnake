import type { Sound } from '../audio/sound';
import type { SoundSettings } from '../audio/soundSettings';
import { byId, find, onClick, setText } from './dom';

/** The window with the loudness of the music and the effects. */
export class SoundPanel {
  private readonly dialog = byId('sound-dialog', HTMLDialogElement);
  private readonly muteButton = byId('btn-sound-mute');

  constructor(
    private readonly sound: Sound,
    onClose: () => void,
  ) {
    this.bindSlider('music');
    this.bindSlider('effects');
    // Something to hear, once the slider is let go.
    byId('sound-effects').addEventListener('change', () => {
      sound.click();
    });
    this.muteButton.addEventListener('click', () => {
      this.change({ muted: !sound.settings.muted });
    });
    onClick('btn-sound-close', () => {
      this.dialog.close();
    });
    this.dialog.addEventListener('click', ({ target }) => {
      // The dialog itself is only hit outside of its contents.
      if (target === this.dialog) this.dialog.close();
    });
    this.dialog.addEventListener('close', onClose);
    this.render();
  }

  open(): void {
    this.dialog.showModal();
  }

  private bindSlider(name: 'music' | 'effects'): void {
    const slider = byId(`sound-${name}`, HTMLInputElement);
    slider.value = String(Math.round(this.sound.settings[name] * 100));
    slider.addEventListener('input', () => {
      // Whoever moves a slider wants to hear it.
      this.change({ [name]: slider.valueAsNumber / 100, muted: false });
    });
  }

  private change(change: Partial<SoundSettings>): void {
    this.sound.set(change);
    this.render();
  }

  private render(): void {
    const { music, effects, muted } = this.sound.settings;
    setText(byId('sound-music-value'), percent(music));
    setText(byId('sound-effects-value'), percent(effects));
    setText(this.muteButton, muted ? 'Turn sound on' : 'Mute everything');
    setText(find(byId('opt-sound'), 'b'), muted ? 'MUTED' : `MUSIC ${percent(music)}`);
    byId('btn-sound').classList.toggle('is-muted', muted);
  }
}

function percent(loudness: number): string {
  return `${Math.round(loudness * 100)}%`;
}
