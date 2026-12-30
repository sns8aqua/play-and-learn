import type { Difficulty } from '@/core/types';

export type Continent =
  'Europe' | 'Asia' | 'Africa' | 'North America' | 'South America' | 'Oceania';

export interface Country {
  /** ISO 3166-1 alpha-2, lowercase; also the `flag-icons` file name. */
  code: string;
  name: string;
  continent: Continent;
  /** Tier by how recognisable the flag/country is to a typical family. */
  tier: Difficulty;
  fact: string;
}

type Row = [code: string, name: string, continent: Continent, fact: string];

const EU: Continent = 'Europe';
const AS: Continent = 'Asia';
const AF: Continent = 'Africa';
const NA: Continent = 'North America';
const SA: Continent = 'South America';
const OC: Continent = 'Oceania';

const EASY: Row[] = [
  ['us', 'United States', NA, 'Its flag has 50 stars, one for each state.'],
  [
    'gb',
    'United Kingdom',
    EU,
    'The Union Jack combines the crosses of England, Scotland and Northern Ireland.',
  ],
  ['ca', 'Canada', NA, 'Its flag shows an 11-pointed maple leaf.'],
  ['au', 'Australia', OC, 'Australia is both a country and a continent.'],
  ['fr', 'France', EU, 'The Eiffel Tower in Paris was finished in 1889.'],
  ['de', 'Germany', EU, 'Germany shares borders with nine other countries.'],
  ['it', 'Italy', EU, 'Italy is shaped like a boot.'],
  [
    'es',
    'Spain',
    EU,
    'Spanish began in Spain and is now spoken by hundreds of millions of people.',
  ],
  [
    'br',
    'Brazil',
    SA,
    'Brazil is the largest country in South America and holds much of the Amazon rainforest.',
  ],
  ['mx', 'Mexico', NA, 'Its flag shows an eagle perched on a cactus, eating a snake.'],
  ['jp', 'Japan', AS, "Japan's name means 'origin of the sun', and its flag is a red sun disc."],
  ['cn', 'China', AS, 'The Great Wall of China stretches for thousands of kilometres.'],
  ['in', 'India', AS, "India's flag has a 24-spoke wheel in the middle."],
  ['ru', 'Russia', EU, 'Russia is the largest country in the world by area.'],
  ['eg', 'Egypt', AF, 'The pyramids of Giza in Egypt are over 4,000 years old.'],
  ['za', 'South Africa', AF, 'South Africa has three capital cities.'],
  ['ar', 'Argentina', SA, "Argentina's flag has a sun in the middle, called the Sun of May."],
  ['se', 'Sweden', EU, "Sweden's flag is blue with a yellow cross."],
  ['no', 'Norway', EU, 'Norway is famous for its fjords, deep sea inlets between steep cliffs.'],
  ['ch', 'Switzerland', EU, "Switzerland's flag is one of only two square national flags."],
  ['gr', 'Greece', EU, 'The Olympic Games began in ancient Greece.'],
  ['tr', 'Turkey', AS, 'Turkey lies partly in Europe and partly in Asia.'],
  ['nl', 'Netherlands', EU, 'Much of the Netherlands lies below sea level.'],
  ['ie', 'Ireland', EU, 'Ireland is nicknamed the Emerald Isle because it is so green.'],
  ['pt', 'Portugal', EU, 'Portugal sits at the westernmost edge of mainland Europe.'],
  ['kr', 'South Korea', AS, "South Korea's flag has a red and blue yin-yang symbol in the middle."],
  ['nz', 'New Zealand', OC, 'New Zealand has many more sheep than people.'],
  ['ke', 'Kenya', AF, 'Kenya is famous for its safaris and huge wildlife herds.'],
  ['ng', 'Nigeria', AF, 'Nigeria has more people than any other country in Africa.'],
  ['sa', 'Saudi Arabia', AS, 'The holy city of Mecca is in Saudi Arabia.'],
  ['cu', 'Cuba', NA, 'Cuba is the largest island in the Caribbean.'],
  ['pe', 'Peru', SA, 'Machu Picchu, the ancient Inca city, is in Peru.'],
  ['dk', 'Denmark', EU, 'LEGO bricks were invented in Denmark.'],
  ['fi', 'Finland', EU, 'Finland has around 180,000 lakes.'],
];

const MEDIUM: Row[] = [
  ['at', 'Austria', EU, 'The composer Mozart was born in Salzburg, Austria.'],
  ['pl', 'Poland', EU, 'The scientist Marie Curie was born in Poland.'],
  ['hu', 'Hungary', EU, "The River Danube splits Hungary's capital into two parts, Buda and Pest."],
  ['cz', 'Czechia', EU, "Czechia's capital, Prague, is nicknamed the City of a Hundred Spires."],
  ['be', 'Belgium', EU, 'Belgium is famous for chocolate, waffles and fries.'],
  ['ua', 'Ukraine', EU, "Ukraine's flag is blue and yellow, like sky above a wheat field."],
  ['ro', 'Romania', EU, 'Transylvania, the home of the Dracula legend, is in Romania.'],
  ['bg', 'Bulgaria', EU, "Bulgaria is one of the world's top producers of rose oil."],
  ['hr', 'Croatia', EU, 'Croatia has more than a thousand islands.'],
  ['rs', 'Serbia', EU, "Serbia's capital, Belgrade, is where the Sava and Danube rivers meet."],
  ['is', 'Iceland', EU, 'Iceland is full of volcanoes, hot springs and geysers.'],
  ['th', 'Thailand', AS, 'Thailand used to be called Siam.'],
  ['vn', 'Vietnam', AS, 'Vietnam is one of the biggest coffee producers in the world.'],
  ['id', 'Indonesia', AS, 'Indonesia is made up of more than 17,000 islands.'],
  [
    'my',
    'Malaysia',
    AS,
    "Malaysia's Petronas Towers were once the tallest buildings in the world.",
  ],
  ['ph', 'Philippines', AS, 'The Philippines has more than 7,000 islands.'],
  ['sg', 'Singapore', AS, 'Singapore is both a city and a country.'],
  [
    'pk',
    'Pakistan',
    AS,
    'K2, the second-highest mountain on Earth, stands on the border of Pakistan and China.',
  ],
  [
    'bd',
    'Bangladesh',
    AS,
    'The Sundarbans in Bangladesh is the largest mangrove forest in the world.',
  ],
  ['lk', 'Sri Lanka', AS, 'Sri Lanka is famous for its tea.'],
  ['np', 'Nepal', AS, "Nepal's flag is the only national flag that is not a rectangle or square."],
  ['ir', 'Iran', AS, 'Iran is the modern home of the ancient land of Persia.'],
  [
    'iq',
    'Iraq',
    AS,
    'Some of the first cities in history grew up in ancient Mesopotamia, in what is now Iraq.',
  ],
  [
    'il',
    'Israel',
    AS,
    'The shore of the Dead Sea, shared with Jordan, is the lowest dry land on Earth.',
  ],
  [
    'ae',
    'United Arab Emirates',
    AS,
    "The world's tallest building, the Burj Khalifa, is in Dubai.",
  ],
  ['qa', 'Qatar', AS, 'Qatar hosted the 2022 FIFA World Cup.'],
  ['ma', 'Morocco', AF, 'Fez in Morocco is home to one of the oldest universities in the world.'],
  ['dz', 'Algeria', AF, 'Algeria is the largest country in Africa.'],
  ['et', 'Ethiopia', AF, 'Coffee is thought to have first been discovered in Ethiopia.'],
  [
    'gh',
    'Ghana',
    AF,
    'In 1957 Ghana became the first country in sub-Saharan Africa to gain independence from colonial rule.',
  ],
  ['tz', 'Tanzania', AF, "Africa's highest mountain, Kilimanjaro, is in Tanzania."],
  ['cl', 'Chile', SA, 'Chile is long and thin: over 4,000 km from north to south.'],
  ['co', 'Colombia', SA, 'Colombia is famous for its coffee.'],
  ['ve', 'Venezuela', SA, "Angel Falls in Venezuela is the world's tallest waterfall."],
  ['ec', 'Ecuador', SA, 'Ecuador is named after the equator, which runs through it.'],
  ['uy', 'Uruguay', SA, 'Uruguay hosted and won the very first FIFA World Cup, in 1930.'],
  ['bo', 'Bolivia', SA, 'Bolivia has two capital cities: La Paz and Sucre.'],
  ['jm', 'Jamaica', NA, 'Reggae music comes from Jamaica.'],
];

const HARD: Row[] = [
  [
    'sk',
    'Slovakia',
    EU,
    "Slovakia's capital, Bratislava, sits on the Danube close to Austria and Hungary.",
  ],
  ['si', 'Slovenia', EU, 'More than half of Slovenia is covered by forest.'],
  [
    'lt',
    'Lithuania',
    EU,
    'In 1990 Lithuania was the first Soviet republic to declare independence.',
  ],
  ['lv', 'Latvia', EU, "Latvia's capital, Riga, is famous for its Art Nouveau buildings."],
  ['ee', 'Estonia', EU, 'Estonians can vote in elections online.'],
  ['al', 'Albania', EU, "Albania's flag shows a black double-headed eagle."],
  [
    'mk',
    'North Macedonia',
    EU,
    'Lake Ohrid, shared with Albania, is one of the oldest and deepest lakes in Europe.',
  ],
  ['ba', 'Bosnia and Herzegovina', EU, 'The city of Mostar is known for its old stone bridge.'],
  ['me', 'Montenegro', EU, "Montenegro's name means 'black mountain'."],
  ['lu', 'Luxembourg', EU, 'Luxembourg is the only grand duchy left in the world.'],
  ['mt', 'Malta', EU, "Malta's flag includes a small George Cross in the corner."],
  ['cy', 'Cyprus', EU, 'Cyprus is the third-largest island in the Mediterranean Sea.'],
  ['ge', 'Georgia', AS, 'Georgia is one of the oldest wine-making regions in the world.'],
  [
    'am',
    'Armenia',
    AS,
    'Armenia was the first country to make Christianity its official religion, in 301.',
  ],
  ['az', 'Azerbaijan', AS, 'Azerbaijan is nicknamed the Land of Fire.'],
  ['kz', 'Kazakhstan', AS, 'Kazakhstan is the largest landlocked country in the world.'],
  ['uz', 'Uzbekistan', AS, 'Samarkand in Uzbekistan was a famous stop on the Silk Road.'],
  ['mn', 'Mongolia', AS, 'Mongolia is one of the least crowded countries on Earth.'],
  [
    'kh',
    'Cambodia',
    AS,
    "Angkor Wat, the world's largest religious monument, is in Cambodia and is on its flag.",
  ],
  ['la', 'Laos', AS, 'Laos is the only landlocked country in Southeast Asia.'],
  ['mm', 'Myanmar', AS, 'Myanmar used to be known as Burma.'],
  ['bt', 'Bhutan', AS, "Bhutan's flag shows a dragon."],
  ['mv', 'Maldives', AS, 'The Maldives is the lowest-lying country on Earth.'],
  ['jo', 'Jordan', AS, 'The ancient city of Petra in Jordan is carved into rose-coloured rock.'],
  ['lb', 'Lebanon', AS, "Lebanon's flag has a green cedar tree in the middle."],
  ['om', 'Oman', AS, 'Frankincense trees grow in Oman.'],
  ['tn', 'Tunisia', AF, 'The ancient city of Carthage was in what is now Tunisia.'],
  ['ug', 'Uganda', AF, "Uganda is home to many of the world's mountain gorillas."],
  ['mg', 'Madagascar', AF, 'Wild lemurs are found only on Madagascar.'],
  ['zm', 'Zambia', AF, 'Zambia shares the giant Victoria Falls with Zimbabwe.'],
  ['zw', 'Zimbabwe', AF, 'Zimbabwe is named after Great Zimbabwe, a city of ancient stone ruins.'],
  ['na', 'Namibia', AF, 'The Namib Desert in Namibia is one of the oldest deserts in the world.'],
  ['bw', 'Botswana', AF, "Botswana's Okavango Delta is a huge wetland full of wildlife."],
  ['sn', 'Senegal', AF, "Senegal's capital, Dakar, is the westernmost city on mainland Africa."],
  ['ci', 'Ivory Coast', AF, 'Ivory Coast grows more cocoa than any other country.'],
  ['py', 'Paraguay', SA, 'Paraguay is one of only two landlocked countries in South America.'],
  ['pa', 'Panama', NA, 'The Panama Canal links the Atlantic and Pacific oceans.'],
  ['cr', 'Costa Rica', NA, 'Costa Rica has had no army since 1948.'],
  ['gt', 'Guatemala', NA, 'The ancient Maya city of Tikal is in Guatemala.'],
  ['do', 'Dominican Republic', NA, 'The Dominican Republic shares an island with Haiti.'],
  ['bs', 'Bahamas', NA, 'The Bahamas is made up of around 700 islands.'],
  ['fj', 'Fiji', OC, 'Fiji has more than 300 islands.'],
];

const toCountries = (rows: Row[], tier: Difficulty): Country[] =>
  rows.map(([code, name, continent, fact]) => ({ code, name, continent, tier, fact }));

export const COUNTRIES: Country[] = [
  ...toCountries(EASY, 'easy'),
  ...toCountries(MEDIUM, 'medium'),
  ...toCountries(HARD, 'hard'),
];
