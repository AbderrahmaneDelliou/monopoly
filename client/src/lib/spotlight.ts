/** The lands that light up on the board and in the lists, because the pointer is on one of them. */
import { createStore, useStore } from './store.ts';

const NONE: readonly number[] = [];
const spotlightStore = createStore({ tiles: NONE });

export const useSpotlit = (index: number) => useStore(spotlightStore, ({ tiles }) => tiles.includes(index));

/** Spread onto anything that stands for one or more lands. Works for the pointer and the keyboard. */
export function spotlight(...tiles: number[]) {
  const on = () => spotlightStore.set({ tiles });
  const off = () => spotlightStore.set({ tiles: NONE });
  return { onPointerEnter: on, onPointerLeave: off, onFocus: on, onBlur: off };
}
