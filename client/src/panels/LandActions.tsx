import {
  HOTEL_LEVEL,
  buildBlocker,
  getProperty,
  houseCost,
  mortgageBlocker,
  saleOutcome,
  sellBlocker,
  unmortgageBlocker,
  unmortgageCost,
  type GameAction,
  type Message,
  type OwnableTile,
  type PublicGameState,
} from '@lanternport/shared';
import { ArrowBigUp, Landmark, Minus } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { act } from '../lib/client.ts';
import { useT } from '../lib/language.ts';
import { Button } from '../ui/Button.tsx';

interface Props {
  tile: OwnableTile;
  game: PublicGameState;
  playerId: string;
}

/** What the owner can do with a land, on its card. What is not possible right now says why. */
export function LandActions({ tile, game, playerId }: Props) {
  const t = useT();
  const [pending, setPending] = useState(false);
  const { index: tileIndex } = tile;
  const { mortgaged, buildings } = getProperty(game, tileIndex);
  const send = async (action: GameAction) => {
    setPending(true);
    await act(action);
    setPending(false);
  };
  const button = (action: GameAction, blocker: Message | null, primary: boolean, content: ReactNode) => (
    <div key={action.type} className="flex-1 basis-36 text-center">
      <Button tone={primary ? 'primary' : 'plain'} className="w-full" disabled={pending || blocker !== null} onClick={() => send(action)}>
        {content}
      </Button>
      {blocker && <p className="mt-1 text-sm text-mist">{t.message(blocker)}</p>}
    </div>
  );

  return (
    <div className="mt-4 flex flex-wrap gap-2">
      {tile.kind === 'property' &&
        button(
          { type: 'build', tileIndex },
          buildBlocker(game, playerId, tileIndex),
          true,
          <>
            <ArrowBigUp size={18} aria-hidden />
            {buildings < HOTEL_LEVEL ? t('upgradeFor', { amount: { money: houseCost(tile) } }) : t('upgrade')}
          </>,
        )}
      {tile.kind === 'property' &&
        buildings > 0 &&
        button(
          { type: 'sellBuilding', tileIndex },
          sellBlocker(game, playerId, tileIndex),
          false,
          <>
            <Minus size={18} aria-hidden />
            {t('sellFor', { amount: { money: saleOutcome(game, tile).refund } })}
          </>,
        )}
      {button(
        { type: mortgaged ? 'unmortgage' : 'mortgage', tileIndex },
        (mortgaged ? unmortgageBlocker : mortgageBlocker)(game, playerId, tileIndex),
        false,
        <>
          <Landmark size={18} aria-hidden />
          {mortgaged
            ? t('unmortgageFor', { amount: { money: unmortgageCost(tile) } })
            : t('mortgageFor', { amount: { money: tile.mortgage } })}
        </>,
      )}
    </div>
  );
}
