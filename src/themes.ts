function background(from: string, to?: string, linear = false) {
  const rect = (fill: string) => `<rect width="100" height="100" fill="${fill}"/>`;
  if (!to) return rect(from);
  const kind = linear ? 'linearGradient' : 'radialGradient';
  const geometry = linear ? 'x2="70%" y2="100%"' : 'cx="50%" cy="0%" r="60%" gradientTransform="scale(1 2)"';
  return (
    `<defs><${kind} id="bg" ${geometry}><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></${kind}></defs>` +
    rect('url(#bg)')
  );
}

const motu = {
  accent: '#52f5df',
  warn: '#ffb447',
  hot: '#ff6556',
  dim: '#183336',
  ink: '#f3f8fa',
  secondary: '#9bafb9',
  tick: '#65828d',
  disabled: '#65747d',
  active: '#ffac55',
  ready: '#42d89e',
  unlit: '#35434c',
  normal: background('#111b20', '#090d11'),
  reading: background('#102b2d', '#081819', true),
  lit: background('#58301c', '#22170f'),
  off: background('#101418'),
  empty: background('#0d1013'),
};
const studio = background('#281e14', '#120f0a', true);
// These IDs are stored in Stream Deck settings. Keep the inspector and the
// physical keys on the same list, even when their backgrounds differ.
export const themes = {
  motu: { ...motu, label: 'MOTU Original' },
  studio: {
    ...motu,
    label: 'Studio ambre',
    accent: '#ffcd72',
    warn: '#ff8534',
    hot: '#ff4f43',
    dim: '#423223',
    normal: studio,
    reading: studio,
    off: studio,
    lit: background('#512418'),
  },
  mono: {
    label: 'Monochrome',
    accent: '#ececec',
    warn: '#f5f5f5',
    hot: '#ffffff',
    dim: '#393939',
    ink: '#f7f7f7',
    secondary: '#ababab',
    tick: '#7d7d7d',
    disabled: '#727272',
    active: '#ffffff',
    ready: '#b4b4b4',
    unlit: '#414141',
    normal: background('#191919', '#0c0c0c'),
    reading: background('#252525', '#151515', true),
    lit: background('#393939', '#191919'),
    off: background('#131313'),
    empty: background('#101010'),
  },
  midnight: {
    label: 'Minuit',
    accent: '#72caff',
    warn: '#ffe278',
    hot: '#ff685b',
    dim: '#1e3357',
    ink: '#eff6ff',
    secondary: '#a2bade',
    tick: '#5e7dae',
    disabled: '#7185a7',
    active: '#ffad79',
    ready: '#52e5cf',
    unlit: '#334561',
    normal: background('#102346', '#050a1c'),
    reading: background('#163e73', '#071532', true),
    lit: background('#532334', '#29132c'),
    off: background('#0c1428'),
    empty: background('#060b19'),
  },
  synthwave: {
    label: 'Synthwave',
    accent: '#ff87df',
    warn: '#ffbb58',
    hot: '#ff5848',
    dim: '#442355',
    ink: '#fff2ff',
    secondary: '#cfb4f1',
    tick: '#966eb7',
    disabled: '#967fa9',
    active: '#ffd36e',
    ready: '#6cf3fa',
    unlit: '#543757',
    normal: background('#30134e', '#100825'),
    reading: background('#5a185c', '#211049', true),
    lit: background('#64234a', '#310e32'),
    off: background('#1b102c'),
    empty: background('#10091c'),
  },
  phosphor: {
    label: 'Phosphore',
    accent: '#99ff55',
    warn: '#ffe649',
    hot: '#ff653c',
    dim: '#21391d',
    ink: '#e8ffcf',
    secondary: '#a1c291',
    tick: '#639057',
    disabled: '#758e6d',
    active: '#ffbd55',
    ready: '#84ef62',
    unlit: '#374b30',
    normal: background('#0c1c0b', '#030803'),
    reading: background('#1e3912', '#071302', true),
    lit: background('#48300e', '#1d1104'),
    off: background('#0a1009'),
    empty: background('#040804'),
  },
  porcelain: {
    label: 'Porcelaine',
    accent: '#005a76',
    warn: '#a25400',
    hot: '#b40735',
    dim: '#c4d2d7',
    ink: '#101f2d',
    secondary: '#405566',
    tick: '#658190',
    disabled: '#647887',
    active: '#930d2e',
    ready: '#006744',
    unlit: '#a1b1b8',
    normal: background('#fcfcf6', '#e3ecef'),
    reading: background('#d9faff', '#a8dbe5', true),
    lit: background('#ffdfd6', '#ffb2a7'),
    off: background('#d8e1e4'),
    empty: background('#222d34'),
  },
  lagoon: {
    label: 'Lagune',
    accent: '#55ffe9',
    warn: '#fff084',
    hot: '#ff6951',
    dim: '#10686c',
    ink: '#effff8',
    secondary: '#aceada',
    tick: '#69c6bc',
    disabled: '#80aca8',
    active: '#fff7dd',
    ready: '#bdff65',
    unlit: '#4c8180',
    normal: background('#006e75', '#003c44'),
    reading: background('#ffa88a', '#ff8666', true),
    lit: background('#b02f29', '#7f1314'),
    off: background('#133c40'),
    empty: background('#052f38'),
  },
  sakura: {
    label: 'Sakura',
    accent: '#a40040',
    warn: '#995000',
    hot: '#dd1a06',
    dim: '#e8b6c1',
    ink: '#46142d',
    secondary: '#763453',
    tick: '#b16c87',
    disabled: '#915872',
    active: '#fffaf3',
    ready: '#006456',
    unlit: '#ce91aa',
    normal: background('#fff3e7', '#ffd4de'),
    reading: background('#cb0542', '#960039', true),
    lit: background('#4d1837', '#2d0b1c'),
    off: background('#f6dbe0'),
    empty: background('#632339'),
  },
  cassette: {
    label: 'Cassette',
    accent: '#ff8a36',
    warn: '#ffde55',
    hot: '#ff5047',
    dim: '#444543',
    ink: '#fffbe8',
    secondary: '#dfdac7',
    tick: '#9d988b',
    disabled: '#969897',
    active: '#fff8eb',
    ready: '#98e485',
    unlit: '#52575a',
    normal: background('#353533', '#141415'),
    reading: background('#cae099', '#a6bb71', true),
    lit: background('#c1380d', '#962507'),
    off: background('#232322'),
    empty: background('#212120'),
  },
  ultraviolet: {
    label: 'Ultraviolet',
    accent: '#34105d',
    warn: '#824000',
    hot: '#ae0630',
    dim: '#ac93da',
    ink: '#240b47',
    secondary: '#442268',
    tick: '#6f50a1',
    disabled: '#695489',
    active: '#faffad',
    ready: '#4114a1',
    unlit: '#9881b6',
    normal: background('#dfcaff', '#b99dfa'),
    reading: background('#e8ff67', '#bded2b', true),
    lit: background('#641070', '#450657'),
    off: background('#c9b8e4'),
    empty: background('#30175a'),
  },
  volcano: {
    label: 'Volcan',
    accent: '#ff8238',
    warn: '#ffe458',
    hot: '#ff3542',
    dim: '#572020',
    ink: '#fff3d8',
    secondary: '#ffbb95',
    tick: '#c76445',
    disabled: '#ad786d',
    active: '#360a00',
    ready: '#ffcf58',
    unlit: '#75463b',
    normal: background('#68140b', '#210407'),
    reading: background('#210100', '#0b0100', true),
    lit: background('#ffcb5c', '#ff8339'),
    off: background('#36100c'),
    empty: background('#1e0706'),
  },
  rally: {
    label: 'Rallye',
    accent: '#ffe423',
    warn: '#ffac38',
    hot: '#ff5362',
    dim: '#294da8',
    ink: '#fffefa',
    secondary: '#c5ddff',
    tick: '#81a8ff',
    disabled: '#91a3c4',
    active: '#ffffff',
    ready: '#6dffcc',
    unlit: '#374878',
    normal: background('#124ff0', '#082897'),
    reading: background('#fff35c', '#ffca00', true),
    lit: background('#cd1336', '#860e31'),
    off: background('#182954'),
    empty: background('#091948'),
  },
  sage: {
    label: 'Sauge',
    accent: '#592154',
    warn: '#a4490b',
    hot: '#ad0031',
    dim: '#8db69a',
    ink: '#1c332d',
    secondary: '#314f3d',
    tick: '#527b66',
    disabled: '#5a6f60',
    active: '#ffeddb',
    ready: '#006244',
    unlit: '#889e8d',
    normal: background('#d7f0bc', '#afd5b9'),
    reading: background('#643357', '#381e41', true),
    lit: background('#9e2544', '#671e40'),
    off: background('#bfceba'),
    empty: background('#354c42'),
  },
};

export type Palette = typeof motu & { label: string };
export type Theme = keyof typeof themes;
export function isTheme(value: unknown): value is Theme {
  return typeof value === 'string' && Object.hasOwn(themes, value);
}

// The inspector always has a dark background, including for light keycaps.
const panelAccents: Partial<Record<Theme, string>> = {
  ultraviolet: '#d6bbff',
  sakura: '#ff99bb',
  sage: '#c6e9b9',
  motu: '#7af3e3',
  mono: '#e5edf1',
  porcelain: '#92dbea',
};
export const panelAccent = (theme: Theme) => panelAccents[theme] ?? themes[theme].accent;

// Some palettes use reversed contrast on readouts or on the command pair.
const readoutInk: Partial<Record<Theme, string>> = {
  lagoon: '#442023',
  sakura: '#fff8e9',
  cassette: '#27311b',
  ultraviolet: '#351264',
  rally: '#061f6e',
  sage: '#ffe3d9',
};
// The lit background flips polarity on these palettes. Match the gain ink
// for the output name, including when the volume is not yet known.
const invertedMute = new Set<Theme>(['sakura', 'ultraviolet', 'volcano', 'sage']);

export function readoutPalette(theme: Theme, muted: boolean, known: boolean): Palette {
  const p = themes[theme];
  if (muted) return invertedMute.has(theme) ? { ...p, ink: p.active } : p;
  const ink = readoutInk[theme];
  return ink && known ? { ...p, ink, accent: theme === 'sage' ? '#d8ffb4' : ink } : p;
}
export function buttonPalette(theme: Theme, volume: boolean): Palette {
  const p = themes[theme];
  if (theme === 'cassette')
    return {
      ...p,
      normal: background(volume ? '#ff8136' : '#e3d6b8'),
      ink: '#282420',
      secondary: '#37312b',
      accent: '#271912',
      disabled: '#685748',
    };
  if (theme === 'ultraviolet')
    return {
      ...p,
      normal: background('#5226b7'),
      ink: '#ffffff',
      secondary: '#eadbff',
      accent: '#dcff52',
      disabled: '#b196db',
    };
  if (theme === 'lagoon' && volume)
    return { ...p, normal: background('#54ebcf'), ink: '#00373e', accent: '#00373e', disabled: '#407671' };
  return p;
}
