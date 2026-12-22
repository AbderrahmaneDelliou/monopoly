import type { DeckId, EditionId, TextKey } from '@lanternport/shared';
import { Picture, deckTile } from '../art/Picture.tsx';
import { Scene } from '../art/Scene.tsx';
import { useT } from '../lib/language.ts';

export const EDITION_NAME: Record<EditionId, TextKey> = {
  harbour: 'editionHarbour',
  city: 'editionCity',
  valley: 'editionValley',
  bridges: 'editionBridges',
};

const DECKS: { deck: DeckId; className: string }[] = [
  { deck: 'tide', className: 'left-[5%] -rotate-6' },
  { deck: 'town', className: 'right-[5%] rotate-5' },
];

/** What lies on the middle of the board: the town, its name and the two decks of cards. */
export function TableTop({ edition }: { edition: EditionId }) {
  const t = useT();
  return (
    <div aria-hidden className="absolute inset-0">
      <Scene edition={edition} className="absolute inset-x-0 bottom-0 h-[42%] w-full" />
      <div className="hidden @2xl:block">
        <p className="absolute inset-x-0 top-[4.5%] text-center font-display text-[4.6cqmin] leading-none font-extrabold tracking-tight text-lamp">
          {t(EDITION_NAME[edition])}
        </p>
        {DECKS.map(({ deck, className }) => (
          <div key={deck} className={`absolute bottom-[5%] w-[23%] ${className}`}>
            <div className="on-table absolute inset-0 translate-x-[3%] translate-y-[5%] rounded-[1cqmin] bg-paper brightness-75" />
            <div className="on-table absolute inset-0 translate-x-[1.5%] translate-y-[2.5%] rounded-[1cqmin] bg-paper brightness-90" />
            <div className="on-table relative flex flex-col items-center gap-[0.6cqmin] rounded-[1cqmin] bg-paper p-[1cqmin] text-ink shadow-[0_8px_18px_rgb(0_0_0/0.3)]">
              <Picture edition={edition} index={deckTile(edition, deck)} className="w-[88%]" />
              <span className="font-display text-[1.6cqmin] leading-tight font-bold">{t.deck(deck)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
