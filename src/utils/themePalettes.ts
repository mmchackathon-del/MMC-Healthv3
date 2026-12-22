import type { AccentColor } from '../types/database';

export type ThemePaletteId =
  | 'himalayan-care'
  | 'clinical-blue'
  | 'forest-wellness'
  | 'modern-health';

export const DEFAULT_THEME_PALETTE: ThemePaletteId = 'himalayan-care';

export interface PaletteColorSet {
  canvas: string;
  surface: string;
  surfaceSubtle: string;
  surfaceElevated: string;
  border: string;
  borderStrong: string;
  ink: string;
  inkSecondary: string;
  inkMuted: string;
  brand: string;
  brandHover: string;
  brandStrong: string;
  brandSoft: string;
  onBrand: string;
  teal: string;
  tealHover: string;
  tealSoft: string;
  onTeal: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  onAccent: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  emergency: string;
  emergencyHover: string;
  emergencySoft: string;
  onEmergency: string;
  focus: string;
}

export interface ThemePaletteDefinition {
  id: ThemePaletteId;
  dbAccentFallback: AccentColor;
  nameEn: string;
  nameNe: string;
  descriptionEn: string;
  descriptionNe: string;
  swatches: {
    canvas: string;
    primary: string;
    secondary: string;
    accent: string;
  };
  light: PaletteColorSet;
  dark: PaletteColorSet;
}

export const THEME_PALETTES: ThemePaletteDefinition[] = [
  {
    id: 'himalayan-care',
    dbAccentFallback: 'teal',
    nameEn: 'Himalayan Care',
    nameNe: 'हिमालयन केयर (डिफल्ट)',
    descriptionEn: 'Medical teal, deep healthcare blue, pale mint, and warm coral on soft clinical stone.',
    descriptionNe: 'मेडिकल टिल, गहिरो नीलो, मिन्ट र कोरलसहितको सन्तुलित मुख्य स्वास्थ्य थिम।',
    swatches: {
      canvas: '#F3F7F6',
      primary: '#126B73',
      secondary: '#244E70',
      accent: '#E17C5B',
    },
    light: {
      canvas: '#F3F7F6',
      surface: '#FFFFFF',
      surfaceSubtle: '#E8F1F0',
      surfaceElevated: '#EDF4F5',
      border: '#D5E2E1',
      borderStrong: '#A9C2BF',
      ink: '#17333B',
      inkSecondary: '#475D64',
      inkMuted: '#546A70',
      brand: '#126B73',
      brandHover: '#0E5860',
      brandStrong: '#0B4349',
      brandSoft: '#DCF0E7',
      onBrand: '#FFFFFF',
      teal: '#244E70',
      tealHover: '#1B3B56',
      tealSoft: '#E3EEF6',
      onTeal: '#FFFFFF',
      accent: '#E17C5B',
      accentSoft: '#FCEBE5',
      accentText: '#9B3F22',
      onAccent: '#1E130F',
      success: '#1E6B4B',
      successSoft: '#DCF0E7',
      warning: '#8A5800',
      warningSoft: '#FEF3D6',
      emergency: '#B4232C',
      emergencyHover: '#921B22',
      emergencySoft: '#FDE8EA',
      onEmergency: '#FFFFFF',
      focus: '#1D70B8',
    },
    dark: {
      canvas: '#111C24',
      surface: '#1A2933',
      surfaceSubtle: '#223640',
      surfaceElevated: '#253B46',
      border: '#2E4552',
      borderStrong: '#446273',
      ink: '#F0F5F6',
      inkSecondary: '#B2C2C7',
      inkMuted: '#98ACB3',
      brand: '#4EC4BA',
      brandHover: '#6ED3CA',
      brandStrong: '#D8F5F2',
      brandSoft: '#163B3D',
      onBrand: '#072227',
      teal: '#7BB9E8',
      tealHover: '#9ACAEE',
      tealSoft: '#193246',
      onTeal: '#081C2E',
      accent: '#E88D6F',
      accentSoft: '#3B241E',
      accentText: '#F6B099',
      onAccent: '#1E0F0A',
      success: '#4ADE80',
      successSoft: '#163626',
      warning: '#FBBF24',
      warningSoft: '#3A2C12',
      emergency: '#F87171',
      emergencyHover: '#FCA5A5',
      emergencySoft: '#3D1C21',
      onEmergency: '#29090B',
      focus: '#58B6EC',
    },
  },
  {
    id: 'clinical-blue',
    dbAccentFallback: 'blue',
    nameEn: 'Clinical Blue',
    nameNe: 'क्लिनिकल ब्लू',
    descriptionEn: 'Hospital navy blue, clinical teal, and muted saffron for structured clinical workspaces.',
    descriptionNe: 'अस्पताल र चिकित्सकीय कार्यस्थलका लागि भरपर्दो नीलो र टिल संयोजन।',
    swatches: {
      canvas: '#F2F6FA',
      primary: '#205B91',
      secondary: '#277E83',
      accent: '#D59A2A',
    },
    light: {
      canvas: '#F2F6FA',
      surface: '#FFFFFF',
      surfaceSubtle: '#E6EEF6',
      surfaceElevated: '#EDF3F9',
      border: '#D0DFEE',
      borderStrong: '#AAC1D9',
      ink: '#142B42',
      inkSecondary: '#3E566E',
      inkMuted: '#526A82',
      brand: '#205B91',
      brandHover: '#184773',
      brandStrong: '#113354',
      brandSoft: '#E1ECF7',
      onBrand: '#FFFFFF',
      teal: '#277E83',
      tealHover: '#1D6266',
      tealSoft: '#DFF1F2',
      onTeal: '#FFFFFF',
      accent: '#D59A2A',
      accentSoft: '#FBF3DE',
      accentText: '#855A09',
      onAccent: '#1C1504',
      success: '#1E6B4B',
      successSoft: '#DCF0E7',
      warning: '#8A5800',
      warningSoft: '#FEF3D6',
      emergency: '#B4232C',
      emergencyHover: '#921B22',
      emergencySoft: '#FDE8EA',
      onEmergency: '#FFFFFF',
      focus: '#1D70B8',
    },
    dark: {
      canvas: '#0F1824',
      surface: '#172334',
      surfaceSubtle: '#1F2F44',
      surfaceElevated: '#24364E',
      border: '#2B3F59',
      borderStrong: '#415B7D',
      ink: '#EFF5FB',
      inkSecondary: '#B3C4D6',
      inkMuted: '#98ACC2',
      brand: '#5DA5E8',
      brandHover: '#7CB8EE',
      brandStrong: '#DFEEFC',
      brandSoft: '#1A324B',
      onBrand: '#071A2E',
      teal: '#45BFC5',
      tealHover: '#64CFD4',
      tealSoft: '#15373B',
      onTeal: '#062022',
      accent: '#EBB54D',
      accentSoft: '#392C14',
      accentText: '#F6CA74',
      onAccent: '#1E1605',
      success: '#4ADE80',
      successSoft: '#163626',
      warning: '#FBBF24',
      warningSoft: '#3A2C12',
      emergency: '#F87171',
      emergencyHover: '#FCA5A5',
      emergencySoft: '#3D1C21',
      onEmergency: '#29090B',
      focus: '#60A5FA',
    },
  },
  {
    id: 'forest-wellness',
    dbAccentFallback: 'teal',
    nameEn: 'Forest Wellness',
    nameNe: 'फरेस्ट वेलनेस',
    descriptionEn: 'Calm botanical pine, healing teal, and soft clay coral designed for restorative comfort.',
    descriptionNe: 'शान्त र प्राकृतिक हरियो, टिल र न्यानो कोरल रंगको आरामदायी स्वास्थ्य थिम।',
    swatches: {
      canvas: '#F2F7F3',
      primary: '#28664F',
      secondary: '#277D83',
      accent: '#D98068',
    },
    light: {
      canvas: '#F2F7F3',
      surface: '#FFFFFF',
      surfaceSubtle: '#E6F1E9',
      surfaceElevated: '#ECF5EE',
      border: '#CEE0D4',
      borderStrong: '#A7C4B1',
      ink: '#162E24',
      inkSecondary: '#40584D',
      inkMuted: '#526B5F',
      brand: '#28664F',
      brandHover: '#1F513E',
      brandStrong: '#153B2D',
      brandSoft: '#DDF0E4',
      onBrand: '#FFFFFF',
      teal: '#277D83',
      tealHover: '#1E6368',
      tealSoft: '#E0F2F3',
      onTeal: '#FFFFFF',
      accent: '#D98068',
      accentSoft: '#FCECE7',
      accentText: '#984028',
      onAccent: '#1E0F0A',
      success: '#1E6B4B',
      successSoft: '#DCF0E7',
      warning: '#8A5800',
      warningSoft: '#FEF3D6',
      emergency: '#B4232C',
      emergencyHover: '#921B22',
      emergencySoft: '#FDE8EA',
      onEmergency: '#FFFFFF',
      focus: '#1D70B8',
    },
    dark: {
      canvas: '#101B16',
      surface: '#182720',
      surfaceSubtle: '#20342B',
      surfaceElevated: '#253D32',
      border: '#2D473B',
      borderStrong: '#416354',
      ink: '#EFF6F1',
      inkSecondary: '#B3C7BC',
      inkMuted: '#96ADA1',
      brand: '#55B890',
      brandHover: '#74C9A7',
      brandStrong: '#DCF4E9',
      brandSoft: '#18382A',
      onBrand: '#062116',
      teal: '#46BEC4',
      tealHover: '#66CFD4',
      tealSoft: '#153638',
      onTeal: '#062022',
      accent: '#EB9982',
      accentSoft: '#3B231D',
      accentText: '#F7B4A1',
      onAccent: '#1E0F0A',
      success: '#4ADE80',
      successSoft: '#163626',
      warning: '#FBBF24',
      warningSoft: '#3A2C12',
      emergency: '#F87171',
      emergencyHover: '#FCA5A5',
      emergencySoft: '#3D1C21',
      onEmergency: '#29090B',
      focus: '#55B890',
    },
  },
  {
    id: 'modern-health',
    dbAccentFallback: 'slate',
    nameEn: 'Modern Health',
    nameNe: 'मोडर्न हेल्थ',
    descriptionEn: 'Contemporary medical slate blue, muted plum-indigo, and warm amber accents.',
    descriptionNe: 'आधुनिक मेडिकल प्रविधि सुहाउँदो स्लेट नीलो र न्यानो अम्बर थिम।',
    swatches: {
      canvas: '#F4F5F9',
      primary: '#355E8C',
      secondary: '#5D5585',
      accent: '#D18A4E',
    },
    light: {
      canvas: '#F4F5F9',
      surface: '#FFFFFF',
      surfaceSubtle: '#E9ECF4',
      surfaceElevated: '#EFF1F8',
      border: '#D4D8E6',
      borderStrong: '#B1B9D1',
      ink: '#1A2438',
      inkSecondary: '#465068',
      inkMuted: '#58637A',
      brand: '#355E8C',
      brandHover: '#294A6F',
      brandStrong: '#1D3652',
      brandSoft: '#E4EBF5',
      onBrand: '#FFFFFF',
      teal: '#5D5585',
      tealHover: '#4B446E',
      tealSoft: '#ECEAF6',
      onTeal: '#FFFFFF',
      accent: '#D18A4E',
      accentSoft: '#FAEEE3',
      accentText: '#8C4E17',
      onAccent: '#1E1308',
      success: '#1E6B4B',
      successSoft: '#DCF0E7',
      warning: '#8A5800',
      warningSoft: '#FEF3D6',
      emergency: '#B4232C',
      emergencyHover: '#921B22',
      emergencySoft: '#FDE8EA',
      onEmergency: '#FFFFFF',
      focus: '#1D70B8',
    },
    dark: {
      canvas: '#121622',
      surface: '#1A2030',
      surfaceSubtle: '#232B3F',
      surfaceElevated: '#29324A',
      border: '#313B56',
      borderStrong: '#48557A',
      ink: '#F1F3F9',
      inkSecondary: '#B8C0D4',
      inkMuted: '#9BA5BD',
      brand: '#6CA0DA',
      brandHover: '#89B4E3',
      brandStrong: '#E3EEF9',
      brandSoft: '#1D2F47',
      onBrand: '#08182B',
      teal: '#A39BD2',
      tealHover: '#B8B2DF',
      tealSoft: '#282542',
      onTeal: '#121024',
      accent: '#E5A168',
      accentSoft: '#3A2919',
      accentText: '#F4BC8C',
      onAccent: '#1F1307',
      success: '#4ADE80',
      successSoft: '#163626',
      warning: '#FBBF24',
      warningSoft: '#3A2C12',
      emergency: '#F87171',
      emergencyHover: '#FCA5A5',
      emergencySoft: '#3D1C21',
      onEmergency: '#29090B',
      focus: '#6CA0DA',
    },
  },
];

export function isThemePaletteId(value: string | null | undefined): value is ThemePaletteId {
  return (
    value === 'himalayan-care' ||
    value === 'clinical-blue' ||
    value === 'forest-wellness' ||
    value === 'modern-health'
  );
}

export function getPaletteDefinition(id: ThemePaletteId): ThemePaletteDefinition {
  return THEME_PALETTES.find((p) => p.id === id) ?? THEME_PALETTES[0];
}

export function mapAccentToPalette(accent: AccentColor | null | undefined): ThemePaletteId {
  if (accent === 'blue') return 'clinical-blue';
  if (accent === 'slate') return 'modern-health';
  return 'himalayan-care';
}

export function mapPaletteToAccent(palette: ThemePaletteId): AccentColor {
  return getPaletteDefinition(palette).dbAccentFallback;
}

function parseHexRgb(hex: string): [number, number, number] {
  const cleaned = hex.replace('#', '').trim();
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : cleaned;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    throw new Error(`Invalid hex color: ${hex}`);
  }
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const transform = (channel: number) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * transform(r) + 0.7152 * transform(g) + 0.0722 * transform(b);
}

export function hexContrastRatio(foregroundHex: string, backgroundHex: string): number {
  const l1 = relativeLuminance(parseHexRgb(foregroundHex));
  const l2 = relativeLuminance(parseHexRgb(backgroundHex));
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}
