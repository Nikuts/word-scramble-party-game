# Word Scramble Party Game

A real-time, local multiplayer word game for 3 to 14 players. The game leverages the Google Gemini API for dynamic content generation, creating a unique experience every time you play. It features creative question-answering, "word scramble" style battles using players' own words, dynamic 1-on-1 showdowns, 3-way brawls, and 4-way brawls, and a climactic final dialogue battle.

**Core Technologies:** Node.js, Express, Socket.io, Svelte, TailwindCSS, Gemini API.

---

## 🚀 Core Features

- **Local Multiplayer (3-14 Players):** Designed for parties on a shared local network. One device acts as a "Host Display" (e.g., a TV or laptop), while players use their phones or tablets to play.
- **Dynamic 1-on-1 Showdowns, 3-Way Brawls & 4-Way Brawls:**
    - **Pacing Optimization for Large Groups:**
      - **3 to 8 Players**: Standard 2-player duos ($N$ battles per round).
      - **9 Players**: Pure 3-player trios (6 battles per round).
      - **10, 12, 14 Players**: High-energy 4-player quads (5, 6, and 7 battles per round).
      - **11 & 13 Players**: Balanced hybrid of 4-player quads + 3-player trios (6 and 7 battles per round).
    - **TV Display Presentation Framing:** Battles are dynamically badged on the Host TV display and mobile controllers as **"⚡ 1-on-1 Showdown"**, **"💥 3-Way Brawl"**, or **"🔥 4-Way Brawl"**, with dynamic 2, 3, and 4-card responsive layouts.
    - **Fairness Guarantee:** Every player participates in **exactly 2 battles per round** and faces completely distinct opponents in each battle. Group assignments rotate across rounds.

    #### 🎮 Player Counts & Battle Structure Matrix

    | Player Count | Total Slots ($2N$) | Matchup Partition | Battles / Round | Active Voters / Battle | Primary Battle Format |
    | :---: | :---: | :---: | :---: | :---: | :--- |
    | **3** | 6 | 3 Duos | **3** | 1 | ⚡ 1-on-1 Showdowns |
    | **4** | 8 | 4 Duos | **4** | 2 | ⚡ 1-on-1 Showdowns |
    | **5** | 10 | 5 Duos | **5** | 3 | ⚡ 1-on-1 Showdowns |
    | **6** | 12 | 6 Duos | **6** | 4 | ⚡ 1-on-1 Showdowns |
    | **7** | 14 | 7 Duos | **7** | 5 | ⚡ 1-on-1 Showdowns |
    | **8** | 16 | 8 Duos | **8** | 6 | ⚡ 1-on-1 Showdowns |
    | **9** | 18 | 6 Trios | **6** | 6 | 💥 3-Way Brawls |
    | **10** | 20 | 5 Quads | **5** | 6 | 🔥 4-Way Brawls |
    | **11** | 22 | 4 Quads + 2 Trios | **6** | 7 (Quads) / 8 (Trios) | Balanced Hybrid (Rotates each round) |
    | **12** | 24 | 6 Quads | **6** | 8 | 🔥 4-Way Brawls |
    | **13** | 26 | 5 Quads + 2 Trios | **7** | 9 (Quads) / 10 (Trios) | Balanced Hybrid (Rotates each round) |
    | **14** *(Max)* | 28 | 7 Quads | **7** | 10 | 🔥 4-Way Brawls |

- **Easy Connection with QR Codes:** The host screen displays a QR code that players can scan. This takes them directly to the game's page and **automatically pre-fills the Game ID**, making it incredibly fast to join a lobby.
- **In-Game Tutorial & Rules:** A dedicated "How to Play" screen, accessible directly from the main menu (after language selection) and during the lobby, provides a quick, multilingual guide to the game rules in the chosen language.
- **Expressive Image Avatars (21 Unique Characters):** Players can choose from a vibrant selection of 21 retro-arcade pixel art avatars (including 🐙 Cyberpunk Octopus, aliens, wizards, knights, and zombies) arranged in a balanced 3-column grid ($3 \times 7 = 21$) with full tactile touch targets.
- **Mobile-First UI & Touch Ergonomics:** 
    - **Single-Column Vertical Voting Stack:** 1-on-1, 3-way, and 4-way battle choices are stacked in full-width cards with dedicated `[ 🗳️ VOTE FOR THIS ANSWER ]` button targets to eliminate accidental taps while scrolling on phones.
    - **De-Cluttered Host Mobile Lobby:** Color themes, single-line outlined topic reload, custom theme inputs, and compact 3-pill game mode switches (`🤡 Silly`, `🌶️ 18+`, `🐌 Slowpoke`) are prioritized at the top of the screen with a direct `🚀 Start Game` button.
    - **Sleek Custom Arcade Scrollbars & 16px Mobile Inputs:** Replaces OS default scrollbars with custom translucent neon pill scrollbars across desktop and mobile viewports, and enforces `16px` (`text-base`) mobile form inputs so iOS Safari never auto-zooms on focus.
    - **Smart TV–Safe Arcade Modals & Top-Layer Toasts:** Replaces blocking native `confirm()` / `alert()` dialogs with top-layer `<dialog>` Chamfered Arcade confirmation modals (`Close Lobby`, `End Game`) and `popover="manual"` error toasts that support Escape, focus return, and TV D-pad navigation.
    - **Intuitive Word Scramble Answering:** Fast tap-to-add, tap-to-return, and drag-and-drop word tile reordering with safe-area spacing for notches and dynamic islands.
- **Immersive Audio & Visuals:** 
    - **Curated Retro-Arcade Soundtrack (Host TV):** Automatically scores every match phase (`lobby`, `question`, `battle`, `voting`, `podium`) with 15 loudness-normalized Kevin MacLeod (CC-BY 4.0) synth & arcade tracks, featuring non-repeating multi-stage shuffle, smooth crossfades, automatic ducking during `vo_*` announcer voiceovers, tab-visibility pause/resume, a unified top-right Host TV utility bar (`TV Mode`, speaker icon, `Close/End`) leaving full width for long topics, and a Socket.IO-synced remote Music toggle on the Host Player's phone (Lobby paired row + mid-game header).
    - **Smooth Screen Transitions:** View changes are handled with a clean and simple fade effect, ensuring a smooth user experience.
    - **Dynamic Synthwave Background:** The entire game is set against an animated, retro-futuristic grid that scrolls towards the viewer, enhancing the "Neon Arcade" theme.
    - **Segmented Timer Display:** The countdown timer is rendered as a retro 7-segment display, which flashes red when time is low, adding to the arcade-style tension.
    - **Animated Score Ticker:** When points are awarded, scores don't just appear—they animate smoothly. The final results screen features a dramatic score ticker, and individual scores in the sidebar and player HUD animate as well, providing satisfying visual feedback.
    - **Themed Loading Messages:** A pool of funny, themed loading messages like "Reticulating splines..." or "Teaching the AI about sarcasm..." keeps players entertained during brief waits for AI content generation.
- **Bilingual Support:** Fully playable and internationalized for both **English** and **Ukrainian**.
- **Dynamic AI Content Generation & Background Pre-fetching:** Utilizes the Google Gemini API to generate unique game content for every match:
    - **Themes & Custom Party Theme Input:** Generates 3 distinct AI themes in the active lobby language (1 API call per refresh, cutting quota usage in half) for the host to choose from, or allows entering a custom party theme (e.g. "Tech Startups", "Ukrainian Folklore", "90s Nostalgia") directly from the mobile Host controller while the Host TV displays the live lobby themes and active selection.
    - **Topic Reload Button & Combined Mode Tone Control:** The mobile Host controller provides a dedicated **"🔄 Reload Topics"** button to fetch 3 fresh themes at will (synced live to the Host TV display). Supports independent and combined **Silly Mode** + **18+ Mode** tone instructions across themes, questions, battle prompts, and Final Round movie concepts.
    - **Background Pre-fetching & Right-Sized Generation (Zero Loading Lag):** While players are actively typing answers in Phase 1 or voting in battles, the server pre-fetches the next round's questions, exact battle prompt count (5–7 for 9–14 player brawls; 0 unused normal prompts for Round 3), and Round 3 finale data for the selected finale format in the background with structured JSON schemas and language-specific `systemInstruction` guardrails.
    - **Simpler Conversational English (B1/B2) & Native Ukrainian:** All generated and fallback prompts are calibrated for accessible, conversational English and natural modern Ukrainian without calques.
    - **Thematic Battle Prompt Keyword Anchoring & Format Diversity:** Battle prompts explicitly weave concrete keywords from the chosen game topic directly into the prompt sentence and vary comedic formats across each round (warning signs, 1-star reviews, overheard quotes, house rules, job requirements).
    - **Questions & Battle Prompts:** Generates open-ended micro-scenario questions (avoiding trivia and single-word answers) for each player in each round and tailored battle prompts.
    - **Rotating Round 3 Grand Finale Modes (`Movie Poster` / `Cursed Product Pitch` / `Breaking News`):** Automatically chooses a random 2-part finale format per game without repeating the previous game's mode across restarts (`lastFinalRoundMode` / `usedFinalRoundModes`):
      - **🎬 Movie Poster (`finalRound.txt`):** Movie Genre & 1-sentence premise → finalists craft a **Movie Title** + **Tagline**.
      - **📦 Cursed Product Pitch (`finalRoundProduct.txt`):** Infomercial/store category & flawed invention premise → finalists craft a **Product Name** + **1-Star Review**.
      - **📰 Breaking News Broadcast (`finalRoundNews.txt`):** Live TV news desk tag & chaotic incident → finalists craft a **Breaking Headline** + **Eyewitness Quote**.
    - **Optional Pre-Podium Finale Spotlight (100% Free-Tier, Non-Blocking):** During the final Round 3 battle reveal, the server triggers non-blocking background generation (strictly isolated from core round error counters; waits up to `4s` on a generic `finalizing_results` loading screen, commits a deterministic curated `.webp` poster fallback if AI is still slow, and skips cleanly to Podium if AI fails) for:
      - **AI Finale Poster (Cloudflare Flux + 2-Tier Smart `.webp` Fallback):** Selects the night's best Round 3 pitch via a spoiler-free 5-step tie-breaker cascade (`voted win > Round 3 points > vote share/raw votes > 2-part completeness > random tie-break`). One Gemini `generateMatchRoast` call supplies roast cards, private notes, poster badge copy, `imagePrompt`, `fallbackArtId`, and TTS script; Cloudflare Workers AI (`@cf/black-forest-labs/flux-1-schnell`, `steps: 4`) generates live `1024×1024` poster art streamed ephemerally from `GET /api/games/:gameId/poster/:clipId`, falling back seamlessly to 12 curated `4:3` `.webp` posters in `public/images/posters/` via a 2-tier (AI pick → EN/UA keyword matcher + anti-repeat) selector.
      - **AI Comedy Roast (EN & UA):** Produces 2 spoiler-free TV highlight roast cards shown alongside the Finale Poster on the hands-free 14s `finale_spotlight` screen (`18s` in Slowpoke Mode), plus 1 private per-player AI MC note revealed post-Podium.
      - **Host TV AI Announcer TTS (`Option A`):** Synthesizes an in-character voiceover pitching the Finale Poster (`gemini-3.8-flash-tts` → `gemini-3.8-flash-lite-tts` in Movie Trailer `Algenib`, Infomercial `Puck`, or Breaking News `Charon` personas), streamed from an ephemeral `GET /api/games/:gameId/audio/:clipId` endpoint while smoothly ducking background music via `musicManager.duck()`.
- **One-Time +30s Time Boost Bonus (1 Per Game):**
    - Each player receives **1 strategic +30s Time Boost token per game** that can be activated during either the Question Phase or the Battle Answering Phase.
    - Activating the boost extends the server phase countdown by 30 seconds and broadcasts a room-wide alert and sound effect on the Host TV display. Tokens are strictly limited to one use per player across all 3 rounds and reset on game restart.
- **Battle History & Native Mobile Share (iOS / Android / Desktop):**
    - From the final results screen, players can review a complete history of every battle from the game, including 1-on-1 showdowns, 3-way brawls, and 4-way brawls.
    - Each battle card can be exported in vertical (story/phone) or landscape orientation using the **Web Share API (`navigator.share`)** on iOS Safari and mobile devices, or downloaded directly on desktop browsers.
- **Voting Anonymity on Host Display:** During battle voting, voter identities are kept completely secret. The Host display shows an anonymous live progress bar (`🗳️ X / Y Players Voted`) rather than voter name chips, preventing players from deducing who is competing in 1-on-1 matchups.
- **Customizable Game Modes:**
    - **Themed UI Skins:** The host can choose from several neon color palettes (e.g., Arcade, Vaporwave, Outrun) to customize the visual theme of the game.
    - **Silly Mode:** Toggles the AI to generate wacky, absurd, and humorous content, and refreshes the lobby with silly topics.
    - **18+ Mode:** Toggles the AI to generate adult-oriented, edgy, or suggestive content.
    - **Slowpoke Mode:** Increases all game timers for a more relaxed and thoughtful pace.
    - **Flexible Ukrainian Prompts:** To address the grammatical complexity of the Ukrainian language, the AI can be configured to generate more open-ended battle prompts (e.g., "Describe your ideal day: ____") instead of strict fill-in-the-blanks, making it easier and more fun to form creative answers.
- **Resilient & Fair Gameplay:**
    - **Question Progress & Reconnection Hydration:** Mobile screens display clear progress indicators (`Question 1/2`, `Battle 1/2`) and automatically hydrate already submitted answers on reconnect without re-prompting.
    - **Resilient Reconnection:** WebSocket client retries continuously with exponential backoff and automatically reconnects on `visibilitychange` (when mobile browser tab is re-opened) or when the device comes back online. A manual "Tap to Reconnect" option is available if connection stalls.
    - **Live Player Status Display:** The Host Display shows a real-time grid of all players during the question and battle answering phases with individual progress counters.
    - **AI Fallback System:** If the Gemini API fails **3 consecutive times**, the game seamlessly switches to a large pool of high-quality, pre-written content, ensuring the game is always playable.
    - **Smart Reconnection:** Disconnected players have a **5-minute window** to rejoin a game in progress. Their score, state, and any partially completed answers are fully restored. If all players disconnect, the server timer automatically pauses and resumes when the first player returns.
    - **Host Display Reconnection:** If the Host Display's browser is refreshed, it will automatically and seamlessly reconnect to the game in progress. This works even if the lobby is empty, making host setup much more robust and preventing the host from getting stuck.
    - **Automatic Host Migration:** If the designated Host player disconnects, control is automatically passed to the next available connected player after a short grace period (~90 seconds), ensuring the game never gets stuck.
    - **Clean Lobby & Fresh Content on Restart:** When "Play Again" is selected, disconnected players are automatically removed from the lobby, game modes (`sillyMode`, `is18PlusMode`, `slowpokeMode`) stay preserved, `gameInstanceId` is incremented so question/battle IDs never collide with previous-game drafts, and bounded history lists prevent repeated themes, questions, or battle prompts across consecutive games.
    - **Fair Tie-Handling:** If a battle vote results in a tie, points are split evenly (`Math.floor`). This also applies if one or both competitors fail to submit an answer in time; the voting screen is skipped and points are awarded fairly. The final results screen also awards winner status and superlative accolades to all players who tie.
- **Smart Word Bank Balance Guard & Guaranteed Punctuation:** Automatically inspects assigned word banks in 1-on-1, 3-way, and 4-way battles and guarantees a minimum baseline of essential grammatical connectors (`and`, `but`, `because`, `with` / `і`, `але`, `бо`, `щоб`) and linkage words, while appending a dedicated **Guaranteed Punctuation Palette** (`.`, `,`, `!`, `?`, `:`, `-`) as standalone tiles at the end of each bank.
- **Instant Question Re-Roll:** Players can swap out one difficult question per round with a single tap. Spare questions are pre-generated up-front in the background, enabling $<10\text{ms}$ instantaneous swaps without network spinners.
- **In-Game Live Reactions:** In the lobby and question/battle waiting rooms, players can tap their avatar reaction button to send floating pixel-art avatar bursts onto the Host TV display; during battle voting, reveal, and final results screens, players use 4 chamfered SVG Arcade Reaction buttons (`HYPE`, `LOL`, `POOP`, `KING`) in real time.
- **Post-Game Awards Ceremony (14 Superlatives & Scrolling Podium Ticker):** The final results screen crowns data-driven match awards (including tied winners) from a **14-accolade pool**, automatically omitting awards whose criteria weren't met:
    - 🎯 **The Ammo Factory:** Player whose authored words earned the most word royalties across battles.
    - 🌈 **The Rainbow Alchemist:** Player who combined words from 3+ distinct players (2+ in 3-player games) the most.
    - 🧹 **The Clean Sweeper:** Player with the most unanimous 100% battle victories.
    - 🪶 **The Minimalist:** Shortest answer that still won a battle.
    - 💬 **The Shakespeare:** Longest winning sentence masterpiece.
    - 🕵️ **The Ghostwriter:** Player whose words powered the most *battle-winning* answers by other players.
    - 💘 **Secret Admirer:** Voter who picked the same competitor's anonymous jokes most consistently (`>= 60%`, min 2 votes).
    - 💔 **Robbed Genius:** Non-winner with the most total votes across the match (min 2 votes).
    - 🏴‍☠️ **Prompt Pirate:** Player who scavenged the most words straight from battle prompts.
    - ⚡ **Quickdraw:** Fastest winning battle answer submitted.
    - ⏰ **Buzzer Beater:** Winning battle answer submitted in the final `5` seconds before expiry.
    - 🎭 **Crowd Pleaser:** Winner whose battle reveals triggered the most live TV reactions from other players.
    - 🧱 **The Bricklayer:** Longest elaborate answer (`8+` words) that received `0` votes.
    - 📈 **Comeback Kid:** Largest surge from the bottom half after Round 2 onto the Top-3 Podium (`4+` players).
  When more accolades trigger than fit in one row on desktop/TV displays, the podium footer smoothly switches to a **slow horizontal scrolling marquee** (or **auto-paginated pages** with dot controls in **TV Low-Power Mode** / reduced motion).
- **Adaptive Server Resource & Capacity Safeguards:** Zero-configuration, hardware-agnostic safeguards automatically adapt to any environment (from 512MB free tier containers to multi-core cloud instances):
    - **Dynamic Hardware Autoscaling:** Auto-detects available host memory (`os.totalmem()` / V8 heap limits) and CPU cores (`os.cpus()`) to calculate safe concurrent game thresholds without hardcoded limits.
    - **Real-Time Event Loop Lag Monitoring:** Monitors event loop latency in real time (`perf_hooks.monitorEventLoopDelay`). If CPU saturation or event loop lag exceeds 350ms, temporarily pauses new room creations until lag subsides.
    - **Emergency Memory Sweeps:** Pre-emptively sweeps abandoned rooms when process RSS reaches 85% capacity, shielding the application from container OOM crashes.
    - **Optional Environment Overrides:** `MAX_CONCURRENT_GAMES` and `MAX_MEMORY_THRESHOLD_MB` remain available for administrators who want to enforce strict custom limits.
- **Responsive Ergonomics for Laptops, TVs, Tablets & Mobile Devices (Zero Spillage Guarantee):**
  - **Dynamic Viewport Height Clamping on Landscape TV/Laptops:** Host screens strictly fit within `100dvh` / `h-screen` across 13–15" laptop screens (`1366x768`, `1228x691` Windows 125% DPI scale), iPad Landscape (`1024x768`, `1180x820`), desktop monitors (`1920x1080`), and 4K Smart TVs without accidental page scrollbars or clipped buttons.
  - **Fluid Touch Scrolling on Tablets & Phones (Portrait Orientation):** When hosting from a tablet (iPad `768x1024`, `820x1180`) or mobile phone (`390x844`), the host display switches to a responsive vertical flow (`overflow-y-auto lg:overflow-hidden`) with comfortable touch scrolling, allowing hosts to manage the lobby, view all player cards, and navigate battle showdowns seamlessly.
  - **Top Header Host Utility Controls (Zero UI Overlap):** `TV Mode: ON/OFF` and `Close Lobby / End Game` are integrated directly into the top header / corner utility bar across all screens, freeing the entire bottom of the screen for player score ribbons, status marquees, and podium accolades without button collision.
  - **Orientation Helper Banner:** A subtle, dismissible banner (`🔄 Tip: Rotate device to landscape for full TV display view`) guides hosts on portrait devices while keeping vertical operation 100% accessible.
  - **Enlarged High-Visibility Elements:** High-contrast retro arcade fonts, large player avatars, room codes (`text-5xl font-black text-amber-300`), large scores, prominent word reveal cards, and adaptive 2-column rosters for 4–14 players maximize legibility from across the living room.
  - **Automated Viewport Bounding Box Verification:** Dedicated Playwright boundary tests (`e2e/hostViewportBounds.spec.js`) verify that `scrollHeight <= innerHeight + 2` and `scrollWidth <= innerWidth + 2` with bounding rect assertions across all host screens and player extremes (3P, 6P, 8P, 14P) across 7 distinct device viewports.
- **Responsive Live Lobby:** Players can rapidly send their avatar from their phone, which animates and flies across the main Host Display. Game settings configured by the host, such as the Color Theme, Silly Mode, and 18+ Mode, are also clearly visible to all players on the main display.
- **Reliable Offline-Ready Exports & Dependencies:** External runtime helpers like `canvas-confetti` are bundled cleanly, and battle recap PNG exports render directly via pure HTML5 `<canvas>` (`battleRecapCanvas.js`) with chamfered corners and zero external font CDN flakiness.

---

## 🎮 How to Play: A Detailed Walkthrough

The game is played over three rounds of increasing stakes, with a final winner crowned at the end.

### 1. Setup & The Lobby
- A "Host Display" is created on a primary screen (like a laptop or TV), which generates a unique **4-character alphanumeric Game ID** and displays a **QR code**. Scanning this code with a mobile device will take the player directly to the game's page with the Game ID automatically filled in, making it even faster to join.
- **Streamlined Join & In-Room Character Customization:**
  - **Quick Join**: Players only enter the **Game ID** and their **Name** to connect. The server automatically assigns the first available, unused avatar in real-time.
  - **Character Selection Screen**: Upon joining the room, players see their auto-assigned character preview alongside the full 21-avatar grid. Any avatars already chosen by other players currently in the room are clearly **greyed out and disabled**, preventing collisions. Players can choose another available avatar or click **"Confirm Character"** to enter the lobby.
  - **In-Lobby Profile & Name Redaction**: Inside the lobby, players can click the ✏️ icon next to their name to redact or edit their display name in real-time (with automatic duplicate-name validation), or click **"Change Character"** to reselect any open avatar before the host starts the match.
- The first player to join becomes the **Host**. From their device, the Host configures the game options (Color Theme, Game Theme, Silly Mode, 18+ Mode, Slowpoke Mode) and starts the game when ready.

### 2. The Three Rounds of Play

The game consists of **three rounds**. Each round has a **Question Phase** followed by a **Battle Phase**.

#### **Phase 1: Question Answering**
- **Objective:** To provide creative, text-based answers that will become the raw material for the upcoming battles.
- **Gameplay:** Each player receives a unique set of open-ended questions on their screen (e.g., "What's a minor inconvenience that feels like a major tragedy?"). Players type their answers, aiming to be descriptive and funny. The time for this phase scales with the number of questions.
- **Single-Screen Mobile Ergonomics:**
    - **Single-Line Header:** Displays `PROMPT` alongside compact `[Re-Roll (1)]` and `[+30s (1)]` micro-badges that dynamically flip to `(0)` and grey out when exhausted.
    - **Clean Word Counter:** Real-time feedback with `Word count: X (Min 5 words)` and dynamic `VALID` status indicator.
    - **Zero Scrolling:** The entire stage header, prompt card, textarea, and fixed bottom Submit button fit within standard phone viewports (390x844) with zero vertical scrolling.
- **Host TV Arena Display:**
    - **Prominent Theme Marquee:** Displays the chosen game topic in a glowing marquee box at the top center.
    - **Adaptive 3–14 Player Grid:** Dynamically scales across 3 to 14 players to fit laptops (1366x768 / 1440x900) and Smart TVs with zero scrollbars.
    - **Unified Dark Arcade Cards & Live Status:** Shows real-time progress indicators (`✓ READY!`, `✍️ Assembling...`, `💭 Thinking...`, `OFFLINE`) with animated progress bars.

#### **Phase 2: The Battle Phase (Vote -> Reveal -> Next)**
This phase is a rapid, sequential series of events where players vote on one battle at a time.

##### **Step A: Battle Get Ready! (5 seconds)**
- The Host Display and player screens show a "Get Ready for Battle!" message, kicking off the action.

##### **Step B: Answering (Timed)**
- **Gameplay:** A schedule of one-on-one battles is created for the round. On their devices, every player who is competing is presented with all their assigned battle prompts to answer within a single timed phase.
- **The Timer:** The timer for this phase is dynamic. It is calculated to give each player adequate time to answer their **two battles** for the round (e.g., `2 * seconds_per_battle_answer`). This keeps the game pace brisk and fair, regardless of the total number of players.
- **Single-Screen Mobile Layout:**
    - **Natural Prompt Text:** Prompt sentences flow naturally as ordinary text without boxed word borders. Tapping any word in the prompt seamlessly adds it to the player's answer.
    - **Header +30s Micro-Badge:** Positioned in the prompt card header, flipping to `+30s (0)` and disabling upon activation.
    - **Single-Line Tooltip:** Compact green tip (`💡 Tip: Tap prompt words to use them!`) with an instant `[OK]` dismiss button.
    - **Reusable Word Bank:** Word bank tiles remain clickable for multiple usages and don't disappear when added to an answer.
    - **SortableJS Drag-and-Drop:** Drag and drop words within the answer dropzone to reorder them freely, with deletion strictly triggered by clicking the small `✕` icon.
    - **Header Actions:** Word bank header provides instant `[Undo]` and `[Shuffle]` actions.
- **Building an Answer with Syntactic Clause Bundles:**
    - **100% Opponent Words (0% Self-Words):** Players are provided a curated word bank sourced strictly from their opponents' answers and themed fallbacks—a player never receives their own words.
    - **Grammar & Clause Segmentation:** When players submit full sentences in Phase 1, the engine segments them into natural syntactic clauses and grammatical bundles (using conjunctions and punctuation boundaries). Whole bundles are routed together to an opponent so they have matching subjects, verbs, prepositions, and modifiers to construct fluent and hilarious sentences.
    - **Individual Single-Word Tiles:** Every word in the bank is delivered as an individual, clickable single-word tile (no forced multi-word clumps), providing maximum freedom to rearrange, scramble, or weave words together.
- **Interaction:**
    - **Click to Add:** Players **click** single-word tiles from the Word Bank or prompt text to add them to their answer.
    - **Drag and Reorder:** Players can drag and drop the words *within their answer area* to reorder them with smooth SortableJS animations.
    - **Click to Delete:** Each item added to the answer has a small **'x'** icon, making it easy to click and remove it without triggering during drag.

##### **Step C: Sequential Voting & Reveals**
This is a fast-paced cycle that repeats for every battle in the round.
1.  **Vote on One Battle:** The Host Display shows a single battle matchup. All players who are not competing in that specific battle see the anonymous answers on their devices and cast their vote. The view on the player's device is kept in sync, only ever showing the single, active battle. This part is timed.
2.  **Immediate Reveal & Visual Highlights:** As soon as voting for that one battle is complete (either by timer or all votes are in), the results for *that battle only* are shown on the Host Display:
    - **Anonymous Color-Coded Word Highlighting:** Words within revealed answers are dynamically styled with distinct neon color accents (Cyan, Magenta, Emerald, Amber, Slate) corresponding to their anonymous author sources, visually proving the sentence was stitched together from multiple friends without compromising anonymity.
    - **🌈 Rainbow Variety Bonus Badge:** A glowing rainbow badge appears on any answer card that successfully combined words from $\ge 3$ distinct players.
    - **Hands-Free Score Breakdown Micro-Pills:** Compact, high-visibility pills appear beneath the total score reveal (`🗳️ Votes`, `🏆 Win Bonus`, `🧹 Clean Sweep`, `🌈 Rainbow Bonus`), giving couch viewers immediate clarity on how points were earned.
    - **Responsive TV Screen Fitting:** Dynamically scales typography, padding, and avatar sizes across 2-player duos, 3-player trios, and 4-player quads so all cards fit cleanly without vertical scrollbars.
    - **Confetti & Winner Flourish:** The winner is celebrated, points animate smoothly, and voter attribution chips display next to each answer.
3.  **Advance to Next:** After a short reveal, the game automatically moves to the next battle, and the "Vote -> Reveal" cycle begins again.
4.  **Auto-Win Condition:** If only one competitor in a battle submits an answer, they automatically win. The voting phase for that battle is skipped, and the game proceeds directly to a slightly longer result reveal.

This continues until all battles for the round have been voted on and revealed.

### 3. The Final Round: Rotating Grand Finale
- The third and final round elevates the battle into a **2-part creative pitch**, automatically picking at random among three formats (and avoiding repeating the previous game's mode when playing again):
  - **🎬 Movie Poster:** Given a **Movie Genre** and high-concept premise, craft a **Movie Title** and **Tagline**.
  - **📦 Cursed Product Pitch ("As Seen On TV"):** Given a product category and bizarre invention premise, craft a **Product Name** and **1-Star Review**.
  - **📰 Breaking News Broadcast:** Given a live TV news desk tag and absurd incident, craft a **Breaking Headline** and **Eyewitness Quote**.

### 4. Powerups & Scoring Bonuses

To add tactical depth and party chaos, players have access to **powerups** and **passive scoring bonuses**:

- **🎲 Question Re-Roll (1x per Round):**
  - In the **Question Phase**, if a player receives an awkward or difficult prompt, they can tap **`[RE-ROLL (1)]`** to immediately replace it with a fresh pre-generated reserve prompt.
  - **1 Per Round:** Each player receives **1 Re-Roll token per round**. Once activated in a round, the badge flips to `RE-ROLL (0)` for the remainder of that round and replenishes at the start of the next round.
- **⏱️ +30s Time Boost (1x per Game):**
  - In either the **Question Phase** or the **Battle Answering Phase**, a player who needs more time can tap **`[+30S (1)]`** to instantly extend the phase countdown timer by **+30 seconds for all players in the room**.
  - **Room-Wide Announcement:** Triggers an animated neon broadcast banner across all connected screens (`⚡ PlayerName used +30s Time Boost!`).
  - **Strictly One-Time Use:** Each player receives exactly **1 Time Boost token per entire game**. Once activated, it flips to `+30S (0)` and is permanently spent.
- **👑 Author Royalties (+50 / +75 / +100 PTS per answer):**
  - Whenever an opponent uses non-stopword words that you authored into a valid battle answer (`>= 3` vocabulary words when receiving `0` votes, or any voted / auto-won answer), you passively earn a flat royalty (**+50 in Round 1, +75 in Round 2, +100 in Round 3**) per answer.
- **🌈 Variety Rainbow Bonus (+100 / +200 / +400 PTS):**
  - Awarded to any player whose voted or auto-won battle answer (`>= 1` vote) successfully weaves together non-stopword words authored by **3 or more distinct players** (**2 or more distinct other players** in 3-player games).

### 5. Game End & Post-Game (Finale Spotlight & Phase 3C Podium)
- **Hands-Free Finale Spotlight Curtain (`finale_spotlight`, optional 14s / 18s Slowpoke):**
  - Automatically appears before the Podium (after a brief generic `finalizing_results` transition if background generation is still completing, committing a deterministic curated `.webp` fallback poster when AI is slow, or skipping straight to `results` if `DISABLE_GEMINI_AI=1`, env flags are off, or AI fails).
  - **Host TV Display (`HostSpotlight.svelte`):** Strictly hands-free (zero TV clicks/buttons) split-screen showcasing the Finale Poster on the left and 2 full, unclipped AI Comedy Roast cards on the right while playing the Host-only in-character TTS poster pitch.
  - **Mobile Spotlight Controller (`PlayerSpotlightView.svelte`):** Displays the Finale Poster preview with live SVG Arcade reactions (`HYPE`, `LOL`, `POOP`, `KING`) and a Host-only `[⏭ SKIP TO PODIUM & RESULTS]` control (`skip-finale-spotlight`).
- **Split-Stage Host TV Presentation (`HostPodium.svelte`):**
  - **Grand 3-Tier Olympic Podium (Left Stage):** 1st Place Gold Champion (with bouncing crown flourish), 2nd Place Silver Runner-Up, and 3rd Place Bronze Podium. Pedestal heights scale dynamically proportional to scores via fluid responsive sizing, maintaining the step hierarchy ($1\text{st} > 2\text{nd} > 3\text{rd}$) even if 3rd place finishes with 0 points. For 3-player matches, the podium centers symmetrically across the screen.
  - **Adaptive Leaderboard Roster (Right Stage):** For 4 to 14 players, displays non-podium players (#4 to #14) in compact horizontal rank pills (1-column for 4–6 players, 2-column grid for 7–14 players).
  - **Special Accolades Showcase (Bottom Stage):** Displays all earned match awards from the 14-accolade pool across the bottom strip — rendering a static balanced row when compact, a slow seamless horizontal marquee when 5+ accolades trigger, or static auto-paginated cards with dot indicators in **TV Low-Power Mode** without clipping Top-3 podium cards.
- **Mobile Player Results View:**
  - **Personal Hero Card & AI MC Note:** Showcases the player's crisp pixel avatar, animated crown for champions, rank pill badge (`👑 1ST PLACE - CHAMPION!`, `🥈 2ND PLACE`, `🥉 3RD PLACE`, `🎮 #4 - PARTICIPANT`), inline final score, and (when enabled) a private per-player **AI MC Note**.
  - **Personal Accolades & GG Banner:** Highlights any awards earned by the player (including shared awards on ties) with centered descriptions.
  - **Finale Poster Modal & Battle History Pinned Poster:** Players can tap `[✨ FINALE POSTER]` on the results screen to open the Poster modal and export a high-DPI Canvas PNG (`renderFinalePosterCanvas`), or scroll to the pinned **Grand Finale Poster** at the top of `[📜 VIEW BATTLE HISTORY]`.
  - **Role-Aware Controls & Live Reactions:** The room Host receives dedicated `[🔄 PLAY AGAIN]` action controls, non-host participants see `Waiting for host to start a new game...`, and all players can send the 4 SVG Arcade Reactions onto the main TV screen.

---

## 🛠️ Setup & Installation

1.  **Clone the repository:**
    ```bash
    git clone <repository-url>
    cd word-scramble-party-game
    ```

2.  **Prerequisites:**
    - Make sure you have **Node.js** (version 18 or newer) and **npm** installed.
    - You can download them from [https://nodejs.org/](https://nodejs.org/).

3.  **Set up Environment Variables:**
    - Create a `.env` file in the project root (see `.env.example` for reference).
    - Add your Google Gemini API key:
      ```env
      GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
      # or API_KEY="YOUR_GEMINI_API_KEY"
      GEMINI_MODEL="gemini-4-hydrogen"
      ENABLE_AI_ROAST=1
      ENABLE_AI_POSTER=1
      ENABLE_AI_TTS=1
      # Optional Cloudflare Workers AI live poster art (falls back to curated .webp art if unset)
      CLOUDFLARE_ACCOUNT_ID="YOUR_CLOUDFLARE_ACCOUNT_ID"
      CLOUDFLARE_API_TOKEN="YOUR_CLOUDFLARE_API_TOKEN"
      PORT=3000
      ```
    - The server uses `gemini-4-hydrogen` (with automatic fallbacks to `gemini-3.5-flash-lite` and `gemini-3.1-flash-lite`) via the `@google/genai >= 3.5.0` GA `v1` Interactions API (`store: false`), optional Cloudflare Workers AI `@cf/black-forest-labs/flux-1-schnell` (`steps: 4`) for Finale Poster illustrations, and optional `v1beta` `gemini-3.8-flash-tts` / `gemini-3.8-flash-lite-tts` Host TV spotlight audio, falling back gracefully to built-in content packs and curated `.webp` poster artwork when credentials are absent or quotas are reached.

4.  **Install Dependencies:**
    - The first time you set up the project, or after pulling new changes, run:
    ```bash
    npm install
    ```

5.  **Run the Application:**

    ### For macOS Users (Recommended):
    A convenient script is provided to handle all steps for you.
    1.  Make the script executable (you only need to do this once):
        ```bash
        chmod +x ./start-server-macos.sh
        ```
    2.  Run the script:
        ```bash
        ./start-server-macos.sh
        ```
        This script will automatically check for prerequisites, install dependencies, and start the game server.

    ### For All Other Systems (Manual Steps):
    Run the development server using the following command:
    ```bash
    npm run dev
    ```
    This command starts the unified Node.js + Express + Socket.IO server with Vite dev middleware on a single port (`PORT`, default `3000`), serving both the Svelte UI and WebSocket endpoints without proxy mismatch errors.

6.  **Connect and Play:**
    - **Cloud / AI Studio Public Link:** When running in AI Studio or deployed to Cloud Run, share your app's public URL (or let players scan the QR code on the Host screen). Players on any network or mobile phone can join instantly.
    - **Local Network Play:** When running locally on your laptop, the Host screen displays your LAN IP (e.g., `http://192.168.1.10:3000`). Devices on the same Wi-Fi can scan the QR code or enter the 4-character alphanumeric Room ID.
    - **Production Preview (`npm run preview`):** Build with `npm run build` and run `npm run preview` to test the production Express + Socket.IO build (`NODE_ENV=production`) locally.

---

## 🌐 AI Studio & Cloud Run Publishing
This application is fully compatible with Google AI Studio's built-in hosting and Cloud Run deployment:
- **Single Port Architecture (`PORT 3000`):** Express serves both the static Svelte frontend and the Socket.IO WebSocket endpoints through a unified origin.
- **Dynamic Origin Detection:** The Host display automatically detects public web URLs (`*.run.app` / custom domains) and creates universally scannable QR codes and shareable room links with automatic `?gameId=XXXX` routing.
- **Server-Side Gemini Integration:** AI operations run securely server-side without exposing API keys to player browsers.

---

## 💻 Technical Architecture & Algorithms

### Client-Server Model
- **Server (Node.js/Express):** The authoritative source of truth. It manages all game state, handles game logic (scoring, phase transitions), communicates with the Gemini API, and uses **Socket.io** for real-time, event-based communication with per-client state filtering (`broadcastGameState`) so each client only receives its own word banks, questions, and voting options.
- **Client (Svelte):** A reactive Svelte frontend that renders the UI based on state received from the server.
  - **Component-Based Architecture:** Both `PlayerGameView` (`src/lib/views/player_game/`) and `HostGameView` (`src/lib/views/host_game/`) are clean phase routers that render dedicated child components (`HostGetReady`, `HostArena`, `HostVoting`, `HostReveal`, `HostPodium`, `PlayerQuestionView`, `PlayerBattleAnsweringView`, etc.), keeping components modular and maintainable.
  - **Centralized State Management:** A central Svelte store (`src/stores.js`) manages the `gameState`, avatar confirmation state, and socket connection on the client-side.

### Modular Server & Shared Architecture
- **Shared Core (`shared/`):** Shared constants, scoring tables, and timers (`shared/config.js`), finale mode definitions (`shared/finalRoundModes.js`), SVG sanitizer and poster palettes (`shared/posterUtils.js`), and canonical text tokenization/formatting/author-palette helpers (`shared/textUtils.js`) used by both Node backend services and the Svelte frontend.
- **Domain-Specific Socket Handlers (`game/handlers/`):** The Socket.IO communication layer is split into specialized sub-modules:
  - `validation.js`: Higher-order schema validation wrapper capturing socket and IO server contexts safely.
  - `lobbyHandlers.js`: Game creation, joining, configuration (themes, 18+ mode, silly mode, slowpoke mode), lobby inactivity timeouts, and lobby emoji reactions.
  - `connectionHandlers.js`: Disconnection recovery, stale-socket eviction, session reconnection, host reassignment timers, and room lifecycle teardowns.
  - `gameplayHandlers.js`: Idempotent question answers, incremental draft synchronizations, tile-ID battle response submissions, live voting by `optionId`, and Host-only `skip-finale-spotlight`.
  - `game/handlers.js`: Clean single registration hub connecting event listeners to validated domain handlers.
- **Modular Game Services (`game/services/`):** Split cleanly by concern across `gameService.js`, `roundService.js`, `timerService.js`, `battleService.js`, `finaleHighlightService.js`, `pairingService.js`, `scoringService.js`, `wordBankEngine.js`, and `wordBankWorkerPool.js`.

### Audio & Sound Architecture
- **Web Audio API SoundEngine (`src/lib/utils.js`):** Audio playback is powered by a Web Audio API `AudioContext` and in-memory pre-decoded `AudioBuffer` pool.
  - **Zero-Latency Concurrent Playback:** Multiple audio events (e.g. countdown ticks, voting cues, score fanfares) trigger simultaneously without clipping, audio stutter, or mobile latency.
  - **Dynamic Countdown Pitch Escalation & Mobile Haptics:** During the final 5 seconds of time-critical phases, timer ticks (`sfx_timer_tick`) dynamically scale pitch from 1.0x to 1.3x on the Host Display (`SOUNDS_ON_HOST_ONLY = true`), while mobile player controllers receive subtle haptic vibration (`navigator.vibrate(40)`) to prevent multi-phone audio cacophony.
  - **Auto Audio Pre-Warming:** Gesture-activated audio unlocking (`unlockAudio()`) primes audio buffers on the first tap/click across mobile browsers (Safari iOS and Chrome Mobile).
  - **Graceful DOM Fallback:** Transparently falls back to HTML5 `<audio>` elements if Web Audio API is unsupported.

### Full-Stack Performance, Security & Reliability
- **HTTP Compression, Security Headers & Scoped Caching (`server.js`):**
  - Gzip/Deflate compression enabled for all static assets and HTTP endpoints, plus baseline security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`, `X-Frame-Options: SAMEORIGIN`) and configurable Socket.IO `CORS_ORIGIN`.
  - Content-hashed JS/CSS chunks (`dist/assets/`) are cached with `Cache-Control: public, max-age=31536000, immutable`, `index.html` uses `no-cache, no-store, must-revalidate`, and images/audio (`/images/*`, `/sounds/*`) use `public, max-age=86400`.
- **WebSocket Transport Optimization:** Direct WebSocket connections (`transports: ['websocket', 'polling']`) eliminate initial long-polling handshake overhead, while `perMessageDeflate: false` removes CPU compression overhead on high-frequency small packets (e.g. 20-byte `timer-tick` broadcasts and reaction bursts).
- **GPU, Page Visibility & Battery Throttling:**
  - **Background Tab Freezing (`src/App.svelte` / `src/app.css`):** Listens to `visibilitychange` (`data-app-hidden="true"`) to automatically pause 60 FPS 3D canvas grid animations and CSS keyframes when the phone is locked or browser tab is hidden.
  - **Emoji Sprite Pool:** Floating reactions are capped at 20 concurrent elements on screen to prevent DOM bloat during party reaction bursts.
  - **Sync Image Decoding & Screen Wake Lock:** Character avatars in `PixelAvatar.svelte` use `loading="eager"` and `decoding="sync"` with explicit dimensions (`64x64`) to prevent layout jank or blank first-frame flashes, while `App.svelte` acquires `navigator.wakeLock` during active Host Display and Player Game views so devices stay awake during matches.
- **AI Resilience, Smart Fallback Posters & Response Repair (`geminiService.js`, `shared/posterUtils.js`, `finaleHighlightService.js`):** Uses the GA `v1` Interactions API (`client.interactions.create` with `store: false` and `thinking_level`), retries transient HTTP (`503`, `429`, `500`) and socket/network errors with jittered backoff, cools down quota-exhausted models, strips trailing non-JSON prose safely, pairs Cloudflare Workers AI Flux posters with a 2-tier EN/UA `.webp` smart fallback catalog, keeps post-game Poster/Roast/TTS calls completely isolated from core round error counters, and streams optional Host TTS audio (`GET /api/games/:gameId/audio/:clipId`) and live Cloudflare posters (`GET /api/games/:gameId/poster/:clipId`) transiently from memory.
- **Automated Memory Lifecycle & Garbage Collection (`game/manager.js`):** Periodic 30-minute background sweep prunes disconnected rooms older than 2 hours and forgotten idle `'lobby'`/`'results'` rooms older than 4 hours, releasing memory and timers.
- **High-Performance Word Bank Engine (`wordBankEngine.js` & `wordBankWorkerPool.js`):** Sub-millisecond in-process generation (<2ms) backed by a reusable `Worker` thread pool and automatic emergency fallback word-bank recovery on worker failure.
- **Dynamic Code-Splitting & Debounced Draft Sync:** Lazy-loads `HostDisplay`, `PlayerGame`, `PlayerBattleHistoryView`, `MusicSynthesizer`, and HTML5 `<canvas>` recap export (`battleRecapCanvas.js`), excludes dev-only harness/sound-test bundles from production builds, and debounces both Phase 1 text drafts (200ms) and Phase 2 compact `tileIds` drafts (180ms) with immediate final-2s sending and unmount flushing.
- **Lightweight Timer Tick Broadcasting:** Server phase timers broadcast lightweight countdown ticks (`timer-tick`) across the 1-second interval, avoiding deep game state serialization on non-state-changing seconds.
- **CSS Paint & Layout Containment:** CSS `contain: layout style;` is applied to active answer dropzones, word bank grids, and arcade panels, isolating browser style calculations and layout reflows.

### Full-Width Host Arena Harmonization (100% Screen Width, Zero-Scroll)
- **Unified Screen Architecture:** Replaced legacy 25% sidebars across all host screens with a cohesive 100% full-width arena layout that scales seamlessly from laptops (1366x768) to 4K Smart TVs (1920x1080+).
- **Top Glowing Theme Marquee:** A centered chamfered marquee anchors the chosen game topic prominently at the top of every phase alongside quick Host utility controls (`TV ON/OFF`, `END GAME`).
- **Hero Get Ready Splashes:** Crisp Chamfered Arcade (`Russo One` + `JetBrains Mono`) splash screens for round starts, battle introductions, and voting countdowns with 7-segment digital displays and a compact Live Standings strip.
- **100% Width Battle Voting Arena:** Option cards dynamically expand across the entire screen width (Option A Cyan, Option B Fuchsia, Option C Amber, Option D Emerald), providing generous typography and whitespace for 1v1, 3-way, and 4-way battles without vertical scrollbars.
- **Anonymous Live Voter Gauge:** Displays live real-time voter progress (`X / Y Voted`) while maintaining complete voting anonymity on the TV screen, plus a brief `"ALL VOTES IN!"` flash banner on controllers before reveal.
- **2-Beat Dramatic Reveal Arena (`HostReveal.svelte`):** Displays responsive multi-card battle results with a **1.0s Beat 1** showcasing rainbow word-author attribution + subtle author color legend and inline royalties summary, followed by **Beat 2 (`1.0s`)** revealing `👑 CHAMPION` / `TIE!` crests, total points & breakdown pills (`Votes`, `Win`, `Sweep`, `Rainbow`, `Royalties (+X)`), capped named voter chips (`+N more`), and celebratory confetti. Reveal duration scales with competitor count (`5s + 3s * competitors`, `+2s` in Slowpoke mode).
- **Split Live Reactions:** Lobby and Answering Waiting screens render a single Avatar Reaction button (sending floating pixel avatars onto the TV), while Voting Spectator, Reveal, and Podium screens render 4 chamfered SVG Arcade Reaction buttons (`HYPE`, `LOL`, `POOP`, `KING`).

### Sequential Battle & Voting State Machine
- The game flow is managed by a phase-based state machine on the server. The battle phase is now a loop: `battle_voting` -> `battle_result_reveal`. The server advances an index (`currentVotingBattleIndex`) and transitions between these two phases until all battles are complete, at which point it moves to the next round. This creates the sequential "vote-reveal-next" experience.

### AI Integration & Resilient Fallback System
- **Gemini API (`geminiService.js`):** Encapsulates communication with the Google Gemini API using the `@google/genai` SDK, enforcing dynamic `minItems`/`maxItems` structured JSON schemas (`responseSchema`), low-latency `thinkingConfig` (`thinkingBudget: 0` by default with automatic fallback for models without thinking controls), in-memory prompt template caching, Round 3 `battlePrompts` section omission, dynamic per-request timeouts (`8000ms–18000ms` scaled by player count), per-model `429` (`10m`) / `503` (`25s`) cooldowns, and custom theme sanitization (`sanitizeThemeForPrompt`).
- **Multi-Model Fallback Chain:** To protect against temporary API traffic spikes or regional 503 "High Demand" errors, requests automatically cascade across a resilient model fallback chain (`gemini-3.8-flash` → `gemini-3.5-flash-lite` → `gemini-3.1-flash-lite`), cooling down quota-exhausted models cleanly so subsequent requests skip straight to healthy models.
- **Exponential Backoff & Jitter:** Transient errors (503 Service Unavailable, 429 Resource Exhausted, 500) trigger intelligent backoff retries before switching candidate models.
- **Language-Dedicated Prompt Architecture (`prompts/en/` & `prompts/ua/`):**
  - Dedicated modular prompt files per language (`themes.txt`, `roundData.txt`, `roundDataBattle.txt`, `finalRound.txt`, `finalRoundProduct.txt`, and `finalRoundNews.txt` in both `prompts/en/` and `prompts/ua/`, with backward-compatible `uk` alias support) eliminate cross-language instruction bleed, compose battle prompt sections cleanly (`${battlePromptsSection}`), reinforce natural anti-surzhyk phrasing and original theme generation, and prime the AI with native cultural and comedic archetypes.
  - **Ukrainian Grammar & Case Safeguards:** Strictly enforces open situational colon-terminated prompt setups (`Слоган на білборді:`, `Попереджувальний напис на дверях:`, `1-зірковий відгук відвідувача:`) and bans case-governing prepositions (`для ____`, `проти ____`, `через ____`), eliminating grammatical mismatches when players assemble scrambled word tiles.
  - **Expanded Universal Connectors (`ESSENTIAL_CONNECTORS`):** Generates guaranteed case-independent "linguistic glue" for Ukrainian (`і`, `та`, `але`, `бо`, `щоб`, `не`, `як`, `що`, `вже`, `ще`, `все`, `коли`, `хто`, `дуже`, `завжди`, `ніколи`, `просто`, `раптом`, `навіть`, `це`, `було`, `треба`, `можна`, `ось`, `тільки`, `наче`, `ніби`, `тому`, `зате`) and English (`and`, `but`, `because`, `with`, `just`, `even`, `if`, etc.).
  - **Typographic Apostrophe Tokenization:** Full regex tokenization support for ASCII `'`, Unicode curly `’`, and official Ukrainian typographic modifier apostrophe `ʼ` (U+02BC, e.g. `мʼясо`, `звʼязок`, `імʼя`).
- **Zero-Stall Fallback Packs:** If all AI models are unreachable or the error threshold is reached, the server seamlessly falls back to rich, human-authored bilingual content packs (`game/fallback/`), guaranteeing smooth gameplay without game interruptions.

### Smart TV & Low Power Display Optimization
- **Auto-Detection & Two-Way Sync (`isSmartTV` + `game.tvMode`):** Detects Smart TV browsers (LG webOS, Samsung Tizen, Android TV, Google TV, Apple TV, Fire TV, Roku, Hisense) automatically when creating the Host Display and syncs `tvMode` across the room state (`set-tv-mode`), allowing toggling from either the Host TV Header/Lobby or the Host Player's phone Lobby controls.
- **Targeted Performance Enhancements (Active in TV Mode):**
  - **Static Background & Zero-Blur Pass:** Freezes the 3D synthwave grid and disables GPU `backdrop-filter` blurs/multi-layer shadows.
  - **Reaction Concurrency Cap & Confetti Throttle:** Caps floating Host TV reactions to **6 concurrent animated badges** (`2.6s` linear pass) and reduces confetti particle counts cleanly for smooth Smart TV frame rates.
  - **Flattened Smart TV CSS & Fallbacks (`src/app.css`):** Uses flat CSS descendant rules (no native CSS nesting) for `body[data-tv-mode="true"]`, `overflow-x: hidden` fallback before `clip`, and `rgba(...)` fallbacks before `color-mix()` so older Smart TV browsers (Chromium 76–108 on Tizen/webOS) render cleanly.

### Background App-Switching & Silent Reconnect
- **25s "Away" Grace Window (`PLAYER_AWAY_GRACE_MS`):** Brief mobile backgrounding/app-switching marks disconnected players as `AWAY` (preserving `LOCKED IN` if their phase answers are complete) for 25 seconds before showing `OFFLINE`.
- **Silent Non-Blocking Resume:** Extended Socket.IO `pingTimeout` (60s) combined with fast `visibilitychange`/`pageshow`/`focus` auto-rejoin and a non-blocking top `"Reconnecting..."` banner prevents jarring full-screen disconnects during quick phone task switches.

### Word Bank Generation Algorithm (`wordBankEngine.js`)
The word bank engine uses a **4-Tier Slot-Balanced Algorithm** that guarantees every battle bank is balanced by **distinct word count** while keeping syntactic clauses intact:

1. **Slot-Level Balancing:** Each `(playerId × battleIndex)` slot is balanced directly by **distinct word count** (case-insensitive, punctuation stripped). Duplicate words within clauses stay visible as separate tiles for natural sentence building, but count only once toward minimum/target thresholds.
2. **Tier 1 — Fresh Clauses (`bundleId`-Tracked & Retired on Use):** Current-round clauses (and never-before-shown earlier-round clauses) that the player did not author, has never seen (`playerSeenChunks`), and **whose clause content words / `bundleId` have never been used in any battle answer**. Clauses are assigned to at most one slot per round (no fan-out), prioritizing slots with the fewest distinct words and authors not yet represented in the slot.
3. **Soft Target & No Hard Trim:** After Tier 1, `softTarget = min(maxBankSize, max(minBankSize, round(avgDistinctAfterTier1)))`. Slots below `softTarget` are topped up in Tiers 2–4; slots above `softTarget` or `maxBankSize` are **never trimmed**.
4. **Tier 2 — Unused Earlier-Round Clauses (Strictly for New Players):** Earlier-round clauses that were already shown in a previous round (to someone else) and never used in any battle answer are redistributed strictly to **different players who have never seen them** (a player never sees the same chunk twice across rounds), preferring the least-shown clauses.
5. **Tier 3 — Scaled AI Helper Phrases (Without Replacement):** Dynamic count (`25–35` up to `60–75` scaled by player count) of vivid thematic helper phrases (2–4 words each) distributed without replacement across deficit slots, skipping any word already in the slot, used in past battles, or previously shown to the player.
6. **Tier 4 — Static Fallback Phrases (Finite-Verb Phrasing, Cross-Round Deduplicated):** Bilingual fallback phrases (`game/fallback/words.js`, tuned with active finite verbs instead of `-ing`/`-ти` stagnation) top up any remaining deficit slots if Tier 3 is exhausted, tracking shown and battle-used fallback words across rounds.
7. **Smart Balance Guard & Guaranteed Punctuation:** Guarantees $\ge 4$ essential connectors per bank and appends the **Guaranteed Punctuation Palette** (`.`, `,`, `!`, `?`, `:`, `-`). Deterministic tile IDs (`p_0...`, `b_0...`) are assigned to all prompt and bank tokens, and `bundleId`s are marked seen at the end only for clauses that actually appear in a player's bank.

### Scoring System (`calculateBattlePoints`)
- **Vote-Share Battle Pool Economy:** Scoring uses a fixed per-battle vote pool (`POINTS_PER_ROUND`) so point values remain consistent across 3-player duos and 14-player quads:
  - **Battle Vote Pool (`POINTS_PER_ROUND`):** `1,000 pts` (Round 1) → `2,000 pts` (Round 2) → `4,000 pts` (Round 3 / Finale). Each competitor earns `Math.floor((votes / totalVotes) * battlePool)`.
  - **Victory Bonus:** `+200 pts` (R1) → `+400 pts` (R2) → `+800 pts` (R3) awarded to the sole winner, or split via `Math.floor(winBonus / topCompetitors.length)` on a tie.
  - **Clean Sweep Bonus:** `+150 pts` (R1) → `+300 pts` (R2) → `+600 pts` (R3) awarded when `totalVotes >= 2` and a single winner receives 100% of cast votes.
  - **Flat Word Royalties:** When another player uses non-stopword words you wrote in a valid answer (`>= 3` vocabulary words when receiving `0` votes, or any voted / auto-won answer), you receive a flat royalty (`+50` in R1, `+75` in R2, `+100` in R3) per answer. Common stopwords and connectors (`I`, `a`, `the`, `is`, `and`, etc.) are excluded from authorship credit.
  - **Rainbow Variety Bonus:** `+100 pts` (R1) → `+200 pts` (R2) → `+400 pts` (R3) awarded to competitors whose voted or auto-won answer (`>= 1` vote) unites non-stopword words from **3 or more distinct authors** (**2 or more distinct other players** in 3-player games).
- **Auto-Win:** If only one competitor submits an answer in time, they receive **100% of `battlePool + winBonus`** (with `0` Clean Sweep bonus) plus applicable word royalties and Rainbow bonus. Timed-out placeholder answers are rejected during voting and ignored in point calculations.
- **Ties:** If top competitors tie on votes, the victory bonus is split via `Math.floor(winBonus / topCompetitors.length)`.

---

## ⚙️ Configuration (`shared/config.js` & `src/lib/config.js`)

- **`shared/config.js`** is the canonical shared module imported directly by Node backend services and re-exported with UI helpers by `src/lib/config.js`.
- **Optional Environment Variables (`.env` / `.env.example`):** `PORT` (default `3000`), `CORS_ORIGIN`, `DISABLE_GEMINI_AI`, `MAX_CONCURRENT_GAMES`, `MAX_MEMORY_THRESHOLD_MB`, and `PLAYWRIGHT_PORT` (default `3001` for E2E isolation).

- **`MIN_PLAYERS`, `MAX_PLAYERS`**: Player count limits (3 to 14 players).
- **`POINTS_PER_ROUND`, `VICTORY_BONUS_PER_ROUND`, `CLEAN_SWEEP_BONUS_PER_ROUND`, `FLAT_ROYALTY_PER_ROUND`, `RAINBOW_BONUS_PER_ROUND`**: Configurable scaled scoring matrix per round.
- **`WORD_BANK_SIZES`**: Defines tiered minimum (`25 / 40 / 50` distinct words) and soft-target maximum (`50 / 65 / 80`) word bank sizes across the three rounds.
- **`SOUNDS_ON_HOST_ONLY`**: Boolean (`true` by default) controlling where timer tick sounds play (`true` = Host Display audio + mobile haptic vibration during the final 5 seconds).
- **`getBattleRevealDurationSeconds`**: Scales battle reveal timers by competitor count (`5s + 3s * competitors`, plus `+2s` in Slowpoke mode; Auto-Win `12s` normal / `14s` Slowpoke).
- **Timers:** All phase timings are defined for both normal and "Slowpoke" modes. Final Round (Round 3) battle timers give extra composing/reading room (`125s`/battle answering & `35s` voting in Normal; `165s`/battle answering & `55s` voting in Slowpoke).
- **`PLAYER_RECONNECTION_TIMEOUT`**: The grace period for players to rejoin (in milliseconds).
- **`AVATARS`**: The full list of 21 available emoji characters for avatars.
- **`AVATAR_MAP`**: A map linking emoji characters to their corresponding image file names (e.g., `'🐸': 'frog'`).

## 🧪 UI Component Dev Harness & Testing

### 🎨 Instant UI Dev Harness (`?debug=1`, Dev-Only)
Strictly enabled only during development (`import.meta.env.DEV`) and excluded from production builds (`npm run build`), allowing rapid front-end iteration with Vite HMR without needing a full multi-player game setup:
- **Direct Harness URL:** `http://localhost:3000/?debug=1`
- **Direct Screen Previews:**
  - `http://localhost:3000/?debug=player_battle_single` (Single-line word scramble battle)
  - `http://localhost:3000/?debug=player_battle_movie&finaleMode=product` (Round 3 2-part finale composer: `movie`, `product`, or `news`)
  - `http://localhost:3000/?debug=player_voting&finaleMode=news&final=1` (3-way brawl mobile voting in Round 3 finale mode)
  - `http://localhost:3000/?debug=host_voting&finaleMode=product&final=1` (Host TV 3-way brawl screen with live vote bars & finale mode framing)
  - `http://localhost:3000/?debug=host_reveal&finaleMode=news&final=1` (Host TV reveal with rainbow word attribution & finale mode framing)
  - `http://localhost:3000/?debug=host_get_ready&finaleMode=product` (Host TV Round 3 Get Ready splash)
  - `http://localhost:3000/?debug=host_podium` (Host TV winner podium & confetti)
  - `http://localhost:3000/?debug=avatar_gallery` (All 21 pixel avatars in multiple sizes)
- **Features:** Floating dev toolbar, **Round 3 Finale Mode switcher (`Normal | 🎬 Movie | 📦 Product | 📰 News`)**, device frame presets (Mobile 390px, Tablet 768px, TV 1920px), tile quantity slider (10–60 tiles), EN/UA language toggle, theme switcher, and instant confetti trigger.

---

## 🧪 Testing

The codebase includes comprehensive test suites spanning fast unit/logic tests with **Vitest** and full multi-client browser End-to-End (E2E) UI tests with **Playwright**.

### 1. Unit & Logic Tests (Vitest)
Fast backend tests verifying game algorithms, scheduling, validation schemas, and state sanitization:

- **Run all unit tests:**
  ```bash
  npm test
  ```
- **Run tests in watch mode:**
  ```bash
  npm run test:watch
  ```

#### Unit Test Coverage Areas:
1. **Helper Utilities (`test/helpers.test.js`):** In-place Fisher-Yates array shuffling, alphanumeric game ID generation, cryptographic token generation, and secure client-facing state sanitization (stripping secret player tokens).
2. **Schema Validation (`test/validation.test.js`):** Zod schema boundary tests for player registration, avatar selection, answer length constraints, voting, and theme selection.
3. **Battle Scheduling & Pairings (`test/battleSchedule.test.js`):** Group size distributions (2-player duos, 3-player trios, 4-player quads), cross-round pair non-repetition across 4 to 14 players, 11-player rotation matrix, and fairness guarantees across 3 to 14 players.
4. **Round Pre-fetching (`test/roundPrefetch.test.js`):** Asynchronous background data pre-fetching during active rounds to eliminate transition lag.
5. **Fallback Content (`test/fallbackContent.test.js`):** Bilingual fallback packs, theme non-repetition, and prompt structure verification.
6. **Game State Manager (`test/manager.test.js`):** Room lifecycle, game instance registration, retrieval, and deletion.
7. **Scoring Algorithms & Bonuses (`test/scoringBonuses.test.js`):** Vote-share pool distribution (`POINTS_PER_ROUND`), Flat Word Royalties with stopword filtering (including 3+ word 0-vote answers), Rainbow Bonus (3+ authors in 4P+, 2+ authors in 3P), Clean Sweeps (`totalVotes >= 2`), `Math.floor` tie victory bonus splitting, and 100% pool auto-win scoring.
8. **Disconnection & Reconnection Resiliency (`test/reconnection.test.js`):** Player token reconnection, partial answer recovery cache, host display socket reattachment, host reassignment timers upon host disconnect, and automatic game timer pausing when all players disconnect.
9. **Multi-Round Cumulative Scoring & Preservation (`test/cumulativeScoreTracking.test.js`):** Multi-round point accumulation, cross-round score persistence from Round 1 through Round 3, word royalty attribution to non-competing authors, and final podium sorted rankings without data loss.
10. **Multi-Competitor Brawls & 11-Player Hybrid Fairness Matrix (`test/multiCompetitorAnd11PlayerBattles.test.js`):** 3-way brawls (1 vs 1 vs 1) and 4-competitor matchups (Answer A vs B vs C vs D), multi-competitor clean sweeps, 2-way, 3-way, and 4-way victory bonus splits, and the 11-player hybrid matrix (4 quads + 2 trios) and 13-player hybrid matrix (5 quads + 2 trios) with strict 2-battle participation, opponent uniqueness, and round-by-round trio rotation.
11. **Word Bank Engine & Smart Balance Guard (`test/wordBankEngine.test.js`):** 4-tier slot-balanced word bank assembly, distinct word counting, no-trim guarantee above max, end-of-pipeline `bundleId` seen tracking, Tier 2 strict cross-player redistribution without same-player repeats, 0% self-authored words guarantee, and connector guard ensuring $\ge 4$ essential connectors in English and Ukrainian.
12. **Superlatives, FormatConfig & Question Re-Roll (`test/superlativesAndRoundMechanics.test.js`):** End-game accolades (Ammo Factory, Rainbow Alchemist, Clean Sweeper, Minimalist, Shakespeare) with multi-player tie support, data-driven `formatConfig` schema, and reserve question re-roll mechanics.
13. **Multi-Game Concurrency & Session Isolation (`test/multiGameIsolation.test.js`):** Simultaneous independent game rooms, collision-proof 4-character alphanumeric room ID generation, isolated phase transitions, and $O(1)$ socket lookup performance.
14. **Integrity & Concurrency Safeguards (`test/integrityFixes.test.js`):** Phase transition generation locks (`isTransitioning`), atomic question submission, single-round re-roll enforcement, language-filtered theme fallbacks, and partial battle draft recovery.
15. **Per-Client Privacy & Tile-ID Attribution (`test/privacyAndTileSubmission.test.js`):** Per-client state filtering (`getClientGameState` for host vs player), opaque `optionId` voting without leaking competitor `playerId`s, and tile-ID answer submission (`tileIds` / `partTileIds`) with exact duplicate-word authorship attribution.
16. **UX Quick Wins, Gemini Schemas & Shared Config (`test/uxAndStep4.test.js`):** Competitor-scaled battle reveal durations (`getBattleRevealDurationSeconds`), custom theme prompt sanitization (`sanitizeThemeForPrompt`), structured Gemini `responseSchema` declarations, and `"all-votes-in"` broadcast verification.
17. **Avatar & Name Management (`test/avatarAndNameManagement.test.js`):** Lobby avatar auto-assignment, collision prevention, and duplicate/trimmed display name validation.
18. **Gemini Prompt Integrity (`test/geminiPrompts.test.js`):** Prompt template variable loading, EN/UA language routing, and prompt constraints validation.
19. **Player Reactions (`test/playerReactions.test.js`):** Reaction socket validation, rate limiting, and host broadcast throttling.
20. **Time Boost & Lobby Enhancements (`test/timeBoostAndLobbyEnhancements.test.js`):** +30s Time Boost clamping rules, one-time usage per game, and lobby configuration toggles.
21. **UI Localization & Plurals (`test/uiTextAndPlurals.test.js`):** EN/UK dictionary completeness, Cyrillic typography checks, and Slavic singular/paucal/genitive pluralization rules.
22. **Background Music & Audio Engine (`test/musicAudio.test.js`):** Normalized 15-track Kevin MacLeod asset presence, server phase mapping, multi-stage zero-repeat track selection, voiceover ducking timers, mute/volume clamping, and legacy procedural synth frequency integrity.
23. **Audit Regression & Resilience (`test/auditPhase1Fixes.test.js`, `test/geminiServiceRuntime.test.js`):** Stale socket eviction, Play Again mode preservation & bounded history, paused-timer preservation, short AI batch top-ups, and emergency word-bank recovery.

---

### 2. Multi-Client End-to-End (E2E) UI Tests (Playwright)
End-to-End browser tests simulating real multiplayer game sessions with **1 Desktop Host Display + 3-4 Mobile Phone Controllers** running concurrently:

- **Run all E2E tests (headless):**
  ```bash
  npm run test:e2e
  ```
- **Run E2E tests with interactive visual UI:**
  ```bash
  npm run test:e2e:ui
  ```
- **Run E2E tests with visible browser windows:**
  ```bash
  npm run test:e2e:headed
  ```

#### E2E Test Coverage Areas:
1. **Lobby & Settings Synchronization (`e2e/lobby.spec.js`):**
   - Host display creation and 4-character alphanumeric Game ID extraction.
   - Concurrent 3-player mobile join flow (name entry, avatar selection).
   - Real-time player counter and avatar list synchronization across all devices.
   - Avatar collision prevention (taken avatars rejected and dynamically disabled).
   - Real-time theme selection and floating reaction emoji broadcasts.
2. **Full Multi-Player Game Flow (`e2e/gameFlow.spec.js`):**
   - Complete lifecycle from Lobby → Phase 1 Question Answering → Phase 2 Word Scramble Battle → Phase 3 Sequential Voting & Scoring.
   - Question textarea input, word count validation, and multi-question submission across all 3 players.
   - Dynamic clause bundle parsing and word bank tile generation.
   - Word bank tile clicking and scramble answer submission.
   - Real-time sequential voting across all matchups, host reveal, and scoreboard progression.
3. **11-Player Hybrid (4 Quads + 2 Trios) Game Flow (`e2e/elevenPlayerGameFlow.spec.js`):**
   - 11-player full game flow (1 Host + 11 Mobile devices: Alice, Bob, Charlie, Dave, Eve, Frank, Grace, Heidi, Ivan, Judy, Kevin).
   - 6 battles scheduled per round: exactly 4 Quads (4-way brawls) and 2 Trios (3-way brawls), validating 22 player slots (2 battles per player).
   - Multi-voter tallying across both quad and trio brawls with round-by-round trio rotation.
4. **14-Player Maximum Scale Game Flow (`e2e/fourteenPlayerGameFlow.spec.js`):**
   - Maximum lobby capacity testing (1 Host + 14 Mobile devices: Alice, Bob, Charlie, Dave, Eve, Frank, Grace, Heidi, Ivan, Judy, Kevin, Leo, Mia, Noah).
   - 7 battles scheduled per round: 7 Quads (4-way brawls), validating 28 player slots (2 battles per player).
   - Simultaneous question answering for 14 clients, word scramble answering, and multi-voter tallying with 10 voters per battle.
5. **Browser Reload & Reconnection Resiliency (`e2e/reconnection.spec.js`):**
   - Mid-game mobile player browser reload / refresh: verifies instant auto-reconnection via localStorage session tokens without losing the active question phase or answers.
   - Host Display browser reload / refresh: verifies instant auto-reconnection as Host Display, re-rendering active timers and all player lists without disrupting connected clients.
6. **Full 3-Round Lifecycle, Movie Dialogue Finale & Winner Podium (`e2e/finalRoundAndVoting.spec.js`):**
   - Full progression across all 3 rounds of the game.
   - Sequential battle voting across every matchup in each round.
   - Round 3 Finale format: Movie Genre & Premise, Movie Title builder, and Movie Tagline builder with workspace switching.
   - Final movie battle voting with Title + Tagline dialogue comparison.
   - Game Over screen, winner celebration podium, and "Play Again" button validation.
7. **Battle History & Canvas Recap Export (`e2e/battleHistory.spec.js`):** Verifies post-game personal battle recap drawer and pure Canvas PNG card generation (`battleRecapCanvas.js`).
8. **Live Reactions & Arcade Buttons (`e2e/playerReactions.spec.js`):** Verifies lobby avatar bursts and the 4 SVG Arcade reactions across voting/reveal/results screens.
9. **12-Player Game Flow (`e2e/twelvePlayersPlaythrough.spec.js`):** End-to-end 12-player session verifying 6 quad battles per round, voting, and scoreboards.
10. **Viewport Bounds & Multi-Screen Audits (`e2e/hostViewportBounds.spec.js`, `e2e/mobileViewportBounds.spec.js`, `e2e/multiViewportVerification.spec.js`):** Ensures zero horizontal overflow across TV (`1920x1080`), Laptop (`1366x768`, `1228x691`), iPad (`1024x768`, `768x1024`, `820x1180`), and Mobile (`390x844`) viewports.
11. **Screenshot & Visual Capture Suites (`e2e/captureHostScreenshots.spec.js`, `e2e/captureTabletHostScreenshots.spec.js`, `e2e/screenshotsPlaythrough.spec.js`):** Automated visual regression & DevHarness captures across TV, tablet, laptop, and mobile viewports.

---

## 🏷️ Version History & Checkpoints

- **`v1.5.0` (Latest Release - UI/UX Polish, Accolades & Smart Mechanics)**:
  - **Smart Word Bank Balance Guard (`wordBankEngine.js`):** Automatically injects guaranteed linguistic connectors (`and`, `but`, `because`, `with` / `і`, `але`, `бо`, `щоб`) into 1-on-1, 3-way, and 4-way word banks if harvested player chunks lack linkage words, preventing all-noun deadlock in large brawls.
  - **Instant Question Re-Roll System:** Pre-generates spare question pools during round generation, allowing players to swap out 1 question per round with $<10\text{ms}$ latency and instant local state reset.
  - **Smart "Undo" & Word Bank Shuffle:** Adds a dedicated action history stack to the mobile workspace for accurate word pops regardless of drag-and-drop movements, alongside an instant word bank shuffle button.
  - **In-Game Live Arcade Reactions:** Allows voters, competitors, and spectators to trigger the 4 SVG Arcade reactions (`HYPE`, `LOL`, `POOP`, `KING`) on the Host TV screen while waiting (and avatar bursts in the lobby and question/battle waiting rooms).
  - **Anonymous Live Voter Progress Gauge:** Host display renders an active anonymous voter progress bar (`🗳️ X/Y Voters`) during voting without compromising secret voting.
  - **Post-Game Awards Ceremony (Superlatives & Accolades):** Algorithmic awards for **The Ammo Factory**, **The Rainbow Alchemist**, **The Clean Sweeper**, **The Minimalist**, and **The Shakespeare** displayed on both TV podium and mobile controller results.
  - **Data-Driven Battle Format Architecture (`formatConfig`):** Encapsulates single-line, multi-line, and future role-based round types into a unified schema across backend and frontend.
- **`v1.4.0` (Performance & Optimization)**:
  - **Dynamic Code-Splitting & Native Canvas Export:** Native HTML5 Canvas rendering (`src/lib/battleRecapCanvas.js`) paired with split vendor bundles (`socket.io-client`, `sortablejs`, `canvas-confetti`, `qrcode-generator`), keeping initial client bundle footprints fast and self-contained.
  - **Instant Word Bank Engine (`wordBankEngine.js`):** Sub-millisecond in-process word bank synthesis (<2ms) with resilient worker thread fallback, eliminating round transition stutter.
  - **Debounced Phase 1 Typing Synchronization:** 200ms debounce on draft syncing cuts network packet volume by 90% during simultaneous 14-player typing while keeping local input 100% responsive, paired with immediate syncing in the final 2 seconds, component-unmount draft flushing, and a 500ms server grace window during `preparing_battles` so last-millisecond keystrokes are preserved.
  - **Lightweight Timer Tick Broadcasting (`timer-tick`):** Avoids serializing massive cumulative game state objects on 1-second interval ticks.
  - **CSS Layout Containment:** Applied `contain: layout style;` to active panels and word bank containers to prevent browser reflows during tile manipulation.
- **`v1.3.0`**:
  - **Situational Battle Prompts & Ukrainian Grammar Safeguards (`prompts/en/` & `prompts/ua/`):** Streamlined prompt engine designed specifically for casual party play and limited word banks (30–50 words). Uses fast reaction micro-scenarios in Phase 1, open colon-terminated situational prompts (slogans, rules, warnings, reviews, bad excuses) in Phase 2, strictly bans case-governing prepositions in Ukrainian, and enriches fallback words with essential connectors.
- **`v1.2.0`**:
  - **14-Player Scale, 3-Way & 4-Way Brawls:** Expanded lobby capacity to 14 players. For 10+ player lobbies, battles automatically partition into high-energy 4-player quads (**"🔥 4-Way Brawl"**) and 3-player trios (**"💥 3-Way Brawl"**), reducing total voting rounds to just 5-7 battles.
  - **Balanced Hybrid Pairing Matrix:** 11 and 13-player matches partition into quads and trios with round-by-round rotation, guaranteeing 2 battles per player with unique opponents and zero duos.
  - **TV Display & Controller Presentation Badging:** Battles are dynamically badged as **"⚡ 1-on-1 Showdown"**, **"💥 3-Way Brawl"**, or **"🔥 4-Way Brawl"** with responsive 2, 3, and 4-card layouts.
- **`v1.1.0`**:
  - **Interactive Prompt Tiles:** Battle prompts, movie genres, and scenario premises are broken into interactive clickable tiles, allowing instant integration into answers without cluttering the bottom bank.
  - **Multi-Use Word Engine:** Words from both the prompt and word bank can be selected multiple times to craft repeated words and rhythm.
  - **Clear Workspace Actions:** Added quick one-tap clear buttons to reset active answer lines.
  - **Token Authorship & Word Royalties:** Word chunks preserve author metadata, distributing flat royalties to word creators when their words win votes in other players' answers.
  - **Scaled 3-Round Scoring Matrix:** Implemented per-vote point scaling, victory bonuses, clean sweep bonuses, and rainbow variety bonuses.
  - **Structured Scenario Prompting:** 3 distinct comedic archetypes in `themes.txt`, rich 5-10 word descriptive question harvesting, and punchy 1-2 sentence movie showdown premises.
- **`v1.0.0` (Baseline Tag: `v1.0.0`)**:
  - Stable 3-round word scramble party game with Gemini topic & question generation, fallback content pack, mobile player controls, and winner-take-all battle scoring.
  - Checkpoint created to allow instant rollback via `git checkout v1.0.0` at any time.
