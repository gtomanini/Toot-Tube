import { LOOKS } from '../render/animals.ts';
import { lookPreview } from '../render/looks.ts';
import {
  DIFFICULTY_LABELS,
  GAME_NAME,
  LOOK_COUNT,
  MAX_NAME_LENGTH,
  MAX_PLAYERS,
  ROOM_CODE_LENGTH,
  SEAT_KEYS,
  normalizeRoomCode,
  sanitizeLook,
  type Difficulty,
  type RoomStateView,
} from '@toot/shared';

const NAME_KEY = 'toot-tube:name';
const LOOK_KEY = 'toot-tube:look';
const DIFFICULTY_ORDER: Difficulty[] = ['easy', 'normal', 'hard', 'chaos'];

export interface MenuActions {
  create(name: string, look: number): void;
  join(code: string, name: string, look: number): void;
  solo(): void;
}

export interface LobbyActions {
  setLook(look: number): void;
  setDifficulty(d: Difficulty): void;
  start(): void;
  leave(): void;
}

function loadName(): string {
  try {
    return window.localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveName(name: string) {
  try {
    window.localStorage.setItem(NAME_KEY, name);
  } catch {
    // Storage blocked: the name is just not remembered.
  }
}

/** The look this player picked last time (also used for solo races). */
export function loadLook(): number {
  try {
    return sanitizeLook(Number(window.localStorage.getItem(LOOK_KEY) ?? 0));
  } catch {
    return 0;
  }
}

function saveLook(look: number) {
  try {
    window.localStorage.setItem(LOOK_KEY, String(look));
  } catch {
    // Storage blocked: the look is just not remembered.
  }
}

/** Row of animal buttons; the selected one is highlighted. */
function lookPicker(selected: number, onPick: (look: number) => void): HTMLElement {
  const row = el('div', { className: 'looks' });
  for (let i = 0; i < LOOK_COUNT; i++) {
    const b = el('button', { className: i === selected ? 'look selected' : 'look', title: LOOKS[i]?.name ?? '' }, [lookPreview(i, 40)]);
    b.setAttribute('aria-label', LOOKS[i]?.name ?? `Animal ${i + 1}`);
    b.addEventListener('click', () => {
      saveLook(i);
      row.querySelectorAll('.look').forEach((n, k) => n.classList.toggle('selected', k === i));
      onPick(i);
    });
    row.append(b);
  }
  return row;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, children: (Node | string)[] = []): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

/** HTML screens drawn over the game canvas: main menu and room lobby. */
export class Overlay {
  private root = el('div', { id: 'overlay' });
  private busy = false;

  constructor() {
    document.body.append(this.root);
  }

  hide() {
    this.root.replaceChildren();
    this.root.classList.remove('open');
  }

  showMenu(actions: MenuActions, error = '') {
    this.busy = false;
    const name = el('input', { type: 'text', maxLength: MAX_NAME_LENGTH, placeholder: 'Your name', value: loadName() });
    const urlCode = normalizeRoomCode(new URLSearchParams(location.search).get('room') ?? '');
    const code = el('input', { type: 'text', maxLength: ROOM_CODE_LENGTH, placeholder: 'CODE', value: urlCode, className: 'code-input' });
    code.addEventListener('input', () => { code.value = normalizeRoomCode(code.value); });
    const err = el('p', { className: 'error', textContent: error });

    const guard = (fn: () => void) => () => {
      if (this.busy) return;
      saveName(name.value.trim());
      this.busy = true;
      err.textContent = 'Connecting...';
      err.classList.add('info');
      fn();
    };
    let look = loadLook();
    const picker = lookPicker(look, (l) => { look = l; });
    const create = el('button', { className: 'primary', textContent: 'Create room' });
    create.addEventListener('click', guard(() => actions.create(name.value.trim(), look)));
    const join = el('button', { textContent: 'Join' });
    const doJoin = () => {
      if (normalizeRoomCode(code.value).length !== ROOM_CODE_LENGTH) {
        err.classList.remove('info');
        err.textContent = `Enter the ${ROOM_CODE_LENGTH}-letter room code.`;
        return;
      }
      guard(() => actions.join(code.value, name.value.trim(), look))();
    };
    join.addEventListener('click', doJoin);
    code.addEventListener('keydown', (e) => { if (e.key === 'Enter') doJoin(); });
    const solo = el('button', { className: 'ghost', textContent: 'Play solo (offline)' });
    solo.addEventListener('click', () => {
      saveName(name.value.trim());
      actions.solo();
    });

    this.render([
      el('h1', { textContent: GAME_NAME }),
      el('p', { className: 'tagline', textContent: 'Hold to fart. Steer the tube together.' }),
      el('label', {}, ['Name', name]),
      el('div', { className: 'field' }, [el('span', { textContent: 'Your animal' }), picker]),
      create,
      el('div', { className: 'divider', textContent: 'or join a friend' }),
      el('div', { className: 'row' }, [code, join]),
      err,
      solo,
    ]);
    (urlCode ? code : name).focus();
  }

  showLobby(state: RoomStateView, me: string, roomId: string, actions: LobbyActions) {
    const isHost = state.hostId === me;
    const players: HTMLElement[] = [];
    state.players.forEach((p, id) => {
      const keys = Array.from(state.seats).map((s, i) => (s.owner === id ? SEAT_KEYS[i] : null)).filter(Boolean).join(' ');
      const tags = [id === me ? 'you' : '', id === state.hostId ? 'host' : ''].filter(Boolean).join(', ');
      players.push(el('li', {}, [
        lookPreview(p.look ?? 0, 28),
        el('span', { className: 'name', textContent: p.name }),
        el('span', { className: 'tags', textContent: tags ? `(${tags})` : '' }),
        el('span', { className: 'keys', textContent: keys }),
      ]));
    });

    const difficulty = el('div', { className: 'row segmented' }, DIFFICULTY_ORDER.map((d) => {
      const b = el('button', { textContent: DIFFICULTY_LABELS[d], disabled: !isHost });
      if (d === state.difficulty) b.classList.add('selected');
      b.addEventListener('click', () => actions.setDifficulty(d));
      return b;
    }));

    const link = `${location.origin}${location.pathname}?room=${roomId}`;
    const copy = el('button', { className: 'ghost small', textContent: 'Copy invite link' });
    copy.addEventListener('click', () => {
      void navigator.clipboard?.writeText(link).then(() => { copy.textContent = 'Link copied'; }, () => { copy.textContent = link; });
    });

    const start = isHost
      ? el('button', { className: 'primary', textContent: 'Start race' })
      : el('p', { className: 'info', textContent: 'Waiting for the host to start...' });
    if (isHost) start.addEventListener('click', () => actions.start());
    const leave = el('button', { className: 'ghost', textContent: 'Leave room' });
    leave.addEventListener('click', () => actions.leave());

    this.render([
      el('h1', { textContent: GAME_NAME }),
      el('div', { className: 'room-code' }, [el('span', { textContent: 'Room code' }), el('strong', { textContent: roomId })]),
      copy,
      el('h2', { textContent: `Players ${state.players.size}/${MAX_PLAYERS}` }),
      el('ul', { className: 'players' }, players),
      el('div', { className: 'field' }, [el('span', { textContent: 'Your animal' }), lookPicker(state.players.get(me)?.look ?? 0, (l) => actions.setLook(l))]),
      el('p', { className: 'hint', textContent: 'Each seat has its own key. Hold your keys to fart.' }),
      el('h2', { textContent: 'Difficulty' }),
      difficulty,
      start,
      leave,
    ]);
  }

  private render(children: Node[]) {
    this.root.replaceChildren(el('div', { className: 'panel' }, children));
    this.root.classList.add('open');
  }
}
