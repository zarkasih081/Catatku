/**
 * CatatKu Premium Minimalist Map Theme & Palette Tokens.
 *
 * Brand reference palette:
 * - Background: #F7F8F5
 * - Surface:    #FFFFFF
 * - Primary:    #648675
 * - Dark Green: #344B40
 * - Accent:     #D98D83
 *
 * Production Map ID policy:
 * - Strictly rejects DEMO_MAP_ID so production builds never use Google's demo Map ID.
 * - Uses VITE_GOOGLE_MAPS_MAP_ID / GOOGLE_MAPS_MAP_ID when provisioned in Google Cloud,
 *   or seamlessly renders CatatKu's minimalist custom base map styles when unset.
 */

export const DEFAULT_MAP_CENTER = { lat: -6.2088, lng: 106.8456 };

export const MAP_THEME_TOKENS = {
  background: '#F7F8F5',
  surface: '#FFFFFF',
  primary: '#648675',
  darkGreen: '#344B40',
  accent: '#D98D83',
  accentTextSafe: '#B85A4F',
} as const;

export function resolveProductionMapId(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.toUpperCase() === 'DEMO_MAP_ID') {
    return null;
  }
  return trimmed;
}

export const ROUTE_STROKE_STYLES = {
  light: {
    casingColor: '#FFFFFF',
    casingOpacity: 0.94,
    casingWeight: 8.5,
    coreColor: '#4E7563',
    coreOpacity: 0.98,
    coreWeight: 4.5,
  },
  highContrast: {
    casingColor: '#141A17',
    casingOpacity: 0.86,
    casingWeight: 8.5,
    coreColor: '#7EC8A9',
    coreOpacity: 0.98,
    coreWeight: 4.5,
  },
} as const;

export const CATATKU_LIGHT_MAP_STYLES: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry', stylers: [{ color: '#F7F8F5' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#4E5751' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#F7F8F5' }, { weight: 3 }] },
  {
    featureType: 'administrative',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#DDE1DA' }],
  },
  {
    featureType: 'administrative.neighborhood',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#78827B' }],
  },
  {
    featureType: 'landscape.man_made',
    elementType: 'geometry.fill',
    stylers: [{ color: '#EFF1EC' }],
  },
  {
    featureType: 'landscape.natural',
    elementType: 'geometry.fill',
    stylers: [{ color: '#EFF4EE' }],
  },
  {
    featureType: 'poi',
    elementType: 'labels.icon',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'poi.business',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'geometry.fill',
    stylers: [{ color: '#DFECE2' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#4B6A5A' }],
  },
  {
    featureType: 'poi.sports_complex',
    elementType: 'geometry.fill',
    stylers: [{ color: '#D7E7DC' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry.fill',
    stylers: [{ color: '#FFFFFF' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#E2E6DF' }],
  },
  {
    featureType: 'road.local',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#5E6861' }],
  },
  {
    featureType: 'road.arterial',
    elementType: 'geometry.fill',
    stylers: [{ color: '#FFFFFF' }],
  },
  {
    featureType: 'road.arterial',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#3F4A44' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry.fill',
    stylers: [{ color: '#F0ECE3' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#DFD9CB' }],
  },
  {
    featureType: 'transit',
    elementType: 'labels.icon',
    stylers: [{ saturation: -60 }, { lightness: 12 }],
  },
  {
    featureType: 'transit.line',
    elementType: 'geometry',
    stylers: [{ color: '#E4E6E0' }],
  },
  {
    featureType: 'water',
    elementType: 'geometry.fill',
    stylers: [{ color: '#DCE9EE' }],
  },
  {
    featureType: 'water',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#64808A' }],
  },
];

export const CATATKU_DARK_MAP_STYLES: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry', stylers: [{ color: '#161C19' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#A5B2A9' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#131916' }, { weight: 3 }] },
  {
    featureType: 'administrative',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#29342E' }],
  },
  {
    featureType: 'administrative.neighborhood',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#839188' }],
  },
  {
    featureType: 'landscape.man_made',
    elementType: 'geometry.fill',
    stylers: [{ color: '#1C231F' }],
  },
  {
    featureType: 'landscape.natural',
    elementType: 'geometry.fill',
    stylers: [{ color: '#18221D' }],
  },
  {
    featureType: 'poi',
    elementType: 'labels.icon',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'poi.business',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'geometry.fill',
    stylers: [{ color: '#1C2E25' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#82B09B' }],
  },
  {
    featureType: 'poi.sports_complex',
    elementType: 'geometry.fill',
    stylers: [{ color: '#20352B' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry.fill',
    stylers: [{ color: '#242E29' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#171E1B' }],
  },
  {
    featureType: 'road.local',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#94A299' }],
  },
  {
    featureType: 'road.arterial',
    elementType: 'geometry.fill',
    stylers: [{ color: '#2D3933' }],
  },
  {
    featureType: 'road.arterial',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#B7C4BB' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry.fill',
    stylers: [{ color: '#35433C' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#1D2622' }],
  },
  {
    featureType: 'transit',
    elementType: 'labels.icon',
    stylers: [{ saturation: -65 }, { lightness: -25 }],
  },
  {
    featureType: 'transit.line',
    elementType: 'geometry',
    stylers: [{ color: '#232D28' }],
  },
  {
    featureType: 'water',
    elementType: 'geometry.fill',
    stylers: [{ color: '#132128' }],
  },
  {
    featureType: 'water',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#6F8E9B' }],
  },
];
