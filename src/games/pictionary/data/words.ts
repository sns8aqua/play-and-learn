// Words live in content/party-words/*.json (shared with Charades); see docs/CONTENT.md.
import { PARTY_GAME_CATEGORIES } from '../../content/banks';
import { PARTY_WORDS } from '../../content/partyWords';

/** Pictionary leaves out the Actions category (those are for acting, not drawing). */
export const PICTIONARY_WORDS = PARTY_WORDS.filter((w) =>
  PARTY_GAME_CATEGORIES.pictionary.includes(w.category),
);
