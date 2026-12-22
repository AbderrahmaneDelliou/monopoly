import { DEFAULT_HOUSE_RULES, rulebook, type HouseRules, type TextKey } from '@lanternport/shared';
import { BookOpen } from 'lucide-react';
import { useId, useState } from 'react';
import { useT } from '../lib/language.ts';
import { Modal } from '../ui/Modal.tsx';

const TEXT_BUTTON =
  'flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-3 font-semibold text-mist hover:bg-white/10 hover:text-paper';

interface Props {
  /** The rules of the room. Leave out where there is no room yet. */
  rules?: HouseRules;
  /** Makes the button an icon without words. */
  className?: string;
}

export function RulesButton({ rules, className }: Props) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={className && t('rules')}
        title={className && t('rules')}
        className={className ?? TEXT_BUTTON}
      >
        <BookOpen size={20} aria-hidden />
        {!className && t('rules')}
      </button>
      {open && <RulesModal rules={rules} onClose={() => setOpen(false)} />}
    </>
  );
}

const SWITCHES: { key: 'auctions' | 'jackpot' | 'doubleRentOnFullSet' | 'evenBuilding' | 'noRentInLockup'; label: TextKey }[] = [
  { key: 'auctions', label: 'ruleAuctions' },
  { key: 'jackpot', label: 'ruleJackpot' },
  { key: 'doubleRentOnFullSet', label: 'ruleDoubleRent' },
  { key: 'evenBuilding', label: 'ruleEven' },
  { key: 'noRentInLockup', label: 'ruleNoRent' },
];

function RulesModal({ rules: roomRules, onClose }: { rules?: HouseRules; onClose: () => void }) {
  const t = useT();
  const id = useId();
  const rules = roomRules ?? DEFAULT_HOUSE_RULES;
  const sections = rulebook(rules);
  const settings: [TextKey, string][] = [
    ['startingCash', t.money(rules.startingCash)],
    ['turnTimer', rules.turnTimerSeconds === null ? t('timerOff') : t('timerSeconds', { count: rules.turnTimerSeconds })],
    ...SWITCHES.map(({ key, label }): [TextKey, string] => [label, t(rules[key] ? 'on' : 'off')]),
  ];

  return (
    <Modal title={t('rulesTitle')} wide onClose={onClose}>
      <nav aria-label={t('rules')} className="flex flex-wrap gap-1.5">
        {sections.map(({ title }) => (
          <button
            key={title}
            type="button"
            onClick={() => document.getElementById(id + title)?.scrollIntoView({ block: 'start' })}
            className="min-h-8 cursor-pointer rounded-full bg-black/25 px-3 text-sm font-semibold hover:bg-black/40"
          >
            {t(title)}
          </button>
        ))}
      </nav>

      <section className="mt-4 rounded-xl bg-black/25 p-4">
        <h3 className="font-semibold text-lamp">{t(roomRules ? 'rulesRoom' : 'rulesUsual')}</h3>
        <dl className="mt-2 grid gap-x-8 gap-y-1 sm:grid-cols-2">
          {settings.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4">
              <dt className="text-mist">{t(label)}</dt>
              <dd className="font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {sections.map(({ title, lines }) => (
        <section key={title} id={id + title} className="scroll-mt-2 pt-6">
          <h3 className="font-display text-lg font-bold">{t(title)}</h3>
          <ul className="mt-2 max-w-[65ch] list-disc space-y-1.5 ps-5 leading-relaxed marker:text-lamp">
            {lines.map((line) => (
              <li key={line.key}>{t.message(line)}</li>
            ))}
          </ul>
        </section>
      ))}
    </Modal>
  );
}
