/**
 * Word Scramble (Phase 11): everyday English words that are anagrams of other everyday words.
 * The validator checks every bank answer against these and the bank's own answers: if a word's
 * letters also spell one of them (for example "horse" and "shore"), that word must be listed in
 * the item's `acceptedAnswers`, or the item must use another word. Authored for Play & Learn.
 * Extend it whenever you notice a new collision; it is a check list, never shown to players.
 */
export const WORD_DICTIONARY: readonly string[] = [
  'act', 'cat', 'ant', 'tan', 'arm', 'ram', 'art', 'rat', 'tar', 'ate', 'eat', 'tea',
  'are', 'ear', 'era', 'bat', 'tab', 'bus', 'sub', 'god', 'dog', 'low', 'owl', 'nap', 'pan',
  'opt', 'pot', 'top', 'run', 'urn', 'won', 'now', 'own', 'saw', 'was', 'net', 'ten',
  'acre', 'care', 'race', 'arts', 'rats', 'star', 'bare', 'bear', 'chin', 'inch', 'coat',
  'taco', 'cork', 'rock', 'deer', 'reed', 'flea', 'leaf', 'flow', 'wolf', 'goat', 'toga',
  'grin', 'ring', 'inks', 'sink', 'skin', 'kale', 'lake', 'leak', 'lamp', 'palm', 'last',
  'salt', 'lips', 'slip', 'loin', 'lion', 'lump', 'plum', 'mate', 'meat', 'team', 'tame',
  'owns', 'snow', 'post', 'pots', 'spot', 'stop', 'tops', 'pear', 'reap', 'rose', 'sore',
  'sale', 'seal', 'shoe', 'hose', 'stew', 'west', 'wets', 'wasp', 'swap', 'paws',
  'angel', 'angle', 'beard', 'bread', 'below', 'elbow', 'cloud', 'could', 'earth', 'heart',
  'horse', 'shore', 'lemon', 'melon', 'night', 'thing', 'ocean', 'canoe', 'cheap', 'peach',
  'panel', 'plane', 'petal', 'plate', 'pleat', 'skate', 'steak', 'stake', 'snake', 'sneak',
  'state', 'taste', 'stone', 'notes', 'tones', 'study', 'dusty', 'swing', 'wings', 'slide',
  'sidle', 'scare', 'cares', 'races', 'steam', 'teams', 'meats', 'mates',
  'listen', 'silent', 'danger', 'garden', 'gander', 'desert', 'rested', 'forest', 'foster',
  'softer', 'marble', 'ramble', 'parrot', 'raptor', 'kitchen', 'thicken', 'teacher', 'cheater',
];
