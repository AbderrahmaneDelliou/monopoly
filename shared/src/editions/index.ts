import type { District, DistrictId, EditionId } from '../types.ts';
import { bridges } from './bridges.ts';
import { city } from './city.ts';
import { harbour } from './harbour.ts';
import { valley } from './valley.ts';
import type { Edition } from './types.ts';

/** To add an edition: a file here, its id and districts in `types.ts`, and its words in `i18n`. */
export const EDITIONS: Record<EditionId, Edition> = { harbour, city, valley, bridges };
export const EDITION_IDS = ['harbour', 'city', 'valley', 'bridges'] as const satisfies readonly EditionId[];

/** Every district of every edition. */
export const DISTRICTS = { ...harbour.districts, ...city.districts, ...valley.districts, ...bridges.districts } as Record<DistrictId, District>;

export type { Edition } from './types.ts';
