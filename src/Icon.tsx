import React from 'react';
import Svg, { Path } from 'react-native-svg';

export const IC: Record<string, string> = {
  gift: 'M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7C10 3 6 4 7 7M12 7c2-4 6-3 5 0',
  shirt: 'M8 3L3 6l2 4 2-1v12h10V9l2 1 2-4-5-3c-1 2-2.5 2.5-4 2.5S9 5 8 3z',
  fork: 'M7 3v8M5 3v5a2 2 0 004 0V3M7 11v10M17 3c-2 0-3 3-3 7h3v11',
  house: 'M3 11l9-8 9 8M5 9v12h14V9M10 21v-6h4v6',
  run: 'M14 5a2 2 0 104 0 2 2 0 00-4 0M5 21l4-6 3 2v4M8 11l3-3 4 2 2 4 3 1M11 8l-2 6',
  dumbbell: 'M2 12h3M19 12h3M5 8v8M19 8v8M8 6v12M16 6v12M8 12h8',
  heart: 'M12 20s-7-4.5-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.5-7 10-7 10z',
  cart: 'M3 4h2l2 12h11l2-8H6M9 20h.01M17 20h.01',
  walk: 'M9 3c2 0 2 4 1 7H7C6 6 7 3 9 3zM7 12h3v2c0 2-3 2-3 0zM16 8c2 0 3 3 2 7h-3c-1-4-1-7 1-7zM15 17h3v1c0 2-3 2-3 0z',
  car: 'M3 16v-4l2-5h14l2 5v4zM4 16v3h3v-3M17 16v3h3v-3M7 13h.01M17 13h.01',
  broom: 'M15 3l-4 9M6 12h9l2 9H4zM8 16v5M12 16v5',
  cup: 'M5 8h12v6a5 5 0 01-5 5h-2a5 5 0 01-5-5zM17 10h2a2 2 0 010 4h-2M9 3v3M13 3v3',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  pin: 'M12 21s-7-6-7-12a7 7 0 0114 0c0 6-7 12-7 12zM12 9h.01',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c1-4 4-6 8-6s7 2 8 6',
  check: 'M4 12l5 5L20 6',
  key: 'M15 7a4 4 0 11-4 4M11 11l-8 8M6 16l2 2M9 13l2 2',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  locate: 'M12 2v3M12 19v3M2 12h3M19 12h3M12 8a4 4 0 100 8 4 4 0 000-8z',
  close: 'M6 6l12 12M18 6L6 18',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM21 21l-5-5',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 100-8 4 4 0 000 8z',
};

export function Icon({ name, size = 22, color = '#fff', stroke = 2.2 }: { name: string; size?: number; color?: string; stroke?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={IC[name] || IC.pin} stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
