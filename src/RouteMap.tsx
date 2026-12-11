import React from 'react';
import { View } from 'react-native';
import { Map, Camera, GeoJSONSource, Layer, Marker } from '@maplibre/maplibre-react-native';
import { C } from './theme';
import { MAP_STYLE } from './mapStyle';
import type { TrackPoint } from './types';

/** Small map that fits a set of routes and dots. */
export function RouteMap({ routes, dots = [], height = 260, bySpeed = false }: { routes: TrackPoint[][]; dots?: { lat: number; lng: number; label?: string }[]; height?: number; bySpeed?: boolean }) {
  const all = [...routes.flat(), ...dots];
  if (!all.length) return null;
  const lngs = all.map((p) => p.lng), lats = all.map((p) => p.lat);
  let [w, s, e, n] = [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)];
  if (e - w < 0.004) { w -= 0.003; e += 0.003; }
  if (n - s < 0.004) { s -= 0.003; n += 0.003; }
  const data: GeoJSON.FeatureCollection = bySpeed
    ? {
        type: 'FeatureCollection',
        features: routes.flatMap((r) => r.slice(0, -1).map((p, i) => ({
          type: 'Feature' as const,
          properties: { mph: Math.max(p.mph, r[i + 1].mph) },
          geometry: { type: 'LineString' as const, coordinates: [[p.lng, p.lat], [r[i + 1].lng, r[i + 1].lat]] },
        }))),
      }
    : {
        type: 'FeatureCollection',
        features: routes.filter((r) => r.length > 1).map((r) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: r.map((p) => [p.lng, p.lat]) } })),
      };
  const speedColor = ['interpolate', ['linear'], ['get', 'mph'], 0, '#4f9a47', 18, '#93c98c', 32, '#ffd36b', 48, '#ff9f7a', 64, '#e8649f', 82, '#ff2d2d'] as unknown as string;
  return (
    <View style={{ height, marginBottom: 12, borderTopWidth: 3, borderTopColor: C.pink }}>
      <Map style={{ flex: 1 }} mapStyle={MAP_STYLE} logo={false} compass={false} attribution={false}>
        <Camera initialViewState={{ bounds: [w, s, e, n], padding: { top: 30, bottom: 30, left: 30, right: 30 } }} />
        <GeoJSONSource id="route" data={data}>
          <Layer type="line" id="route-casing" layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{ 'line-color': '#262b47', 'line-width': 8 }} />
          <Layer type="line" id="route-line" layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{ 'line-color': bySpeed ? speedColor : C.pink, 'line-width': bySpeed ? 6 : 5 }} />
        </GeoJSONSource>
        {dots.map((d, i) => (
          <Marker key={i} lngLat={[d.lng, d.lat]} anchor="center">
            <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: '#fff', borderWidth: 3, borderColor: C.pinkd }} />
          </Marker>
        ))}
      </Map>
    </View>
  );
}
