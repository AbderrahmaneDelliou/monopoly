import { createStore } from './store.ts';

const FOLLOW_KEY = 'lanternport:follow-chat';

function saved(): boolean {
  try {
    return localStorage.getItem(FOLLOW_KEY) !== 'off';
  } catch {
    return true;
  }
}

/** Whether the chat scrolls to new messages by itself. Each player's own choice, kept for next time. */
export const followStore = createStore<{ following: boolean }>({ following: saved() });

export function setFollowing(following: boolean): void {
  followStore.set({ following });
  try {
    localStorage.setItem(FOLLOW_KEY, following ? 'on' : 'off');
  } catch {
    // Not remembered next time, which is fine.
  }
}
