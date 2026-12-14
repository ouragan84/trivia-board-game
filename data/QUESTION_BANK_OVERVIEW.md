# Question bank overview

**6,303 unique playable cards** across 7 themes. The files contain 6,322 unique IDs in total, including 19 archived or otherwise outside the live draw.

## Playable questions by theme and format

| Theme | Shout Out | Quick Picks | Picture This | Name That Tune | Closest To | Unique cards |
| --- | --- | --- | --- | --- | --- | --- |
| Film & TV | 333 | 647 | 262 | 0 | 14 | 1,198 |
| Video games | 181 | 432 | 164 | 0 | 16 | 747 |
| Geography | 100 | 651 | 225 | 0 | 14 | 931 |
| History | 102 | 642 | 59 | 0 | 14 | 756 |
| Science & nature | 103 | 643 | 71 | 0 | 23 | 783 |
| Arts & culture | 161 | 654 | 263 | 0 | 15 | 1,027 |
| Music | 145 | 544 | 0 | 156 | 16 | 861 |
| **All themes** | 1,125 | 4,213 | 1,044 | 156 | 112 | 6,303 |

Counts use the same question pools as a fresh game with all themes enabled. A source ID can appear in both Shout Out and Quick Picks. Each format counts it once, and the Unique cards column counts it once across formats. In play, drawing a card can also remove alternatives with matching prompts or named answers.

Picture This includes still images and clips. Name That Tune counts audio recordings only. Music video cards are archived.

## Family question collections

| Format | Subject | Playable cards |
| --- | --- | --- |
| Picture This | Food and ingredients | 53 |
| Picture This | Kitchen tools | 45 |
| Picture This | Technology | 42 |
| Picture This | Older objects and instruments | 31 |
| Picture This | Tools | 27 |
| Picture This | Toys and game pieces | 12 |
| Shout Out | Movies | 126 |
| Shout Out | TV | 108 |
| Shout Out | Video games | 108 |
| Shout Out | Songs | 125 |
| Shout Out | Art | 68 |
| Shout Out | Geography | 14 |
| Shout Out | History | 14 |
| Shout Out | Science | 20 |

Object photos come from open collection and image datasets. The spoken questions are hand-authored and include a source for each answer. The [question-bank notes](README.md) describe how to build the object collection.

## Two-part questions

| Theme | Painting & Artist | Movie & Director | Game & Studio | State & Capital | Country & Capital |
| --- | --- | --- | --- | --- | --- |
| Film & TV | 0 | 14 | 0 | 0 | 0 |
| Video games | 0 | 0 | 14 | 0 | 0 |
| Geography | 0 | 0 | 0 | 50 | 51 |
| Arts & culture | 30 | 0 | 0 | 0 | 0 |

## Difficulty by theme

| Theme | Easy | Medium | Hard |
| --- | --- | --- | --- |
| Film & TV | 393 | 779 | 35 |
| Video games | 213 | 485 | 60 |
| Geography | 127 | 729 | 86 |
| History | 43 | 678 | 50 |
| Science & nature | 79 | 662 | 48 |
| Arts & culture | 195 | 766 | 78 |
| Music | 77 | 720 | 64 |

Difficulty labels are retained for editorial review. The game draws across the whole bank. OpenTriviaQA has no source difficulty ratings, so the importer labels those cards Medium.

## Stored fields

| Field | Role |
| --- | --- |
| `id`, `theme`, `difficulty` | Stable card identity, theme key, and difficulty note. |
| `prompt`, `answer` | Question shown in play and the answer held for the reveal. |
| `acceptedAnswers`, `explanation`, `sourceUrl` | Optional equivalent answers, reveal context, and source link. |
| `answerParts` | Two labeled answers and their variants for moderator-assigned partial credit. |
| `choices` | Available answers for Quick Picks. The game shuffles the display order. |
| `target`, `unit` | Numeric target and entry unit for Closest To. |
| `clueImage` | Image URL and alt text, plus optional credit, source and license links. |
| `clueAudio` | Recording URL, live recording flag, optional excerpt start and duration, and credits. |
| `clueVideo` | YouTube video ID and excerpt start and duration in seconds. |
| `image`, `audio`, `video` | Answer-key media fields. The reveal can also reuse the clue asset. |

## A few example cards

### Shout Out

```json
{
  "id": "original-toy-story-1995",
  "theme": "film",
  "difficulty": "easy",
  "prompt": "What was the first movie released by Pixar in 1995?",
  "answer": "Toy Story",
  "explanation": "It was the first feature-length film made entirely with computer animation.",
  "sourceUrl": "https://www.pixar.com/our-story"
}
```

### Quick Picks

```json
{
  "id": "otdb-f417ed556a7dd412",
  "theme": "film",
  "difficulty": "hard",
  "prompt": "What was the wifi password given to Stephen Strange in Doctor Strange?",
  "answer": "Shambala",
  "choices": [
    "Shambala",
    "Peace",
    "Ancient",
    "Chakra"
  ]
}
```

### Picture This

```json
{
  "id": "visual-flag-dragon",
  "theme": "geography",
  "difficulty": "medium",
  "prompt": "Which country flies this flag?",
  "answer": "Bhutan",
  "acceptedAnswers": [
    "Kingdom of Bhutan"
  ],
  "explanation": "The white dragon is the Druk, or Thunder Dragon.",
  "clueImage": {
    "url": "/clues/flag-01.png",
    "alt": "A white dragon on a flag divided diagonally into yellow and orange.",
    "credit": "Wikimedia Commons · Public domain",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Flag_of_Bhutan.svg"
  }
}
```

### Name That Tune

```json
{
  "id": "audio-meme-monkeys",
  "theme": "music",
  "difficulty": "medium",
  "prompt": "Name this viral internet tune. Its title starts and ends with the same animal.",
  "answer": "Monkeys Spinning Monkeys",
  "acceptedAnswers": [
    "Monkeys Spinning"
  ],
  "explanation": "Kevin MacLeod released the flute-and-pizzicato track in 2014.",
  "clueAudio": {
    "url": "/clues/audio-07.mp3",
    "recording": true,
    "credit": "Kevin MacLeod · CC BY 4.0 · Excerpt",
    "sourceUrl": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1400011",
    "licenseUrl": "https://creativecommons.org/licenses/by/4.0/"
  }
}
```

### Closest To

```json
{
  "id": "estimate-first-moon-landing",
  "theme": "history",
  "difficulty": "easy",
  "prompt": "In what year did Apollo 11 land on the Moon?",
  "answer": "1969",
  "target": 1969,
  "unit": "year",
  "explanation": "The lunar module landed on July 20.",
  "sourceUrl": "https://www.nasa.gov/mission/apollo-11/"
}
```

### Name the song in Shout Out

```json
{
  "id": "original-song-dancing-queen",
  "theme": "music",
  "difficulty": "medium",
  "prompt": "Which ABBA hit about a teenager on the dance floor was their only U.S. number-one single?",
  "answer": "Dancing Queen",
  "explanation": "ABBA worked on it under the title Boogaloo before releasing it in 1976.",
  "sourceUrl": "https://abbasite.com/articles/dancing-queen/"
}
```

### Painting & Artist in Picture This

```json
{
  "id": "visual-art-blue-headscarf",
  "theme": "arts",
  "difficulty": "easy",
  "prompt": "Can you name this painting, the artist, or both?",
  "answer": "Girl with a Pearl Earring · Johannes Vermeer",
  "answerParts": [
    {
      "label": "Painting",
      "answer": "Girl with a Pearl Earring",
      "acceptedAnswers": [
        "The Girl with a Pearl Earring",
        "La Jeune Fille à la perle"
      ]
    },
    {
      "label": "Artist",
      "answer": "Johannes Vermeer",
      "acceptedAnswers": [
        "Vermeer",
        "Jan Vermeer"
      ]
    }
  ],
  "explanation": "Vermeer painted it around 1665. It is in the Mauritshuis in The Hague.",
  "sourceUrl": "https://www.mauritshuis.nl/en/our-collection/artworks/670-girl-with-a-pearl-earring",
  "clueImage": {
    "url": "/clues/art-01.jpg",
    "alt": "A painting of a girl with a blue and yellow headscarf looking back over her shoulder.",
    "credit": "Johannes Vermeer, Wikimedia Commons · Public domain",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Girl_with_a_Pearl_Earring.jpg"
  }
}
```

### Movie & Director

```json
{
  "id": "original-movie-director-ratatouille",
  "theme": "film",
  "difficulty": "easy",
  "prompt": "A rat secretly cooks in a Paris restaurant by tugging at a chef’s hair. Name the movie, its director, or both.",
  "answer": "Ratatouille · Brad Bird",
  "answerParts": [
    {
      "label": "Movie",
      "answer": "Ratatouille"
    },
    {
      "label": "Director",
      "answer": "Brad Bird",
      "acceptedAnswers": [
        "Bird"
      ]
    }
  ],
  "sourceUrl": "https://movies.disney.com/ratatouille"
}
```

### Game & Studio

```json
{
  "id": "visual-game-studio-hades",
  "theme": "games",
  "difficulty": "medium",
  "prompt": "Name the game shown, the studio that developed it, or both.",
  "answer": "Hades · Supergiant Games",
  "answerParts": [
    {
      "label": "Game",
      "answer": "Hades"
    },
    {
      "label": "Studio",
      "answer": "Supergiant Games",
      "acceptedAnswers": [
        "Supergiant"
      ]
    }
  ],
  "sourceUrl": "https://store.steampowered.com/app/1145360/",
  "clueImage": {
    "url": "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1145360/ss_c0fed447426b69981cf1721756acf75369801b31.1920x1080.jpg?t=1758127023",
    "alt": "Zagreus fights in a torchlit chamber in the Greek underworld.",
    "credit": "Publisher gameplay screenshot · Steam",
    "sourceUrl": "https://store.steampowered.com/app/1145360/"
  }
}
```

### Country map

```json
{
  "id": "map-ne-bel",
  "theme": "geography",
  "difficulty": "medium",
  "prompt": "Which country is highlighted between France and the Netherlands?",
  "answer": "Belgium",
  "clueImage": {
    "url": "/clues/maps/region-02.webp",
    "alt": "A wide regional map with a country highlighted in orange between France and the Netherlands, and a world map inset showing its location.",
    "credit": "Game Night map · Natural Earth data",
    "sourceUrl": "https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-countries/"
  }
}
```

### Country & Capital

```json
{
  "id": "map-ne-fra",
  "theme": "geography",
  "difficulty": "easy",
  "prompt": "Name the highlighted country, its capital marked by the dot, or both.",
  "answer": "France · Paris",
  "answerParts": [
    {
      "label": "Country",
      "answer": "France"
    },
    {
      "label": "Capital",
      "answer": "Paris"
    }
  ],
  "sourceUrl": "https://www.naturalearthdata.com/downloads/10m-cultural-vectors/",
  "clueImage": {
    "url": "/clues/maps/region-39.webp",
    "alt": "An unlabeled map with a country highlighted in orange and its capital marked with a dark dot.",
    "credit": "Game Night map · Natural Earth boundaries and city coordinates",
    "sourceUrl": "https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-countries/"
  }
}
```

### State & Capital

```json
{
  "id": "map-us-ca",
  "theme": "geography",
  "difficulty": "easy",
  "prompt": "Name the highlighted state, its capital marked by the dot, or both.",
  "answer": "California · Sacramento",
  "answerParts": [
    {
      "label": "State",
      "answer": "California",
      "acceptedAnswers": [
        "California State"
      ]
    },
    {
      "label": "Capital",
      "answer": "Sacramento"
    }
  ],
  "sourceUrl": "https://www2.census.gov/govs/cog/2007_cog_map.pdf",
  "clueImage": {
    "url": "/clues/maps/state-05.webp",
    "alt": "An unlabeled map with a state highlighted in orange and its capital marked with a dark dot.",
    "credit": "Game Night map · Natural Earth boundaries and city coordinates",
    "sourceUrl": "https://www.naturalearthdata.com/downloads/10m-cultural-vectors/#Admin_1_8211_States_Provinces"
  }
}
```

### Film trailer in Picture This

```json
{
  "id": "video-film-barbie-director",
  "theme": "film",
  "difficulty": "easy",
  "prompt": "Who directed the 2023 film Barbie?",
  "answer": "Greta Gerwig",
  "acceptedAnswers": [
    "Gerwig"
  ],
  "explanation": "Gerwig also co-wrote the screenplay with Noah Baumbach.",
  "sourceUrl": "https://www.youtube.com/watch?v=pBk4NYhWNMM",
  "clueVideo": {
    "videoId": "pBk4NYhWNMM",
    "startSeconds": 0,
    "clipSeconds": 24
  }
}
```

### Game studio clip in Picture This

```json
{
  "id": "video-game-astro-bot-studio",
  "theme": "games",
  "difficulty": "medium",
  "prompt": "Which studio developed Astro Bot for PS5 in 2024?",
  "answer": "Team Asobi",
  "acceptedAnswers": [
    "Asobi"
  ],
  "explanation": "The PlayStation studio also made Astro’s Playroom.",
  "sourceUrl": "https://blog.playstation.com/2024/05/30/astro-bot-arrives-on-ps5-september-6/",
  "clueVideo": {
    "videoId": "wHMNQzLG_Jg",
    "startSeconds": 35,
    "clipSeconds": 18
  }
}
```

## Source files

| File | Rows on disk |
| --- | --- |
| [estimate-questions.json](estimate-questions.json) | 112 |
| [map-questions.json](map-questions.json) | 175 |
| [media-questions.json](media-questions.json) | 834 |
| [object-questions.json](object-questions.json) | 210 |
| [open-trivia-db.json](open-trivia-db.json) | 660 |
| [open-trivia-qa.json](open-trivia-qa.json) | 3,553 |
| [original-questions.json](original-questions.json) | 779 |
| [spoken-questions.json](spoken-questions.json) | 346 |

The [question-bank notes](README.md) describe the sources and import rules. Regenerate this file with `npm run questions:report`. Starting development or building the app also refreshes it.
