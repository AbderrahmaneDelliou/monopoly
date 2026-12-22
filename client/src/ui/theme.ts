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

/** Strong and far apart, and dark text is readable on all of them. */
export const PLAYER_HEX: Record<PlayerColor, string> = {
  amber: '#ff9d00',
  coral: '#ff4a3d',
  sky: '#2b95ff',
  mint: '#14c266',
  violet: '#a366ff',
  rose: '#ff5cb0',
  lime: '#a6e000',
  cyan: '#1fd3ee',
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
