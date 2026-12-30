import type { Question } from '@/core/questions/types';
import { tfQuestions, type TfRow } from '../../quizBuilders';

const EASY: TfRow[] = [
  ['The Sun is a star.', true, 'The Sun is a star, the closest one to Earth.'],
  ['Fish use gills to breathe underwater.', true, 'Gills take oxygen out of the water.'],
  [
    'A triangle has three sides.',
    true,
    'The name "tri-angle" tells you: three angles and three sides.',
  ],
  [
    'Penguins are birds.',
    true,
    'Penguins have feathers and lay eggs, but they swim instead of flying.',
  ],
  [
    'Water freezes into ice at 0 degrees Celsius.',
    true,
    'Pure water turns solid at 0 degrees Celsius (32 degrees Fahrenheit).',
  ],
  ['Bats are mammals.', true, 'Bats have fur and feed their babies milk.'],
  ['There are seven days in a week.', true, 'Monday to Sunday makes seven days.'],
  ['The Moon travels around the Earth.', true, 'The Moon orbits the Earth about once a month.'],
  ['Honey is made by bees.', true, 'Bees turn flower nectar into honey.'],
  ['Spiders have eight legs.', true, 'Spiders are arachnids, and arachnids have eight legs.'],
  ['The Earth is shaped like a ball (a sphere).', true, 'The Earth is a slightly squashed sphere.'],
  [
    'Frogs begin life as tadpoles.',
    true,
    'Tadpoles grow legs and lose their tails as they become frogs.',
  ],
  ['Plants need light to grow well.', true, 'Plants use light to make their own food.'],
  ['Cows give us milk.', true, 'Cows are kept on farms for their milk.'],
  ['Mars is known as the Red Planet.', true, 'Rusty dust gives Mars its red colour.'],
  ['An octopus has eight arms.', true, 'The name "octopus" comes from words meaning "eight feet".'],
  ['Whales are fish.', false, 'Whales are mammals. They breathe air and feed their babies milk.'],
  [
    'The Sun goes around the Earth.',
    false,
    'The Earth goes around the Sun. The Sun only looks like it moves across the sky.',
  ],
  [
    'Penguins can fly through the air.',
    false,
    'Penguins cannot fly, but they are excellent swimmers.',
  ],
  [
    'Spiders are insects.',
    false,
    'Spiders have eight legs and are arachnids. Insects have six legs.',
  ],
  ['Snakes use their legs to walk.', false, 'Snakes have no legs and slither along the ground.'],
  [
    'The Earth is flat.',
    false,
    'The Earth is round. Ships, photos from space and time zones all show this.',
  ],
  ['Sharks are mammals.', false, 'Sharks are fish and breathe with gills.'],
  [
    'The Moon makes its own light.',
    false,
    'The Moon shines because it reflects light from the Sun.',
  ],
  ['A square has five sides.', false, 'A square has four equal sides.'],
  [
    'Butterflies hatch from their eggs looking like butterflies.',
    false,
    'They hatch as caterpillars and change into butterflies later.',
  ],
  ['A day has 48 hours.', false, 'A day has 24 hours.'],
  [
    'Venus is known as the Red Planet.',
    false,
    'Mars is the Red Planet. Venus is covered in thick, bright clouds.',
  ],
  ['Humans have two hearts.', false, 'People have one heart. Octopuses have three.'],
  ['Ice is hotter than steam.', false, 'Steam is very hot water vapour. Ice is frozen and cold.'],
  ['Dogs are reptiles.', false, 'Dogs are mammals with fur. Reptiles include snakes and lizards.'],
  [
    'Lions live at the North Pole.',
    false,
    'Lions live mainly in Africa. Polar bears live in the Arctic.',
  ],
];

const MEDIUM: TfRow[] = [
  [
    'The Pacific is the largest ocean on Earth.',
    true,
    'The Pacific Ocean covers about a third of the planet.',
  ],
  [
    'Sound cannot travel through the empty vacuum of space.',
    true,
    'Sound needs air, water or something else to travel through.',
  ],
  [
    'An adult human has 206 bones.',
    true,
    'Babies have more, but many bones fuse together as they grow.',
  ],
  [
    'Mount Everest is the highest mountain above sea level.',
    true,
    'Everest rises about 8.8 kilometres above sea level.',
  ],
  [
    'Sharks have skeletons made of cartilage, not bone.',
    true,
    'Cartilage is the same bendy material that is in your ears and nose.',
  ],
  [
    'Venus is hotter than Mercury.',
    true,
    'Thick clouds trap heat on Venus, making it the hottest planet.',
  ],
  [
    'Honeybees can tell each other where flowers are by dancing.',
    true,
    'The "waggle dance" shows the direction and distance of food.',
  ],
  [
    'Antarctica is classed as a desert.',
    true,
    'Very little rain or snow falls there, so it counts as a polar desert.',
  ],
  [
    'Australia is both a country and a continent.',
    true,
    'Australia is the only country that covers a whole continent.',
  ],
  [
    'Diamonds are made of carbon.',
    true,
    'Carbon atoms squeezed under great heat and pressure form diamonds.',
  ],
  ['A group of fish is called a school.', true, 'Fish that swim together are a school or a shoal.'],
  [
    'Light travels faster than sound.',
    true,
    'That is why you see lightning before you hear thunder.',
  ],
  [
    'Ancient Egyptians wrote using hieroglyphs.',
    true,
    'Hieroglyphs were picture symbols carved and painted on walls and papyrus.',
  ],
  [
    'Canada is larger than the United States in total area.',
    true,
    'Canada is the second-largest country in the world, and is slightly bigger than the United States in total area.',
  ],
  [
    'Tomatoes are fruits, as scientists use the word.',
    true,
    'A fruit holds seeds and grows from a flower, so tomatoes are fruits.',
  ],
  ['The heart pumps blood around the body.', true, 'Your heart beats about 100,000 times a day.'],
  [
    'Lightning never strikes the same place twice.',
    false,
    'Lightning often strikes the same place, such as tall towers, many times.',
  ],
  [
    'The Great Wall of China can be seen from space with the naked eye.',
    false,
    'It is long but very narrow, so astronauts cannot easily see it.',
  ],
  [
    'Goldfish only remember things for three seconds.',
    false,
    'Goldfish can remember things for months.',
  ],
  [
    'Humans use only 10 percent of their brains.',
    false,
    'Brain scans show that we use all parts of our brain.',
  ],
  ['The Sahara desert is in Asia.', false, 'The Sahara is in northern Africa.'],
  [
    'Mount Everest is in Africa.',
    false,
    'Everest is in the Himalayas, on the border of Nepal and China.',
  ],
  ['Bats are blind.', false, 'Bats can see, and many also find their way with echoes.'],
  [
    'Thomas Edison invented the telephone.',
    false,
    'Alexander Graham Bell was awarded the first telephone patent.',
  ],
  [
    'Sound travels faster than light.',
    false,
    'Light is far faster, so you see a flash before you hear the bang.',
  ],
  [
    'Camels store water in their humps.',
    false,
    'The humps store fat, which gives the camel energy.',
  ],
  [
    'Mercury is the hottest planet in our solar system.',
    false,
    'Venus is hotter, even though Mercury is closer to the Sun.',
  ],
  [
    'Jupiter is a rocky planet like Earth.',
    false,
    'Jupiter is a gas giant made mostly of hydrogen and helium.',
  ],
  [
    'The Pacific is the smallest ocean.',
    false,
    'The Arctic Ocean is the smallest; the Pacific is the largest.',
  ],
  [
    'Dinosaurs and humans lived at the same time.',
    false,
    'Dinosaurs died out about 66 million years before humans appeared.',
  ],
  [
    'Sydney is the capital of Australia.',
    false,
    'The capital is Canberra. Sydney is the largest city.',
  ],
  [
    'Bulls charge at red because they hate the colour.',
    false,
    'Bulls are colour-blind to red. They react to the movement of the cape.',
  ],
];

const HARD: TfRow[] = [
  [
    'A day on Venus is longer than a year on Venus.',
    true,
    'Venus spins so slowly that one turn takes about 243 Earth days, but its year is about 225.',
  ],
  ['Octopuses have blue blood.', true, 'Their blood contains copper, which makes it blue.'],
  [
    'Bananas are berries, as botanists define them.',
    true,
    'Botanically, a berry grows from one flower and has soft flesh with seeds inside.',
  ],
  [
    'Measured from base to peak, Mauna Kea is taller than Mount Everest.',
    true,
    'Most of Mauna Kea is under the sea, but from the ocean floor it is taller.',
  ],
  [
    'The Dead Sea is much saltier than the ocean.',
    true,
    'It is so salty that people float easily on it.',
  ],
  ['A group of crows is called a murder.', true, 'It is an old name, and is still used today.'],
  [
    'The Nile River flows northwards.',
    true,
    "It flows from Africa's interior north to the Mediterranean Sea.",
  ],
  [
    "Jupiter's Great Red Spot is a giant storm.",
    true,
    'It is a huge storm that has been seen for hundreds of years.',
  ],
  [
    'The Statue of Liberty was a gift from France.',
    true,
    'France gave the statue to the United States in 1886.',
  ],
  [
    'The platypus is a mammal that lays eggs.',
    true,
    'Platypuses and echidnas are the egg-laying mammals.',
  ],
  [
    'Sound travels faster in water than in air.',
    true,
    'Sound moves about four times faster in water.',
  ],
  [
    "Most of the world's fresh water ice is in Antarctica.",
    true,
    'The Antarctic ice sheet holds most of the fresh water on the planet.',
  ],
  [
    'Greenland is the largest island in the world.',
    true,
    'Greenland is bigger than any other island that is not a continent.',
  ],
  [
    'Pluto was reclassified as a dwarf planet in 2006.',
    true,
    'The International Astronomical Union decided this in 2006.',
  ],
  ['Vincent van Gogh was a Dutch painter.', true, 'He was born in the Netherlands in 1853.'],
  [
    "The Moon's gravity helps cause the ocean tides.",
    true,
    "The Moon's pull makes sea levels rise and fall.",
  ],
  [
    'Strawberries are true berries, as botanists define them.',
    false,
    'A true berry grows from one ovary; a strawberry is an "aggregate accessory fruit".',
  ],
  [
    'The Great Barrier Reef is off the coast of South Africa.',
    false,
    'It lies off the northeast coast of Australia.',
  ],
  ['The Atlantic is the largest ocean.', false, 'The Pacific Ocean is the largest.'],
  ['Mount Kilimanjaro is in South America.', false, 'Kilimanjaro is in Tanzania, in Africa.'],
  [
    'Penguins live at the North Pole.',
    false,
    'Penguins live in the southern half of the world. Polar bears live at the North Pole.',
  ],
  [
    'Glass in old windows is thicker at the bottom because glass is a flowing liquid.',
    false,
    'Old glass was made unevenly. Glass does not flow in that way.',
  ],
  [
    'All camels have two humps.',
    false,
    'Bactrian camels have two humps, but dromedaries have only one.',
  ],
  [
    'William Shakespeare was American.',
    false,
    'Shakespeare was an English writer who lived about 400 years ago.',
  ],
  [
    'The Moon is bigger than the Earth.',
    false,
    "The Moon is about a quarter of the Earth's width.",
  ],
  [
    'Blood in your veins is blue.',
    false,
    'Blood is always red. Veins only look blue through skin.',
  ],
  ['Insects have eight legs.', false, 'Insects have six legs. Spiders have eight.'],
  [
    'The Amazon River flows into the Pacific Ocean.',
    false,
    'It flows eastwards into the Atlantic Ocean.',
  ],
  ['The Titanic sank in the Pacific Ocean.', false, 'It sank in the North Atlantic Ocean in 1912.'],
  ['Venus is the planet closest to the Sun.', false, 'Mercury is the closest planet to the Sun.'],
  [
    'The light bulb was invented by Alexander Graham Bell.',
    false,
    'Bell is known for the telephone. Edison and others developed the light bulb.',
  ],
  [
    'The Egyptian pyramids were built by the Romans.',
    false,
    'Ancient Egyptians built the pyramids, over 2,000 years before the Roman Empire.',
  ],
];

export const TF_QUESTIONS: Question[] = [
  ...tfQuestions('tf', 'easy', EASY),
  ...tfQuestions('tf', 'medium', MEDIUM),
  ...tfQuestions('tf', 'hard', HARD),
];
