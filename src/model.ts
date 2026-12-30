import { isTheme, type Theme } from './themes.ts';

export const outputs = {
  monitors12: 'Monitoring', headphones1: 'Phones #1', headphones2: 'Phones #2',
  line12: 'Main Out 1–2', line34: 'Line Out 3–4', line56: 'Line Out 5–6',
  line78: 'Line Out 7–8', line910: 'Line Out 9–10',
} as const;
export type Output = keyof typeof outputs;
export const ids = Object.keys(outputs) as Output[];
export const variants = { A: 'Rangées', B: 'Colonnes', C: 'Compact', D: 'Pleine hauteur' } as const;
export type Variant = keyof typeof variants;
export const formats = { original: 'Original', display: 'Écran dédié', meters: 'Grands vumètres' } as const;
export type Format = keyof typeof formats;
export const styles = {
  classic: 'Original', dots: 'Matrice LED', dial: 'À aiguilles', line: 'Minimal',
  orbit: 'Orbites', trace: 'Cascade', chevron: 'Chevrons', tape: 'Ruban',
  liquid: 'Fluide', voxel: 'Voxels', pinball: 'Flipper', wake: 'Sillage',
  swiss: 'Suisse', console: 'Régie', prism: 'Prisme', mesh: 'Trame',
} as const;
export type Style = keyof typeof styles;
export function isStyle(value: unknown): value is Style {
  return typeof value === 'string' && Object.hasOwn(styles, value);
}
export const cornerIndex = 14;
export type Config = {
  format: Format;
  muteReadout: boolean;
  variant: Variant;
  positions: Record<Variant, number>;
  theme: Theme;
  style: Style;
  enabled: Output[];
  step: 1 | 2 | 3;
  repeat: boolean;
  ceiling: number;
  source: 'pre' | 'post';
  hold: 0 | 250 | 500 | 1000 | 2000;
};
export const defaults: Config = {
  format: 'original', muteReadout: true,
  variant: 'D', positions: { A: 0, B: 1, C: 2, D: 4 }, theme: 'motu', style: 'classic', enabled: [...ids],
  step: 1, repeat: false, ceiling: 0, source: 'post', hold: 500,
};
export type Role = 'mute' | 'mono' | 'display' | 'previous' | 'next' | 'down' | 'up' | 'meter' | 'empty' | 'reserved';
export type Placement = {
  name: string; row: number; col: number; width: number; height: number; roles: Role[];
  sharedBase: boolean;
  readout: [number] | [number, number]; // Mute, a dedicated screen, or both arrows together.
};
export type View = {
  output: Output;
  online: boolean;
  db: number | null;
  mute: boolean | null;
  mono: boolean | null;
  muteFeedback?: 'waiting' | 'speaker'; // Local to the key press, never persisted.
  levels: [number, number] | null; // normalized 0..1, null if unavailable
  peaks: [number, number] | null;
  // 4 seconds at the display cadence. Gaps are unknown, not silence.
  history?: [Array<number | null>, Array<number | null>];
  time?: number; // normalized 0..1
};

const places = ['Gauche', 'Milieu gauche', 'Centre', 'Milieu droit', 'Droite'];
const columns = [[0, 2], [1, 2], [2, 1], [2, 2], [3, 2]];

// Row-major indices. Only specify the first key of each horizontal pair.
const standard = { display: 12, previous: 10, down: 13 };
const fullHeight = [
  { ...standard, previous: 7 },
  { ...standard, previous: 8, display: 10 },
  { ...standard, display: 8 },
  { previous: 5, display: 14, down: 10 },
  { previous: 6, display: 10, down: 11 },
];
const fullHeightReserved = [
  { previous: 7, display: 2, down: 12 },
  { previous: 8, display: 10, down: 3 },
  { previous: 10, display: 8, down: 5 },
  { previous: 5, display: 1, down: 10 },
  fullHeight[4],
];

function controls(variant: Variant, i: number, mode: Format) {
  if (variant === 'D') return mode === 'original' ? fullHeight[i] : fullHeightReserved[i];
  if (mode === 'original') return standard;
  if (variant === 'A') {
    const display = mode === 'meters' ? null : i === 0 ? 8 : 6;
    return { previous: 10, down: 12, display };
  }
  return mode === 'display'
    ? { previous: 10, down: 12, display: [7, 8, 8, 6, 7][i] }
    : { ...standard, down: [7, 8, 5, 5, 6][i] };
}

// The physical keys and all inspector previews share this map. The exported
// profile stays editable: only the user can replace an action with a native one.
export function placements(variant: Variant, mode: Format = 'original', muteReadout = defaults.muteReadout): Placement[] {
  const row = variant === 'C' ? 1 : 0;
  const height = variant === 'C' ? 1 : variant === 'D' ? 3 : 2;
  const length = mode === 'display' ? 3 : 4;
  const rectangles = variant === 'A' ? [[0, length], [5 - length, length]]
    : variant === 'C' ? places.map((_, col) => [col, 1]) : columns;
  return rectangles.map(([col, span], i): Placement => {
    const name = variant === 'A' ? (i ? 'Droite' : 'Gauche') : places[i];
    const rightEdge = col + span === 5;
    const rightTower = variant === 'D' && rightEdge;
    const width = rightTower && mode === 'display' ? 1 : span;
    const sharedBase = rightTower && mode === 'meters';
    const roles = Array<Role>(15).fill('empty');
    for (let y = row; y < row + height; y++) {
      const cells = sharedBase && y === 2 ? 1 : width;
      for (let x = col; x < col + cells; x++) roles[y * 5 + x] = 'meter';
    }
    const { display, previous, down } = controls(variant, i, mode);
    const mute = rightEdge || (i === 1 && (variant === 'D' || mode === 'meters')) ? 0 : 4;
    // Wide rows have no single display. Use the former Mute key there so
    // neither navigation arrow ever sends an audio command.
    const screen = display ?? (muteReadout ? mute : null);
    if (!muteReadout) roles[mute] = 'mute';
    roles[mute + 5] = 'mono';
    roles[previous] = 'previous';
    roles[previous + 1] = 'next';
    roles[down] = 'down';
    roles[down + 1] = 'up';
    if (screen !== null) roles[screen] = muteReadout ? 'mute' : 'display';
    if (mode !== 'original') roles[cornerIndex] = 'reserved';
    const readout: Placement['readout'] = screen === null ? [previous, previous + 1] : [screen];
    return { name, row, col, width, height, roles, readout, sharedBase };
  });
}

export function placement(config: Config): Placement {
  return placements(config.variant, config.format, config.muteReadout)[config.positions[config.variant]];
}

export function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function parseConfig(raw: unknown): Config {
  const data = record(raw) ? raw : {};
  const positions = { ...defaults.positions };
  if (record(data.positions)) {
    for (const key of Object.keys(variants) as Variant[]) {
      const p = data.positions[key];
      if (typeof p === 'number' && Number.isInteger(p) && p >= 0 && p < placements(key).length) positions[key] = p;
    }
  }
  const enabled = ids.filter(id => Array.isArray(data.enabled) && data.enabled.includes(id));
  return {
    // Additive schema-1 settings. Old profiles keep all 15 keys by default.
    format: data.format === 'display' || data.format === 'meters' ? data.format : 'original',
    // Older profiles never activated an audio command on the readout.
    muteReadout: data.muteReadout === true,
    variant: typeof data.variant === 'string' && Object.hasOwn(variants, data.variant) ? data.variant as Variant : defaults.variant,
    positions,
    enabled: enabled.length ? enabled : [...ids],
    style: isStyle(data.style) ? data.style : defaults.style,
    theme: isTheme(data.theme) ? data.theme : defaults.theme,
    repeat: data.repeat === true,
    step: data.step === 2 || data.step === 3 ? data.step : 1,
    source: data.source === 'pre' ? 'pre' : 'post',
    ceiling: typeof data.ceiling === 'number' && Number.isInteger(data.ceiling) && data.ceiling >= -40 && data.ceiling <= 0 ? data.ceiling : 0,
    hold: data.hold === 0 || data.hold === 250 || data.hold === 1000 || data.hold === 2000 ? data.hold : 500,
  };
}
