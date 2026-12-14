# Question bank overview

**7,561 unique playable cards** across 7 themes. The bundled question files contain 7,261 unique IDs. 175 bundled cards are outside the current draw. The live count includes 0 local clips from the configured pack.

## Playable questions by theme and format

| Theme | Shout Out | Quick Picks | Picture This | Name That Tune | Closest To | Fill in the Blank | Unique cards |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Film & TV | 809 | 644 | 402 | 0 | 14 | 15 | 1,821 |
| Video games | 262 | 422 | 164 | 0 | 16 | 13 | 828 |
| Geography | 100 | 651 | 359 | 0 | 14 | 13 | 1,075 |
| History | 102 | 642 | 87 | 0 | 14 | 13 | 794 |
| Science & nature | 103 | 643 | 135 | 0 | 23 | 13 | 857 |
| Arts & culture | 161 | 654 | 334 | 0 | 15 | 12 | 1,108 |
| Music | 221 | 310 | 0 | 499 | 38 | 10 | 1,078 |
| **All themes** | 1,758 | 3,966 | 1,481 | 499 | 134 | 89 | 7,561 |

Counts use the same question pools as a fresh game with all themes enabled. A source ID can appear in both Shout Out and Quick Picks. Each format counts it once, and the Unique cards column counts it once across formats. In play, drawing a card can also remove alternatives with matching prompts or named answers.

Picture This includes still images and clips. Name That Tune counts 475 Deezer lookup candidates. A candidate can play when Deezer returns a matching preview.

## Media collections

| Collection | Cards | Source and method |
| --- | --- | --- |
| Name the movie | 138 | TMDB backdrops and studio publicity stills with a plot or character hint. |
| Movie & Director | 84 | Still-image clues with a plot or character hint and a verified director byline. |
| Name the TV show | 105 | TMDB backdrops with a premise or character clue. |
| Name the actor | 61 | Wikimedia Commons portraits paired with a role or career clue. |
| Name the game | 145 | Publisher-supplied Steam and Nintendo screenshots. |
| Identify the art | 202 | Museum open-access collections and Wikimedia Commons, with era, place, artist, or story hints for harder clues. |
| Painting & Artist | 63 | Museum and Wikimedia Commons images paired with titles and artists. |
| Guess the place | 134 | Landmark, city, and landscape photos licensed through Wikimedia Commons. Players guess the country or territory with a region hint. |
| Identify the object | 267 | Museum exports and open image datasets joined to a curated object list, then reviewed visually. |
| New science pictures | 29 | NASA Image and Video Library and Wikimedia Commons, with candidate images reviewed alongside the prompts. |
| New history pictures | 28 | NASA and Wikimedia Commons archive photos, portraits, and artifacts. |
| Name That Tune | 499 | Recognizable song excerpts with two-part credits for the song and artist, and album artwork on the reveal where available. |
| Fill in the Blank | 89 | Short-answer statements across all seven themes. Includes selected Open Trivia Database adaptations and original clues with card-level sources. |
| Local Name That Tune clips | 0 | A private pack built from supplied audio files. Only available clips enter the draw. |
| Song release year | 22 | Closest To questions on the first release year of the credited recording. Each answer links to its release source. |
| Popular music Quick Picks | 310 | Curated artists and tracks with chart-matched watch pages and distractors from the catalog. |

Verified title-answer coverage combines Picture This with the new title-answer Shout Out cards and collapses matching titles across both formats.

| Subject | Distinct title answers |
| --- | --- |
| Movies | 373 |
| TV shows | 124 |
| Video games | 180 |

## Clue audio and reveal art

| Format or collection | Cards with clue audio | Cards with separate reveal art |
| --- | --- | --- |
| Shout Out | 0 | 3 |
| Quick Picks | 0 | 0 |
| Picture This | 0 | 0 |
| Name That Tune | 499 | 17 |
| Closest To | 22 | 17 |
| Fill in the Blank | 0 | 0 |
| Song release year (Closest To) | 22 | 17 |

These counts reflect media attached to playable card data. Reveal art is an image stored separately from the clue.

The [host song catalog](host-song-catalog.csv) contains 740 tracks, including 320 direct YouTube watch links. The live round counts come from the playable pools above.

## Family question collections

| Format | Subject | Playable cards |
| --- | --- | --- |
| Picture This | Food and ingredients | 53 |
| Picture This | Kitchen tools | 45 |
| Picture This | Technology | 42 |
| Picture This | Older objects and instruments | 31 |
| Picture This | Tools | 62 |
| Picture This | Toys and game pieces | 34 |
| Shout Out | Movies | 528 |
| Shout Out | TV | 182 |
| Shout Out | Video games | 189 |
| Shout Out | Songs | 201 |
| Shout Out | Art | 68 |
| Shout Out | Geography | 14 |
| Shout Out | History | 14 |
| Shout Out | Science | 20 |

Object photos come from open collection and image datasets. The spoken questions are hand-authored and include a source for each answer. The [question-bank notes](README.md) describe how to build the object collection.

## Two-part questions

| Theme | Painting & Artist | Movie & Director | Game & Studio | State & Capital | Country & Capital | Song & Artist |
| --- | --- | --- | --- | --- | --- | --- |
| Film & TV | 0 | 98 | 0 | 0 | 0 | 0 |
| Video games | 0 | 0 | 14 | 0 | 0 | 0 |
| Geography | 0 | 0 | 0 | 50 | 51 | 0 |
| Arts & culture | 63 | 0 | 0 | 0 | 0 | 0 |
| Music | 0 | 0 | 0 | 0 | 0 | 499 |

## Difficulty by theme

| Theme | Easy | Medium | Hard |
| --- | --- | --- | --- |
| Film & TV | 859 | 936 | 35 |
| Video games | 267 | 512 | 60 |
| Geography | 137 | 863 | 86 |
| History | 64 | 695 | 50 |
| Science & nature | 100 | 715 | 48 |
| Arts & culture | 233 | 790 | 97 |
| Music | 364 | 711 | 3 |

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
  "id": "audio-tune-gangstas-paradise",
  "theme": "music",
  "difficulty": "medium",
  "image": {
    "url": "https://v.monophonic.digital/content/QmWeqTrzvvWTodYRTqr1GpoVQnekWpUgkQA9ejqtinjBvg/480x480.jpg",
    "alt": "Release artwork for Gangsta's Paradise",
    "credit": "Coolio featuring L.V. · Audius",
    "sourceUrl": "https://audius.co/Coolio/gangstas-paradise-219363"
  },
  "prompt": "Name the song and the artist. Either answer counts.",
  "answer": "Gangsta's Paradise · Coolio featuring L.V.",
  "acceptedAnswers": [
    "Gangsta Paradise",
    "Gangstas Paradise"
  ],
  "sourceUrl": "https://audius.co/Coolio/gangstas-paradise-219363",
  "clueAudio": {
    "url": "https://api.audius.co/v1/tracks/zKQNP/stream",
    "sourceUrl": "https://audius.co/Coolio/gangstas-paradise-219363",
    "credit": "Coolio featuring L.V. · Audius",
    "licenseUrl": "https://openaudiofoundation.org/open-music-license.pdf",
    "startSeconds": 5,
    "clipSeconds": 22,
    "recording": true
  },
  "answerParts": [
    {
      "label": "Song",
      "answer": "Gangsta's Paradise",
      "acceptedAnswers": [
        "Gangsta Paradise",
        "Gangstas Paradise"
      ]
    },
    {
      "label": "Artist",
      "answer": "Coolio featuring L.V.",
      "acceptedAnswers": [
        "Coolio"
      ]
    }
  ]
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

### Fill in the Blank

```json
{
  "id": "fill-blank-film-oz",
  "theme": "film",
  "difficulty": "easy",
  "prompt": "Dorothy follows the yellow brick road to the _____ City.",
  "answer": "Emerald",
  "acceptedAnswers": [
    "Emerald City"
  ],
  "sourceUrl": "https://www.themoviedb.org/movie/630-the-wizard-of-oz"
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

### Guess the place

```json
{
  "id": "visual-place-great-pyramid-of-giza",
  "theme": "geography",
  "difficulty": "medium",
  "prompt": "Guess the place. Which country or territory in North Africa is shown?",
  "answer": "Egypt",
  "explanation": "The photo shows Great Pyramid of Giza in Giza.",
  "sourceUrl": "https://en.wikipedia.org/wiki/Great_Pyramid_of_Giza",
  "clueImage": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e7/Great_Pyramid_of_Giza_-_Pyramid_of_Khufu.jpg/960px-Great_Pyramid_of_Giza_-_Pyramid_of_Khufu.jpg",
    "alt": "Photograph of the mystery location.",
    "credit": "Douwe C. van der Zee · Wikimedia Commons · CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File%3AGreat_Pyramid_of_Giza_-_Pyramid_of_Khufu.jpg"
  }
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
| [estimate-questions.json](estimate-questions.json) | 134 |
| [fill-blank-questions.json](fill-blank-questions.json) | 89 |
| [filmmaker-questions.json](filmmaker-questions.json) | 84 |
| [map-questions.json](map-questions.json) | 175 |
| [media-questions.json](media-questions.json) | 987 |
| [object-questions.json](object-questions.json) | 267 |
| [open-trivia-db.json](open-trivia-db.json) | 660 |
| [open-trivia-qa.json](open-trivia-qa.json) | 2,996 |
| [original-questions.json](original-questions.json) | 1,412 |
| [paintings-questions.json](paintings-questions.json) | 33 |
| [place-photo-questions.json](place-photo-questions.json) | 134 |
| [popular-music-questions.json](popular-music-questions.json) | 310 |
| [spoken-questions.json](spoken-questions.json) | 346 |

The [question-bank notes](README.md) describe the sources and import rules. Regenerate this file with `npm run questions:report`. Starting development or building the app also refreshes it.
