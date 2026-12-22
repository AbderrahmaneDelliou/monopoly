import { boardOf, type PublicGameState } from '@lanternport/shared';
import type { ReactNode } from 'react';
import type { View } from '../lib/playback.ts';
import { BoardTile } from './BoardTile.tsx';
import { Skyline } from './Skyline.tsx';
import { TokenLayer } from './TokenLayer.tsx';
import { CORNER } from './tiles.ts';
import { useT } from '../lib/language.ts';

const TRACKS = `minmax(0, ${CORNER}fr) repeat(9, minmax(0, 1fr)) minmax(0, ${CORNER}fr)`;

interface Props {
  game: PublicGameState;
  positions: View['positions'];
  actingId: string | null;
  onOpenTile: (index: number) => void;
  children: ReactNode;
}

export function Board({ game, positions, actingId, onOpenTile, children }: Props) {
  const t = useT();
  // The loop always runs clockwise from the bottom left, so only the text inside follows the language.
  return (
    <div dir="ltr" className="@container relative aspect-square w-full">
      <div
        className="grid size-full gap-[0.25cqw] rounded-[1.4cqw] bg-black/40 p-[0.4cqw] shadow-[0_24px_60px_rgb(0_0_0/0.5)]"
        style={{ gridTemplateColumns: TRACKS, gridTemplateRows: TRACKS }}
      >
        {boardOf(game).map((tile) => {
          const property = game.properties[tile.index];
          return (
            <BoardTile
              key={tile.index}
              tile={tile}
              edition={game.rules.edition}
              property={property}
              owner={game.players.find((player) => player.id === property?.ownerId)}
              jackpot={game.rules.jackpot ? game.bank.jackpot : null}
              onOpen={onOpenTile}
            />
          );
        })}
        <div
          dir={t.dir}
          className="board-light relative min-h-0 min-w-0 overflow-hidden rounded-[1cqw] bg-radial-[at_50%_35%] from-felt-light to-felt"
          style={{ gridArea: '2 / 2 / 11 / 11' }}
        >
          {game.rules.edition === 'city' && <Skyline />}
          {children}
        </div>
      </div>
      <TokenLayer players={game.players} positions={positions} actingId={actingId} />
    </div>
  );
}
