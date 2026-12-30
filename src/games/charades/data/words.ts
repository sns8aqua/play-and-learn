// Words live in content/party-words/*.json (shared with Pictionary); see docs/CONTENT.md.
import { PARTY_GAME_CATEGORIES } from '../../content/banks';
import { PARTY_WORDS } from '../../content/partyWords';

/** Charades uses every party-words category. */
export const CHARADES_WORDS = PARTY_WORDS.filter((w) =>
  PARTY_GAME_CATEGORIES.charades.includes(w.category),
);
