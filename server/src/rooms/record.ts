import {
  BOARD_SIZE,
  isOwnable,
  boardOf,
  translatorFor,
  type GameAction,
  type GameState,
  type Message,
  type Player,
} from '@lanternport/shared';

/** The oldest lines go first when a game gets longer than this, so that memory stays bounded. */
const MAX_LINES = 12_000;

const t = (state: GameState) => translatorFor('en', state.rules.edition);

/**
 * Everything that happened in one game, as text that a person can read. Players can save it and send
 * it along with a problem report. It holds names and moves, never session tokens, chat or deck order.
 */
export class GameRecord {
  private readonly opening: string[];
  private lines: string[] = [];
  private dropped = 0;
  private readonly startedAt: number;

  constructor(code: string, state: GameState, now: number) {
    this.startedAt = now;
    this.opening = [
      `Room ${code}, started ${new Date(now).toISOString()}`,
      `House rules: ${JSON.stringify(state.rules)}`,
      `Players in turn order: ${state.players.map(({ name, color, token }) => `${name} (${color} ${token})`).join(', ')}`,
    ];
  }

  /** What was asked for, what the game said about it, and everything it changed. */
  change(cause: string, before: GameState, after: GameState, now: number): void {
    this.add(now, `${cause}  [turn ${after.turn.number}, version ${after.version}]`);
    const lastId = before.log.at(-1)?.id ?? 0;
    for (const { id, message } of after.log) if (id > lastId) this.detail(t(after).message(message));
    for (const line of differences(before, after)) this.detail(`~ ${line}`);
  }

  refused(who: string, state: GameState, action: GameAction, reason: Message, now: number): void {
    this.add(now, `${who}: ${describeAction(state, action)}`);
    this.detail(`refused: ${t(state).message(reason)}`);
  }

  note(text: string, now: number): void {
    const [first = '', ...rest] = text.split('\n');
    this.add(now, first);
    for (const line of rest) this.detail(line);
  }

  toString(): string {
    const gap = this.dropped > 0 ? [`(${this.dropped} older lines left out)`] : [];
    return [...this.opening, ...gap, ...this.lines].join('\n');
  }

  private add(now: number, text: string): void {
    const seconds = Math.floor((now - this.startedAt) / 1000);
    const pad = (value: number) => String(value).padStart(2, '0');
    this.push(`${pad(Math.floor(seconds / 3600))}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)} ${text}`);
  }

  private detail(text: string): void {
    this.push(`           ${text}`);
  }

  private push(line: string): void {
    // Without the invisible marks that keep names in Arabic script in place on screen.
    this.lines.push(line.replace(/[\u2066-\u2069]/g, ''));
    if (this.lines.length <= MAX_LINES) return;
    const excess = MAX_LINES / 10;
    this.lines = this.lines.slice(excess);
    this.dropped += excess;
  }
}

/** The action as it arrived, with names instead of player ids. */
export function describeAction(state: GameState, action: GameAction): string {
  const text = JSON.stringify(action);
  return state.players.reduce((result, { id, name }) => result.replaceAll(id, name), text);
}

function differences(before: GameState, after: GameState): string[] {
  const nameOf = (id: string | null) => after.players.find((player) => player.id === id)?.name ?? 'the bank';
  const place = (index: number) => `${index} ${t(after).tile(index)}`;
  const land = (index: number) => {
    const { ownerId, mortgaged, buildings } = after.properties[index]!;
    return `${place(index)}: owner ${nameOf(ownerId)}${mortgaged ? ', mortgaged' : ''}${buildings ? `, ${buildings} built` : ''}`;
  };
  const was = (player: Player) => before.players.find(({ id }) => id === player.id) ?? player;

  const lines = after.moves.map(({ playerId, from, to, mode }) => {
    const steps = (to - from + BOARD_SIZE) % BOARD_SIZE;
    return `${nameOf(playerId)} moves ${place(from)} -> ${after.properties[to] ? land(to) : place(to)} (${mode}, ${steps} steps)`;
  });
  for (const player of after.players) {
    const change = player.cash - was(player).cash;
    if (change !== 0) lines.push(`${player.name} has $${player.cash} (${change > 0 ? '+' : ''}${change})`);
    if (player.lockupTurns !== was(player).lockupTurns) {
      lines.push(`${player.name} is ${player.lockupTurns === null ? 'free' : `locked up, ${player.lockupTurns} tries`}`);
    }
  }
  for (const { index } of boardOf(after).filter(isOwnable)) {
    const [old, now] = [before.properties[index]!, after.properties[index]!];
    if (old.ownerId !== now.ownerId || old.mortgaged !== now.mortgaged || old.buildings !== now.buildings) lines.push(land(index));
  }
  for (const { id, fromId, toId, give, receive } of after.trades) {
    if (before.trades.some((trade) => trade.id === id)) continue;
    lines.push(`offer ${id}: ${nameOf(fromId)} gives ${JSON.stringify(give)} to ${nameOf(toId)} for ${JSON.stringify(receive)}`);
  }
  if (after.debts.length !== before.debts.length) {
    lines.push(`open debts: ${after.debts.map((debt) => `${nameOf(debt.debtorId)} owes $${debt.amount} to ${nameOf(debt.creditorId)}`).join(', ') || 'none'}`);
  }
  if (after.turn.phase.type !== before.turn.phase.type) lines.push(`now ${after.turn.phase.type}`);
  return lines;
}
