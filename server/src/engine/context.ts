import { LOG_LIMIT, translatorFor } from '@lanternport/shared';
import type {
  GameState,
  LogKind,
  Message,
  MessageParams,
  Player,
  PlayerId,
  TextKey,
} from '@lanternport/shared';

export interface EngineContext {
  /** Uniform in [0, 1). */
  random: () => number;
  /** Server time in ms. */
  now: number;
}

/** A move the rules do not allow. The reason is shown to the player, in their language. */
export class RuleError extends Error {
  readonly reason: Message;

  constructor(reason: Message) {
    super(translatorFor('en').message(reason));
    this.reason = reason;
  }
}

export function assertRule(
  condition: unknown,
  key: TextKey,
  params?: MessageParams,
): asserts condition {
  if (!condition) throw new RuleError({ key, params });
}

/** Turns a `...Blocker` answer into an error. */
export function assertAllowed(blocker: Message | null): void {
  if (blocker !== null) throw new RuleError(blocker);
}

export function log(
  state: GameState,
  ctx: EngineContext,
  kind: LogKind,
  key: TextKey,
  params: MessageParams,
  playerId: PlayerId | null = null,
  targetId: PlayerId | null = null,
): void {
  const id = (state.log.at(-1)?.id ?? 0) + 1;
  state.log.push({ id, at: ctx.now, kind, playerId, targetId, message: { key, params } });
  if (state.log.length > LOG_LIMIT) state.log.splice(0, state.log.length - LOG_LIMIT);
}

export function activePlayers(state: GameState): Player[] {
  return state.players.filter((player) => !player.bankrupt);
}

export function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}
