import type { Difficulty, LevelData } from '@toot/shared';

/**
 * Every text the player sees, in English and Brazilian Portuguese. `pt` is typed after `en`, so
 * a missing translation is a type error. Read texts with `t()` when drawing, never at import
 * time, so they follow the current language.
 */

const en = {
  languageName: 'English',
  languageLabel: 'Language',

  // Main menu
  tagline: 'Hold to fart. Steer the tube together.',
  name: 'Name',
  yourName: 'Your name',
  yourAnimal: 'Your animal',
  createRoom: 'Create room',
  orJoinFriend: 'or join a friend',
  codePlaceholder: 'CODE',
  join: 'Join',
  soloLevel: 'Level for solo play',
  playSolo: 'Play solo',
  connecting: 'Connecting...',
  connectingAsleep: 'Connecting... If nobody played for a while, the server can take up to a minute to wake up.',
  enterCode: (letters: number) => `Enter the ${letters}-letter room code.`,

  // Connection errors
  disconnected: 'You were disconnected from the room.',
  roomRacing: 'That room is already racing. Wait for it to go back to the lobby.',
  roomNotFound: 'No room with that code.',
  roomFull: 'That room is full (4 players).',
  serverUnreachable: 'Could not reach the game server. Is it running?',

  // Lobby
  roomCode: 'Room code',
  copyInvite: 'Copy invite link',
  linkCopied: 'Link copied',
  players: 'Players',
  you: 'you',
  host: 'host',
  defaultPlayerName: (n: string) => `Player ${n}`,
  seatHint: 'Each seat has its own key. Hold your keys to fart.',
  level: 'Level',
  difficulty: 'Difficulty',
  startRace: 'Start race',
  waitingStart: 'Waiting for the host to start...',
  leaveRoom: 'Leave room',

  // Voice chat
  joinVoice: 'Join voice chat',
  leaveVoice: 'Leave voice',
  muteMic: 'Mute mic (V)',
  unmuteMic: 'Unmute mic (V)',
  mutePlayer: 'Mute',
  unmutePlayer: 'Unmute',
  voiceTag: 'voice',
  micOffTag: 'mic off',
  voiceNeedsHttps: 'Voice chat needs the game to be opened over HTTPS or on localhost.',
  micBlocked: 'Microphone access was blocked. Allow it in the browser to use voice chat.',
  micFailed: 'Could not open the microphone.',

  // Race: buttons and key hints
  restart: 'Restart',
  lobby: 'Lobby',
  leave: 'Leave',
  menu: 'Menu',
  tuning: 'Tuning',
  soundOn: 'Sound on',
  soundOff: 'Sound off',
  micOn: 'Mic on',
  micOff: 'Mic off',
  fartSeat: (key: string) => `Fart: seat ${key}`,
  turnPhone: 'Turn your phone sideways for a better view',

  // Race: HUD
  checkpoints: (reached: number, total: number) => `Checkpoints ${reached}/${total}`,
  pops: 'Pops',
  bestTime: 'Best time',
  room: 'Room',
  playerCount: (n: number) => `${n} ${n === 1 ? 'player' : 'players'}`,
  yourKeys: 'Your keys',
  noSeats: 'No seats',
  /** The keys are drawn between these two. */
  holdKeys: ['Hold', 'to fart!'] as [string, string],
  holdButtons: 'Hold your buttons to fart!',

  // Race: banners and result
  popBanner: 'POP!',
  gatorBanner: 'CHOMP!',
  checkpointBanner: 'Checkpoint!',
  youMadeIt: 'You made it!',
  newBest: 'New best!',
  statFart: 'Farting',
  statDistance: 'Progress',
  statBumps: 'Bumps',
  decimal: (n: number) => n.toFixed(1),
  awards: {
    gassiest: 'Gassiest',
    engine: 'Tube engine',
    bumper: 'Rock magnet',
    popper: 'Tube popper',
  },
  tapRestart: 'Tap Restart to race again',
  waitingHost: 'Waiting for the host...',
  soloAgain: 'Press R to play again',
  hostAgain: 'R to race again · L back to the lobby',

  // Physics tuning panel (solo, T key)
  tuningTitle: 'Physics tuning',
  sliders: {
    thrust: 'Fart thrust',
    linearDrag: 'Water drag',
    angularDrag: 'Spin drag',
    restitution: 'Bounce',
    friction: 'Friction (spin on hit)',
    fartAngleDeg: 'Fart angle (°)',
    current: 'Current strength',
  },

  difficulties: { easy: 'Easy', normal: 'Normal', hard: 'Hard', chaos: 'Chaos' } as Record<Difficulty, string>,

  /** Level name and one line about it, by level id. */
  levels: {
    'river-01': ['Lazy River', 'A calm warm-up'],
    'river-02': ['Pebble Run', 'Bump your way through the rocks'],
    'river-03': ['Bramble Bends', 'Thorny branches at every bend'],
    'river-04': ['Thorn Lagoon', 'A wide lake full of thorn balls'],
    'river-05': ['The Narrows', 'A tight zig-zag canyon'],
    'river-06': ['Gassy Gauntlet', 'Everything at once'],
    'river-07': ['Pinball Pond', 'Big rocks to bounce between'],
    'river-08': ['Beaver Dams', 'Branches from both banks: weave through'],
    'river-09': ['Boulder Maze', 'Walls of rocks: find the gaps'],
    'river-10': ['Fork in the River', 'Pick a side of the island'],
    'river-11': ['The Long Toot', 'The marathon finale'],
  } as Record<string, [name: string, blurb: string]>,

  /** What each animal looks like, by name (read by screen readers). */
  animals: {
    Bilu: 'black cat',
    Cotoco: 'white cat with no ears',
    Emily: 'tabby cat',
    Nora: 'calico cat (white, orange and black)',
    Bruno: 'brown tabby cat on wheels (his back legs are paralyzed)',
    Foguete: 'brown miniature pinscher',
    Jojo: 'white cat with black markings',
    Joel: 'brown and black dog',
    Donatello: 'yellow cat',
    Julia: 'caramel dog',
  } as Record<string, string>,
};

type Texts = typeof en;

const pt: Texts = {
  languageName: 'Português',
  languageLabel: 'Idioma',

  tagline: 'Segurem para peidar. Guiem a boia juntos.',
  name: 'Nome',
  yourName: 'Seu nome',
  yourAnimal: 'Seu bichinho',
  createRoom: 'Criar sala',
  orJoinFriend: 'ou entre na sala de um amigo',
  codePlaceholder: 'CÓDIGO',
  join: 'Entrar',
  soloLevel: 'Fase para jogar sozinho',
  playSolo: 'Jogar sozinho',
  connecting: 'Conectando...',
  connectingAsleep: 'Conectando... Se ninguém jogou há algum tempo, o servidor pode levar até um minuto para acordar.',
  enterCode: (letters) => `Digite o código da sala, com ${letters} letras.`,

  disconnected: 'Você foi desconectado da sala.',
  roomRacing: 'Essa sala já está em corrida. Espere ela voltar para a sala de espera.',
  roomNotFound: 'Não existe sala com esse código.',
  roomFull: 'Essa sala está cheia (4 jogadores).',
  serverUnreachable: 'Não foi possível conectar ao servidor do jogo. Ele está no ar?',

  roomCode: 'Código da sala',
  copyInvite: 'Copiar link de convite',
  linkCopied: 'Link copiado',
  players: 'Jogadores',
  you: 'você',
  host: 'líder',
  defaultPlayerName: (n) => `Jogador ${n}`,
  seatHint: 'Cada assento tem sua tecla. Segure as suas para peidar.',
  level: 'Fase',
  difficulty: 'Dificuldade',
  startRace: 'Começar corrida',
  waitingStart: 'Esperando o líder da sala começar...',
  leaveRoom: 'Sair da sala',

  joinVoice: 'Entrar no chat de voz',
  leaveVoice: 'Sair da voz',
  muteMic: 'Desligar mic (V)',
  unmuteMic: 'Ligar mic (V)',
  mutePlayer: 'Silenciar',
  unmutePlayer: 'Ouvir',
  voiceTag: 'voz',
  micOffTag: 'mudo',
  voiceNeedsHttps: 'O chat de voz só funciona com o jogo aberto em HTTPS ou em localhost.',
  micBlocked: 'O acesso ao microfone foi bloqueado. Libere no navegador para usar o chat de voz.',
  micFailed: 'Não foi possível abrir o microfone.',

  restart: 'Recomeçar',
  lobby: 'Sala',
  leave: 'Sair',
  menu: 'Menu',
  tuning: 'Ajustes',
  soundOn: 'Som ligado',
  soundOff: 'Som desligado',
  micOn: 'Mic ligado',
  micOff: 'Mic desligado',
  fartSeat: (key) => `Peidar: assento ${key}`,
  turnPhone: 'Vire o celular de lado para ver melhor',

  checkpoints: (reached, total) => `Checkpoints ${reached}/${total}`,
  pops: 'Estouros',
  bestTime: 'Melhor tempo',
  room: 'Sala',
  playerCount: (n) => `${n} ${n === 1 ? 'jogador' : 'jogadores'}`,
  yourKeys: 'Suas teclas',
  noSeats: 'Sem assento',
  holdKeys: ['Segure', 'para peidar!'],
  holdButtons: 'Segure seus botões para peidar!',

  popBanner: 'ESTOUROU!',
  gatorBanner: 'NHAC!',
  checkpointBanner: 'Checkpoint!',
  youMadeIt: 'Chegada!',
  newBest: 'Novo recorde!',
  statFart: 'Peidando',
  statDistance: 'Avanço',
  statBumps: 'Batidas',
  decimal: (n) => n.toFixed(1).replace('.', ','),
  awards: {
    gassiest: 'Mais gases',
    engine: 'Motor da boia',
    bumper: 'Ímã de pedra',
    popper: 'Fura-boia',
  },
  tapRestart: 'Toque em Recomeçar para correr de novo',
  waitingHost: 'Esperando o líder da sala...',
  soloAgain: 'Aperte R para jogar de novo',
  hostAgain: 'R para correr de novo · L para voltar à sala',

  tuningTitle: 'Ajustes da física',
  sliders: {
    thrust: 'Força do peido',
    linearDrag: 'Resistência da água',
    angularDrag: 'Resistência do giro',
    restitution: 'Quique',
    friction: 'Atrito (giro na batida)',
    fartAngleDeg: 'Ângulo do peido (°)',
    current: 'Força da correnteza',
  },

  difficulties: { easy: 'Fácil', normal: 'Normal', hard: 'Difícil', chaos: 'Caos' },

  levels: {
    'river-01': ['Rio Preguiça', 'Um aquecimento tranquilo'],
    'river-02': ['Corrida das Pedrinhas', 'Vá quicando entre as pedras'],
    'river-03': ['Curvas Espinhosas', 'Galhos com espinhos em cada curva'],
    'river-04': ['Lagoa dos Espinhos', 'Um lago largo cheio de bolas de espinhos'],
    'river-05': ['O Estreito', 'Um cânion apertado em zigue-zague'],
    'river-06': ['Desafio Gasoso', 'Tudo ao mesmo tempo'],
    'river-07': ['Lagoa Pinball', 'Pedras grandes para quicar'],
    'river-08': ['Represa dos Castores', 'Galhos dos dois lados: vá costurando'],
    'river-09': ['Labirinto de Pedras', 'Paredões de pedra: ache as passagens'],
    'river-10': ['Bifurcação do Rio', 'Escolha um lado da ilha'],
    'river-11': ['O Longo Peido', 'A maratona final'],
  },

  animals: {
    Bilu: 'gato preto',
    Cotoco: 'gato branco sem orelhas',
    Emily: 'gato malhado',
    Nora: 'gato tricolor (branco, laranja e preto)',
    Bruno: 'gato malhado marrom em cadeira de rodas (as patas de trás são paralisadas)',
    Foguete: 'pinscher miniatura marrom',
    Jojo: 'gato branco com manchas pretas',
    Joel: 'cachorro marrom e preto',
    Donatello: 'gato amarelo',
    Julia: 'cachorro caramelo',
  },
};

export type Language = 'en' | 'pt';

const TEXTS: Record<Language, Texts> = { en, pt };
export const LANGUAGES = Object.keys(TEXTS) as Language[];
const LANGUAGE_KEY = 'toot-tube:language';

/** The saved choice, or else Portuguese if the browser prefers it over English. */
function initialLanguage(): Language {
  try {
    const saved = window.localStorage.getItem(LANGUAGE_KEY);
    if (saved === 'en' || saved === 'pt') return saved;
  } catch {
    // Storage blocked: use the browser's language.
  }
  for (const tag of navigator.languages ?? [navigator.language]) {
    const base = tag.toLowerCase().split('-')[0];
    if (base === 'en' || base === 'pt') return base;
  }
  return 'en';
}

let current: Language = initialLanguage();
applyToPage();

/** The texts in the current language. */
export function t(): Texts {
  return TEXTS[current];
}

export function language(): Language {
  return current;
}

/** Name of a language in that language, for the language switch. */
export function languageName(l: Language): string {
  return TEXTS[l].languageName;
}

export function setLanguage(l: Language) {
  current = l;
  applyToPage();
  try {
    window.localStorage.setItem(LANGUAGE_KEY, l);
  } catch {
    // Storage blocked: the language is just not remembered.
  }
}

export function levelName(level: LevelData): string {
  return t().levels[level.id]?.[0] ?? level.name;
}

export function levelBlurb(level: LevelData): string {
  return t().levels[level.id]?.[1] ?? '';
}

/** The server names players who left the name empty "Player N"; show that in our language. */
export function playerName(name: string): string {
  const n = /^Player (\d+)$/.exec(name)?.[1];
  return n ? t().defaultPlayerName(n) : name;
}

function applyToPage() {
  document.documentElement.lang = current === 'pt' ? 'pt-BR' : 'en';
}
