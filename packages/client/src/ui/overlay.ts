import { LOOKS } from '../render/animals.ts';
import { lookPreview } from '../render/looks.ts';
import { SERVER_MAY_BE_ASLEEP } from '../net.ts';
import { LANGUAGES, language, languageName, levelBlurb, levelName, playerName, setLanguage, t } from '../i18n.ts';
import {
  GAME_NAME,
  LEVELS,
  LOOK_COUNT,
  MAX_NAME_LENGTH,
  MAX_PLAYERS,
  ROOM_CODE_LENGTH,
  SEAT_KEYS,
  normalizeRoomCode,
  type Difficulty,
  type RoomStateView,
} from '@toot/shared';

const NAME_KEY = 'toot-tube:name';
const LOOK_KEY = 'toot-tube:look';
const LEVEL_KEY = 'toot-tube:level';

const DIFFICULTY_ORDER: Difficulty[] = ['easy', 'normal', 'hard', 'chaos'];

export interface MenuActions {
  create(name: string, look: number): void;
  join(code: string, name: string, look: number): void;
  solo(levelId: string): void;
  /** The language changed: draw the menu again. */
  languageChanged(): void;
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
  /** The language changed: draw the lobby again. */
  languageChanged(): void;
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
        el('span', { className: 'level-name', textContent: levelName(level) }),
        el('span', { className: 'level-blurb', textContent: levelBlurb(level) }),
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

/**
 * The look this player picked last time (also used for solo races).
 * Saved by name, so that adding or removing characters does not change it.
 */
export function loadLook(): number {
  try {
    return Math.max(0, LOOKS.findIndex((l) => l.name === window.localStorage.getItem(LOOK_KEY)));
  } catch {
    return 0;
  }
}

function saveLook(look: number) {
  try {
    window.localStorage.setItem(LOOK_KEY, LOOKS[look]?.name ?? '');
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
    b.setAttribute('aria-label', look ? `${look.name}, ${t().animals[look.name] ?? ''}` : '');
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

/** Small English / Português switch at the top of the menu and the lobby. */
function languageSwitch(onChange: () => void): HTMLElement {
  const row = el('div', { className: 'languages' }, LANGUAGES.map((l) => {
    const b = el('button', { className: l === language() ? 'selected' : '', textContent: languageName(l), lang: l });
    b.setAttribute('aria-pressed', String(l === language()));
    b.addEventListener('click', () => {
      if (l === language()) return;
      setLanguage(l);
      onChange();
    });
    return b;
  }));
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', t().languageLabel);
  return row;
}

/** HTML screens drawn over the game canvas: main menu and room lobby. */
export class Overlay {
  private root = el('div', { id: 'overlay' });
  private busy = false;
  /** Room code typed so far, kept when the menu is drawn again in another language. */
  private typedCode: string | null = null;

  constructor() {
    document.body.append(this.root);
  }

  hide() {
    this.typedCode = null;
    this.root.replaceChildren();
    this.root.classList.remove('open');
  }

  showMenu(actions: MenuActions, error = '') {
    this.busy = false;
    const name = el('input', { type: 'text', maxLength: MAX_NAME_LENGTH, placeholder: t().yourName, value: loadName() });
    const urlCode = this.typedCode ?? normalizeRoomCode(new URLSearchParams(location.search).get('room') ?? '');
    const code = el('input', { type: 'text', maxLength: ROOM_CODE_LENGTH, placeholder: t().codePlaceholder, value: urlCode, className: 'code-input' });
    code.addEventListener('input', () => { this.typedCode = code.value = normalizeRoomCode(code.value); });
    const err = el('p', { className: 'error', textContent: error });

    const guard = (fn: () => void) => () => {
      if (this.busy) return;
      saveName(name.value.trim());
      this.busy = true;
      err.textContent = SERVER_MAY_BE_ASLEEP
        ? t().connectingAsleep
        : t().connecting;
      err.classList.add('info');
      fn();
    };
    let look = loadLook();
    const picker = lookPicker(look, (l) => { look = l; });
    const create = el('button', { className: 'primary', textContent: t().createRoom });
    create.addEventListener('click', guard(() => actions.create(name.value.trim(), look)));
    const join = el('button', { textContent: t().join });
    const doJoin = () => {
      if (normalizeRoomCode(code.value).length !== ROOM_CODE_LENGTH) {
        err.classList.remove('info');
        err.textContent = t().enterCode(ROOM_CODE_LENGTH);
        return;
      }
      guard(() => actions.join(code.value, name.value.trim(), look))();
    };
    join.addEventListener('click', doJoin);
    code.addEventListener('keydown', (e) => { if (e.key === 'Enter') doJoin(); });
    const levelSelect = el('select', { className: 'level-select', title: t().soloLevel }, LEVELS.map((l, i) =>
      el('option', { value: l.id, textContent: `${i + 1}. ${levelName(l)}` })));
    levelSelect.value = LEVELS.some((l) => l.id === loadLevelId()) ? loadLevelId() : LEVELS[0]!.id;
    levelSelect.addEventListener('change', () => saveLevelId(levelSelect.value));
    const solo = el('button', { className: 'ghost', textContent: t().playSolo });
    solo.addEventListener('click', () => {
      saveName(name.value.trim());
      saveLevelId(levelSelect.value);
      actions.solo(levelSelect.value);
    });

    const languages = languageSwitch(() => {
      saveName(name.value.trim());
      actions.languageChanged();
    });
    // Changing it draws the menu again, which must not happen while connecting.
    languages.addEventListener('click', (e) => { if (this.busy) e.stopPropagation(); }, true);

    this.render([
      languages,
      el('h1', { textContent: GAME_NAME }),
      el('p', { className: 'tagline', textContent: t().tagline }),
      el('label', {}, [t().name, name]),
      el('div', { className: 'field' }, [el('span', { textContent: t().yourAnimal }), picker]),
      create,
      el('div', { className: 'divider', textContent: t().orJoinFriend }),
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
      const tags = [id === me ? t().you : '', id === state.hostId ? t().host : ''].filter(Boolean).join(', ');
      const voiceTag = !p.voice ? '' : p.micMuted ? t().micOffTag : t().voiceTag;
      const row = el('li', {}, [
        lookPreview(p.look ?? 0, 28),
        el('span', { className: 'name', textContent: playerName(p.name) }),
        el('span', { className: 'character', textContent: LOOKS[p.look ?? 0]?.name ?? '' }),
        el('span', { className: 'tags', textContent: tags ? `(${tags})` : '' }),
        el('span', { className: p.micMuted ? 'voice-tag off' : 'voice-tag', textContent: voiceTag }),
        el('span', { className: 'keys', textContent: keys }),
      ]);
      row.dataset.id = id;
      // You can silence another player, for you only.
      if (id !== me && p.voice && voice.joined) {
        const muted = voice.isPeerMuted(id);
        const b = el('button', { className: 'ghost tiny', textContent: muted ? t().unmutePlayer : t().mutePlayer });
        b.addEventListener('click', () => actions.togglePeer(id));
        row.append(b);
      }
      players.push(row);
    });

    const voiceRow: Node[] = [];
    if (!voice.supported) {
      voiceRow.push(el('p', { className: 'hint', textContent: t().voiceNeedsHttps }));
    } else if (!voice.joined) {
      const join = el('button', { textContent: t().joinVoice });
      join.addEventListener('click', () => actions.joinVoice());
      voiceRow.push(join);
    } else {
      const mic = el('button', { textContent: voice.micMuted ? t().unmuteMic : t().muteMic });
      if (voice.micMuted) mic.classList.add('selected');
      mic.addEventListener('click', () => actions.toggleMic());
      const leaveVoice = el('button', { className: 'ghost', textContent: t().leaveVoice });
      leaveVoice.addEventListener('click', () => actions.leaveVoice());
      voiceRow.push(el('div', { className: 'row voice-row' }, [mic, leaveVoice]));
    }
    if (voice.error) voiceRow.push(el('p', { className: 'error', textContent: voice.error }));

    const difficulty = el('div', { className: 'row segmented' }, DIFFICULTY_ORDER.map((d) => {
      const b = el('button', { textContent: t().difficulties[d], disabled: !isHost });
      if (d === state.difficulty) b.classList.add('selected');
      b.addEventListener('click', () => actions.setDifficulty(d));
      return b;
    }));

    const link = `${location.origin}${location.pathname}?room=${roomId}`;
    const copy = el('button', { className: 'ghost small', textContent: t().copyInvite });
    copy.addEventListener('click', () => {
      void navigator.clipboard?.writeText(link).then(() => { copy.textContent = t().linkCopied; }, () => { copy.textContent = link; });
    });

    const start = isHost
      ? el('button', { className: 'primary', textContent: t().startRace })
      : el('p', { className: 'info', textContent: t().waitingStart });
    if (isHost) start.addEventListener('click', () => actions.start());
    const leave = el('button', { className: 'ghost', textContent: t().leaveRoom });
    leave.addEventListener('click', () => actions.leave());

    this.render([
      languageSwitch(() => actions.languageChanged()),
      el('h1', { textContent: GAME_NAME }),
      el('div', { className: 'room-code' }, [el('span', { textContent: t().roomCode }), el('strong', { textContent: roomId })]),
      copy,
      el('h2', { textContent: `${t().players} ${state.players.size}/${MAX_PLAYERS}` }),
      el('ul', { className: 'players' }, players),
      ...voiceRow,
      el('div', { className: 'field' }, [el('span', { textContent: t().yourAnimal }), lookPicker(state.players.get(me)?.look ?? 0, (l) => actions.setLook(l))]),
      el('p', { className: 'hint', textContent: t().seatHint }),
      el('h2', { textContent: t().level }),
      levelPicker(state.levelId, isHost, (id) => actions.setLevel(id)),
      el('h2', { textContent: t().difficulty }),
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
