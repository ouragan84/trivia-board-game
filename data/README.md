# Question bank

The game uses its own copy of the question bank stored in this repository. Games make no requests to trivia providers.

`open-trivia-db.json` supplies Quick Picks with multiple-choice questions from [Open Trivia DB](https://opentdb.com/api_config.php), by PixelTail Games and its contributors, under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The import decodes the text, assigns stable IDs, groups questions into this game's themes, and drops repeated prompts and unusable choices. Source-supplied difficulty labels and answers have been preserved.

`open-trivia-qa.json` adds a filtered [OpenTriviaQA](https://github.com/uberspot/OpenTriviaQA) collection by uberspot and contributors, also under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The import checks that each prompt stands on its own, that the four choices include the answer, and that neither its exact prompt nor a close rewording is already in the import. The source lacks difficulty ratings, so these cards are assigned Medium. Source answers are preserved and have received structural checks.

`spoken-questions.json` contains the Open Trivia DB cards selected for spoken play, under the same CC BY-SA 4.0 license. These cards keep their source IDs. The review removed choices, fixed wording or answer issues where spotted, added accepted variants, and adjusted some difficulty labels.

`original-questions.json` is the game's hand-authored spoken deck. Review each prompt for a single intended answer and give enough context for it to make sense when read aloud. Add common pronunciations, titles, names, or units to `acceptedAnswers` when they convey the same answer.

`map-questions.json` contains regional map clues rendered from [Natural Earth boundaries](https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-countries/). `media-questions.json` adds flag, film, game, art, history and science visuals. Music mixes authored questions, imported Quick Picks and recorded or video excerpts.

`clueImage.url` and `clueAudio.url` accept a local path or a direct HTTPS media link. Add `sourceUrl`, the rightsholder's `credit`, and `licenseUrl` where applicable. Use an answer-free description for the image's `alt` text. For a recorded song set `recording` to `true`. If linking to a full recording, set `startSeconds` and `clipSeconds` so the TV plays a short section. The TV shows the source and license at the reveal. Changes such as crops, blurs, and excerpts are included in the credit. Use sources that allow the intended playback or display.

`clueVideo` stores the official YouTube video ID, the starting second and the excerpt length. The TV uses the visible standard player and keeps its controls available. Write prompts that can still be answered if YouTube shows an ad or an unavailable-player message. Check that the video title and thumbnail leave the answer open.

`estimate-questions.json` supplies Closest To. Use a whole-number `target`, a short `unit`, and a reveal `answer` that states the unit or date clearly. Write the prompt so everyone guesses in the same units and document the source on each card.

Add optional `explanation` text for the answer reveal. An optional `image` contains `url`, `alt`, and, when available, `credit`, `licenseUrl`, and `sourceUrl`. Use an image on the reveal if it would give the answer away. The app shares reveal media with the TV after the ruling.

To extend the imported bank, run `node scripts/import-opentdb.mjs` with network access. It observes the provider's request interval and appends new question IDs to the local file.

To rebuild the larger import, save the OpenTriviaQA category files as `<category>.txt` in one folder and run `node scripts/import-opentriviaqa.mjs <folder>`. Rebuild the map pack with `node scripts/build-country-maps.mjs <Natural Earth GeoJSON>`. All question metadata ships with the game.
