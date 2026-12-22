export type ThemeId =
  | 'white-rpb'
  | 'white-red-purple'
  | 'emerald'
  | 'sapphire'
  | 'amethyst'
  | 'rose-quartz'
  | 'citrine'
  | 'royal-ivory'
  | 'pastel-prism';

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  shortName: string;
  group: 'crystal' | 'classic';
  tagline: string;
  swatches: {
    dominant: string;
    supporting: string;
    accent: string;
    metallic: string;
    surface: string;
  };
  ratioLabel: string;
}

export const THEME_STORAGE_KEY = 'rwt_theme_v4';

export const THEME_LIST: ThemeDefinition[] = [
  {
    id: 'white-rpb',
    name: 'Pure White · Red, Purple & Blue',
    shortName: 'White RPB',
    group: 'crystal',
    tagline: 'Pure white (#FFFFFF) canvas with red, purple, and blue crystal buttons and headings.',
    swatches: {
      dominant: '#7E22CE',
      supporting: '#1D4ED8',
      accent: '#DC2626',
      metallic: '#2563EB',
      surface: '#FFFFFF',
    },
    ratioLabel: 'Pure White Canvas · Red, Purple & Blue Accents',
  },
  {
    id: 'white-red-purple',
    name: 'Pure White · Red & Purple',
    shortName: 'White R/P',
    group: 'crystal',
    tagline: 'Pure white (#FFFFFF) application background with crystal red, purple, and white buttons.',
    swatches: {
      dominant: '#7E22CE',
      supporting: '#FFFFFF',
      accent: '#DC2626',
      metallic: '#9333EA',
      surface: '#FFFFFF',
    },
    ratioLabel: 'Pure White Canvas · Red & Purple Crystal Buttons',
  },
  {
    id: 'emerald',
    name: 'Emerald Geode',
    shortName: 'Emerald',
    group: 'crystal',
    tagline: 'Illuminated emerald geode with luminous teal/aqua reflections and soft gold metallic highlights.',
    swatches: {
      dominant: '#047857',
      supporting: '#99F6E4',
      accent: '#0D9488',
      metallic: '#D4AF37',
      surface: '#F0F9F6',
    },
    ratioLabel: '60% Emerald Mist · 30% Teal/Aqua · 10% Soft Gold',
  },
  {
    id: 'sapphire',
    name: 'Sapphire Crystal',
    shortName: 'Sapphire',
    group: 'crystal',
    tagline: 'Deep sapphire blue, crisp white highlights, and silver/chrome edges.',
    swatches: {
      dominant: '#1D4ED8',
      supporting: '#EFF6FF',
      accent: '#0F2957',
      metallic: '#C0C9D6',
      surface: '#FFFFFF',
    },
    ratioLabel: '60% Crisp White · 30% Sapphire · 10% Silver',
  },
  {
    id: 'amethyst',
    name: 'Amethyst Quartz',
    shortName: 'Amethyst',
    group: 'crystal',
    tagline: 'Deep amethyst purple with soft lilac/lavender facets and clear quartz white.',
    swatches: {
      dominant: '#6D28D9',
      supporting: '#EDE9FE',
      accent: '#4C1D95',
      metallic: '#D8CEF2',
      surface: '#FCFAFF',
    },
    ratioLabel: '60% Quartz White · 30% Amethyst · 10% Lilac',
  },
  {
    id: 'rose-quartz',
    name: 'Rose Quartz Pearl',
    shortName: 'Rose Quartz',
    group: 'crystal',
    tagline: 'Soft rose quartz, blush pink glass, and airy pearl/off-white highlights.',
    swatches: {
      dominant: '#BE4B6E',
      supporting: '#FCE7F3',
      accent: '#9D174D',
      metallic: '#E5CFD6',
      surface: '#FFF9FA',
    },
    ratioLabel: '60% Pearl White · 30% Rose/Blush · 10% Metallic Rose',
  },
  {
    id: 'citrine',
    name: 'Citrine & Amber',
    shortName: 'Citrine',
    group: 'crystal',
    tagline: 'Citrine amber glass, warm luminous gold, and controlled obsidian accents.',
    swatches: {
      dominant: '#B45309',
      supporting: '#FEF3C7',
      accent: '#D97706',
      metallic: '#1F2937',
      surface: '#FFFDF5',
    },
    ratioLabel: '60% Warm Alabaster · 30% Citrine/Gold · 10% Obsidian',
  },
  {
    id: 'royal-ivory',
    name: 'Royal Purple & Ivory',
    shortName: 'Royal Ivory',
    group: 'classic',
    tagline: 'Preserved exact five-color palette: #2A1464, #4A21A9, #B3640D, #FA5F23, #FFF5D7.',
    swatches: {
      dominant: '#2A1464',
      supporting: '#4A21A9',
      accent: '#FA5F23',
      metallic: '#B3640D',
      surface: '#FFF5D7',
    },
    ratioLabel: '60% Warm Ivory · 30% Royal/Vibrant Purple · 10% Orange',
  },
  {
    id: 'pastel-prism',
    name: 'Pastel Prism',
    shortName: 'Pastel Prism',
    group: 'classic',
    tagline: 'Preserved bright multi-hue glass theme: Sky Blue, Green, Purple, Orchid & Red.',
    swatches: {
      dominant: '#0284C7',
      supporting: '#7C3AED',
      accent: '#C026D3',
      metallic: '#16A34A',
      surface: '#F0F9FF',
    },
    ratioLabel: '60% Luminous Tint · 30% Sky/Purple · 10% Orchid/Green',
  },
];

export const DEFAULT_THEME_ID: ThemeId = 'white-rpb';

export function isValidThemeId(val: unknown): val is ThemeId {
  return typeof val === 'string' && THEME_LIST.some((t) => t.id === val);
}

export function loadSavedTheme(): ThemeId {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (isValidThemeId(raw)) return raw;
  } catch {
    // ignore storage failures
  }
  return DEFAULT_THEME_ID;
}

export function saveTheme(id: ThemeId): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, id);
  } catch {
    // ignore storage failures
  }
}

export function applyThemeToDom(id: ThemeId): void {
  document.documentElement.setAttribute('data-theme', id);
}

export function getThemeById(id: ThemeId): ThemeDefinition {
  return THEME_LIST.find((t) => t.id === id) || THEME_LIST[0];
}
