# Family Trivia Game

Living design notes. Updated December 12, 2026.

## Direction

- A browser game for family nights. The TV is the shared stage for the board, prompts, pictures, reveals, and results. Phones are private controls for the board and selected question formats. The game runs on a Node server with rooms in memory.
- The virtual die passes between players. Each roll moves the current player's token, and the landing space starts a question, event, or special action. Offer different boards over time, with trivia as the main activity on each.
- Trivia earns coins. Players bank them between turns and pass a shop to buy trophies. Crossroads let the active player choose their direction. Power-ups and a board action that can boot another player are ideas for later.
- Use the [Aariz lobby](https://play.aariz.app/) as a reference for the moderator and player join flow. The moderator is always in the player lineup and also handles room controls.
- Players can choose an available token color when creating or joining a room. Auto assigns a free color. Taken colors are shown as unavailable.
- Each player can choose Classic, Meeple, Sailboat, or Racer. Classic is the default. Players can share a pawn shape, and color distinguishes them. Phones show the player's colored pawn while waiting to start. The TV lobby shows each player's name, colored pawn, and connection status.
- Spoken questions use the players' own words and a human ruling. Some spaces can use multiple choice. All-play spaces give the whole room an opportunity to answer, with the format determining how answers are checked.
- Start with English. French is a later pass, with AI-assisted translation and review of clues, accepted answers, film titles, and wordplay.
- Theme labels help players choose the sort of question they feel like answering. Use a flexible theme for each card. The overall deck can pull from many sources and subjects without inheriting their category lists.
- Maintain a bank of more than 500 questions in the project, aiming for about 100 per broad theme. A question must never come up twice in the same game. Use one room-wide difficulty picker. Start with every theme enabled and let the moderator turn off themes during setup.

## How it should feel

- Keep it light, easy to learn, and easy to operate. The TV shows whose turn it is and how the next question works. The phone shows the action a player can take now.
- Keep the fun in the room. Let people answer out loud in spoken rounds and react to the reveal together.
- Give everyone regular chances to contribute. Quick Picks and Closest To give players the full window to think and pay by accuracy.
- Make hosting feel like playing along. The moderator should follow the conversation and have their own turn. Aim for one obvious ruling when a human decision is needed. Give slower players time to think on their own turns and chances to earn rewards in accuracy-based events. Use the same difficulty setting for everyone in a room.
## Current playtest

1. The casting computer opens the room and shows the large join QR. The first phone to join becomes the moderator. The TV host can choose a different moderator, select difficulty and themes, edit the trophy target, and start. The moderator plays in the same turn order. The active player rolls two dice, and the TV camera follows their token. At forks, the token pauses for a road choice and resumes with the remaining steps.
2. The Orchard and Lakeside routes have separate shops. Passing through or landing on a shop tile pauses movement for a purchase. Buying a trophy for 10 coins or skipping resumes any remaining movement, followed by trivia.
3. On landing, offer up to two random themes with fresh questions in the room's chosen difficulty. The roller picks the theme, then the game draws an available format for it. Picture This can come up in Film & TV, Video games, Geography, History, Science & nature, or Arts & culture. Music mixes spoken questions, Quick Picks, and media. The TV keeps the chosen theme and turn owner visible. The TV tells players when to use their phones, and phones direct the table to look up for shared clues. The format and instructions appear during a **3, 2, 1** countdown.
4. The TV reveals the answer and identifies the winners in their token colors. Scores, coin piles, and trophies stay visible as coins fly into or out of the same piles. Balances stay between zero and 20. The roller passes the dice after the payoff.
5. The first purchase that meets the room's trophy target triggers the end of the current rotation. Finish that rotation and rank everyone by trophies, then remaining coins. Equal scores share a place.

| Round | Play | Coins |
| --- | --- | --- |
| **Shout Out** | Everyone guesses aloud, including the moderator. The moderator can reveal and award an answer, or skip. Guessing closes after 20 seconds. | One winner earns 3. Two earn 2 each. Three or more earn 1 each. No deduction for misses. |
| **Picture This** | Shout Out with a picture on the TV, such as a country map, flag, film still, artwork, landmark, or space photo. Guessing closes after 30 seconds. | Same as Shout Out. |
| **Music clip** | Listen to a recording or watch an official video. Shout the requested title, performer, or another detail. Video questions avoid answers displayed in the player title. Guessing closes after 30 seconds. | Same as Shout Out. |
| **Quick Picks** | Everyone taps one answer on their phone. Reveal when everyone locks in or after 20 seconds. | A sole correct player earns 3. Multiple correct players earn 2 each. Wrong or missing guesses earn zero. |
| **Closest To** | Everyone locks in a whole number or year using the phone's number pad. Reveal when everyone locks in or after 20 seconds. | A sole closest player earns 3 and everyone tied for second earns 1 each. If first is tied, split first like Shout Out and skip second-place awards. |

The answer key stays hidden until the public reveal. Player self-checking is retired after the family playtest showed that it spoiled answers. Every question has a shrinking timer bar. An unanswered spoken question reveals without an award so the roller can pass the dice. Use **Media clues only** in split-screen playtest to sample visual and audio clues. Audio clues have a Play control on the TV. The TV has a sound toggle for game cues and the original background loop, which pauses during audio clues.

After a phone has been offline for 30 seconds, the moderator can skip its player's turn. Later rotations skip that seat automatically while it stays offline. A skipped turn counts in the current rotation. An open question can still finish with the connected players. Returning players can resume from their existing seat, or choose their disconnected name on the join screen from another phone. Rejoining keeps their place, coins, and trophies. New players wait for the next game. If the moderator is offline, one connected player is picked at random to handle room controls until the moderator returns.

### Event and shop ideas for the branching board

- **Trophy Duel.** Compete for a coupon that makes the next trophy cheaper. Put it on a detour so players who are saving for a trophy have a reason to leave the outer road.
- **Coin Cache.** A trivia question awards a coin bonus. Put it on a longer route with a nearby shop so an accurate answer can improve the value of the detour.
- **Shortcut Challenge.** Win a question to unlock a shortcut. Make the ordinary route clear so players can judge the risk before choosing.
- **Rotating shop shelf.** Both shops carry trophies and two other offers drawn from a small inventory. Item effects, prices, rotation schedule, and event scoring are design choices being discussed.

## Earlier prototypes and ideas

### Earlier lobby-to-finish proposal

The die, movement, landing-space action, and handoff are the chosen structure. The order and rules below are a proposal for a first playtest.

1. **Start a room.** Pick a board, let everyone join on their phone, and show the turn order and trophy goal on the TV. The moderator plays in the turn order.
2. **Roll and move.** The active player's phone offers **Roll**. If their token reaches a crossroad, the TV shows the branches and the phone offers the direction choice. Reaching a shop gives that player a chance to buy something or keep their coins.
3. **Play the space.** A regular trivia space gives the active player first shot. An all-play space gives the room its own question. Most questions pay coins. An all-play event could occasionally award a power-up.
4. **Show the payoff.** Reveal the answer and animate each player's coin pile from its starting balance to its new balance on the TV. Show the gain or loss beside the total, then let the moderator pass the die.
5. **Finish and rank.** Show the winner and the complete ranking. The suggested order is trophies first, then leftover coins for players with equal trophies. The goal, finish timing, and exact ties remain open.

### Turn & Steal prototype

1. The player whose turn it is chooses a theme and gets the first chance to answer the question aloud.
2. A correct answer earns the turn reward and closes that question. The room gets a shot at the same question only after the turn player misses. Whether a pass also opens it is still open.
3. During the steal, keep the answer off the TV. For the first playtest, up to three different players can claim one spoken attempt each. The first eligible buzzer gets the floor for each attempt. End the steal as soon as someone gets it right or the short buzz window expires without a claim. Each attempt gets an eight-second buzz window before anyone claims it. The person speaking can take time to answer.
4. Resolve the result and show the answer and award on the TV. The moderator passes the die after the reveal in the first prototype.

Each person can check their own spoken answer privately after they say it, leaving everyone who is still eligible for a steal in play. When nobody else needs to answer, the moderator can also do judging duties in a later variation. The earlier options of a multiple-choice first attempt or manually splitting awards are still available for future formats.

#### Earlier controller cues

- Use the same TV cues in spoken trivia, steals, and all-play buzzer rounds. **[Name], say your answer** tells one person to talk. **Buzz now** opens the floor to eligible players. Show the buzzer winner's name and use a short sound as well as the text.
- Give the player one obvious action at a time. Say an answer aloud, tap the large buzzer when it opens, or pick a pictured choice. Use the same words on the TV and phone. Keep the prompt to a short sentence and try read-aloud for younger players.
- Open the all-play buzzers as soon as the clue appears. The TV can show the first buzzer and optionally the buzz order after the reveal. A fastest-correct award is an idea for the results screen. Keep trophy ranking tied to trophies and coins in the first scoring proposal.
- Let younger players earn coins from all-play multiple choice by getting the answer right at their own pace within the round. Use readable text and distinct pictures or labels. The app scores these rounds automatically.

### Round formats and alternatives

| Format | How it plays | Tradeoff |
| --- | --- | --- |
| **Turn & Steal** | Give the featured player one spoken guess, then open steals on a miss. A correct main answer earns 5 coins and a correct steal earns 3. | Everyone gets protected turns. During a streak of correct answers, the rest of the room may go several turns without an action. |
| **Open Buzzer** | Everyone can buzz as soon as the clue appears. Each player has one spoken attempt. A wrong answer reopens the buzzers for the remaining players. | Everyone has a shot from the start. The one-coin miss cost makes blind buzzing less attractive. |
| **Group Pick** | Everyone chooses an answer in the same time window. | Future multiple-choice round. Reward correctness across the table. |
| **Split Pot** | The moderator divides an award for distinct correct contributions. | Saved for a multi-answer question where each contributor can add something new. |
| **Second clue on a steal** | Add a short, clearer clue when a miss opens the floor. Everyone has something new to react to. | Useful when the room is stumped. The second clue needs to be written and timed so players have a chance to see it before buzzing. |
| **Pair challenge** | Two players work out a short clue together, with one speaking for the pair. | Saved for later. It gives people a reason to talk across the table, though a loud teammate can do all the answering. |
| **Several valid answers** | Players take turns naming different acceptable answers to one short prompt. A fixed small award per answer or a split reward is possible. | Saved for later. More voices get heard, with extra judgment calls for the moderator. |

Example turn. Alex picks geography and guesses the wrong country. The TV flashes **Open to the room** and plays a short cue. Sam buzzes first, the TV shows Sam's name, and Sam says the answer. One ruling settles the steal, then the TV reveals the answer and shows the small award. On Alex's next turn, a correct answer would go straight to the reveal and full award. An all-play space can give the room its own quick question regardless of how Alex's turn went.

Keep the earlier all-play **+100 correct and −50 incorrect** idea as a branch. The earlier playtest picked one named round type for the room. Current format names are in [round-rules.ts](lib/round-rules.ts) and can be used to request future changes.

### Spaces and power-ups

These are candidate spaces. Keep regular trivia the most common landing for the first test. Different boards could change the route and spacing of events while using the same space rules.

| Space | What happens | How it is scored |
| --- | --- | --- |
| **Spoken trivia** | The turn player chooses a theme and answers aloud. A miss opens a steal. | A human checks the spoken answer. The turn reward is larger than the steal reward. |
| **Group Pick** | The TV shows a fresh prompt and choices. Everyone locks in one answer on their phone, then the TV reveals the result. Picture clues fit well here. | Score automatically and give every correct player the same small bonus. This gives slower players a way to earn points in all-play rounds. |
| **Open Buzzer** | Everyone sees a fresh question. The first eligible player to buzz gets one spoken attempt. A miss gives the other players another chance. | First correct answer earns 5 coins. A wrong answer costs 1 coin down to a floor of zero. |
| **All-play for a power-up** | An occasional event gives the room a fresh question for a visible prize, such as a reroll. A buzzer version gives the first eligible player a spoken attempt. | Suggested as a special event. One correct answer awards the prize. Shops are the regular source of power-ups. |

All-play can mean everyone participates simultaneously or everyone is eligible to claim the floor. Multiple choice handles simultaneous answers with automatic scoring. For a live spoken round, use the buzzer and give the first eligible player the floor. Keep simultaneous typed guesses as an earlier branch. The current preference is to answer aloud.

#### Open Buzzer prototype

1. Show the clue and open the buzzers together. The TV shows the countdown and plays audio clues automatically where the browser allows it. The TV player also has a Play control.
2. The first buzzer speaks and checks their answer privately. On a miss, show **Buzz again** for the players who have yet to try. Each opening lasts eight seconds. Keep the clue visible or replayable and the answer key off the TV during the attempts.
3. Close on the first correct answer, no eligible players left, or an unclaimed eight-second window. Reveal the answer and settle the coins together. Award 5 coins to the winner and deduct 1 for each wrong attempt by a player who has a coin. No one goes below zero.

For a four-person example, Jules buzzes and guesses wrong. Jules sits out the rest of that question. The remaining three phones can buzz again as soon as they see **Buzz again**. Sam gets it right and gains five coins. Jules's pile loses one coin if they started the question with a coin.

Keep moderator point splitting as a different kind of round, where several distinct answers can earn credit. For a simultaneous round that gives slower players the same chance to score, let everyone pick a multiple-choice answer within a shared window and award by correctness. These two formats can coexist in a game.

For a first board comparison, try a **regular loop** with trivia spaces and occasional specials, and a **party loop** with more all-play spaces. A small chance-based event can be fun on either board when its effect is easy to read. Let the die decide which activity comes next and give trivia answers the bigger influence on the standings.

### Shops, crossroads, and player bumps

- **Crossroads make saving matter.** Give a branch a clearly marked **Shop** and the other a reason to take it today, such as a shorter path or an earlier all-play space. Show both destinations on the TV when the active player reaches the fork. A simple first layout is a loop with one side route through a shop, then both routes rejoin.
- **Make reaching the shop predictable.** Try a checkpoint on the route. Walking through the doorway pauses movement for a purchase even when the player has steps left. After they buy or skip, their piece finishes the roll and plays the landing space. Players can plan around the route, and the turn still has trivia.
- **Offer a tiny menu.** Show the player's balance and the price of a trophy, a hint, and a reroll, with a clear **Keep my coins** action. Try one purchase per visit and one held item at a time for the first comparison. A trophy is a permanent marker of progress in this version. Whether trophies and power-ups use one shop or separate locations can vary later if that makes the routes more interesting.
- **Try a small positional bump.** One interpretation of booting is that landing on an occupied space nudges the other token back one space. The bumped player keeps their coins, trophies, and next turn. An item that swaps two positions is another possibility. How a boot should work, what triggers it, and whether players can choose a target are open.

Example. Maya rolls four and reaches a crossroad with 35 coins already banked. She takes the shop route, spends 30 on a trophy, then continues to her trivia space. A correct answer there puts 10 coins back in her purse for a future visit.

### Earlier coins, trophies, and final ranking discussion

Coins carry over between turns. Spending them changes what a player can afford at their next shop visit. Trophies are the main measure of progress toward winning. Settle each question's coins together during the payoff. Other event rewards, shop pricing, and stock are open. Try to place the shop so players with enough coins get a realistic chance to reach it.

- **Suggested ranking.** Sort by most trophies, then by most coins still held. Two trophies and 5 coins beat one trophy and 60 coins. At equal trophy and coin totals, players could share a rank, with a short tiebreaker question available if the group wants one winner.
- **Suggested finish.** Reaching the trophy goal starts the end of the current rotation. Finish that rotation so everyone has had the same number of scheduled rolls, then rank all players. The person who reached the goal first can still be overtaken. An immediate trophy-goal finish or a set number of rotations are alternatives. A fixed length is useful to try if detours or die rolls make the trophy race drag.
- **Separate speed recognition.** If the family wants a buzzer ranking, try showing the order after a round or a fastest-correct mention at the end. Compare whether a separate speed award makes the game more fun for fast players while leaving younger players time to think.

Plain score and a single spendable score remain earlier scoring alternatives. The chosen direction is coins plus trophies.

### Spoken playtest revision notes

The last playtest exposed a problem with self-judging: the contestant could read the key and then claim they knew it. Separate answering from judging. Let the person who took the roll pick between two available themes on the TV and pass the dice after the payoff.

Factile offers open spoken play and a first-buzzer mode. In both, the host scores the spoken answer. That makes the buzzer an optional way to decide who gets the floor while keeping the ruling the same. [Factile FAQ](https://www.playfactile.com/faq)

The Party Quiz uses a dedicated host screen for spoken scoring and automatic checks for phone multiple choice. Those are useful roles to keep separate when mixing formats. Outsmarted ties categories to board spaces, which is a useful reference for later route decisions. [The Party Quiz FAQ](https://www.thepartyquiz.com/faq), [Outsmarted rules](https://es.outsmarted.com/pages/instructions)

For a shout round, a moderator can let the table talk, open the reveal when ready, and award the result. Partial or shared awards are worth testing. Keep quick awards on one screen so the moderator can pay attention to the room.

## Board ideas saved for later

The earlier board ideas stay here for reference. The current direction uses dice and landing spaces, with trivia as the main activity.

| Saved idea | Example | What to revisit |
| --- | --- | --- |
| **Risk-and-reward question fork** | Choose a theme you like or a shortcut with a surprise question and a bigger advance. | A branch with different question stakes is separate from the current direction choices for routes and shops. |
| **Pick a partner** | Choose someone to help on the next question. Both earn a small bonus if they get it. | Encourages conversation across the table. Watch whether the same person is always asked. |
| **Pick a rival** | Challenge one player to a single quick question for a small bonus. | A bit of rivalry without a long diversion. Keep it brief so the rest of the table gets back to play soon. |
| **Board surprise** | Open a detour or give a small forward boost, shown immediately on the TV. | Adds surprise without a scoring discussion. Large random swings could make correct answers feel less important. |
| **Score as board position** | Use score itself to move a token and trigger events at milestones. | Keep it as an alternative to rolling for movement. |
| **Turn-only power-up trivia** | Give the turn player a question with a power-up attached. | Keep for reference. The current direction favors shops and an occasional whole-room power-up event. |

For a first playtest, run a short rotation with spoken trivia, one all-play event, and a crossroad with a shop branch. Watch whether younger players recognize when to buzz or speak, whether a player can tell how to reach the shop, and how often the moderator reaches for their phone.

## Question bank

### Themes and formats

Film and TV, video games, geography, history, science and nature, and arts and culture are the starting interests. Food, music, sports, literature, and wordplay are useful additions. France and the wider Francophone world can show up in any theme even in the English deck.

- **Short recall.** Write for an answer someone can say in a breath. For example, “Which Jane Campion film shared the 1993 Palme d’Or?” Accept “The Piano,” and note its French title, “La Leçon de piano,” for future localization. [Festival de Cannes](https://www.festival-cannes.com/en/2020/palme-d-or-the-1990s/), [French award history](https://www.festival-cannes.com/fr/qui-sommes-nous/la-palme-d-or/)
- **Picture clue.** Show an unlabelled map, an object, or a cropped detail. For example, show the outline of a handheld console and ask which company released it in Japan in 1989. Accept “Nintendo.” If a visual gives away the answer, use it in the reveal. [Nintendo's Game Boy history](https://www.nintendo.com/en-gb/Hardware/Nintendo-History/Game-Boy/Game-Boy-627031.html)
- **Country or flag.** Highlight a country in its regional context or show its flag. Include nearby geography for a difficult map and keep labels and filenames from giving away the answer. The first map and flag samples include Lesotho, Vanuatu, Bhutan, and Seychelles. [Wikimedia Commons map example](https://commons.wikimedia.org/wiki/File:LocationLesotho.png), [Wikimedia Commons flag example](https://commons.wikimedia.org/wiki/File:Flag_of_Bhutan.svg)
- **Film still.** Ask for the film, character, or actor and specify which one in the prompt. Use a still with a distinct clue and credit it on reveal. The first sample is a frame from Georges Méliès’s *A Trip to the Moon*. [Public-domain frame](https://commons.wikimedia.org/wiki/File:Voyage_dans_la_lune_(1902)_still03.jpg)
- **Blind music.** Play a short clip on the TV and ask for one thing, such as the song title or the performer. Repeat the clip if the room is stumped. The first samples are original synthesized recordings of a Beethoven motif and a traditional French tune. Modern artist and band clips are a future pack with track-specific reuse terms. [Eastman School of Music](https://www.esm.rochester.edu/beethoven/symphony-no-5/), [Creative Commons on music reuse](https://creativecommons.org/about/arts-culture/arts-culture-resources/legalmusicforremixing/)
- **Two clues, one answer.** Start with a specific clue for the turn player. Try releasing a more familiar clue if the question reaches the steal. This is an optional format that gives the second chance its own moment.
- **Several valid answers.** Ask players to name two countries bordering mainland France or identify different items on one image. This makes partial credit and split rewards easy to explain. Word the prompt so the boundary is clear.
- **Closest guess.** A population, distance, or release year can work as an occasional tiebreaker if everyone commits before the reveal. Include an as-of date for facts that change.

For review, each card should have a clear prompt, expected answer, acceptable variants where useful, and a fact source. An image per card is a goal. Record its source, creator, license, and whether it is a clue or reveal. Those are editorial requirements for the bank. The file format and data model are open.

Shout Out draws from the hand-authored deck and the reviewed Open Trivia DB adaptations. Picture This and Name That Tune draw from the media cards. Quick Picks uses the multiple-choice import, and Closest To uses a separate bank of sourced numbers and dates. A spoken card should make sense read aloud on its own, with enough context to pin down the intended answer. Add common answer variants to make judging easy.

### Sources and curation

| Source | Use |
| --- | --- |
| [Open Trivia DB](https://opentdb.com/api_config.php) | A large pool of candidates across film, games, geography, history, art, and science. Remove the choices only if the question still has a clear answer. Rewrite questions that depend on “which of these” or on eliminating distractors. Credit reused and adapted content under CC BY-SA 4.0. |
| [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) and primary sources | Write original spoken prompts from CC0 structured facts. Check film awards against [Cannes](https://www.festival-cannes.com/en/retrospective/awards/) or the [Oscars database](https://awardsdatabase.oscars.org/), and game releases against publisher or [museum records](https://www.si.edu/spotlight/the-father-of-the-video-game-the-ralph-baer-prototypes-and-electronic-games/video-game-history). This is useful for subjects poorly covered by a general API. |
| [Qulture](https://huggingface.co/datasets/Qulture/qulture-general-knowledge-dataset) | Small CC BY 4.0 seed with 16 question families, fact sources, and paired English and French text. A good example for eventual translation review. |
| [The Trivia API](https://thetriviaapi.com/docs/authentication/) | Offers short-answer text and image-question formats through a subscription key. Consider it if the curated bank takes too long to assemble. Spoken answers can still be judged by people. |
| [QBReader](https://www.qbreader.org/) and the [Quizbowl Packet Archive](https://quizbowlpackets.com/) | References for clue ladders and accepted-answer notes. The archive describes its packets as released for study and practice. Check the relevant author's terms before republishing any text. |
| [OpenQuizzDB](https://www.openquizzdb.org/listing/) | Later source of French and France-focused packs under [CC BY-SA 4.0](https://www.openquizzdb.org/licence/). Use it to add French-origin questions as well as translating the English deck. |
| [Wikimedia Commons](https://commons.wikimedia.org/wiki/Commons:Reuse), [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/), and [Paris Musées](https://www.paris.fr/pages/150-000-oeuvres-des-musees-de-la-ville-de-paris-en-libre-utilisation-7420) | Images, map data, and French art and history. Check and record the terms for each asset used. |

### No repeats

Draw without replacement for the whole room, including when a player rejoins. Track stable IDs across formats, and also match normalized prompts and their media to catch exact duplicates with different IDs. Use editorial review to catch near duplicates and assign them a shared ID. Skip exhausted themes when drawing formats and offering choices. Roughly 100 questions per broad theme is a content target.

## Presentation and technology ideas

- Use Next.js, TypeScript, and React for the web app and Three.js for the board, animated die, and token movement. The TV has a shared view with the room code and QR. Phones use small screens with one clear action.
- Run rooms in memory in one Node.js server process. An instance restart or deployment can end active rooms. The question bank is checked into the project and does not require a database or trivia API during play.
- Buzzer, answer reveal, and board movement sounds are ideas to add. Keep UI copy short and use movement and color to support concise action labels.

### Prototype scope

The first playable slice covers room creation and joining, the three-dimensional board and die, themed spoken questions, private rulings, steals, and coin awards. Shop purchases, power-up use, gameplay at crossroads or special spaces, additional boards, moderator handoff, and final trophy ranking remain design work.

The Playtest screen creates a room with the TV and three or four phone controllers side by side. Its **Media clues only** option makes the picture and music cards easy to reach. The die travels across the scene, bounces, and settles with the room's rolled value facing up. The token uses the same 225 ms per space on every roll. The pond, roll pad, and shop path are part of the board art.

Both dice contribute to movement. The prototype adds their values and animates each space at the same pace. The effect and movement value of a special face, and the effects of board spaces, are still open.

It is okay to mix round formats within one game. The TV and phones should always show which action comes next. For spoken rounds, the player who guesses should be able to stay in suspense and react with the room. Who judges when the moderator wants to steal is open. A moderator who sees the key could sit out that question's steal, or someone else could judge.
