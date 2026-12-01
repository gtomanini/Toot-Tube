import {
  DIFFICULTY_LABELS,
  GAME_NAME,
  MAX_NAME_LENGTH,
  MAX_PLAYERS,
  ROOM_CODE_LENGTH,
  SEAT_KEYS,
  normalizeRoomCode,
  type Difficulty,
  type RoomStateView,
} from '@toot/shared';

const NAME_KEY = 'toot-tube:name';
const DIFFICULTY_ORDER: Difficulty[] = ['easy', 'normal', 'hard', 'chaos'];

export interface MenuActions {
  create(name: string): void;
  join(code: string, name: string): void;
  solo(): void;
}

export interface LobbyActions {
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
    const create = el('button', { className: 'primary', textContent: 'Create room' });
    create.addEventListener('click', guard(() => actions.create(name.value.trim())));
    const join = el('button', { textContent: 'Join' });
    const doJoin = () => {
      if (normalizeRoomCode(code.value).length !== ROOM_CODE_LENGTH) {
        err.classList.remove('info');
        err.textContent = `Enter the ${ROOM_CODE_LENGTH}-letter room code.`;
        return;
      }
      guard(() => actions.join(code.value, name.value.trim()))();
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
