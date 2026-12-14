# Question bank

The game uses its own copy of the question bank stored in this repository. Games make no requests to trivia providers.

See the [question-bank overview](QUESTION_BANK_OVERVIEW.md) for playable counts by theme and format, card fields, and examples. Run `npm run questions:report` after editing cards to refresh it immediately. The development and build commands also refresh it.

`open-trivia-db.json` supplies Quick Picks with multiple-choice questions from [Open Trivia DB](https://opentdb.com/api_config.php), by PixelTail Games and its contributors, under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The import decodes the text, assigns stable IDs, groups questions into this game's themes, and drops repeated prompts and unusable choices. Source-supplied difficulty labels and answers have been preserved.

`open-trivia-qa.json` adds a filtered [OpenTriviaQA](https://github.com/uberspot/OpenTriviaQA) collection by uberspot and contributors, also under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The import checks that the four choices include the answer and that neither its exact prompt nor a close rewording is already in the import. Choices are limited to 55 characters and nine words so they fit a timed phone round. The source lacks difficulty ratings, so these cards are assigned Medium. The import preserves the source answers and checks structure. Music Quick Picks come from the curated popular music deck.

`spoken-questions.json` contains the Open Trivia DB cards selected for spoken play, under the same CC BY-SA 4.0 license. These cards keep their source IDs. The review removed choices, fixed wording or answer issues where spotted, added accepted variants, and adjusted some difficulty labels.

`original-questions.json` is the game's hand-authored spoken deck. Review each prompt for a single intended answer and give enough context for it to make sense when read aloud. Add common pronunciations, titles, names, or units to `acceptedAnswers` when they convey the same answer.

The family Shout Out cards cover Disney and Pixar, kids' television, classic and current games, familiar songs, art, geography, history, and science. Each card records the title, work, or subject used to check its answer.

`map-questions.json` contains wide regional map clues rendered from [Natural Earth boundaries](https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-countries/). Each clue includes a locator inset. All 50 U.S. states and a selection of countries have two-part clues, with an unlabeled dot at the capital’s [Natural Earth coordinates](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/). U.S. capital answers can also be checked against the [Census Bureau map](https://www2.census.gov/govs/cog/2007_cog_map.pdf). `media-questions.json` adds flag, film, game, art, history and science visuals. The new science and history clues use images sourced by subject from the [NASA Image and Video Library](https://images.nasa.gov/) and [Wikimedia Commons](https://commons.wikimedia.org/).

Picture This includes film and television backdrops from [TMDB](https://www.themoviedb.org/), actor portraits from [Wikimedia Commons](https://commons.wikimedia.org/), and gameplay images from [Steam](https://store.steampowered.com/) and the [Nintendo Store](https://www.nintendo.com/us/store/). Art cards cover painting, sculpture, architecture, photography, prints, mosaics, textiles, ceramics, design, literature, manuscripts, theater, opera, ballet, and public art. The reveal links to the source of each clue, including open-access images from the [Art Institute of Chicago](https://www.artic.edu/open-access/open-access-images).

`filmmaker-questions.json` and `paintings-questions.json` add alternate two-part questions using the title-only deck's stills and artwork. Co-directed movies accept any one credited director. The question bank avoids serving both versions of the same work in one game.

`place-photo-questions.json` is the photo-based Guess the Place deck. It includes landmarks, city scenes, and landscapes across six inhabited continents. The prompt gives the region, and the answer asks for the country or territory. Run `node scripts/build-place-photos.mjs` to rebuild the deck from `place-photo-catalog.tsv` with [Wikimedia's PageImages API](https://www.mediawiki.org/wiki/Extension:PageImages#API) and Commons file credits. The builder rejects map and collage filenames, very small thumbnails, and files without recognized reusable credits.

`object-catalog.tsv` lists common names, lookup titles, short clues, and accepted alternatives for foods, toys, kitchen tools, technology, and older objects. Run `npm run questions:objects` to match missing entries to images from [Wikimedia Commons](https://commons.wikimedia.org/), [Smithsonian Open Access](https://www.si.edu/openaccess), [Fruits-360](https://github.com/fruits-360/fruits-360-original-size), or [Open Images](https://storage.googleapis.com/openimages/web/download_v7.html). Add `-- --science-museum` to search the [Science Museum Group export](https://coimages.sciencemuseumgroup.org.uk/datasets/index.html) as well. The generated `object-questions.json` includes the photo, creator credit, source page, and image license for each card. The script keeps existing matched photos when rebuilding. Run `npm run questions:objects -- --offline` to update clues and aliases using the existing images without network requests.

Review the resulting images on their own and alongside the prompt. Record misleading photos, visible answers, and broken assets in `object-photo-rejections.tsv` so future imports can look for a different image for the same object.

For family play, write one specific thing to name and give players a concrete clue they can work from. Verify the reveal against an artist, studio, museum, or comparable source. Prefer recognizable subjects across generations and use the detail in the clue to set the difficulty. Avoid premises based on rumors, whole-sentence options that make everyone read a quiz about the choices, and reveals with no concrete answer.

`clueImage.url` and `clueAudio.url` accept a local path or a direct HTTPS media link. Add `sourceUrl`, the rightsholder's `credit`, and `licenseUrl` where applicable. Use an answer-free description for the image's `alt` text. For a recorded song set `recording` to `true`. If linking to a full recording, set `startSeconds` and `clipSeconds` so the TV plays a short section. The TV shows the source and license at the reveal. Changes such as crops, blurs, and excerpts are included in the credit. Use sources that allow the intended playback or display.

`clueVideo` stores the official YouTube video ID, the starting second and the excerpt length. The TV uses the visible standard player and keeps its controls available. Write prompts that can still be answered if YouTube shows an ad or an unavailable-player message. Check that the video title and thumbnail leave the answer open.

For director and game-studio questions, the clip can identify the movie or game if the question only asks for its creator. For a two-part question, use a clue without the title or creator on screen. Skip title cards and production logos.

Name That Tune plays audio excerpts on the TV. Each active card asks for both the song and artist and supports partial credit. The live bank includes recordings with explicit performer credits. When the round is drawn, the host searches [Deezer](https://developers.deezer.com/api/search) for an unused song from the [local song selection](local-tune-selection.csv), matching artist and title. The game streams the official 30-second preview to the TV and shows its Deezer track link at reveal. Deezer lookup needs internet access and no API key. The host holds the preview in memory for the current question. It tries up to three different songs, then draws a different Music question type if all attempts fail. When no other Music format is available, the player gets a random choice of playable categories for the turn. Preview failures appear on the chooser's phone.

The existing question bank also contains verified artist or label uploads from [Audius](https://docs.audius.co/api/) and directly playable artist-licensed recordings. Album or single artwork uses the reveal-only `image` field. Original archive recordings remain in `media-questions.json` with their source credits.

Use `node scripts/find-audius-tune-clips.mjs [catalog.csv]` to find exact matches on verified artist accounts. Review the uploader, version, cue point and any track-specific license before importing. Use `node scripts/import-tune-clips.mjs reviewed-cards.json` to verify playback and artwork URLs in a batch. Add `--write` to update the existing decks. The input is an array in the same format as `media-questions.json` and `estimate-questions.json`. The [song release-year shortlist](song-release-year-shortlist.csv) contains researched dates for additional cards that need matching audio. Run `node scripts/audit-question-media.mjs --online` to check media URLs. Add `--sources` to include cited source pages.

### Private Name That Tune pack

The optional private pack uses the same 475-song selection across genres and decades, including 47 Disney soundtrack songs. The existing tune decks remain available when the room runs out of unused Deezer selections.

Run `node scripts/build-local-tunes.mjs "<music folder>"` with FFmpeg and FFprobe on your PATH. The script recognizes artist and title tags or an exact `Artist - Title` filename. A file already 15–30 seconds long can be imported directly. For longer files, it writes a list of matches that need a cue in `.private-tunes/cues-needed.json`. Set `startSeconds` to the start of a recognizable section and pass the reviewed JSON file as the second argument. Imported excerpts use 128 kbps MP3.

Start the TV server with the generated pack accessible as `.private-tunes` or set `TRIVIA_TUNE_PACK` to a private directory outside the repository. Restart the server after importing clips. The game serves the current clip to the active room during guessing and reveal. Keep the source recordings and generated pack out of Git. Existing streamed rounds remain available when the pack folder is absent.

The [host song catalog](host-song-catalog.csv) spans chart hits and widely recognized songs across eras, with an emphasis on modern pop. Public video metadata from [Kworb](https://kworb.net/youtube/topvideos.html) supplies matched YouTube watch links. The 2026 selections also draw on [Billboard's year-end chart](https://www.billboard.com/charts/year-end/2026/hot-100-songs/). The search column helps find an official upload or clean edit on the host screen. The catalog stays out of the player-facing game.

`popular-music-questions.json` supplies playable Quick Picks. Run `node scripts/build-popular-music-questions.mjs` to regenerate it from the song catalog. The generator requires a direct watch link for each featured track and chooses distractors from nearby artists and songs in the catalog.

Painting & Artist uses `answerParts` with a title and an artist, each with its own accepted variants. The TV tells people they can answer either or both. The moderator assigns each player one or two parts after the reveal.

`fill-blank-questions.json` contains sourced original clues and selected [Open Trivia Database](https://opentdb.com/) adaptations. Adapted cards keep the original ID for credit and deduplication and are shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Use a short missing word or phrase and add ordinary spelling variants and equivalent phrases to `acceptedAnswers`.

`estimate-questions.json` supplies Closest To. Use a whole-number `target`, a short `unit`, and a reveal `answer` that states the unit or date clearly. Write the prompt so everyone guesses in the same units and document the source on each card.

Add optional `explanation` text for the answer reveal. An optional `image` contains `url`, `alt`, and, when available, `credit`, `licenseUrl`, and `sourceUrl`. Use an image on the reveal if it would give the answer away. The app shares reveal media with the TV after the ruling.

To extend the imported bank, run `node scripts/import-opentdb.mjs` with network access. It observes the provider's request interval and appends new question IDs to the local file.

To rebuild the larger import, save the OpenTriviaQA category files as `<category>.txt` in one folder and run `node scripts/import-opentriviaqa.mjs <folder>`. Rebuild the map pack with `node scripts/build-country-maps.mjs <countries.geojson> <states.geojson> <places.geojson>`. Use the Natural Earth 110m Admin 0 Countries, 10m Admin 1 States and Provinces with Lakes, and 10m Populated Places GeoJSON files. All question metadata ships with the game.
