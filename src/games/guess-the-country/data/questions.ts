import type { Question } from '@/core/questions/types';
import { createRng } from '@/core/rng';
import type { Difficulty, Rng } from '@/core/types';
import { COUNTRIES } from '../../flag-challenge/data/countries';
import { buildOptions } from '../../flag-challenge/data/questions';

/** Four clues, hardest first. Clue 1 is free; clues 2-4 are hints that each cost points. */
type Clues = [string, string, string, string];
type Row = [code: string, clues: Clues, aliases?: string[]];

const EASY: Row[] = [
  [
    'us',
    [
      'Its capital city is Washington, D.C.',
      'It has 50 states, including Alaska and Hawaii.',
      'The Statue of Liberty and the Grand Canyon are in this country.',
      'Its flag is nicknamed the Stars and Stripes.',
    ],
    ['USA', 'US', 'U.S.A.', 'United States of America', 'America'],
  ],
  [
    'ca',
    [
      'Its capital city is Ottawa.',
      'It is the second-largest country in the world by area.',
      'It shares the longest land border in the world with the United States.',
      'Its flag has a red maple leaf on it.',
    ],
  ],
  [
    'au',
    [
      'Its capital city is Canberra.',
      'It is both a country and a continent.',
      'Kangaroos and koalas live in the wild here.',
      'The Sydney Opera House is in this country.',
    ],
  ],
  [
    'fr',
    [
      'It has coasts on both the Atlantic Ocean and the Mediterranean Sea.',
      'Most people there speak French.',
      'Its capital city is Paris.',
      'The Eiffel Tower is in this country.',
    ],
  ],
  [
    'it',
    [
      'Two tiny countries, San Marino and Vatican City, lie inside its borders.',
      'Pizza and pasta come from here.',
      'Its capital city is Rome.',
      'It is shaped like a boot.',
    ],
  ],
  [
    'br',
    [
      'It is the largest country in South America.',
      'Most people there speak Portuguese.',
      'The Amazon rainforest covers a large part of it.',
      'Rio de Janeiro, with its famous carnival, is in this country.',
    ],
  ],
  [
    'jp',
    [
      'It is an island nation in East Asia, made of four main islands and thousands of smaller ones.',
      'Mount Fuji is its highest mountain.',
      'Sushi and ramen come from here.',
      'Its capital city is Tokyo, and its flag is a red circle on white.',
    ],
  ],
  [
    'eg',
    [
      'The River Nile flows through it from south to north.',
      'Its capital city is Cairo.',
      'Pharaohs ruled here thousands of years ago.',
      'The Great Pyramids and the Sphinx are in this country.',
    ],
  ],
  [
    'in',
    [
      'Its capital city is New Delhi.',
      'More than a billion people live here, and Hindi is one of its main languages.',
      'The Taj Mahal is in this country.',
      'Cricket is hugely popular here, and tigers and elephants live in its forests.',
    ],
  ],
  [
    'mx',
    [
      'It lies directly south of the United States.',
      'Its capital city is Mexico City.',
      'Tacos and guacamole are traditional foods from here.',
      'The ancient Maya and Aztec peoples lived here, and people speak Spanish.',
    ],
  ],
  [
    'gb',
    [
      'It is an island nation in north-west Europe where people drive on the left.',
      'It is made up of England, Scotland, Wales and Northern Ireland.',
      'Its capital city is London, home of Big Ben.',
      'Its flag is called the Union Jack.',
    ],
    ['UK', 'U.K.', 'Britain', 'Great Britain'],
  ],
  [
    'es',
    [
      'It shares the Iberian Peninsula with Portugal.',
      'Paella is a famous dish from here.',
      'Its capital city is Madrid.',
      'Its people speak Spanish and dance the flamenco.',
    ],
  ],
];

const MEDIUM: Row[] = [
  [
    'ru',
    [
      'It stretches across both Europe and Asia.',
      'It is the largest country in the world by area.',
      'Its capital city is Moscow, home of Red Square.',
      'The Trans-Siberian Railway crosses this country, and people speak Russian.',
    ],
  ],
  [
    'cn',
    [
      'Its capital city is Beijing.',
      'Giant pandas live in its bamboo forests.',
      'Most people there speak Mandarin, and Chinese New Year is a big celebration.',
      'The Great Wall is in this country.',
    ],
  ],
  [
    'za',
    [
      'It lies at the southern tip of Africa.',
      'It has three capital cities: Pretoria, Cape Town and Bloemfontein.',
      'Nelson Mandela became its president in 1994.',
      'Table Mountain rises over Cape Town in this country.',
    ],
  ],
  [
    'ar',
    [
      'It is the second-largest country in South America.',
      'Its capital city is Buenos Aires, where the tango began.',
      'The football star Lionel Messi was born here.',
      'Its flag is light blue and white with a sun in the middle.',
    ],
  ],
  [
    'gr',
    [
      'Thousands of islands, including Crete and Rhodes, belong to it.',
      'The first Olympic Games were held here in ancient times.',
      'Its capital city, Athens, has the ancient Parthenon.',
      'Its people speak Greek, and old myths tell of Zeus and Athena.',
    ],
  ],
  [
    'tr',
    [
      'Its biggest city, Istanbul, lies on two continents.',
      'Its capital city is Ankara.',
      'Kebabs and Turkish delight come from here.',
      'Its flag is red with a white crescent moon and a star.',
    ],
    ['Turkiye', 'Türkiye'],
  ],
  [
    'kr',
    [
      'It shares a peninsula with a country to its north.',
      'Its capital city is Seoul.',
      'K-pop and kimchi come from here.',
      'Its flag is white with a red and blue circle in the middle.',
    ],
    ['Korea', 'Republic of Korea'],
  ],
  [
    'nz',
    [
      'It is made up of two main islands, the North Island and the South Island.',
      'Its capital city is Wellington.',
      'The Maori people were the first to live here, and the Lord of the Rings films were shot here.',
      'Kiwi birds live here, and it lies south-east of Australia.',
    ],
    ['NZ'],
  ],
  [
    'ke',
    [
      'The equator crosses this country.',
      'Its capital city is Nairobi.',
      'Each year, huge herds of wildebeest cross the Maasai Mara here.',
      'People go on safari in East Africa here to see lions and elephants.',
    ],
  ],
  [
    'pe',
    [
      'It lies on the Pacific coast of South America.',
      'Its capital city is Lima.',
      'Llamas and alpacas live in its Andes mountains.',
      'The ancient Inca city of Machu Picchu is in this country.',
    ],
  ],
  [
    'th',
    [
      'It is in Southeast Asia and was once called Siam.',
      'Its capital city is Bangkok.',
      'Pad thai and tom yum soup are popular dishes from here.',
      'Elephants are a national symbol, and Thai boxing is a popular sport here.',
    ],
  ],
  [
    'nl',
    [
      'Much of its land lies below sea level.',
      'It is famous for canals and windmills.',
      'Its capital city is Amsterdam, and it grows many tulips.',
      'Its people are often called Dutch.',
    ],
    ['Holland', 'The Netherlands'],
  ],
];

const HARD: Row[] = [
  [
    'is',
    [
      "It sits on the Mid-Atlantic Ridge, where two of the Earth's plates meet.",
      'Its capital city is Reykjavik.',
      'Geysers, hot springs and volcanoes are found all over it.',
      'It is a cold island country in the North Atlantic whose name sounds like frozen water.',
    ],
  ],
  [
    'vn',
    [
      'It is shaped like a long letter S on the coast of Southeast Asia.',
      'Its capital city is Hanoi.',
      'Pho noodle soup comes from here, and Ha Long Bay is a famous sight.',
      'Its flag is red with a yellow star.',
    ],
  ],
  [
    'id',
    [
      'More than 17,000 islands belong to it.',
      'Komodo dragons live on some of its islands.',
      'Its capital city is Jakarta, and Bali is a popular holiday island.',
      'It lies between Asia and Australia, and people speak Indonesian.',
    ],
  ],
  [
    'ma',
    [
      'It has coasts on both the Atlantic Ocean and the Mediterranean Sea.',
      'Its capital city is Rabat.',
      'Its markets (souks) in Marrakech are famous.',
      'It is in north-west Africa, and Arabic and Berber are spoken there.',
    ],
  ],
  [
    'cl',
    [
      'It is one of the longest and thinnest countries in the world.',
      'Its capital city is Santiago.',
      'The Atacama Desert, one of the driest places on Earth, is here.',
      'It runs along the Andes mountains on the Pacific coast of South America.',
    ],
  ],
  [
    'np',
    [
      'It is a landlocked country between India and China.',
      'Its capital city is Kathmandu.',
      'Its flag is the only national flag that is not a rectangle.',
      'Mount Everest is on its border.',
    ],
  ],
  [
    'et',
    [
      'It is a landlocked country in East Africa.',
      'Its capital city is Addis Ababa.',
      'Coffee is said to have first been discovered here.',
      'It has its own ancient alphabet and rock-cut churches at Lalibela.',
    ],
  ],
  [
    'mn',
    [
      'It is landlocked between Russia and China.',
      'Its capital city is Ulaanbaatar.',
      'Genghis Khan founded a great empire here.',
      'Nomads live in round tents called gers, and the Gobi Desert is here.',
    ],
  ],
  [
    'jo',
    [
      'It borders the Dead Sea.',
      'Its capital city is Amman.',
      'The ancient city of Petra, carved into rose-red rock, is here.',
      'Wadi Rum, a desert of red sand and rock, is in this country.',
    ],
  ],
  [
    'ph',
    [
      'It is made up of more than 7,000 islands.',
      'Its capital city is Manila.',
      'Filipino and English are its official languages.',
      'It is in Southeast Asia, and the tiny tarsier lives here.',
    ],
  ],
  [
    'mg',
    [
      'It is the fourth-largest island in the world.',
      'Its capital city is Antananarivo.',
      'Lemurs live in the wild only here.',
      'It lies in the Indian Ocean off the south-east coast of Africa.',
    ],
  ],
  [
    'fj',
    [
      'It is made up of more than 300 islands in the South Pacific.',
      'Its capital city is Suva.',
      'People greet each other by saying "Bula!"',
      'It is a Pacific island nation famous for coral reefs and rugby sevens.',
    ],
  ],
];

const BY_CODE = new Map(COUNTRIES.map((c) => [c.code, c]));
const POINTS: Record<Difficulty, number> = { easy: 20, medium: 25, hard: 30 };

function build(rows: Row[], difficulty: Difficulty, rng: Rng): Question[] {
  return rows.map(([code, clues, aliases]) => {
    const country = BY_CODE.get(code);
    if (!country) throw new Error(`guess-the-country: unknown country code ${code}`);
    return {
      id: `guess-${code}`,
      category: 'countries',
      type: 'clue',
      difficulty,
      prompt: `Which country am I? Clue 1: ${clues[0]}`,
      options: buildOptions(country, rng),
      correct: code,
      explanation: `It is ${country.name} (${country.continent}). ${country.fact}`,
      points: POINTS[difficulty],
      hints: clues.slice(1).map((c, i) => `Clue ${i + 2}: ${c}`),
      acceptedAnswers: aliases ?? [],
    };
  });
}

/** Full pool with a fixed seed so content validation is stable. Options are re-rolled when a question is asked. */
export const GUESS_QUESTIONS: Question[] = (() => {
  const rng = createRng(20240602);
  return [
    ...build(EASY, 'easy', rng),
    ...build(MEDIUM, 'medium', rng),
    ...build(HARD, 'hard', rng),
  ];
})();

/** Re-rolls the options of a pooled question using the session rng. */
export function freshenGuess(question: Question, rng: Rng): Question {
  const country = BY_CODE.get(String(question.correct));
  return country ? { ...question, options: buildOptions(country, rng) } : question;
}
