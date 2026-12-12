# Question bank

The game uses its own copy of the question bank stored in this repository. Games make no requests to trivia providers.

`open-trivia-db.json` contains multiple-choice questions from [Open Trivia DB](https://opentdb.com/api_config.php), by PixelTail Games and its contributors, under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The import decodes the text, assigns stable IDs, groups questions into this game's themes, and drops repeated prompts and unusable choices. Source-supplied difficulty labels and answers have been preserved.

`spoken-questions.json` contains the Open Trivia DB cards selected for spoken play, under the same CC BY-SA 4.0 license. These cards keep their source IDs. The review removed choices, fixed wording or answer issues where spotted, added accepted variants, and adjusted some difficulty labels.

`original-questions.json` is the game's hand-authored spoken deck. Review each prompt for a single intended answer and give enough context for it to make sense when read aloud. Add common pronunciations, titles, names, or units to `acceptedAnswers` when they convey the same answer.

`media-questions.json` adds flags, country maps, a film still, and melody clips to the spoken deck. `clueImage` and `clueAudio` point to locally served files with neutral filenames. Their public clue contains only the URL and, for images, an answer-free description. The credit and its source link appear at the reveal. The maps, flags, and frame use the sources credited on their cards. The audio files are Game Night's synthesized clips of the melodies named in the reveal.

Add optional `explanation` text for the answer reveal. An optional `image` contains `url`, `alt`, and, when available, `credit`, `licenseUrl`, and `sourceUrl`. Use an image on the reveal if it would give the answer away. The app shares reveal media with the TV after the ruling.

To extend the imported bank, run `node scripts/import-opentdb.mjs` with network access. It observes the provider's request interval and appends new question IDs to the local file.
