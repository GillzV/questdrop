import type { StyleSpecification } from '@maplibre/maplibre-react-native';

// Free OpenStreetMap vector tiles from OpenFreeMap — no API key, no account, no usage limits.
// Colors match the screenshots: periwinkle blocks, pale streets, bright water, green parks.
const roadWidth = (min: number, max: number) =>
  ['interpolate', ['exponential', 1.6], ['zoom'], 10, min, 14, max / 5, 18, max] as unknown as number;

export const MAP_STYLE: StyleSpecification = {
  version: 8,
  name: 'Quest Drop',
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: '© OpenFreeMap © OpenMapTiles © OpenStreetMap contributors' },
  },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': '#c9cfe6' } },
    { id: 'landuse', type: 'fill', source: 'omt', 'source-layer': 'landuse',
      filter: ['in', ['get', 'class'], ['literal', ['residential', 'commercial', 'industrial', 'retail', 'neighbourhood', 'suburb', 'school', 'university', 'hospital']]],
      paint: { 'fill-color': '#9aa6d6' } },
    { id: 'green', type: 'fill', source: 'omt', 'source-layer': 'landcover',
      filter: ['in', ['get', 'class'], ['literal', ['grass', 'wood', 'farmland', 'scrub']]],
      paint: { 'fill-color': '#a7d39f', 'fill-opacity': 0.8 } },
    { id: 'park', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': '#93c98c' } },
    { id: 'beach', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: ['==', ['get', 'class'], 'sand'], paint: { 'fill-color': '#f2d77a' } },
    { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': '#3aa7d9' } },
    { id: 'waterway', type: 'line', source: 'omt', 'source-layer': 'waterway', paint: { 'line-color': '#3aa7d9', 'line-width': roadWidth(1, 10) } },
    { id: 'building', type: 'fill', source: 'omt', 'source-layer': 'building', minzoom: 14,
      paint: { 'fill-color': '#8692c8', 'fill-outline-color': '#7884bd' } },
    { id: 'road-minor', type: 'line', source: 'omt', 'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['minor', 'service', 'track']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#e3e6ef', 'line-width': roadWidth(0.5, 16) } },
    { id: 'road-path', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 15,
      filter: ['==', ['get', 'class'], 'path'], paint: { 'line-color': '#e3e6ef', 'line-width': 1.5, 'line-dasharray': [2, 2] } },
    { id: 'road-main', type: 'line', source: 'omt', 'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['primary', 'secondary', 'tertiary', 'trunk']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#eef0f6', 'line-width': roadWidth(1, 26) } },
    { id: 'road-highway', type: 'line', source: 'omt', 'source-layer': 'transportation',
      filter: ['==', ['get', 'class'], 'motorway'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#ffffff', 'line-width': roadWidth(1.5, 32) } },
    { id: 'road-label', type: 'symbol', source: 'omt', 'source-layer': 'transportation_name', minzoom: 14,
      layout: { 'symbol-placement': 'line', 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 12 },
      paint: { 'text-color': '#3a4068', 'text-halo-color': '#ffffff', 'text-halo-width': 1.5 } },
    { id: 'water-label', type: 'symbol', source: 'omt', 'source-layer': 'water_name',
      layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Italic'], 'text-size': 14 },
      paint: { 'text-color': '#ffffff', 'text-halo-color': '#3aa7d9', 'text-halo-width': 1 } },
    { id: 'place-label', type: 'symbol', source: 'omt', 'source-layer': 'place',
      layout: {
        'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-transform': 'uppercase',
        'text-size': ['interpolate', ['linear'], ['zoom'], 4, 11, 12, 16, 16, 20] as unknown as number,
      },
      paint: { 'text-color': '#1d2340', 'text-halo-color': '#ffffff', 'text-halo-width': 2.5 } },
  ],
};
