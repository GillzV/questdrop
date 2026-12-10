import React from 'react';
import { View } from 'react-native';
import { Map, Camera, GeoJSONSource, Layer, Marker } from '@maplibre/maplibre-react-native';
import { C } from './theme';
import { MAP_STYLE } from './mapStyle';
import type { TrackPoint } from './types';

/** Small map that fits a set of routes and dots. */
export function RouteMap({ routes, dots = [], height = 260 }: { routes: TrackPoint[][]; dots?: { lat: number; lng: number; label?: string }[]; height?: number }) {
  const all = [...routes.flat(), ...dots];
  if (!all.length) return null;
  const lngs = all.map((p) => p.lng), lats = all.map((p) => p.lat);
  let [w, s, e, n] = [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)];
  if (e - w < 0.004) { w -= 0.003; e += 0.003; }
  if (n - s < 0.004) { s -= 0.003; n += 0.003; }
  const data: GeoJSON.FeatureCollection = {
    type: 'FeatureCollection',
    features: routes.filter((r) => r.length > 1).map((r) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: r.map((p) => [p.lng, p.lat]) } })),
  };
  return (
    <View style={{ height, marginBottom: 12, borderTopWidth: 3, borderTopColor: C.pink }}>
      <Map style={{ flex: 1 }} mapStyle={MAP_STYLE} logo={false} compass={false} attribution={false}>
        <Camera initialViewState={{ bounds: [w, s, e, n], padding: { top: 30, bottom: 30, left: 30, right: 30 } }} />
        <GeoJSONSource id="route" data={data}>
          <Layer type="line" id="route-casing" layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{ 'line-color': '#262b47', 'line-width': 8 }} />
          <Layer type="line" id="route-line" layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{ 'line-color': C.pink, 'line-width': 5 }} />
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
