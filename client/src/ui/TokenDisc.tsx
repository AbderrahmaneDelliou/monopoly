import type { PlayerColor, TokenId } from '@lanternport/shared';
import { PLAYER_HEX, TOKEN_ICON } from './theme.ts';

interface Props {
  color: PlayerColor;
  token: TokenId;
  className?: string;
}

/** A player's playing piece. Size it with `className`. */
export function TokenDisc({ color, token, className = 'size-10' }: Props) {
  const Icon = TOKEN_ICON[token];
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-full border-2 border-white text-ink shadow-[0_0_0_2px_#17211f,0_3px_7px_rgb(0_0_0/0.5)] ${className}`}
      style={{ backgroundColor: PLAYER_HEX[color] }}
    >
      <Icon className="size-[62%]" strokeWidth={2.3} />
    </span>
  );
}
