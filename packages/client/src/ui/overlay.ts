import { LOOKS } from '../render/animals.ts';
import { lookPreview } from '../render/looks.ts';
import { SERVER_MAY_BE_ASLEEP } from '../net.ts';
import {
  DIFFICULTY_LABELS,
  GAME_NAME,
  LEVELS,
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
const LEVEL_KEY = 'toot-tube:level';

/** One line about each level, shown in the level pickers. */
const LEVEL_BLURBS: Record<string, string> = {
  'river-01': 'A calm warm-up',
  'river-02': 'Bump your way through the rocks',
  'river-03': 'Thorny branches at every bend',
  'river-04': 'A wide lake full of thorn balls',
  'river-05': 'A tight zig-zag canyon',
  'river-06': 'Everything at once',
  'river-07': 'Big rocks to bounce between',
  'river-08': 'Branches from both banks: weave through',
  'river-09': 'Walls of rocks: find the gaps',
  'river-10': 'Pick a side of the island',
  'river-11': 'The marathon finale',
};
const DIFFICULTY_ORDER: Difficulty[] = ['easy', 'normal', 'hard', 'chaos'];

export interface MenuActions {
  create(name: string, look: number): void;
  join(code: string, name: string, look: number): void;
  solo(levelId: string): void;
}

/** What the lobby shows about the voice chat. */
export interface VoiceView {
  supported: boolean;
  joined: boolean;
  micMuted: boolean;
  error: string;
  isPeerMuted(id: string): boolean;
}

export interface LobbyActions {
  joinVoice(): void;
  leaveVoice(): void;
  toggleMic(): void;
  togglePeer(id: string): void;
  setLook(look: number): void;
  setDifficulty(d: Difficulty): void;
  setLevel(levelId: string): void;
  start(): void;
  leave(): void;
}

/** Level last picked for solo play. */
export function loadLevelId(): string {
  try {
    return window.localStorage.getItem(LEVEL_KEY) ?? LEVELS[0]!.id;
  } catch {
    return LEVELS[0]!.id;
  }
}

function saveLevelId(id: string) {
  try {
    window.localStorage.setItem(LEVEL_KEY, id);
  } catch {
    // Storage blocked: the level is just not remembered.
  }
}

/** Grid of level buttons, numbered in play order. */
function levelPicker(selected: string, enabled: boolean, onPick: (id: string) => void): HTMLElement {
  return el('div', { className: 'levels' }, LEVELS.map((level, i) => {
    const b = el('button', { className: level.id === selected ? 'level selected' : 'level', disabled: !enabled }, [
      el('span', { className: 'level-num', textContent: `${i + 1}` }),
      el('span', { className: 'level-text' }, [
        el('span', { className: 'level-name', textContent: level.name }),
        el('span', { className: 'level-blurb', textContent: LEVEL_BLURBS[level.id] ?? '' }),
      ]),
    ]);
    b.addEventListener('click', () => onPick(level.id));
    return b;
  }));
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
    const look = LOOKS[i];
    const b = el('button', { className: i === selected ? 'look selected' : 'look' }, [
      lookPreview(i, 40),
      el('span', { className: 'look-name', textContent: look?.name ?? '' }),
    ]);
    b.setAttribute('aria-label', look ? `${look.name}, ${look.description}` : `Animal ${i + 1}`);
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
      err.textContent = SERVER_MAY_BE_ASLEEP
        ? 'Connecting... If nobody played for a while, the server can take up to a minute to wake up.'
        : 'Connecting...';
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
    const levelSelect = el('select', { className: 'level-select', title: 'Level for solo play' }, LEVELS.map((l, i) =>
      el('option', { value: l.id, textContent: `${i + 1}. ${l.name}` })));
    levelSelect.value = LEVELS.some((l) => l.id === loadLevelId()) ? loadLevelId() : LEVELS[0]!.id;
    levelSelect.addEventListener('change', () => saveLevelId(levelSelect.value));
    const solo = el('button', { className: 'ghost', textContent: 'Play solo' });
    solo.addEventListener('click', () => {
      saveName(name.value.trim());
      saveLevelId(levelSelect.value);
      actions.solo(levelSelect.value);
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
      el('div', { className: 'row solo-row' }, [levelSelect, solo]),
    ]);
    (urlCode ? code : name).focus();
  }

  showLobby(state: RoomStateView, me: string, roomId: string, voice: VoiceView, actions: LobbyActions) {
    const isHost = state.hostId === me;
    const players: HTMLElement[] = [];
    state.players.forEach((p, id) => {
      const keys = Array.from(state.seats).map((s, i) => (s.owner === id ? SEAT_KEYS[i] : null)).filter(Boolean).join(' ');
      const tags = [id === me ? 'you' : '', id === state.hostId ? 'host' : ''].filter(Boolean).join(', ');
      const voiceTag = !p.voice ? '' : p.micMuted ? 'mic off' : 'voice';
      const row = el('li', {}, [
        lookPreview(p.look ?? 0, 28),
        el('span', { className: 'name', textContent: p.name }),
        el('span', { className: 'character', textContent: LOOKS[p.look ?? 0]?.name ?? '' }),
        el('span', { className: 'tags', textContent: tags ? `(${tags})` : '' }),
        el('span', { className: p.micMuted ? 'voice-tag off' : 'voice-tag', textContent: voiceTag }),
        el('span', { className: 'keys', textContent: keys }),
      ]);
      row.dataset.id = id;
      // You can silence another player, for you only.
      if (id !== me && p.voice && voice.joined) {
        const muted = voice.isPeerMuted(id);
        const b = el('button', { className: 'ghost tiny', textContent: muted ? 'Unmute' : 'Mute' });
        b.addEventListener('click', () => actions.togglePeer(id));
        row.append(b);
      }
      players.push(row);
    });

    const voiceRow: Node[] = [];
    if (!voice.supported) {
      voiceRow.push(el('p', { className: 'hint', textContent: 'Voice chat needs the game to be opened over HTTPS or on localhost.' }));
    } else if (!voice.joined) {
      const join = el('button', { textContent: 'Join voice chat' });
      join.addEventListener('click', () => actions.joinVoice());
      voiceRow.push(join);
    } else {
      const mic = el('button', { textContent: voice.micMuted ? 'Unmute mic (V)' : 'Mute mic (V)' });
      if (voice.micMuted) mic.classList.add('selected');
      mic.addEventListener('click', () => actions.toggleMic());
      const leaveVoice = el('button', { className: 'ghost', textContent: 'Leave voice' });
      leaveVoice.addEventListener('click', () => actions.leaveVoice());
      voiceRow.push(el('div', { className: 'row voice-row' }, [mic, leaveVoice]));
    }
    if (voice.error) voiceRow.push(el('p', { className: 'error', textContent: voice.error }));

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
      ...voiceRow,
      el('div', { className: 'field' }, [el('span', { textContent: 'Your animal' }), lookPicker(state.players.get(me)?.look ?? 0, (l) => actions.setLook(l))]),
      el('p', { className: 'hint', textContent: 'Each seat has its own key. Hold your keys to fart.' }),
      el('h2', { textContent: 'Level' }),
      levelPicker(state.levelId, isHost, (id) => actions.setLevel(id)),
      el('h2', { textContent: 'Difficulty' }),
      difficulty,
      start,
      leave,
    ]);
  }

  /** Lights up the lobby rows of players who are talking (called a few times per second). */
  updateSpeaking(isSpeaking: (id: string) => boolean) {
    this.root.querySelectorAll<HTMLElement>('.players li[data-id]').forEach((li) => {
      li.classList.toggle('speaking', isSpeaking(li.dataset.id ?? ''));
    });
  }

  private render(children: Node[]) {
    this.root.replaceChildren(el('div', { className: 'panel' }, children));
    this.root.classList.add('open');
  }
}
