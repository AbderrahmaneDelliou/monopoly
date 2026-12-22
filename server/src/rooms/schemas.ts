/** Runtime checks for everything a client can send. TypeScript types alone stop nobody. */
import {
  BOARD_SIZE,
  CHAT_MAX_LENGTH,
  EDITION_IDS,
  EMOTES,
  ERROR_REPORT_MAX_LENGTH,
  MAX_COUNTED_GAMES,
  NAME_MAX_LENGTH,
  PLAYER_COLORS,
  ROOM_CODE_LENGTH,
  STARTING_CASH_OPTIONS,
  TOKENS,
  TURN_TIMER_OPTIONS,
} from '@lanternport/shared';
import type { GameAction, HouseRules, PlayerProfile, Standing, TextKey } from '@lanternport/shared';
import { z } from 'zod';

/** Problems a person can fix get their own text. Anything else did not come from our client. */
const EXPLAINED: readonly string[] = ['nameMissing', 'nameTooLong', 'codeLength'] satisfies TextKey[];

export function schemaErrorKey(message: string | undefined): TextKey {
  return message && EXPLAINED.includes(message) ? (message as TextKey) : 'badInput';
}

const id = z.string().min(1).max(64);
const money = z.number().int().min(0).max(1_000_000);
const tileIndex = z.number().int().min(0).max(BOARD_SIZE - 1);
const side = z.object({
  cash: money,
  tiles: z.array(tileIndex).max(BOARD_SIZE),
  releasePasses: z.number().int().min(0).max(2),
});

const nameSchema = z
  .string()
  .transform((name) => name.replace(/\s+/g, ' ').trim())
  .pipe(z.string().min(1, 'nameMissing' satisfies TextKey).max(NAME_MAX_LENGTH, 'nameTooLong' satisfies TextKey));

export const profileSchema: z.ZodType<PlayerProfile> = z.object({
  name: nameSchema,
  color: z.enum(PLAYER_COLORS),
  token: z.enum(TOKENS),
});

export const codeSchema = z
  .string()
  .transform((code) => code.trim().toUpperCase())
  .pipe(z.string().length(ROOM_CODE_LENGTH, 'codeLength' satisfies TextKey));

/** Kept by the browser, because there are no accounts. It is only for show, so a tall story does no harm. */
const count = z.number().int().min(0).max(MAX_COUNTED_GAMES);
const standingSchema: z.ZodType<Standing> = z.object({ wins: count, losses: count });

export const createSchema = z.object({ profile: profileSchema, standing: standingSchema.optional() });
export const joinSchema = createSchema.extend({ code: codeSchema });

export const watchSchema = z.object({ code: codeSchema, name: nameSchema.optional() });

export const resumeSchema = z.object({
  code: codeSchema,
  sessionToken: id,
  takeover: z.boolean(),
});

export const rulesSchema: z.ZodType<Partial<HouseRules>> = z.strictObject({
  edition: z.enum(EDITION_IDS).optional(),
  startingCash: z.literal(STARTING_CASH_OPTIONS).optional(),
  auctions: z.boolean().optional(),
  jackpot: z.boolean().optional(),
  turnTimerSeconds: z.literal(TURN_TIMER_OPTIONS).optional(),
  doubleRentOnFullSet: z.boolean().optional(),
  evenBuilding: z.boolean().optional(),
  noRentInLockup: z.boolean().optional(),
});

export const actionSchema: z.ZodType<GameAction> = z.discriminatedUnion('type', [
  z.object({ type: z.literal('roll') }),
  z.object({ type: z.literal('buy') }),
  z.object({ type: z.literal('decline') }),
  z.object({ type: z.literal('bid'), amount: money }),
  z.object({ type: z.literal('passAuction') }),
  z.object({ type: z.literal('payLockupFee') }),
  z.object({ type: z.literal('useReleasePass') }),
  z.object({ type: z.literal('build'), tileIndex }),
  z.object({ type: z.literal('sellBuilding'), tileIndex }),
  z.object({ type: z.literal('mortgage'), tileIndex }),
  z.object({ type: z.literal('unmortgage'), tileIndex }),
  z.object({ type: z.literal('settleDebt') }),
  z.object({ type: z.literal('declareBankruptcy') }),
  z.object({ type: z.literal('proposeTrade'), toId: id, give: side, receive: side }),
  z.object({ type: z.literal('counterTrade'), tradeId: id, give: side, receive: side }),
  z.object({ type: z.literal('acceptTrade'), tradeId: id }),
  z.object({ type: z.literal('declineTrade'), tradeId: id }),
  z.object({ type: z.literal('cancelTrade'), tradeId: id }),
  z.object({ type: z.literal('endTurn') }),
]);

export const chatSchema = z
  .string()
  .transform((text) => text.replace(/\s+/g, ' ').trim())
  .pipe(z.string().min(1).max(CHAT_MAX_LENGTH));
export const emoteSchema = z.enum(EMOTES);
export const errorReportSchema = z.string().min(1).max(ERROR_REPORT_MAX_LENGTH);
/** A player's, or that of someone who watches. */
export const personIdSchema = id;
export const readySchema = z.boolean();
