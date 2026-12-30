export type Tradition = 'hindu' | 'tamil' | 'both';
export type Faith = 'hindu' | 'sikh' | 'muslim' | 'christian' | 'buddhist';
export type MantraLang = 'sa' | 'ta';

export interface Mantra {
  id: string;
  lang: MantraLang;
  /** Original script (Devanagari for Sanskrit, Tamil script for Tamil). */
  text: string;
  transliteration: string;
  meaning: string;
  when: string;
}

export interface God {
  id: string;
  name: string;
  tamilName: string;
  tradition: Tradition;
  title: string;
  about: string;
  story: string;
  lesson: string;
  symbols: string[];
  /** Plain description: used as image alt text and for the image prompt. */
  visual: string;
  mantras: Mantra[];
}

export interface Festival {
  id: string;
  name: string;
  tamilName: string;
  faith: Faith;
  region: string;
  when: string;
  summary: string;
  story: string;
  howCelebrated: string[];
  food: string;
  visual: string;
}

export interface MantraEntry extends Mantra {
  godId: string;
  godName: string;
}
