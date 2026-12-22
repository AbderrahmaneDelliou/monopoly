import { DEFAULT_HOUSE_RULES, getPlayer, getProperty } from '@lanternport/shared';
import type { GameAction, GameState, HouseRules, PlayerId } from '@lanternport/shared';
import { applyAction, createGame, type EngineContext } from '../src/engine/index.ts';

export const NOW = 1_000_000;

/** Repeatable random numbers (mulberry32). */
export function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A game with players a, b, c... in that order, where the test decides every dice roll. */
export class TestGame {
  state: GameState;
  now = NOW;
  private dice: number[] = [];

  constructor(playerCount = 3, rules: Partial<HouseRules> = {}) {
    const ids = ['a', 'b', 'c', 'd'].slice(0, playerCount);
    const seats = ids.map((id) => ({ id, name: id.toUpperCase(), color: 'sky', token: 'gull' }) as const);
    this.state = createGame(seats, { ...DEFAULT_HOUSE_RULES, ...rules }, this.context());
    this.state.players.sort((x, y) => x.id.localeCompare(y.id));
    this.state.turn.playerId = 'a';
  }

  context(): EngineContext {
    return {
      now: this.now,
      random: () => ((this.dice.shift() ?? 1) - 0.5) / 6,
    };
  }

  act(playerId: PlayerId, action: GameAction): this {
    this.state = applyAction(this.state, playerId, action, this.context());
    return this;
  }

  roll(playerId: PlayerId, first: number, second: number): this {
    this.dice = [first, second];
    return this.act(playerId, { type: 'roll' });
  }

  give(playerId: PlayerId, ...tiles: number[]): this {
    for (const index of tiles) getProperty(this.state, index).ownerId = playerId;
    return this;
  }

  player(id: PlayerId) {
    return getPlayer(this.state, id);
  }

  property(index: number) {
    return getProperty(this.state, index);
  }

  get phase() {
    return this.state.turn.phase.type;
  }
}
