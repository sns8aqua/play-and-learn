import godsFile from '../../../learn-content/spirituality/gods.json';
import festivalsFile from '../../../learn-content/spirituality/festivals.json';
import type { Festival, God, MantraEntry } from './types';

// Content is bundled at build time (no runtime fetching). Shape is checked in content.test.ts.
export const GODS = godsFile.items as God[];
export const FESTIVALS = festivalsFile.items as Festival[];

export const MANTRAS: MantraEntry[] = GODS.flatMap((g) =>
  g.mantras.map((m) => ({ ...m, godId: g.id, godName: g.name })),
);

export const godById = (id: string | undefined) => GODS.find((g) => g.id === id);
export const festivalById = (id: string | undefined) => FESTIVALS.find((f) => f.id === id);

export const TRADITION_LABEL = { hindu: 'Hindu', tamil: 'Tamil', both: 'Hindu & Tamil' } as const;
export const FAITH_LABEL = {
  hindu: 'Hindu',
  sikh: 'Sikh',
  muslim: 'Muslim',
  christian: 'Christian',
  buddhist: 'Buddhist',
} as const;
