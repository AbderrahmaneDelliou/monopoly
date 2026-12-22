import {
  NAME_MAX_LENGTH,
  PLAYER_COLORS,
  TOKENS,
  type PlayerColor,
  type PlayerProfile,
  type TokenId,
} from '@lanternport/shared';
import { PLAYER_HEX, TOKEN_ICON } from './theme.ts';
import { useT } from '../lib/language.ts';

interface Props {
  profile: PlayerProfile;
  onChange: (profile: PlayerProfile) => void;
  takenColors?: readonly PlayerColor[];
  takenTokens?: readonly TokenId[];
  showName?: boolean;
}

export function ProfilePicker({
  profile,
  onChange,
  takenColors = [],
  takenTokens = [],
  showName = true,
}: Props) {
  const t = useT();
  return (
    <div className="space-y-5">
      {showName && (
        <label className="block font-semibold">
          {t('nickname')}
          <input
            value={profile.name}
            onChange={(event) => onChange({ ...profile, name: event.target.value })}
            maxLength={NAME_MAX_LENGTH}
            autoComplete="nickname"
            className="mt-1.5 block h-12 w-full rounded-lg px-3.5 text-lg font-medium"
          />
        </label>
      )}
      <fieldset>
        <legend className="mb-2 font-semibold">{t('token')}</legend>
        <div className="grid grid-cols-8 gap-1.5">
          {TOKENS.map((token) => {
            const Icon = TOKEN_ICON[token];
            const selected = token === profile.token;
            return (
              <button
                key={token}
                type="button"
                aria-label={t.token(token)}
                title={t.token(token)}
                aria-pressed={selected}
                disabled={takenTokens.includes(token)}
                onClick={() => onChange({ ...profile, token })}
                className="grid aspect-square cursor-pointer place-items-center rounded-lg bg-black/25 transition hover:bg-black/40 disabled:cursor-not-allowed disabled:opacity-25"
                style={selected ? { backgroundColor: PLAYER_HEX[profile.color], color: '#17211f' } : undefined}
              >
                <Icon className="size-[58%]" />
              </button>
            );
          })}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 font-semibold">{t('color')}</legend>
        <div className="grid grid-cols-10 gap-1.5">
          {PLAYER_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              aria-label={t.color(color)}
              title={t.color(color)}
              aria-pressed={color === profile.color}
              disabled={takenColors.includes(color)}
              onClick={() => onChange({ ...profile, color })}
              className="aspect-square cursor-pointer rounded-full border-4 border-transparent bg-clip-padding transition hover:scale-105 disabled:cursor-not-allowed disabled:opacity-20 aria-pressed:border-paper"
              style={{ backgroundColor: PLAYER_HEX[color] }}
            />
          ))}
        </div>
      </fieldset>
    </div>
  );
}
