import type { EmoteId, PlayerColor, TokenId } from '@lanternport/shared';
import {
  Anchor,
  Bike,
  Bird,
  Bug,
  Building2,
  Camera,
  Coffee,
  Compass,
  Glasses,
  Guitar,
  Headphones,
  LampDesk,
  Newspaper,
  Pizza,
  Sailboat,
  Umbrella,
  type LucideIcon,
} from 'lucide-react';

export const PLAYER_HEX: Record<PlayerColor, string> = {
  amber: '#f0a93b',
  coral: '#f07560',
  sky: '#5db4ef',
  mint: '#5fd3a4',
  violet: '#a48bf2',
  rose: '#f08bbd',
  lime: '#b9d850',
  ivory: '#ece5cf',
};

export const TOKEN_ICON: Record<TokenId, LucideIcon> = {
  lantern: LampDesk,
  anchor: Anchor,
  teacup: Coffee,
  gull: Bird,
  compass: Compass,
  bicycle: Bike,
  sailboat: Sailboat,
  beetle: Bug,
  tower: Building2,
  camera: Camera,
  headphones: Headphones,
  pizza: Pizza,
  umbrella: Umbrella,
  guitar: Guitar,
  glasses: Glasses,
  newspaper: Newspaper,
};

export const EMOTE_CHAR: Record<EmoteId, string> = {
  wave: '👋',
  laugh: '😂',
  gasp: '😮',
  cry: '😭',
  fire: '🔥',
  clap: '👏',
  think: '🤔',
  deal: '🤝',
};
