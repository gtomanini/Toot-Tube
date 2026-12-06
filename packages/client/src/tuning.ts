import type { PhysicsConfig } from '@toot/shared';

interface SliderDef {
  key: keyof PhysicsConfig;
  label: string;
  min: number;
  max: number;
  step: number;
}

const SLIDERS: SliderDef[] = [
  { key: 'thrust', label: 'Fart thrust', min: 100, max: 1500, step: 10 },
  { key: 'linearDrag', label: 'Water drag', min: 0, max: 4, step: 0.05 },
  { key: 'angularDrag', label: 'Spin drag', min: 0, max: 5, step: 0.05 },
  { key: 'restitution', label: 'Bounce', min: 0, max: 1, step: 0.05 },
  { key: 'friction', label: 'Friction (spin on hit)', min: 0, max: 1, step: 0.05 },
  { key: 'fartAngleDeg', label: 'Fart angle (°)', min: 0, max: 45, step: 1 },
  { key: 'current', label: 'Current strength', min: 0, max: 2, step: 0.05 },
];

/** HTML panel to tune the physics live. Toggled with the T key. */
export class TuningPanel {
  private root: HTMLDivElement;
  private inputs = new Map<keyof PhysicsConfig, { input: HTMLInputElement; out: HTMLSpanElement }>();
  private json: HTMLPreElement;

  constructor(private getCfg: () => PhysicsConfig) {
    this.root = document.createElement('div');
    this.root.id = 'tuning';
    this.root.innerHTML = '<h3>Physics tuning</h3>';
    for (const s of SLIDERS) {
      const row = document.createElement('label');
      const name = document.createElement('span');
      name.textContent = s.label;
      const out = document.createElement('span');
      out.className = 'val';
      const input = document.createElement('input');
      input.type = 'range';
      input.min = String(s.min);
      input.max = String(s.max);
      input.step = String(s.step);
      input.addEventListener('input', () => {
        this.getCfg()[s.key] = Number(input.value);
        this.refresh();
      });
      // Keep the slider from stealing the game keys.
      input.addEventListener('keydown', (e) => e.preventDefault());
      row.append(name, out, input);
      this.root.append(row);
      this.inputs.set(s.key, { input, out });
    }
    this.json = document.createElement('pre');
    this.root.append(this.json);
    document.body.append(this.root);
    this.refresh();
  }

  toggle() {
    this.root.classList.toggle('open');
  }

  refresh() {
    const cfg = this.getCfg();
    for (const [key, { input, out }] of this.inputs) {
      input.value = String(cfg[key]);
      out.textContent = String(Math.round(cfg[key] * 100) / 100);
    }
    this.json.textContent = JSON.stringify(cfg);
  }
}
