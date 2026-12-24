import { lookPreview } from '../render/looks.ts';
import { t } from '../i18n.ts';

/** One button per seat the player controls. */
export interface TouchSeat {
  index: number;
  key: string;
  look: number;
}

/** What the small top bar shows. */
export interface TouchBarState {
  leaveLabel: string;
  canRestart: boolean;
  canLobby: boolean;
  soundOn: boolean;
  mic: 'none' | 'on' | 'muted';
  /** Solo only: current difficulty, tap to change. */
  difficulty: string | null;
}

export interface TouchActions {
  leave(): void;
  restart(): void;
  lobby(): void;
  toggleSound(): void;
  toggleMic(): void;
  cycleDifficulty(): void;
}

/**
 * On-screen controls for phones and tablets. Each seat button works like its key: hold it to
 * fart. Pointer events with pointer capture let several fingers hold different buttons.
 */
export class TouchControls {
  /** Which seats are held right now, in seat order (merged with the keyboard by the scene). */
  readonly held = [false, false, false, false];
  private root = document.createElement('div');
  private seatBar = document.createElement('div');
  private topBar = document.createElement('div');
  private seatSignature = '';
  private barSignature = '';

  /** Touch screens (or ?touch=1 in the URL, to try it with a mouse). */
  static get enabled(): boolean {
    const forced = new URLSearchParams(location.search).get('touch') === '1';
    return forced || window.matchMedia('(pointer: coarse)').matches;
  }

  constructor(private actions: TouchActions) {
    this.root.id = 'touch';
    this.seatBar.className = 'seat-bar';
    this.topBar.className = 'top-bar';
    const rotate = document.createElement('div');
    rotate.className = 'rotate-hint';
    rotate.textContent = t().turnPhone;
    this.root.append(this.topBar, this.seatBar, rotate);
    // Long-press menus and text selection would get in the way of holding buttons.
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    document.body.append(this.root);
  }

  setSeats(seats: TouchSeat[]) {
    const signature = seats.map((s) => `${s.index}:${s.look}`).join();
    if (signature === this.seatSignature) return;
    this.seatSignature = signature;
    this.held.fill(false);
    // Two groups, one per thumb. With all four seats (solo): W + A on the left, D + S on the right.
    const order = seats.length === 4 ? [0, 3, 1, 2].map((i) => seats.find((s) => s.index === i)!) : seats;
    const half = Math.ceil(order.length / 2);
    const left = seats.length === 1 ? [] : order.slice(0, half);
    const right = seats.length === 1 ? order : order.slice(half);
    const group = (list: TouchSeat[]) => {
      const g = document.createElement('div');
      g.className = 'seat-group';
      g.append(...list.map((s) => this.seatButton(s)));
      return g;
    };
    this.seatBar.replaceChildren(group(left), group(right));
  }

  setBar(state: TouchBarState) {
    const signature = JSON.stringify(state);
    if (signature === this.barSignature) return;
    this.barSignature = signature;
    const buttons: HTMLButtonElement[] = [this.barButton(state.leaveLabel, () => this.actions.leave())];
    if (state.difficulty) buttons.push(this.barButton(state.difficulty, () => this.actions.cycleDifficulty()));
    if (state.canRestart) buttons.push(this.barButton(t().restart, () => this.actions.restart()));
    if (state.canLobby) buttons.push(this.barButton(t().lobby, () => this.actions.lobby()));
    buttons.push(this.barButton(state.soundOn ? t().soundOn : t().soundOff, () => this.actions.toggleSound(), !state.soundOn));
    if (state.mic !== 'none') {
      buttons.push(this.barButton(state.mic === 'on' ? t().micOn : t().micOff, () => this.actions.toggleMic(), state.mic === 'muted'));
    }
    this.topBar.replaceChildren(...buttons);
  }

  destroy() {
    this.root.remove();
  }

  private seatButton(seat: TouchSeat): HTMLButtonElement {
    const b = document.createElement('button');
    b.className = 'seat';
    b.setAttribute('aria-label', t().fartSeat(seat.key));
    const key = document.createElement('span');
    key.textContent = seat.key;
    b.append(lookPreview(seat.look, 44), key);
    const release = () => {
      this.held[seat.index] = false;
      b.classList.remove('down');
    };
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try {
        b.setPointerCapture(e.pointerId);
      } catch {
        // Some browsers refuse capture for synthetic pointers; holding still works.
      }
      this.held[seat.index] = true;
      b.classList.add('down');
    });
    b.addEventListener('pointerup', release);
    b.addEventListener('pointercancel', release);
    b.addEventListener('lostpointercapture', release);
    return b;
  }

  private barButton(label: string, onTap: () => void, off = false): HTMLButtonElement {
    const b = document.createElement('button');
    b.textContent = label;
    if (off) b.classList.add('off');
    b.addEventListener('click', onTap);
    return b;
  }
}
