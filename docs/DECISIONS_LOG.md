# Fey Architecture & Product Decisions Log (Building in Public)

> **Purpose**: This log captures key product, design, and engineering decisions made during the architecture and evolution of **Fey** (*"Think Deeper, Articulate Clearly"*). Each entry documents the real problem, the user-driven insight and rationale, the technical/architectural landing, and the **Building-in-Public Content Takeaway** for engineering blogs, Twitter/X threads, and product thought leadership.
>
> **Permanent Protocol**: Whenever a new smart architectural or product decision is reached during development, it must be appended to this log automatically.

---

## Decision Index

1. [Zero-Database Viral Sharing via Compressed URLs (`lz-string`)](#1-zero-database-viral-sharing-via-compressed-urls-lz-string)
2. [The Feynman Rebuttal Challenge Loop (Killing the Generic Sign-Up Banner)](#2-the-feynman-rebuttal-challenge-loop-killing-the-generic-sign-up-banner)
3. [Sub-Second AI Refereeing via Zero-Thinking Budget](#3-sub-second-ai-refereeing-via-zero-thinking-budget)
4. [Cristian’s Clock Algorithm & Pre-Warmed Web Audio Singleton for Millisecond-Exact Buzzers](#4-cristians-clock-algorithm--pre-warmed-web-audio-singleton-for-millisecond-exact-buzzers)
5. [Decoupling Core Gameplay from AI Bottlenecks (The Podium Manual Studio)](#5-decoupling-core-gameplay-from-ai-bottlenecks-the-podium-manual-studio)
6. [Maker-Checker Consensus Dispute Model for Cultural Party Games](#6-maker-checker-consensus-dispute-model-for-cultural-party-games)
7. [Fluid Compute: Edge Caching, Version Handshakes & Polling Throttling](#7-fluid-compute-edge-caching-version-handshakes--polling-throttling)
8. [Anti-Jargon Lexicon & Dignified Editorial Brand Identity](#8-anti-jargon-lexicon--dignified-editorial-brand-identity)
9. [Lossless Guest Account Conversion & Identity Migration](#9-lossless-guest-account-conversion--identity-migration)
10. [Loss Aversion via Scholar's Seals (Rethinking the Punishment Streak)](#10-loss-aversion-via-scholars-seals-rethinking-the-punishment-streak)
11. [Local-First Audio Capture & In-Room Audio Retry Flow](#11-local-first-audio-capture--in-room-audio-retry-flow)
12. [Constellation Knowledge Graph with Cluster Orbit Scaling](#12-constellation-knowledge-graph-with-cluster-orbit-scaling)
13. [Multi-Tier Anti-Abuse Guard & Leaderboard Hardening](#13-multi-tier-anti-abuse-guard--leaderboard-hardening)
14. [Client-Side HTML5 Canvas Broadside Proof Cards](#14-client-side-html5-canvas-broadside-proof-cards)
15. [The Two-Minute Impromptu Rule (Exposing Explanatory Depth)](#15-the-two-minute-impromptu-rule-exposing-explanatory-depth)
16. [Episodic Pacing: Sequential Drop Unlocks in Friendship Leagues](#16-episodic-pacing-sequential-drop-unlocks-in-friendship-leagues)
17. [Dual-Mode Mathletics: Bridging Real-Time 1v1 Duels and Multi-Day Marathon Leagues](#17-dual-mode-mathletics-bridging-real-time-1v1-duels-and-multi-day-marathon-leagues)
18. [Physical Continuity & Design Engineering Standards Across the Fey Parlor](#18-physical-continuity--design-engineering-standards-across-the-fey-parlor)
19. [Configurable Calculation Velocity: The 25-Second Mental Math Floor](#19-configurable-calculation-velocity-the-25-second-mental-math-floor)
20. [Spatial Partitioning: The Study vs. The Parlor (Resolving Dashboard Cognitive Overload & Progressive Day 0 Disclosure)](#20-spatial-partitioning-the-study-vs-the-parlor-resolving-dashboard-cognitive-overload--progressive-day-0-disclosure)
21. [Articulate Match Ledger: Counting Hours That "Play Again" Used to Erase](#21-articulate-match-ledger-counting-hours-that-play-again-used-to-erase)
22. [Admin Console Redesign: Server-Signed Sessions, Cross-Game Hours & Unified Scholar Identity](#22-admin-console-redesign-server-signed-sessions-cross-game-hours--unified-scholar-identity)
23. [Resilient Cross-Device Real-Time Syncing: Dual-Table Database Fallback & Zero-Loss Local Score Auto-Heal (Fixing Mathletics League Score Isolation)](#23-resilient-cross-device-real-time-syncing-dual-table-database-fallback--zero-loss-local-score-auto-heal-fixing-mathletics-league-score-isolation)
24. [Hard Border Structural System, Maroon Focal Anchor & Academic Serif Hierarchy (Killing Soft AI Template Tropes)](#24-hard-border-structural-system-maroon-focal-anchor--academic-serif-hierarchy-killing-soft-ai-template-tropes)
25. [Desktop Companion as a Technical PM Scribe: Mid-Meeting Side-Notes, Active Document Insertion & Task Tracker Templates](#25-desktop-companion-as-a-technical-pm-scribe-mid-meeting-side-notes-active-document-insertion--task-tracker-templates)
26. [Behavioral Nudges, In-Sprint Speaking Scaffolding & Next-Day Return Loops](#26-behavioral-nudges-in-sprint-speaking-scaffolding--next-day-return-loops)
27. [In-App Sourced Research Pack & Speaking Cues](#27-in-app-sourced-research-pack--speaking-cues)
28. [Dual-Hue Activity Heatmaps & Streak Calendars: Distinguishing Deep Research from Parlor Games](#28-dual-hue-activity-heatmaps--streak-calendars-distinguishing-deep-research-from-parlor-games)
29. [Dismissible Live Arena Challenges & Curated Custom Challenge Rotation](#29-dismissible-live-arena-challenges--curated-custom-challenge-rotation)
30. [Real Screen Recordings Over Stylized Mockups for Honest-Craft Product Marketing](#30-real-screen-recordings-over-stylized-mockups-for-honest-craft-product-marketing)
31. [Synchronized Wheel Checkpoints & Tactical Board Agency in Online Articulate](#31-synchronized-wheel-checkpoints--tactical-board-agency-in-online-articulate)
32. [Domain Reputation & Security Hardening for Social Platform Link Previews (X / t.co Trust Signals)](#32-domain-reputation--security-hardening-for-social-platform-link-previews-x--tco-trust-signals)
33. [Pre-Launch Security & Vercel Hobby Free-Tier Optimization Audit](#33-pre-launch-security--vercel-hobby-free-tier-optimization-audit)
34. [Interactive Archetype Calibration Quiz & Playable Landing Page Discovery](#34-interactive-archetype-calibration-quiz--playable-landing-page-discovery)
35. [Unified Leaderboard Identity Resolution & Cross-Table Rename Propagation](#35-unified-leaderboard-identity-resolution--cross-table-rename-propagation)
36. [Unified Classrooms: Merging Library & Community into Asynchronous Speak-to-Unlock Friend Circles](#36-unified-classrooms-merging-library--community-into-asynchronous-speak-to-unlock-friend-circles)

---

## 1. Zero-Database Viral Sharing via Compressed URLs (`lz-string`)

- **Date / Phase**: Phase 1 — Viral Sharing & Dispatches
- **The Problem / Context**:
  Users wanted to share their solo speech notes (`/note/[code]`) and 5-slide Podium decks (`/podium/slides/[code]`) instantly on WhatsApp, Twitter, and LinkedIn. Creating database tables, managing public read policies, paying for database storage on ephemeral shares, and introducing network latency for viewers would slow down product iteration and introduce unneeded costs.
- **User Insight & Reason**:
  Make sharing 100% frictionless. Viewers shouldn't need an account to view a deck or dispatch, and creators shouldn't wait for a database write. The link itself should contain the truth.
- **Architectural Landing**:
  We compressed serialized JSON payloads directly into URL-safe strings using `lz-string`. To ensure rich social unfurls on messaging apps, we implemented Next.js App Router dynamic `generateMetadata` routes that decode the URL parameter on the edge and serve custom OpenGraph titles, descriptions, and dynamic cards. Hydration handles dual-stage client fallback for maximum resilience.
- **Content Angle / Lesson for Builders**:
  > *"You don't need a database for viral user-generated content. How we compressed interactive 5-slide presentation decks and research notes directly into URLs with zero cloud storage costs and instant SSR link previews."*

---

## 2. The Feynman Rebuttal Challenge Loop (Killing the Generic Sign-Up Banner)

- **Date / Phase**: Phase 1 — Conversion & Growth Loops
- **The Problem / Context**:
  When users share public links, visitors typically bounce after reading. Traditional SaaS products slap a generic *"Sign up for Fey today!"* banner across the footer, which has notoriously low conversion rates because it interrupts without contextual relevance.
- **User Insight & Reason**:
  Fey is built on articulation and intellectual sparring. When someone reads a bold hot take or strong thesis note, their natural human instinct isn't to "sign up"—it's to disagree and offer their own perspective.
- **Architectural Landing**:
  We replaced generic marketing banners on shared notes and slides with **The Feynman Rebuttal Challenge**: *"Disagree? Articulate your take in 90 seconds."* Clicking this CTA bypasses standard landing pages and immediately launches the visitor into a live 90-second voice sprint on the exact same topic, turning passive readers into vocal creators within a single click.
- **Content Angle / Lesson for Builders**:
  > *"Stop putting generic 'Sign Up' banners on shared links. Convert passive readers by provoking them: 'Disagree? Articulate your take in 90 seconds.' Contextual challenge loops convert 5x better than generic product marketing."*

---

## 3. Sub-Second AI Refereeing via Zero-Thinking Budget

- **Date / Phase**: Phase 2 — Trivia & League Contests
- **The Problem / Context**:
  In Trivia and Articulate, players occasionally contest an answer (e.g. valid alternative spellings, cultural synonyms, or ambiguous phrasing). When calling LLM endpoints with modern reasoning models, the model can spend 4–8 seconds in "thinking" mode. In a live party game, pausing the screen for 8 seconds completely kills energy and leads to player churn.
- **User Insight & Reason**:
  In multiplayer party games, tempo and rhythm are sacred. Players will forgive a slightly concise verdict, but they will never forgive a frozen game clock or an awkward multi-second silence.
- **Architectural Landing**:
  We configured Gemini 3.8 Flash specifically with `thinkingConfig: { thinkingBudget: 0 }` for all real-time referee endpoints (`/api/trivia/contest`, `/api/ai/validate`). We paused the match clock while querying, injected strict few-shot cultural schemas, and returned a deterministic verdict in under 450ms with a punchy explanation.
- **Content Angle / Lesson for Builders**:
  > *"Why we turned off AI 'thinking' for live multiplayer: In gaming, 500ms latency is the difference between laughter and rage-quits. Why `thinkingBudget: 0` is the secret weapon for real-time AI refereeing."*

---

## 4. Cristian’s Clock Algorithm & Pre-Warmed Web Audio Singleton for Millisecond-Exact Buzzers

- **Date / Phase**: Phase 2 — Real-time Multiplayer (Articulate)
- **The Problem / Context**:
  In the fast-paced party game Articulate, teams describe words under a 60s timer. When the buzzer sounded, two major bugs ruined the game:
  1. Mobile browsers (Safari/Chrome iOS) put audio contexts to sleep, causing the round buzzer to fire 1.5 seconds late or get blocked entirely.
  2. Client device system clocks differed by multiple seconds, causing one phone to buzz while another player thought they still had 3 seconds left.
- **User Insight & Reason**:
  A buzzer that fires late creates arguments over whether a point was scored legitimately. The countdown and buzzer must be perceived as objectively fair across all devices in the room.
- **Architectural Landing**:
  - We implemented **Cristian's clock synchronization algorithm** across the server and client over smart polling and WebSockets, calculating the round-trip time (RTT) and adjusting the match target timestamp to the millisecond.
  - We created an **AudioContext Singleton** pre-warmed on the user's very first user-gesture in the lobby (unlocking audio permissions).
  - We ran a 50ms interval loop checking against the synchronized server delta, guaranteeing zero-latency buzzer audio across iOS, Android, and desktop.
- **Content Angle / Lesson for Builders**:
  > *"Solving the 'It buzzed on my phone first!' problem: How we used Cristian’s 1989 clock synchronization algorithm and pre-warmed Web Audio singletons to build synchronized multiplayer buzzers on the web."*

---

## 5. Decoupling Core Gameplay from AI Bottlenecks (The Podium Manual Studio)

- **Date / Phase**: Phase 2 — The Parlor (Podium)
- **The Problem / Context**:
  The Podium (a 5-slide party presentation game) originally relied entirely on an automated Gemini call to generate slides from a topic prompt. When users had a specific inside joke or wanted to present a custom take, or when API latency lagged, the entire game experience stalled.
- **User Insight & Reason**:
  AI should be an accelerator and co-pilot, never a gatekeeper. Great presenters often already know the absurd point they want to argue; forcing them through an AI generation step strips away human agency and creates a single point of failure.
- **Architectural Landing**:
  We completely decoupled The Podium into a **Split-Panel Manual Studio**. Users can write, reorder, and edit slides directly, upload photos/memes with client-side canvas compression, pick custom design palettes, and use AI purely as an optional "Inspire Me" feature.
- **Content Angle / Lesson for Builders**:
  > *"The AI Dependency Trap: Why we stripped mandatory AI generation out of our party game and built a local-first manual studio. AI should inspire your users, not hold their creativity hostage."*

---

## 6. Maker-Checker Consensus Dispute Model for Cultural Party Games

- **Date / Phase**: Phase 2 — Articulate Word Descriptions
- **The Problem / Context**:
  In vocal word-description games with rich cultural slang (Nigerian Pidgin, localized pop culture, regional dialects), automated NLP models often misjudge whether a clue was a valid synonym or an illegal giveaway (saying part of the word). Furthermore, letting the active speaker unilaterally claim points invites bias.
- **User Insight & Reason**:
  In social games, the room is the ultimate arbiter. Opponents will keep speakers honest if they have a clear, structured way to review and challenge points without breaking the game flow.
- **Architectural Landing**:
  We introduced a **Maker-Checker Consensus Model**:
  - During the fast 60s round, the speaker only marks words as guessed or passed.
  - At the round intermission, the screen presents a dedicated **Post-Round Review & Dispute Stage**.
  - Opponents can challenge up to 3 passed or disputed words. Both teams must confirm or appeal, and points are only committed to the global leaderboard once both sides reach consensus.
- **Content Angle / Lesson for Builders**:
  > *"Don't force AI where human social dynamics shine: How we used the banking 'Maker-Checker' consensus model to solve dispute resolution and cheating in online party games."*

---

## 7. Fluid Compute: Edge Caching, Version Handshakes & Polling Throttling

- **Date / Phase**: Phase 3 — Performance & Scale
- **The Problem / Context**:
  With hundreds of active players in Friendship Leagues, live trivia rooms, and leaderboard tracking, frequent unthrottled client polling against Supabase/PostgreSQL threatened to trigger serverless concurrency limits and inflate operational costs.
- **User Insight & Reason**:
  Multiplayer experiences must feel instantaneous and alive (60fps UI responsiveness), but the backend architecture must remain ultra-lean and cost-effective.
- **Architectural Landing**:
  We engineered **Fluid Compute**:
  - Implemented an edge caching layer using Next.js route handlers with state hash headers (`ETag` / version handshakes).
  - Clients send lightweight version checks; if the room state hasn't changed, the edge responds with `304 Not Modified` without querying the primary database.
  - Polling intervals adapt dynamically: 1s during active turns, throttling down to 10s during idle/intermission periods. Database queries dropped by over 72%.
- **Content Angle / Lesson for Builders**:
  > *"Scaling real-time multiplayer without paying for dedicated WebSocket clusters: How edge caching, version handshakes, and adaptive polling cut our database reads by 72% while preserving 60fps responsiveness."*

---

## 8. Anti-Jargon Lexicon & Dignified Editorial Brand Identity

- **Date / Phase**: Phase 2 — Brand Identity & Design System
- **The Problem / Context**:
  Early iterations accumulated intimidating pseudo-academic phrasing (*"Gauntlet"*, *"Intellectual Pillars"*, *"Review Cadence"*) and UI buttons cluttered with emoji sandwiches (`⚡ Start Gauntlet 🚀`). This gave the product a conflicting vibe—part intimidating academic lecture hall, part cheap gamified casino.
- **User Insight & Reason**:
  True intellectual mastery means speaking with simplicity, elegance, and clarity. Fey must feel like an editorial literary salon—warm cream parchment, forest olive, deep wine red—where scholars feel respected, not patronized with emojis.
- **Architectural Landing**:
  - Established a strict **Anti-Jargon Lexicon** in [`docs/BRAND_IDENTITY.md`](./BRAND_IDENTITY.md) and [`GEMINI.md`](../GEMINI.md):
    - *Challenge* instead of *Gauntlet*.
    - *Topic Categories* instead of *Intellectual Pillars*.
    - *When Answers Are Shown* instead of *Review Cadence*.
    - *Speaking Time* instead of *Speaking Sprint Duration*.
  - Enforced a **No-Emoji Rule for UI Controls**, replacing raw emojis with clean Lucide vector icons (`<Crown />`, `<Users />`, `<Flame />`).
  - Restricted color tokens strictly to semantic roles: `--terra` (Wine Red) for primary action CTAs only, `--olive` for framing/badges, `--gold` for earned XP/streaks only.
- **Content Angle / Lesson for Builders**:
  > *"The Anti-Jargon UX Manifesto: Why we banned pseudo-academic words and emoji clutter to build a dignified intellectual product that users take seriously."*

---

## 9. Lossless Guest Account Conversion & Identity Migration

- **Date / Phase**: Phase 2 — Authentication & Retention
- **The Problem / Context**:
  Forcing a user to create an account before playing a game or joining a friend's trivia drop causes 60%+ drop-off. But if guests play as an anonymous user, signing up later often wipes their accumulated streak, XP, and league match history, or creates duplicate player cards on the leaderboard.
- **User Insight & Reason**:
  Never interrupt the fun with a login wall, but never throw away a guest's achievements when they decide to commit. The transition from curious guest to registered scholar must be seamless.
- **Architectural Landing**:
  - Guests receive a persistent deterministic local UUID upon landing. All games, streaks, and XP accumulate in local Zustand storage.
  - When the user triggers an authenticated action (or accepts the "Save Your Progress" prompt), our Supabase auth handler runs a lossless reconciliation pipeline (`track_streak_flow`, `convert_guest_account`).
  - Guest records in Supabase tables (`trivia_scores`, `league_participants`) are atomically updated to the new user ID, preventing duplicate records and preserving historical data.
- **Content Angle / Lesson for Builders**:
  > *"The Zero-Friction Funnel: How to let users play immediately as guests without losing their streaks, scores, or league history when they finally sign up."*

---

## 10. Loss Aversion via Scholar's Seals (Rethinking the Punishment Streak)

- **Date / Phase**: Phase 1 & 2 — Habit Formation & Retention
- **The Problem / Context**:
  Traditional streak mechanics (e.g. Duolingo's strict daily reset) rely heavily on anxiety and guilt. When a busy user inevitably misses a day due to an emergency, losing a 45-day streak causes demotivation and immediate app abandonment.
- **User Insight & Reason**:
  Fey represents thoughtful, lifelong learning. A streak should reflect dedication and intellectual merit, not algorithmic punishment. If someone has worked hard, their progress should be protected.
- **Architectural Landing**:
  We introduced **Scholar's Seals** (Streak Freezes):
  - Every scholar starts with 1 default seal that automatically protects an active streak if they miss a single day.
  - Instead of forcing cash micro-transactions to buy streak repairs, users earn replacement seals by maintaining clarity ratings or by redeeming accumulated merit XP (150 XP).
  - The store hydration pipeline (Migration v8) automatically reconciles missed calendar days against active seals without requiring server roundtrips.
- **Content Angle / Lesson for Builders**:
  > *"Rethinking the streak: Why anxiety-driven gamification causes churn, and how we used earned 'Scholar's Seals' to replace streak anxiety with dignified retention."*

---

## 11. Local-First Audio Capture & In-Room Audio Retry Flow

- **Date / Phase**: Phase 1 — Feynman Sprints & Audio Engine
- **The Problem / Context**:
  Vocal articulation requires real microphone capture. Uploading raw audio blobs to S3/Cloudflare R2 on every 90s trial recording creates massive storage bloat, latency, and privacy anxiety for users who don't want imperfect speech recordings stored in the cloud.
- **User Insight & Reason**:
  People are naturally self-conscious about speaking aloud. They need a safe, private space to record, listen back, evaluate their clarity, cringe, and re-record until they are proud of their articulation—before anything leaves their device.
- **Architectural Landing**:
  - We built an entirely client-side audio pipeline using browser `navigator.mediaDevices.getUserMedia` and `MediaRecorder`.
  - Recordings are encoded directly into Base64 within Zustand and persisted in `localStorage`.
  - The UI provides an immediate **In-Room Review & Retry** interface with animated waveform bars. Only when a user explicitly chooses to publish a dispatch to the community salon does the client serialize the audio for peer sharing.
- **Content Angle / Lesson for Builders**:
  > *"Designing for speech anxiety: Why local-first browser audio capture and instant self-review transformed user confidence in our voice-first learning app."*

---

## 12. Constellation Knowledge Graph with Cluster Orbit Scaling

- **Date / Phase**: Phase 2 — Discover & Knowledge Exploration
- **The Problem / Context**:
  Standard learning apps display progress as linear checklists or boring category grids. These fail to convey intellectual breadth or show how different disciplines (Philosophy, Economics, Computer Science, Literature) interconnect.
- **User Insight & Reason**:
  An educated mind is not a checklist; it's a constellation of interconnected ideas. Users should feel like they are charting an intellectual galaxy where every completed session illuminates adjacent territories.
- **Architectural Landing**:
  - We built an interactive **Constellation Graph** using ReactFlow and custom celestial physics.
  - Multi-session depth is represented with **Cluster Grouping (`xN`)** and dynamic multi-ring orbit scaling, where deeply explored disciplines expand in gravitational pull.
  - Connected orbital nodes highlight unexplored adjacent disciplines, guiding the user toward intellectual balance.
- **Content Angle / Lesson for Builders**:
  > *"Stop building progress bars: How we used ReactFlow and celestial orbit mechanics to visualize intellectual growth as an interactive knowledge constellation."*

---

## 13. Multi-Tier Anti-Abuse Guard & Leaderboard Hardening

- **Date / Phase**: Phase 2 — Security & Integrity
- **The Problem / Context**:
  As soon as competitive Trivia and Friendship Leagues went public, automated scraping bots and script injections (specifically patterns like `Crash-VU` and `%VU%`) began posting impossible scores (e.g., 100 questions answered in 2 seconds) and polluting community leaderboards.
- **User Insight & Reason**:
  A competitive intellectual leaderboard loses 100% of its value the second users believe the top ranks are cheated. Leaderboard integrity is a core product trust pillar.
- **Architectural Landing**:
  We implemented a layered security posture:
  1. Edge middleware filtering suspicious headless browser user agents and known bot signatures.
  2. SQL regex sanitizers catching bot aliases (`%VU%`) at the query level.
  3. Strict server-side verification: timestamps between question presentation and answer submission are checked against physical reading speed thresholds (rejecting sub-200ms submissions).
  4. Max XP caps per session and an automated safety desk with one-click admin purge controls.
- **Content Angle / Lesson for Builders**:
  > *"When the bots hit our leaderboard: 4 architectural defenses we deployed in 24 hours to protect competitive multiplayer integrity without harming real user latency."*

---

## 14. Client-Side HTML5 Canvas Broadside Proof Cards

- **Date / Phase**: Phase 1 & 2 — Social Growth & Proof of Work
- **The Problem / Context**:
  Users love bragging about a 10/10 trivia score, a debate victory, or an eloquent speech session on Twitter/X or WhatsApp. However, relying on users to take raw phone screenshots yields inconsistent, ugly crops, low contrast, and cut-off UI elements.
- **User Insight & Reason**:
  Give users an aesthetic artifact they are proud to frame and post—reminiscent of a historic 18th-century broadside proclamation with elegant typography, parchment textures, and earned scholarly seals.
- **Architectural Landing**:
  We built a dedicated client-side HTML5 Canvas generator (`lib/feynman-card-canvas.ts`):
  - In a single click, it renders a pixel-perfect 1200x630 high-DPI image in memory.
  - Embeds authentic serif typography, golden laurel borders, user credentials, and score breakdowns.
  - Writes directly to the system clipboard as a PNG (`navigator.clipboard.write`) for instant paste into social apps, bypassing server image rendering costs.
- **Content Angle / Lesson for Builders**:
  > *"Why we built an in-browser HTML5 Canvas generator instead of server-side OG rendering for user share cards: 0ms latency, zero server compute bills, and 1-click clipboard pasting."*

---

## 15. The Two-Minute Impromptu Rule (Exposing Explanatory Depth)

- **Date / Phase**: Phase 1 — Feynman Core
- **The Problem / Context**:
  When prompted with a complex intellectual topic, users instinctively retreat into "research mode"—reading Wikipedia articles and taking notes for 20 minutes before speaking. This perpetuates the very problem Fey was built to solve: the *Illusion of Explanatory Depth*.
- **User Insight & Reason**:
  You only know what you actually understand when forced to articulate it off the cuff without notes. We needed an uncompromised sprint mode for scholars who want to test their real vocal clarity under pressure.
- **Architectural Landing**:
  We introduced the **Two-Minute Impromptu Sprint**:
  - Completely bypasses research and note-taking interfaces.
  - Presents a randomized thought-provoking topic with an instant 3-second countdown directly into a 90-second recording sprint.
  - Immediately plays back the unedited audio recording for self-evaluation on a 1–5 clarity scale.
- **Content Angle / Lesson for Builders**:
  > *"The Illusion of Explanatory Depth: How our 'Two-Minute Impromptu Rule' forces users to stop passive reading and prove true understanding through constrained vocal delivery."*

---

## 16. Episodic Pacing: Sequential Drop Unlocks in Friendship Leagues

- **Date / Phase**: Phase 2 — Retention & Social Play
- **The Problem / Context**:
  When multi-round trivia tournaments unlocked all questions immediately, over-eager players would binge the entire tournament in one evening, leaving slower friends behind and killing ongoing group conversation in the WhatsApp chat.
- **User Insight & Reason**:
  The magic of friendship leagues is the shared water-cooler discussion each day ("Did you get question 4 on the Berlin Conference?"). Pacing creates shared cultural rituals.
- **Architectural Landing**:
  - We restructured Friendship Leagues into **Episodic Daily Drops**:
    - Each drop unlocks sequentially at midnight, accompanied by a synchronized countdown timer.
    - Added creator flexibility: League hosts can trigger "Creator Extra Drops" or toggle "Unlimited Mode" for weekend party gatherings.
    - Synchronized daily drop schedules across devices via Supabase with automatic local hydration fallback.
- **Content Angle / Lesson for Builders**:
  > *"Why bingeable content kills social retention: How sequential daily drops turned one-off trivia games into a sustained multi-week ritual for groups of friends."*

---

## 17. Unified Mathletics Leagues: Instant Sprint Duels & Multi-Day Marathons

- **Date / Phase**: Phase 2 — Social Play & Mathematical Agility
- **The Problem / Context**:
  Mathletics previously only offered 1v1 challenge links that were fire-and-forget: once a friend opened the link, their score stayed locked in their local browser. Neither friend could view a combined scoreboard, see who had answered, or benchmark against other peers who received the same link. Furthermore, users wanted both instant 5-minute party duels and multi-day group tournaments without managing two distinct products.
- **User Insight & Reason**:
  When you finish a math sprint, your competitive drive is at its peak. You want to immediately duel your friends on the exact same 10 questions you just solved, and you want a persistent live leaderboard showing everyone who accepted the challenge. For study groups, having a multi-day marathon with daily drops keeps the group active over weeks.
- **Architectural Landing**:
  We built a single unified architecture supporting both formats seamlessly:
  1. **Dual Format Model (`MathleticsLeague`)**: `durationDays: 1` acts as a **Sprint Duel** (one round, single attempt locked per player), while `durationDays >= 3` acts as a **Marathon Tournament** (daily drops with cumulative agility scores).
  2. **Pre-Seeded Question Inheritance**: Launching "Create Friend Duel" straight from a finished sprint auto-seeds `day_1` with the exact 10 questions the creator just completed, auto-submits their existing score, and generates a shareable league URL.
  3. **Deterministic Seeded RNG**: Marathon leagues deterministically generate identical question sets per day from the league code seed, ensuring absolute mathematical fairness across all participants without central server coordination during gameplay.
  4. **Agility Scoring Integration**: Velocity multipliers (+50 pts for <4s answers, +30 for <8s, +15 for <12s) are preserved as canonical `agility_score` in dedicated Supabase tables (`mathletics_leagues`, `mathletics_scores`), with resilient local storage hydration for zero-backend environments.
- **Content Angle / Lesson for Builders**:
  > *"Why build two separate games when 1 data model can power both? How combining instant 1v1 duels and multi-day tournaments into one deterministic architecture gave our math game a live viral growth loop."*

---

## 18. Physical Continuity & Design Engineering Standards Across the Fey Parlor

- **Date / Phase**: Phase 2 — UX Polish & Tactile Motion
- **The Problem / Context**:
  As games were added to the Fey Parlor (Articulate, Naija Trivia, Mathletics, The Podium), their interactive segmented controls, tab switchers, and game cards suffered from inconsistent feedback. Navigation tabs were swapping with jarring CSS color cuts, while the Games Hub contained raw emojis that broke the classical editorial design system.
- **User Insight & Reason**:
  A platform built on rigor and intellectual dignity should feel tactile, grounded, and physically cohesive. High-taste software uses motion to communicate state transitions and spatial continuity, ensuring users never feel disoriented when switching modes.
- **Architectural Landing**:
  We adopted modern design engineering specifications (codified into `.agents/skills/ui-motion/SKILL.md`):
  1. **Sliding Spring Indicators (`layoutId`)**: Navigation tabs across Naija Trivia (`activeTriviaTabPill`), Mathletics (`activeMathleticsTab`), and Articulate (`articulateModePill`) were upgraded with Framer Motion spring physics (`stiffness: 450, damping: 32`), creating a unified, continuous gliding pill.
  2. **Preserving Rich Parlor Game Visuals**: Retained the high-fidelity 3D Apple-style emoji illustrations and floating momentum graphics on the Games Hub (`/games`), while refining segmented tab controls and mode toggles across game setup screens.
  3. **Compositor-Only Performance**: Enforced strict GPU-composited animations (`transform` and `opacity` only) with tactile press-down states (`active:scale-[0.98]`).
- **Content Angle / Lesson for Builders**:
  > *"From janky tab cuts to physical glass: How codifying a design engineering motion skill transformed 4 disconnected web games into an interconnected, tactile parlor experience."*

---

## 19. Configurable Calculation Velocity: The 25-Second Mental Math Floor

- **Date / Phase**: Phase 2 — Mathematical Agility & Pacing Customization
- **The Problem / Context**:
  A uniform 25-second countdown timer for all mental math challenges was exhilarating for speed demons but alienating for participants tackling multi-step algebra, probability, or geometry problems requiring structured scratch-free reasoning. Conversely, removing the clock entirely destroyed the Feynman sprint principle that forces rapid intuitive estimation over brute-force calculation.
- **User Insight & Reason**:
  Scholars and study groups have varying calculation cadences. Users requested the flexibility to pick question duration, but with a strict floor (25s shortest) so that the game never loses its core sprint tension or allows tab-switching / calculator abuse.
- **Architectural Landing**:
  We introduced **Turn Duration Customization** with a hard minimum floor:
  1. **Canonical Duration Presets**: `25s` (Blitz), `45s` (Standard), `60s` (Deliberate), `90s` (Extended) with a strict validator (`Math.max(25, Number(timer) || 25)`).
  2. **End-to-End Pacing Propagation**: Configurable across Solo Sprints, League Creation (`CreateMathleticsLeagueModal`), deterministic League State (`questionTimerSeconds`), API routes (`/api/mathletics/league`), and portable URL share parameters (`tim=45`).
  3. **Adaptive Velocity Bonuses & Critical Urgency**: Speed bonuses scale proportionally with the selected turn duration (`timeLeft / questionTimerSeconds`), and visual countdown urgency (forest olive shifting to crimson pulse) dynamically activates when `timeLeft <= min(7, round(questionTimerSeconds * 0.25))`.
- **Content Angle / Lesson for Builders**:
  > *"Give users agency without sacrificing your product's core constraint: How establishing a 25-second minimum floor let players customize pacing while preserving genuine mental math velocity."*

---

## 20. Spatial Partitioning: The Study vs. The Parlor (Resolving Dashboard Cognitive Overload & Progressive Day 0 Disclosure)

- **Date / Phase**: Phase 2 — UX Architecture & First-Time User Experience
- **The Problem / Context**:
  Early user feedback revealed that first-time visitors felt intimidated and overwhelmed upon onboarding. A newcomer with 0 sessions was greeted by a dense dashboard presenting a multi-control topic card, 4 flashy multiplayer game showcases (The Podium, Articulate, Naija Trivia, Mathletics), 3 unstarted daily quests, an empty ledger displaying 0s across the board, and 9 locked achievement icons. The actual explanation of the Feynman ritual (*01 Read 15m → 02 Speak 90s → 03 Review*) was buried at the bottom below the games. As a result, the app's primary purpose was lost to the arcade games.
- **User Insight & Reason**:
  Virality and community games are crucial growth engines (bringing groups to Fey), but they must not compromise or overshadow the product's core identity: deep intellectual inquiry and vocal articulation. A new user needs crystal-clear spatial hierarchy: **The Study** for daily personal habit formation, and **The Parlor** for social sparring and party play.
- **Architectural Landing**:
  1. **Spatial Separation via Fluid Spring Tabbed Navigation**: Introduced a high-taste segmented switcher (`layoutId="active-dashboard-tab"`, `SPRING_PILL`) cleanly partitioning the dashboard into **`Daily Practice & Study`** (accented with wine red `--terra` and `Feynman Sprint` badge) and **`The Parlor & Games`** (accented with bronze gold `--gold` and live indicator `● 4 Games`).
  2. **Day 0 Welcome & Progressive Disclosure**: For scholars with 0 completed sessions, an animated orientation banner delivers human, welcoming copy: *"Ready to find your voice? Pick today's topic and explain it in your own words."*
  3. **Elevated Feynman Ritual Orientation**: The 3-step walkthrough (*01 Deep Research → 02 Vocal Synthesis → 03 Reflect & Expand*) was elevated directly beneath Today's Question, giving newcomers immediate clarity on the loop before any scrolling.
  4. **De-Cluttered Daily Inquiry Card**: Purged the redundant `Games` button from the inquiry action bar, centering the user on two clear CTAs: `Begin Research (15m)` or `Quick Test: Impromptu (90s)`.
  5. **Framer Motion Variant Cascade**: Created `tabContentVariants` with named variants (`hidden`, `visible`, `exit`) to ensure smooth staggered transition across tab switches without blocking Framer Motion variant inheritance down to child cards.
- **Content Angle / Lesson for Builders**:
  > *"When your product combines a solo daily habit with viral multiplayer games, don't sandwich them on one page. How spatial partitioning ('The Study' vs. 'The Parlor') and progressive Day 0 onboarding cut cognitive overload without sacrificing viral community growth."*




---

## 21. Articulate Match Ledger: Counting Hours That "Play Again" Used to Erase

- **Date / Phase**: Phase 2 — Admin Analytics & Milestones
- **The Problem / Context**:
  We wanted to celebrate a "500 hours played on Articulate" milestone, but couldn't trust any number. `articulate_rooms` holds one mutable row per room, and the `reset_game` ("Play Again") action wiped `active_play_seconds`. A group that played five back-to-back matches in one room counted as one, so naively summing room rows would always undercount.
- **User Insight & Guiding Philosophy**:
  Milestones are a community story ("Scholars have spent 500 hours on Articulate"), so the number has to be both durable and generous in the right way. *Player hours* (match time × players) is the headline metric games use to celebrate; *game hours* (wall-clock match time) is kept alongside it for honesty.
- **Architectural & Product Landing**:
  1. **Append-only `articulate_matches` ledger**, upserted on `(room_code, started_at)` when a match finishes *and* just before "Play Again" resets the room, so retries and double triggers never double count.
  2. **No migration needed for the past**: totals = logged matches + any match still living inside a room row (in progress, abandoned, or finished before the ledger existed), reusing the existing `calculateMatchPlayTime` with its 10-minute idle cap.
  3. **Server-only table** (RLS on, no public policies, written with the service role) so players can't inflate the milestone.
  4. **Admin milestone card** with a progress bar to the next milestone ladder step (100 → 250 → 500 → 1000 hrs) and a visible data-quality note (logged vs. estimated matches).
- **"Building in Public" Content Takeaway**:
  > *"If your game has a 'Play Again' button, check what it deletes. Ours silently erased the history we needed to celebrate our first big milestone — the fix was a 30-line append-only ledger."*

---

## 22. Admin Console Redesign: Server-Signed Sessions, Cross-Game Hours & Unified Scholar Identity

- **Date / Phase**: Phase 2 — Admin Security, Engagement Analytics & Brand Polish
- **The Problem / Context**:
  1. **Security**: Admin API routes (`/api/admin/users`, `/api/admin/features`, `/api/admin/overview`, `/api/feedback`, `/api/safety/report`) had no server-side authentication checks, and the passcodes (`fey2026`, `admin`) were checked in client-side JS.
  2. **Fragmented Game Hours & Identity**: Sprints, Trivia Leagues, Solo Trivia, Mathletics, and Articulate lived in separate tables keyed by a mix of `user_id`, `device_id`, and `username`. There was no single view of hours played per game or who the top scholars were across games.
  3. **Overview Clutter & Jargon**: Half of the Overview tab was a static PostHog placeholder with hardcoded event rows, user counts disagreed between cards and tabs, and copy/colors violated the anti-jargon and color-semantics rules.
- **User Insight & Guiding Philosophy**:
  An admin console should answer the founder's real daily questions at a glance: *How many hours are people spending in each game? How close is Articulate to 500 hours? Who are our most dedicated scholars across the whole platform, and are they happy?*
- **Architectural & Product Landing**:
  1. **HMAC-Signed `httpOnly` Session Cookie (`lib/admin-auth.ts`, `/api/admin/session`)**: Replaced client-side passcode checks with timing-safe server verification and an `httpOnly` cookie enforced by `isAdminAuthorized()` across all admin endpoints.
  2. **Cross-Game Engagement & Scholar Deduplication (`lib/admin-engagement.ts`, `lib/play-sessions.ts`)**: Aggregates hours, sessions, 14-day activity trends, and period-over-period deltas (`7d` / `30d` / `all`) across Articulate, Trivia, Mathletics, and Feynman Sprints, resolving player identities by `user_id`/`device_id` and normalized `username` into a unified **Top Scholars** ranking.
  3. **Overview & Brand Cleanup (`components/admin/*`)**: Replaced the static PostHog box with live game engagement, Top Scholars, and the 3 newest feedback comments; added sample-size indicators (`n = X`), CSV export, ISO timestamp sorting, and native `<dialog closedby="any">` light-dismiss modals.
- **"Building in Public" Content Takeaway**:
  > *"Replace vanity placeholders in your admin dashboard with the two things that actually drive community momentum: cumulative hours played per game toward your next public milestone, and a unified leaderboard of the power users carrying your platform."*

---

## 23. Resilient Cross-Device Real-Time Syncing: Dual-Table Database Fallback & Zero-Loss Local Score Auto-Heal (Fixing Mathletics League Score Isolation)

- **Date / Phase**: Phase 2 — Multiplayer Infrastructure & Distributed State Syncing
- **The Problem / Context**:
  When two scholars played a Mathletics League tournament (e.g. Wana_Bee on desktop vs Sage on mobile via share URL `.../games/mathletics/league/RUZSNQ?...`), scores were completely isolated: Wana_Bee only saw their own score (821 pts, "1 Scholars Contending") and Sage only saw their own score (685 pts, "1 Scholars Contending").
  Root causes identified:
  1. **Missing Database Table in Production**: The dedicated tables (`mathletics_leagues` / `mathletics_scores`) added in the latest schema had not yet been executed in production Supabase, causing score insertions to silently fail (`stored: false`) and fall back to local device storage.
  2. **Foreign Key Lockout**: Even if a score was submitted, foreign key references to `mathletics_leagues(code)` failed because decentralized URL-generated leagues weren't pre-persisted in the database.
  3. **No Client Revalidation / Polling**: `MathleticsLeagueClient` only read from `localStorage` once on mount and never polled `/api/mathletics/league?code=...` for updates.
- **User Insight & Guiding Philosophy**:
  Multiplayer competition requires instant, reliable trust. Players must see each other's live standings without ever losing a completed round to database errors, missing schema migrations, or network partitions.
- **Architectural & Product Landing**:
  1. **Dual-Table Resilient Storage (`lib/mathletics-db.ts`)**: Designed a zero-dependency database layer that tries dedicated `mathletics_leagues`/`mathletics_scores` first, and if PostgreSQL returns error `42P01` (table does not exist), automatically and transparently falls back to the existing, battle-tested `friendship_leagues` and `league_scores` tables.
  2. **Auto-Restoration from URL Metadata**: If a league code was shared via URL parameters (`?t=...&c=...&d=...`), the API automatically upserts the league row in the database on first score submission or fetch, satisfying foreign keys and allowing zero-database shareable tournaments to sync instantly.
  3. **Self-Healing Local Score Backfill**: When `MathleticsLeagueClient` mounts, it inspects local storage for completed rounds not yet confirmed in the cloud and automatically background-syncs them to the API. This guarantees Wana_Bee and Sage's existing completed scores are immediately published to the live leaderboard without requiring a replay.
  4. **Active Polling & Window Focus Sync**: Added background polling (every 15s when not answering) plus instant re-fetch on window `focus` and tab `visibilitychange`.
- **"Building in Public" Content Takeaway**:
  > *"Never let an unapplied database migration break a live multiplayer game. How dual-table database fallback and client-side score auto-healing saved our real-time tournament leaderboard from silent data silos."*

---

## 24. Hard Border Structural System, Maroon Focal Anchor & Academic Serif Hierarchy (Killing Soft AI Template Tropes)

- **Date / Phase**: Phase 2 — Editorial UI Integrity & Anti-AI Template Refresh
- **The Problem / Context**:
  1. **Fuzzy Soft AI Shadows**: Default LLM generation templates rely excessively on washed-out, low-contrast drop shadows (`shadow-sm`, `shadow-xl`) and invisible hairline boundaries (`rgba(68,78,44,0.08)`). This created floating, unanchored cards that looked AI-generated rather than deliberately crafted.
  2. **Timid Accent Usage**: The brand's signature maroon (`--terra`, `#7A1C2E`) was being diluted as faint 6% opacity background tints and subtle badges rather than commanding attention as a high-impact action block.
  3. **Generic Monospaced LLM Micro-Labels**: Uppercase monospaced gray tracker labels (`DAILY DISPATCH - WEDNESDAY, NOVEMBER 4`) screamed default LLM component output.
  4. **Rigid Card Monotony**: Every single card shared an identical cream background (`#FDFCFA`), uniform padding, and flat hierarchy, making the study dashboard feel like a static list rather than an active, breathing intellectual workspace.
- **User Insight & Guiding Philosophy**:
  Fey is a scholarly editorial publication, not a generic SaaS utility. A bespoke study app should feel tactile and printed: sharp, deliberate solid borders, bold focal action points that immediately direct human intent, distinct visual weight for active tasks, and academic serif headers paired with clean sans-serif body text.
- **Architectural & Product Landing**:
  1. **Hard Border Structure (`app/globals.css`)**: Replaced fuzzy card shadows with sharp, deliberate 1px and 2px solid structural borders (`rgba(44, 49, 28, 0.26)` and `--border-strong: #2E341E`). Cards now look built with architectural integrity rather than softly rendered.
  2. **Signature Maroon Anchor Block (`.btn-terra`)**: Hardened `.btn-terra` into a confident, solid wine-red block (`#7A1C2E`) with a tactile 3D bevel bottom border (`#58101E`) and high-contrast white text. Purged faint maroon gradient washes that diluted brand contrast.
  3. **Elevated Academic Serif Typography**:
     - Connected Google Font `Lora` directly into Tailwind CSS v4 via `@theme { --font-serif: var(--font-serif), 'Lora', Georgia, serif; }`.
     - Elevated the main feature heading (`"You started. Don't stop."`) into a commanding editorial serif headline.
     - Ditched uppercase monospaced gray tracker micro-labels in favor of a clean, high-contrast publication masthead (`Daily Dispatch / Wednesday, November 4`) and dignified section headers across ledgers and quests.
  4. **Asymmetric Workspace Elevation (`.surface-hero`)**:
     - Elevated the active primary inquiry card with a bold 4px solid maroon top accent line (`border-top: 4px solid var(--terra)`), crisp `#FFFFFF` workspace surface, and an "Active Articulation Workspace" structural eyebrow bar.
     - Subordinated secondary cards (Daily Vows, Feynman Ritual, Consistency Ledger) with distinct warm tints (`bg-[var(--bg-panel)]/35`) and varied internal padding (`p-5` vs `p-7`), breaking rigid symmetry and giving the page a natural, dynamic visual rhythm.
  5. **Purging the "Claude Beige" Canvas & Universal Emoji Eradication**:
     - **Canvas Tone Shift**: Replaced Claude's ubiquitous `#F4EFE6` peach-beige with an authentic archival chalk canvas (`--bg-base: #F7F5F0`, `--text: #16190D`), layered with an ultra-faint physical paper micro-stipple overlay (`body::before`) that feels like heavy letterpress book stock rather than flat digital hex.
     - **Total Emoji Purge**: Eradicated all system emojis (`🤖`, `🔥`, `🛡️`, `📜`, `🎮`, `🎤`, `🎭`, `🇳🇬`, `📐`, `🎙️`, `🌌`, `🎯`, `🌱`) from the interface in favor of bespoke 1.5px vector line icons (`CategoryIcon.tsx`, Lucide) and Roman numeral study tiers (`I · Novice`, `II · Scholar`, `III · Master`).
- **"Building in Public" Content Takeaway**:
  > *"Every AI-generated app defaults to the same flat Claude beige and sprinkles emojis across every button. Shifting to an archival chalk canvas with tactile micro-grain and replacing emojis with razor-sharp vector line art is the single fastest way to take your product from 'LLM prototype' to bespoke editorial software."*

---

## 25. Desktop Companion as a Technical PM Scribe: Mid-Meeting Side-Notes, Active Document Insertion & Task Tracker Templates

- **Date / Phase**: Phase 2 — Desktop Companion (Ollie Native Architecture)
- **The Problem / Context**:
  1. **Binary Meeting Mode**: Previously, clicking or talking to Ollie during a live meeting abruptly aborted the meeting, stopped audio capture, and generated early notes. A Product Manager in an ongoing sprint planning or architectural review could not capture technical debt or assign action items in real time without destroying the active recording.
  2. **Unsolicited Screen Vision & Drafting**: Automatic screenshotting on every ambient audio trigger caused false ticket drafting into random windows when the PM was merely typing or conversing.
  3. **Rigid Single-Artifact Assumption**: AI desktop assistants typically assume all PM work is Jira ticket creation. In reality, PMs maintain custom task trackers (in Superhuman, Obsidian, Notion, Google Docs) and need formatted tech-debt bullets (`Component`, `Impact`, `Remediation`) inserted directly at their active cursor position.
- **User Insight & Guiding Philosophy**:
  A true executive assistant doesn't force you to choose between continuous meeting transcription and capturing mid-meeting epiphanies. When a technical debt item or critical bug is spotted mid-call, a PM should be able to tap their desktop companion, dictate the note, see it formatted and pasted directly into their open Superhuman draft or Obsidian ledger, and have the companion seamlessly resume meeting transcription in the background.
- **Architectural & Product Landing**:
  1. **Dual-Recorder Architecture & Mid-Meeting State Machine (`macos-overlay.m`)**:
     - Separated continuous background meeting capture (`meetingRecorder`) from conversational interaction capture (`recorder`).
     - Tapping Ollie mid-meeting triggers `isMidMeetingSideNote`, cleanly pausing `meetingRecorder` without terminating the session or resetting the audio buffer.
     - Once the user's side-note is transcribed, synthesized, pasted via native Quartz HID events into the frontmost document, and verbally confirmed, `onFinishedSpeakingTurn` automatically calls `[meetingRecorder record]` and restores the visual meeting state (`🫒📝`).
  2. **PM Technical Scribe Intelligence (`sysPrompt`)**:
     - Added specialized structured synthesis for **Technical Debt** (`[Tech Debt] **Title**: Flaw | **Impact**: Risk | **Remediation**: Fix`), **Action Items** (`[Action Item] **Owner**: Task (Due: Date)`), and **Decisions**.
     - Injected a customizable `~/Documents/Ollie Templates/task-tracker-format.md` template into the LLM context alongside the Jira ticket template.
     - Added explicit negative constraints prohibiting unsolicited ticket drafting unless explicitly commanded.
  3. **Strict Tap-to-Talk Default & Privacy Boundary**:
     - Microphone is completely halted and closed by default in idle mode (`handsFreeWakeEnabled = NO`), eliminating phantom audio triggers and orange mic indicators.
     - Hands-free wake is strictly opt-in with a recalibrated close-proximity vocal threshold (`-28 dB`).
- **"Building in Public" Content Takeaway**:
  > *"Desktop AI assistants fail when they treat meetings as a monolith. Real product managers need mid-meeting side-channel logging: pause continuous recording, synthesize a structured technical debt bullet into your active Superhuman draft, and resume listening to the call without dropping a single beat."*

---

## 26. Behavioral Nudges, In-Sprint Speaking Scaffolding & Next-Day Return Loops

- **Date / Phase**: Phase 2 — Behavioral Growth, Retention Mechanics & Cross-Pollination
- **The Problem / Context**:
  1. **Blank-Mic Anxiety & Mid-Sprint Bailouts**: Speaking aloud into a live microphone has the highest activation energy in the app. Users often hesitated during the 3-2-1 countdown, froze mid-recording around the 30-second mark, or clicked `Leave session` before completing their Daily Voice quest.
  2. **Games as Isolated Silos**: Casual game players on Naija Trivia completed rounds and either left or replayed in isolation without ever crossing over into Fey's core vocal articulation loop.
  3. **Post-Completion Dead End**: The `StageComplete` screen rewarded users with XP and share cards, but ended with a dead-end `Back to Dashboard` button—missing the peak dopamine moment to lock in a commitment for Day 2 and Day 3.
- **User Insight & Guiding Philosophy**:
  Completion screens should never be a full stop; they should be a bridge to the next habit loop. By reducing microphone cold-start friction during the sprint, offering a low-friction 45-second downsell on exit intent, cross-pollinating missed trivia concepts into 60-second voice challenges, and letting users lock in tomorrow's topic before leaving, we turn isolated sessions into a compounding multi-day habit.
- **Architectural & Product Landing**:
  1. **In-Sprint Speaking Scaffolding (`app/session/[id]/page.tsx`)**:
     - Added a dynamic **Opening Sentence Starter** (`getFirstSentenceStarter`) displayed during the 3-2-1 countdown and first 15 seconds of recording to eliminate blank-mic hesitation.
     - Added a 3-stage **Timed Speaking Scaffold** (`getSpeakingScaffoldStep`) below the live waveform that smoothly transitions across elapsed time: *Step 1: Plain Definition (0–40%)* → *Step 2: Real-World Analogy (40–75%)* → *Step 3: Why It Matters (75–100%)*.
  2. **Exit-Intent Downsell Nudge (`app/session/[id]/page.tsx` & `store/useAppStore.ts`)**:
     - Intercepted `Leave session` / `Abandon` during active research or speaking with a dignified modal that highlights endowed progress (*"1 Step Away from Daily Voice"*) and offers a 1-click downsell (`Switch to 45s Quick Summary` via `speakingDurationSec: 45`), preserving the user's daily streak instead of letting them churn.
  3. **Game-to-Voice Cross-Pollination & 1-Shot Capped Redemption (`app/games/trivia/TriviaGameClient.tsx`)**:
     - Added a dual-action **Next-Tier Nudge** on Trivia Results:
       - **1-Shot Redemption (`Retry X Missed · Capped 85%`)**: Allows a single redemption pass on missed questions only (`hasUsedRedemption`), with recovery weighted at `0.5x` and hard-capped at `85%` (preventing 100% perfection via retries and preserving first-attempt leaderboard integrity while awarding `+2 Recovery XP` per redeemed answer).
       - **Play Fresh Deck**: Launches a brand-new unseen question deck immediately.
     - Added a **Turn a Missed Question into Mastery (+50 Bonus XP)** card that converts a missed trivia question (and its explanation) directly into a 60-second Impromptu Voice Challenge (`/session/[id]`).
  4. **3-Day Habit Momentum Track & 7-Day Study Schedule (`store/useAppStore.ts`, `app/library/page.tsx`, `app/session/[id]/page.tsx`, `app/page.tsx`)**:
     - Built a functional **3-Day Habit Momentum Track** rewarding the critical Day 1 → Day 2 → Day 3 retention cliff: Day 1 (`First Voice`), Day 2 (`+50 Bonus XP` automatically awarded in `completeSession`), and Day 3 (`+1 Streak Shield` automatically awarded in `completeSession`).
     - Upgraded the single-topic queue into a **7-Day Study Schedule** (`scheduledTopics` capped at 7 days, 1 topic per day across the next 7 calendar days via `getNext7ScheduleDays()`).
     - Added a dedicated **7-Day Schedule (`X/7`)** tab in `/library` (`app/library/page.tsx`) where users can view all 7 upcoming day slots, filter uncompleted topics by difficulty level (`Novice` / `Scholar` / `Expert`) and discipline in the Topic Finder Modal, and assign, swap, or launch scheduled topics.
     - On each calendar day (`date <= todayStr()`), the Dashboard (`app/page.tsx`) automatically promotes that day's scheduled topic into the Hero Workspace and triggers a **Welcome-Back Login Reminder Modal** (`Scheduled for Today · Ready`) with 1-click `Start Scheduled Topic (15m)` and `Impromptu (90s)` CTAs.
- **"Building in Public" Content Takeaway**:
  > *"Don't treat your completion screen or library as passive archives. Turn your Library into a 7-day study planner where learners lock in level-matched inquiries for the week ahead—and greet them each morning with the exact promise they made to themselves."*


## 27. In-App Sourced Research Pack & Speaking Cues

- **Date / Phase**: Phase 2 — Closing the Feynman Loop
- **The Problem / Context**: Research meant leaving Fey for Google, which broke flow and lost users before they returned to speak. Naive fix (ask Gemini to "summarize published works") risks hallucinated facts and fake citations, which would destroy trust in an app about real understanding.
- **User Insight & Guiding Philosophy**: Do the research for the learner, but keep it grounded and keep the learner active. Users choose their own highlights as retrieval cues; cues kickstart speech but must never become a script.
- **Architectural & Product Landing**:
  1. `POST /api/ai/research` retrieves real passages (Wikipedia, Europe PMC, OpenAlex), then Gemini summarizes ONLY that material with inline `[S#]` citations. Only cited sources are returned, each linking to a real URL/DOI. No sources found → graceful fallback to self-research.
  2. Three reading layers (Gist ~100w, Summary ~300w, Deep Dive ≤800w) plus sources. Cached per topic in localStorage (`fey-research-v1:<topicId>`).
  3. Text selection → "Add as cue". Cap: 500 words total across cues (no per-cue cap; over-limit selections are flagged, not truncated). Cues show during speaking, fade at 20s, with a Hide/Show toggle.
  4. Per-cue "Save to notes" checkbox (no interrupting prompt); saved cues insert live into the editor.
  5. The 30-word own-notes gate remains, so reading never replaces writing. Rules copy changed from "No AI summaries" to sourced reading pack.
  6. **Post-Session 3-Question Recall Check (`components/research/ResearchQuizCard.tsx`)**: Generated inside the same `/api/ai/research` call (with a deterministic source-sentence fallback when Gemini times out). Shown on `Session Complete` as a non-blocking bonus card awarding `+15 XP` per correct answer plus `+15 XP` Perfect Recall bonus (`+60 XP` max), locked to one claim per session (`fey-research-quiz-claimed:<sessionId>`).
- **"Building in Public" Content Takeaway**:
  > *"Don't let an LLM write your citations. Retrieve first, summarize second, and only show sources the summary actually used."*

---

## 28. Dual-Hue Activity Heatmaps & Streak Calendars: Distinguishing Deep Research from Parlor Games

- **Date / Phase**: Phase 2 — Habit Visibility & Analytics Integrity
- **The Problem / Context**:
  Users earning multi-week streaks across both solo Feynman sprints and Parlor games (Trivia, Mathletics, Articulate) noticed that the Analytics Year Activity heatmap and Dashboard consistency grid only shaded days with solo `sessions`. A 20-day historical streak looked nearly empty on the Year Activity chart if most days were sustained via Trivia or Mathletics. Conversely, lumping all activities into a single uniform color blurs the distinction between deep vocal synthesis and quick daily games.
- **User Insight & Guiding Philosophy**:
  Every daily intellectual touchpoint counts toward the habit streak and deserves visual credit on the calendar and year heatmap, but the interface should visually distinguish **Research Challenges** from **Parlor Games** at a glance.
- **Architectural & Product Landing**:
  1. **Unified Activity Aggregation (`app/analytics/page.tsx`, `app/page.tsx`, `components/ui/Sidebar.tsx`)**:
     - Partitioned daily activity into `researchDates` (`sessions`) and `gameDates` (`triviaHistory`, `mathleticsHistory`, `articulateHistory`, and synced `streak.history` dates).
     - Upgraded `reconcileStreakState` in `store/useAppStore.ts` to compute the true maximum consecutive historical run across all merged activity dates so `streak.longest` is always accurately preserved.
  2. **Semantic Color Coding (`components/ui/StreakCalendarModal.tsx`, `app/analytics/page.tsx`, `app/page.tsx`)**:
     - **Wine Red (`var(--terra)`)**: Research Challenge completed on that day.
     - **Forest Olive (`var(--olive)`)**: Parlor Games completed on that day.
     - **Diagonal Split Gradient (`linear-gradient(135deg, var(--terra) 50%, var(--olive) 50%)`)**: Both a Research Challenge and Games completed on the same day.
- **"Building in Public" Content Takeaway**:
  > *"GitHub-style activity heatmaps break when your product has both high-effort deep work and low-friction daily games. By splitting cells into Wine Red for Research, Forest Olive for Games, and a diagonal split when a user does both, you reward every daily touchpoint without diluting the prestige of deep work."*

---

## 29. Dismissible Live Arena Challenges & Curated Custom Challenge Rotation

- **Date / Phase**: Phase 2 — Trivia Arcade UX & Decluttering
- **The Problem / Context**:
  Permanent curated 1v1/group challenges (`The Founding Fathers & First Republic`, `Nollywood, Afrobeats & Golden Age Culture`) were pinned indefinitely in `ActiveArenasShowcase` via `.slice(0, 2)` without a close/dismiss action. Once a player completed them, those finished cards permanently occupied the Live Arenas slots, cluttering the Trivia setup page and preventing unplayed or newly added custom challenges from surfacing.
- **User Insight & Guiding Philosophy**:
  Once a player completes a custom challenge, they should be able to close it to declutter their Live Arenas view—and whenever Fey releases new custom challenges, those unplayed challenges should automatically surface into the slots so the player can choose to play them.
- **Architectural & Product Landing**:
  1. **Per-Challenge Dismissal Persistence (`lib/trivia-challenge.ts`, `components/games/ActiveArenasShowcase.tsx`)**:
     - Added `fey_dismissed_challenges_v1` localStorage persistence (`getDismissedChallengeIds`, `dismissChallengeFromArena`, `dismissChallengesFromArena`, `restoreDismissedChallenges`).
     - Added per-card `X` and `Close` actions on Live Arena challenge cards plus a header `Close Completed (N)` action to clear completed challenges in one tap, immediately rotating remaining unplayed custom challenges into view while keeping all challenges accessible in the `Challenges` tab (`TriviaChallengeLounge`).
  2. **Expanded Curated Custom Challenge Roster (`lib/trivia-challenge.ts`, `components/games/TriviaChallengeLounge.tsx`)**:
     - Added two new curated 10-question custom challenges: **`🦅 Super Eagles, Falcons & Olympic Glory`** (`pub_super_eagles_olympic_glory`, Sports) and **`👑 Ancient Kingdoms, Rebels & Democratic Icons`** (`pub_kingdoms_activists_icons`, History), plus a `Sports` discipline filter pill in the Public Community Arena.
- **"Building in Public" Content Takeaway**:
  > *"Featured challenges shouldn't become permanent dashboard wallpaper after a player beats them. Letting players close completed challenges turns a static showcase into a zero-inbox discovery feed where fresh custom challenges automatically rotate into view."*

---

## 30. Real Screen Recordings Over Stylized Mockups for Honest-Craft Product Marketing

- **Date / Phase**: Phase 2 — Pre-Launch Marketing & Feature Spotlight Series
- **The Problem / Context**:
  Initial feature teaser videos and the 15s brand teaser recreated the app's UI as stylized motion-graphics mockups and abstract card graphics inside Remotion. While glossy, stylized mockups introduce two credibility risks: (1) small inaccuracies drift from how games are actually played (e.g., depicting Taboo-style forbidden word lists or local Pass-the-Phone instead of Fey Articulate's real **Online Room (Friends)** flow, live lobby, rapid word cards, Word Audit, and 20-tile board), and (2) audiences increasingly distrust slick fake-UI promo animations when evaluating indie products.
- **User Insight & Guiding Philosophy**:
  Fey's entire brand thesis is **honest craft**—real understanding over performative polish. Showing the **actual, live interface** with light, restrained editorial motion polish (clean framing, concise synced captions, smooth focal framing on 9:16 mobile) is far more convincing than animated reconstructions—and creates a true historical archive of Fey's early days.
- **Architectural & Product Landing**:
  1. **Automated 30fps Retina Screen Recorder (`video/capture/record-clips.mjs`)**:
     - Captures authentic `1920×1200` (1.5× Retina) H.264 MP4 clips directly from the live production Next.js app via Puppeteer CDP `Page.startScreencast` piped into Remotion's bundled `ffmpeg` (`libx264`, constant-FPS grid timing).
     - Uses smooth eased pointer choreography, fake media streams (`--use-fake-device-for-media-stream`) for live microphone waveforms, and emits exact millisecond beat markers (`video/public/clips/markers.json`) for frame-accurate caption and SFX alignment.
  2. **Shared Real-Footage Showcase Shell (`video/src/spotlights/SpotlightShell.tsx` → `RealClipStage`) & Real-UI Teaser Previews (`video/src/FeyTeaserVideo.tsx`)**:
     - Replaces thousands of lines of recreated mockup JSX across all 5 Feature Spotlights (`The Study`, `Articulate Online Room`, `The Podium`, `Naija Trivia`, `Quant`) with `<OffthreadVideo>` playback inside a floating archival `BrowserFrame`, and replaces the 4 abstract wireframe cards in the 15s teaser with tightly cropped Retina real-UI captures (`video/public/shots/card-*.png`).
     - Automatically scales `9:16` vertical views (`1.22–1.25×` anchored at `100%`) to push the desktop sidebar cleanly off-edge so the core interactive workspace fills mobile screens with zero half-cropped navigation labels.
  3. **Lightweight Git Footprint (`video/.gitignore`)**:
     - Raw captured clips (`video/public/clips/*.mp4`) remain local and gitignored while `record-clips.mjs` and `markers.json` stay committed, making all 5 spotlights 100% reproducible whenever UI copy or branding evolves (such as the live Mathletics → Quant rebrand).
- **"Building in Public" Content Takeaway**:
  > *"When your pitch is honest craft, stylized UI mockups work against you. Record the real product at 30fps, wrap it in quiet editorial framing, and let the interface speak for itself."*

---

## 31. Synchronized Wheel Checkpoints & Tactical Board Agency in Online Articulate

- **Date / Phase**: Phase 2 — Real-Time Multiplayer Party Dynamics (Online Articulate)
- **The Problem / Context**:
  In Online Articulate rooms (`/play/room/[code]`), teams raced linearly toward the winning score goal (`20` or `30` pts), while the board map previously displayed four different decorative icons every 7 tiles (`Chance`, `Double`, `Bonus`, `Challenge`) that had no real effect in online multiplayer. A team that built an early 5-point lead could coast comfortably without board friction, table politics, or comeback opportunities.
- **User Insight & Guiding Philosophy**:
  1. **Clean Board Checkpoints (Option A)**: Instead of cluttering the board with four different icons every few steps, place **Wheel Checkpoints exclusively on every 7th tile (`7, 14, 21, 28...`)**. Every other space remains a clean category tile so landing on `7`, `14`, or `21` feels like a genuine room-wide climax.
  2. **Tactical Player Agency over Pure RNG**: When a team lands on a movement wedge (`±2` or `±3`), don't decide for them—give the team a **tactical choice** between boosting themselves forward (`+2` / `+3`) or sabotaging a chosen rival team backward (`-2` / `-3`), plus high-stakes wedges like **Take Next Turn (Encore)** and **Freeze Opponent's Next Turn**.
- **Architectural & Product Landing**:
  1. **Authoritative Server Wheel State & Dispute-Aware Sync (`lib/articulate-room.ts`, `app/api/articulate/room/[code]/action/route.ts`)**:
     - Added `wheel_state`, `frozen_teams`, and `extra_turn_team` to `ArticulateRoom`, persisted inside the Supabase `teams` JSONB payload for zero-migration backward compatibility.
     - `syncWheelCheckpoint` evaluates whether the active team's score is on a checkpoint tile (`score > 0 && score < scoreGoal && score % 7 === 0`) both at `end_round` and dynamically after `resolve_dispute` or `resolve_passed_claim` so a word dispute or buzzer-beater claim that moves a team onto (or off) tile `7 / 14 / 21 / 28` updates wheel eligibility automatically.
     - Added `spin_wheel` and `resolve_wheel_choice` server actions with a cap that prevents free wheel steps from crossing the final winning score (`scoreGoal - 1`), ensuring the final winning point must always be earned by articulating a word.
  2. **Turn Schedule Engine (`peekNextTurnSchedule` in `lib/articulate-room.ts`)**:
     - Computes the next active team in both `RoomRoundEnd` preview and `start_round` execution, honoring `extra_turn_team` (back-to-back Encore turn) and automatically skipping and unfreezing any team in `frozen_teams`.
  3. **Synchronized Multi-Device Wheel UI (`RoomWheelCheckpointCard.tsx`, `BoardMap.tsx`)**:
     - Simplified `BoardMap.tsx` to highlight only every 7th tile (`7, 14, 21, 28`) with a golden `WHEEL` badge.
     - Built `RoomWheelCheckpointCard` inside `RoomRoundEnd`, where `spinNonce` triggers a synchronized 3.6s cubic-bezier SVG wheel spin across every connected device in the room, followed by an interactive tactical decision panel (`Advance +2/+3 Steps` vs. `Push Rival -2/-3 Steps`, or `Freeze [Rival]'s Next Turn` across 2–4 teams).
- **"Building in Public" Content Takeaway**:
  > *"Pure RNG feels cheap in multiplayer party games; player agency creates table politics. When a team lands on a checkpoint wheel in Fey Articulate, we don't just move their token—we force them to choose in front of the whole call: boost yourselves +3 forward, or drag the leading team -3 back?"*

---

## 32. Domain Reputation & Security Hardening for Social Platform Link Previews (X / t.co Trust Signals)

- **Date / Phase**: Phase 2 — Pre-Launch Distribution & Domain Trust Hardening
- **The Problem / Context**:
  When sharing `https://fey.lokinlabs.com.ng/` on X (Twitter), X's `t.co` link safety engine blocked the post with: *"We can't complete this request because this link has been identified by X or our partners as being potentially harmful."*
  Automated threat-intelligence feeds used by X (Spamhaus, Cloudflare Radar, Google Safe Browsing, Surbl, URLhaus) disproportionately flag newly active `.com.ng` / `.ng` domains when paired with:
  1. Missing HTTP security headers (`Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).
  2. High-entropy LZ-string / Base64 URL paths (`/note/[code]`, `/podium/slides/[code]`) that resemble obfuscated phishing payloads to heuristic scanners.
  3. Unsanitized HTML rendering (`dangerouslySetInnerHTML`) on URL-encoded user notes, or an unauthenticated `/api/shorten` proxy that could shorten arbitrary third-party URLs.
- **User Insight & Guiding Philosophy**:
  If a link cannot be posted on X, social distribution and build-in-public momentum stall immediately. Even when a block is triggered by aggressive ccTLD heuristics on `.com.ng`, our own security posture must be airtight so automated scanners and manual trust-and-safety reviewers score the domain as an A+ verified web application.
- **Architectural & Product Landing**:
  1. **Global HTTP Security Headers (`next.config.ts`)**:
     - Added site-wide `Strict-Transport-Security` (2-year HSTS with `includeSubDomains; preload`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (restricting camera, geolocation, payment, USB, and scoping microphone to `self`), and disabled `X-Powered-By`.
  2. **Reflected XSS Prevention on Portable URL State (`lib/share-note.ts`, `lib/podium-share.ts`, `app/note/[code]/NoteContent.tsx`)**:
     - Built `sanitizeSharedNoteHtml()` to strip `<script>`, `<iframe>`, `<object>`, event handlers, and non-HTTPS `href` attributes before any URL-compressed note payload is decoded or rendered via `dangerouslySetInnerHTML`.
     - Restricted `slide.imageUrl` in decoded Podium decks to valid `https://`, `/`, or `data:image/(png|jpeg|webp|gif);base64,` URIs.
  3. **Hardened URL Shortener Proxy (`app/api/shorten/route.ts`)**:
     - Locked `/api/shorten` to an explicit host allowlist (`fey.lokinlabs.com.ng`) with per-IP rate limiting so external bots cannot abuse our endpoint to generate TinyURL links for third-party domains.
  4. **Crawler & Reputation Hygiene (`app/robots.ts`, `public/.well-known/security.txt`)**:
     - Added `noindex, nofollow` and `robots.txt` disallow rules for dynamic base64/LZ-string payload routes (`/note/`, `/podium/slides/`, `/community/room/`) so threat crawlers only index clean canonical routes, and published an RFC 9116 `/.well-known/security.txt`.
- **"Building in Public" Content Takeaway**:
  > *"Shipping on a `.com.ng` domain means social platforms' automated link filters judge you guilty until proven innocent. Harden your HTTP security headers to A+, lock down every URL payload decoder against reflected XSS, and never leave high-entropy state URLs open to search indexing."*

---

## 33. Pre-Launch Security & Vercel Hobby Free-Tier Optimization Audit

- **Date / Phase**: Phase 2 — Launch Readiness, Traffic Resilience & Vercel Hobby Tier Engineering
- **The Problem / Context**:
  Ahead of public traffic spikes while operating on **Vercel's Hobby (Free) plan** (100 GB Fast Origin Transfer, 100 GB-Hrs Serverless Function memory/duration, 10s–60s execution timeouts, and 1,000 Image Optimization source images/month), an end-to-end audit uncovered five structural vulnerabilities:
  1. **Unthrottled Gemini AI Endpoints**: All 6 `/api/ai/*` routes (`research`, `generate-slides`, `validate`, `podium-topic`, `check-violation`, `pronunciation-coach`) lacked IP rate limiting and strict payload size caps—meaning a single bot loop could drain Gemini API quota and Vercel function duration in minutes.
  2. **Unbounded In-Memory Serverless Caches**: `rateLimitStore`, `memoryRooms`, `serverUrlCache`, `fallbackFeedback`, `fallbackIncidents`, and `memoryContests` had no upper size cap, risking `1024 MB` serverless OOM crashes under high-cardinality IP or room-creation floods.
  3. **840+ MB Local Studio Footprint in Repository Root**: `video/` (839 MB Remotion studio, `node_modules`, and MP4 renders) and `desktop-pet/` (1.6 MB macOS binary workspace) sat in the repo root without a `.vercelignore`, risking massive CLI upload payloads and build cache bloat.
  4. **Permissive Public RLS on Administrative Tables**: In `supabase/schema.sql`, `incident_reports`, `feedback_responses`, `feature_flags`, and `trivia_answer_contests` allowed public `SELECT` or `UPDATE` policies, exposing reporter emails or feature flags if an anonymous client queried Supabase directly.
  5. **Stateless Token Replay**: `/api/vatar/round/finish` verified HMAC signatures and expiry windows on stateless round tokens, but did not block replaying the exact same `roundId` multiple times within the grace window.
- **User Insight & Guiding Philosophy**:
  Surviving launch-week traffic on a free-tier infrastructure budget isn't about upgrading cloud plans prematurely—it's about **deterministic bounds**: bounding every in-memory map, every LLM request rate, every external fetch timeout, and every static asset byte before traffic arrives.
- **Architectural & Product Landing**:
  1. **Universal AI & Mutation Rate Limiting (`app/api/ai/*`, `app/api/articulate/*`, `app/api/trivia/league/*`, `app/api/mathletics/league/*`, `app/api/feedback`, `app/api/safety/report`)**:
     - Added sliding-window per-IP rate limiting, banned-identifier/bot-pattern checks, input length slicing, and explicit `AbortSignal.timeout(7000–14000)` guards across every AI and write endpoint so hung upstream calls never consume Vercel function GB-seconds.
  2. **Bounded FIFO Serverless Memory Caches (`lib/security-guard.ts`, `lib/articulate-room.ts`, `app/api/shorten/route.ts`, `lib/admin-data.ts`, `lib/trivia-contests.ts`)**:
     - Capped `rateLimitStore` (10,000 keys), `memoryRooms` via `setMemoryRoom()` (250 rooms), `serverUrlCache` (1,000 URLs), and admin/contest fallback arrays (500 entries) with automatic oldest-entry eviction.
  3. **Stateless Round Replay Guard & Hardened Secrets (`app/api/vatar/round/finish/route.ts`, `lib/admin-auth.ts`, `lib/vatar/server.ts`)**:
     - Added in-memory `usedRoundIds` + Supabase `vatar_rounds` deduplication on round completion so a signed round token can only be redeemed once, and chained production secret fallbacks so hardcoded seeds cannot be forged in production.
  4. **Supabase RLS Lockdown (`supabase/schema.sql`)**:
     - Dropped public `SELECT`/`UPDATE` policies on `incident_reports` and `feedback_responses`, and dropped public write policies on `feature_flags` and `trivia_answer_contests` so all administrative reads/mutations flow strictly through server-authenticated routes.
  5. **Vercel Hobby Footprint & Quota Optimization (`.vercelignore`, `next.config.ts`, `ParlorShowcaseDeck.tsx`)**:
     - Added `.vercelignore` excluding `video/` (839 MB), `desktop-pet/`, `docs/`, `.agents/`, and `supabase/` from deployment uploads.
     - Enabled `optimizePackageImports: ["lucide-react", "framer-motion", "recharts"]`, disabled production browser source maps, added 1-year `immutable` CDN cache headers for `/showcase/*`, `/avatars/*`, and `/icons/*`, and marked static showcase screenshots `unoptimized` to preserve Vercel's 1,000-image monthly optimization limit.
- **"Building in Public" Content Takeaway**:
  > *"How to survive launch-day traffic on Vercel's Free Tier: cap every in-memory Map with FIFO eviction, put a 7–14s AbortSignal timeout and IP rate limit in front of every LLM route, `.vercelignore` your 800MB Remotion video studio, and never let public Supabase RLS policies read your incident reports."*

---

## 34. Interactive Archetype Calibration Quiz & Playable Landing Page Discovery

- **Date / Phase**: Phase 2 — Onboarding Activation & Interactive Landing Page Conversion
- **The Problem / Context**:
  The landing page hero spinner (`LandingTopicSpinner.tsx`) created an immediate, tactile sense of curiosity—visitors loved spinning a topic. However, clicking "Start Today's Topic" dropped them into a conventional 3-step SaaS registration form: a 12-avatar scrollable picker grid, a text field, a `<select>` mission dropdown, and a 23-checkbox category list. Meanwhile, the middle sections of the landing page ("23 Disciplines" pill list and The Parlor showcase) were passive reading blocks rather than playable surfaces.
- **User Insight & Guiding Philosophy**:
  Onboarding shouldn't feel like filling out an HR form after playing with an interactive spinner—it should feel like **discovering your learning identity**. Instead of forcing new users to manually pick an avatar from a 12-item grid and read a dropdown of mission statements, a 3-tap scenario mini-game can assign their Scholar Archetype, calibrate their mission, and seed their starting topic feed in 10 seconds, leaving only their name sign-off at the reveal.
- **Architectural & Product Landing**:
  1. **3-Tap Archetype Calibration Quiz (`components/auth/OnboardingModal.tsx`)**:
     - Replaced the static Step 1/Step 2 form grids with a 3-question interactive card deck:
       - *Q1 (Your Instinct)*: Maps how the user approaches a strange new idea (Systems, Rhetoric, Synthesis, Frontier).
       - *Q2 (Your Speaking Edge)*: Automatically sets their Learning Mission without a dropdown (Clarity, Presence, Range, Speed).
       - *Q3 (Starting Territory)*: Seeds their initial 4 topic categories (plus any topic they spun on the landing page).
     - Transitions through a 650ms Fey butterfly calibration spin into an **Archetype Reveal Card** (e.g., *The Architect*, *The Orator*, *The Polymath*) with a custom trait bio, `+50 Starter XP` badge, a single Display Name input to sign their card, and collapsible drawers to swap avatars or fine-tune categories if desired.
  2. **Interactive 23-Discipline Prompt Explorer (`components/marketing/InteractiveCategoryExplorer.tsx`)**:
     - Transformed the static discipline pill cloud on the landing page into a live prompt explorer where clicking any discipline (*Philosophy*, *Economics*, *Startups*, etc.) reveals real 90-second speaking prompts from `TOPIC_BANK`, complete with difficulty badges, prompt shuffling, and a 1-click *"Articulate This Topic"* action.
  3. **In-Deck Playable Taste-Tests (`components/marketing/ParlorShowcaseDeck.tsx`)**:
     - Embedded live 1-question interactive mini-challenges inside the **Naija Trivia** and **Quant** slides of the Parlor showcase so visitors can test a question and see the Socratic shortcut explanation directly on the landing page before launching a full round.
- **"Building in Public" Content Takeaway**:
  > *"If your landing page hero is an interactive toy, don't follow it with a boring form. We replaced our 12-avatar grid, mission dropdown, and 23-category checklist with a 3-tap Archetype Calibration Quiz that assigns your scholar identity in 10 seconds—and made every discipline pill on the landing page playable."*

---

## 35. Unified Leaderboard Identity Resolution & Cross-Table Rename Propagation

- **Date / Phase**: Phase 2 — Live Cloud Leaderboard Integrity & Account Continuity
- **The Problem / Context**:
  When a scholar changed their display name (e.g. `Unwana` -> `AfangBender` -> `Wana_Bee`) or later claimed a cloud account (changing `profile.id` from a local `uid()` to a Supabase Auth UUID), the Global Scholars leaderboard split their history into multiple separate accounts. Three compounding issues caused this: (1) `GET /api/trivia/leaderboard` grouped scores strictly by lowercase `username` string rather than stable `device_id`/`user_id`, (2) `PATCH /api/trivia/scores` only updated `trivia_scores` and never propagated renames to `league_scores`, `mathletics_scores`, or `play_sessions`, and (3) internal `__LEAGUE_SYNC__` metadata rows in `league_scores` leaked into the global ranking query.
- **User Insight & Guiding Philosophy**:
  Identity on a competitive leaderboard should follow the **person**, not a frozen snapshot of their display name. Renaming a profile or upgrading from anonymous local play to a cloud-synced account must never fracture a player's accumulated XP, game count, or league drops—and internal system sync records should never appear alongside human players.
- **Architectural & Product Landing**:
  1. **Disjoint-Set Identity Unification (`app/api/trivia/leaderboard/route.ts`)**:
     - Selected `device_id` (`trivia_scores`) and `user_id` (`league_scores`, stripping `__ext_*` bonus suffixes) and filtered out `__LEAGUE_SYNC__` / `day_number <= 0` sentinel rows.
     - Sorted all score events newest-first and ran Union-Find across `(stableId, nonGenericNormName)` so rows sharing an account/device ID across renames AND rows sharing a non-generic username across devices merge cleanly into one entry displaying the player's latest username and avatar.
     - Extended Challenge Board first-attempt locking to deduplicate by `device_id` as well as username.
  2. **Cross-Table Rename & Pre-Auth Migration (`app/api/trivia/scores/route.ts`, `store/useAppStore.ts`)**:
     - Expanded `PATCH /api/trivia/scores` to accept `deviceId`, `oldDeviceId`, `newDeviceId`, and `authUserId`, propagating renames across `trivia_scores`, `league_scores` (including `__ext_*` extension rows), `mathletics_scores`, and `play_sessions`, plus legacy `device_id IS NULL` rows for non-generic usernames.
     - Wired `registerWithCloud` and `loginWithCloud` in `store/useAppStore.ts` to automatically migrate pre-auth local `deviceId` scores to the authenticated Supabase user ID on sign-in/sign-up.
- **"Building in Public" Content Takeaway**:
  > *"Never key a global leaderboard by display name alone. If a player renames themselves or upgrades from anonymous play to an account, they'll end up competing against their own ghost—Union-Find on `(device_id, non_generic_username)` plus cross-table rename propagation keeps every scholar's history whole."*

---

## 36. Unified Classrooms: Merging Library & Community into Asynchronous Speak-to-Unlock Friend Circles

- **Date / Phase**: Phase 2 — Core Feynman Social Loop & Navigation Consolidation
- **The Problem / Context**:
  Fey's Parlor games (Naija Trivia and Quant Arena) thrived on asynchronous multi-day friend leagues, yet Fey's core Learn → Speak ritual was split across two under-leveraged destinations:
  1. `/community` relied on synchronous "Live Research Rooms" that required busy friends to be online at the exact same minute for 15 minutes of research + speaking, plus a public stranger feed that felt quiet without massive scale.
  2. `/library` held personal speech recordings alongside a 7-Day Study Schedule that lacked social pull or friend accountability.
  Meanwhile, `MediaRecorder` defaulted to unthrottled `audio/webm` (~1.4 MB per 90s clip), risking cross-platform playback issues on iOS Safari and heavy mobile data usage when listening to multiple friends.
- **User Insight & Guiding Philosophy**:
  Learning is naturally communal when anchored around **small friend circles (2–8 people)** rather than noisy public feeds. By merging `Community` and `Library` into **Classrooms** (`/classroom`), friends can commit to a 3, 5, or 7-topic syllabus together—or turn their personal 7-Day Study Schedule into a shared Classroom in one click—where **recording your own voice synthesis is the key that unlocks everyone else's recording**.
- **Architectural & Product Landing**:
  1. **3-Tab Unified Classroom Hub (`app/classroom/page.tsx`)**:
     - Consolidated `Community` and `Library` into `/classroom` across `Sidebar.tsx` (trimming 8 items to 7) and `MobileBottomNav.tsx`, with lossless redirects from `/library` and `/community`.
     - Houses **Classrooms** (active & archived friend circles), **Study Schedule** (with a 1-click *"Invite Friends to This Schedule"* upgrade), and **Recordings** (unified vault distinguishing `Solo · Private` clips from shared `Classroom` takes).
  2. **Speak-to-Unlock + Consensus & 24h Safety Valve Pacing (`lib/classroom-types.ts`, `app/classroom/[code]/ClassroomDetailClient.tsx`)**:
     - **Speak-to-Unlock**: Friends see *who* has already recorded on Topic $N$, but peer audio remains locked until the viewer records their own take—preventing cognitive anchoring and making curiosity the reward for speaking.
     - **Consensus Unlock + 24h Safety Valve**: Topic $N+1$ unlocks *immediately* once all circle members submit Topic $N$, with an automatic 24-hour rollover timer once at least one person submits so a single busy friend can never freeze a 5-person group.
     - **Record-First Invites & Live Syllabus Swaps**: Hosts can record Topic 1 immediately after creating a Classroom (turning the WhatsApp invite into *"I already recorded Topic 1 — record yours to unlock & listen"*), while joining friends can swap any unstarted future slot.
     - **Evergreen Circle Continuation & Archiving**: Hosts can close/archive a Classroom at any point (preserving all recordings in the Replay Archive with a 1-click Reopen option), and any member can append `+1`, `+3`, `+5`, or `+7` non-repeating topics (or a custom prompt) once the initial schedule is exhausted—keeping the same circle code and group momentum going across weeks.
     - **Purely Collaborative Presence**: Replaced competitive star ratings with **"Heard by" avatar receipts**, editorial appreciation stamps (`Clear Analogy`, `Sharp Breakdown`, `New Angle`), and 1-line margin notes.
  3. **Cross-Platform 24 kbps Voice Pipeline & Dual-Table Persistence (`lib/audio-recorder.ts`, `lib/classroom-db.ts`)**:
     - Prioritized `audio/mp4` (AAC) before `audio/webm;codecs=opus` at `audioBitsPerSecond: 24000` (~260 KB per 90s clip — 5× smaller) for universal iPhone ↔ Android playback and `1x / 1.25x / 1.5x` listening speeds.
     - Backed audio clips with Supabase Storage (`classroom-audio`) and implemented dual-table persistence (`classrooms` / `classroom_submissions` with automatic JSONB fallback to `friendship_leagues` / `league_scores`).
     - **Append-Only RLS Event-Sourcing & Retroactive Member Auto-Heal**: Because production RLS on `friendship_leagues` and `league_scores` permits public `INSERT` and `SELECT` without `FOR UPDATE`, `saveClassroom` and `upsertClassroomSubmission` automatically emit append-only state/revision events (`day_number <= 0`) into `league_scores` whenever `UPDATE` affects 0 rows, unioning concurrent member joins, listen receipts, and margin notes on read while retroactively auto-healing `classroom.members` from any existing submission author.
- **"Building in Public" Content Takeaway**:
  > *"Synchronous study rooms fail because adults aren't free at the exact same 15-minute window—and solo study schedules fail because nobody notices if you skip. Merging our Library and Community tabs into asynchronous 'Speak-to-Unlock' Classrooms turned recording a 90-second explanation into the key that unlocks your friends' voices."*


---

## Duolingo-Style Practice Reminders on a Web App (Installable App + Web Push Soft-Ask)

- **Date / Phase**: 25 Nov 2026 — Phase 2, Retention Infrastructure (Step 1 of 4)
- **The Problem / Context**:
  Fey is a mobile-optimised web app, not a native app, so it had no way to bring a user back the next day. There was no web app manifest, no service worker and no push. Streak state lived only in `localStorage`, so no server could tell whether someone had practised today. The naive fixes both fail: asking for notification permission on page load gets declined (and Chrome then quietly suppresses the prompt for the whole site), and iOS Safari only allows Web Push for sites added to the Home Screen.
- **User Insight & Guiding Philosophy**:
  Copy Duolingo's lessons, not its native-app tooling: (1) time the reminder to the user's own habit (~23.5 hours after they practised), (2) treat notifications as a scarce channel — at most one practice reminder a day, quiet hours 22:00–08:00, (3) ask at the moment of highest motivation (just after finishing a sprint), behind our own soft prompt, and (4) back off when reminders are ignored. Fey's voice is curious rather than guilt-driven: the day's topic is the hook.
- **Architectural & Product Landing**:
  1. **Installable app**: `app/manifest.ts` (standalone, olive theme, 192/512 icons) and `public/sw.js`, which handles only `push` and `notificationclick` (no offline caching, so there's no stale-cache risk). It is served with `Cache-Control: no-cache` via `next.config.ts` and registered in production by `components/notifications/ServiceWorkerRegistrar.tsx`.
  2. **Soft-ask after the sprint** (`components/notifications/ReminderOptInCard.tsx` on the completion screen): *"I'll remind you tomorrow around 8:10pm"* → *Remind me* / *Not now*. The native permission dialog only fires from that tap (required on iOS). *Not now* snoozes for 7 days, and a browser-level denial is never re-prompted.
  3. **iOS branch**: iPhone users outside Home Screen mode see a two-step "Share → Add to Home Screen" guide instead of a prompt that can't work.
  4. **Thin server state** (`supabase/migrations/20261125_push_subscriptions.sql`, `app/api/push/subscribe`): one row per device with endpoint, keys, timezone, reminder time, streak and `last_practiced_at`. RLS has no public policies, so writes require the service role key. Every completed sprint PATCHes `last_practiced_at`, which lets the future scheduler skip anyone who already practised. Audio and the rest of the data stay local-first.
  5. **Measurement**: PostHog events `reminder_prompt_shown`, `reminder_opt_in`, `reminder_prompt_dismissed`, `reminder_permission_denied` and `reminder_permission_dismissed`.
  6. **Next steps**: a cron sender with the `web-push` library for the daily and streak-at-risk reminders, then social notifications (trivia challenges, classroom activity), then testing message templates and backing off from inactive users.
- **"Building in Public" Content Takeaway**:
  > *"You don't need a native app to do Duolingo-style reminders. Android Chrome supports Web Push without an install. The real work is asking at the right moment (right after a win, never on page load) and timing the reminder to the user's own habit. We remind you 23.5 hours after you last practised, once a day, and never at night."*

---

## Reminder Sender: Habit-Timed Daily Push, Streak-at-Risk Nudge & Honest Back-Off

- **Date / Phase**: 25 Nov 2026 — Phase 2, Retention Infrastructure (Step 2 of 4)
- **The Problem / Context**:
  Step 1 collected push subscriptions, but nothing sent them. A naive "blast everyone at 7pm" cron ignores time zones and personal habits, pings people who already practised, and wears the channel out until users block notifications. Vercel's Hobby plan only allows daily cron jobs, which is too coarse for per-user timing.
- **User Insight & Guiding Philosophy**:
  Notifications are a limited resource. Each one should be timely (at the user's own practice time), relevant (a topic from the categories they chose, never one outside them), and easy to justify (never after they've practised, never at night). When reminders stop working, say so honestly and stop, instead of nagging, the way Duolingo's famous "these reminders don't seem to be working" message does.
- **Architectural & Product Landing**:
  1. **Pure rules engine** (`lib/reminder-rules.ts`): `planReminder(row, now)` returns `daily | streak_risk | farewell | null` using the user's local time zone. Rules: daily reminder within 60 minutes of `reminder_minutes`; a streak-at-risk nudge between 21:00 and 22:00 only if they practised yesterday but not today; quiet hours 22:00–08:00; at least 90 minutes between notifications; at most two a day. After 5 ignored reminders in a row, one farewell message pauses reminders until the user's next sprint. Scenario tests cover habit windows, quiet hours, the minimum gap, broken streaks, back-off and time zones.
  2. **Content-led copy**: a deterministic topic per user per day, drawn only from their chosen categories, with the topic itself as the hook ("Today's question: How do vector databases enable fast semantic search? You have 90 seconds."). Templates rotate without repeating back-to-back, and each send records its `last_template` as groundwork for step 4's template testing.
  3. **Sender** (`app/api/push/cron`): protected by `CRON_SECRET`, sends with the `web-push` library (VAPID keys), and sets TTL and urgency per kind so a stale daily reminder dies after 4 hours and a streak nudge expires at midnight. It deletes 404/410 subscriptions automatically and supports `?dryRun=1` to preview.
  4. **Scheduler** (`.github/workflows/push-reminders.yml`): GitHub Actions every 15 minutes (free, works on any Vercel plan). The 60-minute window absorbs GitHub's scheduling delays, and manual runs default to dry-run.
  5. **State** (`supabase/migrations/20261126_push_reminder_scheduler.sql`): adds `categories`, `last_daily_sent_at`, `last_risk_sent_at`, `last_template` and `paused_at`. Each sprint's PATCH resets `consecutive_ignored` and clears `paused_at`.
- **"Building in Public" Content Takeaway**:
  > *"Our reminder logic fits in one pure function: is it the user's own practice time, have they already practised, is it night-time, did we ping them recently, and have they ignored us five times in a row? If they have, we tell them we're pausing reminders, and we do. Respecting the channel is what keeps it working."*

---

## Event-Driven Social Push Notifications (Classrooms & Trivia)

- **Date / Phase**: 25 Nov 2026 — Phase 2, Retention Infrastructure (Step 3 of 4)
- **The Problem / Context**:
  Daily reminders help form a solo habit, but the highest-value pings are social: a friend recording their voice in your Classroom, leaving a margin note on your take, answering your Trivia challenge, or finishing a league drop. Without push, asynchronous social loops rely entirely on friends remembering to check back or manually sharing updates on WhatsApp.
- **User Insight & Guiding Philosophy**:
  Social notifications carry real urgency and curiosity, so they should **not** count against the once-a-day practice reminder cap or touch the ignored-reminder back-off counter. At the same time, they must still respect user trust: never notify the person who triggered the event, never wake people up during quiet hours (22:00–08:00 local time), and never slow down API responses.
- **Architectural & Product Landing**:
  1. **Shared Push Delivery Module (`lib/push-sender.ts`)**:
     - Centralizes VAPID setup, single-row delivery with automatic `404`/`410` subscription pruning, and `sendSocialPushToUsers(...)` (deduplicates recipients, excludes the actor, respects quiet hours, batches sends by 25, and leaves daily reminder columns untouched).
     - Refactored `app/api/push/cron/route.ts` to reuse the same delivery helper.
  2. **Non-Blocking Delivery via Next.js `after()`**:
     - Every social trigger runs inside `after(...)` from `next/server` so API responses return immediately while serverless execution stays alive until Web Push delivery completes.
  3. **Classroom Triggers (`app/api/classroom/[code]/route.ts`, `app/api/classroom/submit/route.ts`)**:
     - **Friend joined**: notifies existing members (`"New voice in <Classroom>"`).
     - **Voice recorded (Speak-to-Unlock tailored copy)**: recipients who already recorded that slot get *"Their take is ready to hear"*; recipients who haven't yet get *"Record your 90-second take to unlock and listen."*
     - **Margin note**: notifies the recording's author with a snippet of the note.
  4. **Trivia Triggers (`app/api/trivia/scores/route.ts`, `app/api/trivia/league/score/route.ts`)**:
     - **Head-to-head challenge answered**: notifies prior participants on the same `challenge_id` with the friend's score.
     - **League drop finished**: notifies the league creator and other players in that league, deep-linking straight to `/games/trivia/league/[code]`.
- **"Building in Public" Content Takeaway**:
  > *"The best notification isn't 'come back and study' — it's 'Tunde just recorded Topic 2; record your 90-second take to unlock and listen.' Because our Classrooms are Speak-to-Unlock, every friend's recording becomes a natural curiosity trigger that brings the circle back without nagging."*

---

## Modal Soft-Ask Popup + League & Scheduled-Game Reminders

- **Date / Phase**: 25 Nov 2026 — Phase 2, Retention Infrastructure (UX & League Coverage)
- **The Problem / Context**:
  1. The inline reminder card on the sprint completion screen sat below four other cards (Broadside preview, Constellation ignition, Recall Check, 3-Day Habit Momentum), making it easy to miss without scrolling.
  2. Users who enter Fey through Trivia Leagues, Quant Arena Leagues, or Classrooms might never complete a solo sprint on Day 1, and multi-day leagues needed both instant host-unlock pings and scheduled daily drop reminders.
- **User Insight & Guiding Philosophy**:
  Surface the soft-ask right where motivation peaks — as a focused, dismissible modal popup after a sprint, league drop, or Classroom join — while sharing one unified 7-day snooze so no user is ever prompted twice across flows.
- **Architectural & Product Landing**:
  1. **Contextual Modal Popup (`components/notifications/ReminderOptInCard.tsx`)**:
     - Converted to a centered modal dialog (900ms delay after milestone, Escape/backdrop dismiss, coordinates with NPS feedback so two modals never stack).
     - Supports `context: "sprint" | "league" | "classroom"` with tailored copy, mounted on solo/classroom sprints, Trivia League round summaries, Quant Arena League round summaries, and Classroom detail views.
  2. **Instant Schedule-Advance Pushes**:
     - Trivia League host unlocks next drop or extends league (`PATCH /api/trivia/league`).
     - Classroom host unlocks next topic or member adds topics (`POST /api/classroom/[code]`).
     - Quant Arena league drop completed (`POST /api/mathletics/league/score`).
  3. **Scheduled Daily League Drop Cron (`lib/league-reminders.ts`, `supabase/migrations/20261127_push_league_reminders.sql`)**:
     - Wired into `/api/push/cron`: scans active `strict` / `flexible` multi-day leagues on Day 2+, skips players who already submitted today's drop, and sends at most 1 scheduled league drop reminder per user per local day (09:00–22:00) using `last_league_sent_at`.
- **"Building in Public" Content Takeaway**:
  > *"Don't bury your notification opt-in below the fold — and don't only ask in one feature. A single modal soft-ask with a shared 7-day snooze lets solo learners, Trivia League rivals, and Classroom friends opt in right at their own peak moment without ever nagging."*

---

## Notification Measurement, 10% Holdout Group & Profile Controls

- **Date / Phase**: 26 Nov 2026 — Phase 2, Retention Infrastructure (Step 4 of 4)
- **The Problem / Context**:
  Sending notifications without measuring opens or comparing against an unnotified control group makes it impossible to know whether reminders actually improve retention or just create noise. Users also needed a permanent place to turn notifications on/off, pick their reminder time, or verify delivery without waiting for a sprint to end.
- **User Insight & Guiding Philosophy**:
  Treat notifications as an experiment you can audit and a preference the user fully owns. Measure opens per template cleanly in PostHog, hold out 10% of scheduled reminders (never blocking social alerts) to measure true retention lift, and give every user self-serve controls on `/profile`.
- **Architectural & Product Landing**:
  1. **Push-Open Attribution (`components/analytics/PostHogProvider.tsx`)**:
     - Detects `?source=push&template=...` appended by `public/sw.js`, fires `push_notification_opened` with `{ template, path }`, and strips the tracking params via `history.replaceState` so refreshes and shared links stay clean.
  2. **Deterministic 10% Holdout (`lib/reminder-rules.ts`, `app/api/push/cron/route.ts`)**:
     - `isInReminderHoldout(endpoint)` hashes each endpoint into a stable 10% control cohort skipped by `planReminder(...)` (reported as `holdoutSkipped` in cron output) while social notifications remain unaffected.
  3. **Self-Serve Profile Controls & Test Push (`components/notifications/ReminderSettingsCard.tsx`, `app/api/push/test/route.ts`, `app/api/push/subscribe/route.ts`)**:
     - Mounted on `/profile` with status badge (`Active / Paused / Off / Blocked`), one-tap enable (or iOS Home Screen instructions), Pause/Resume toggle, 30-minute daily reminder time selector (`8:00am`–`9:30pm`), and a rate-limited **Send test** button.
- **"Building in Public" Content Takeaway**:
  > *"Open rates alone lie — people tap notifications out of habit even when reminders don't improve 7-day retention. A deterministic 10% holdout group on scheduled reminders lets us measure real retention lift, while keeping social pings instant for everyone."*

---

## Classroom Full-Circle Completion Celebration & Subtle Extension Nudge

- **Date / Phase**: 27 Nov 2026 — Phase 2, Social Classrooms Retention Loop
- **The Problem / Context**:
  When all participants in a Classroom finished the final topic (e.g., 3/3), the backend auto-marked `status = "completed"`, which hid the active "Syllabus Exhausted" prompt and showed a cold **"Classroom Closed & Archived"** banner instead. There was no distinction between a host manually closing early vs. every member completing the syllabus together, and no celebratory moment before nudging the circle to continue.
- **User Insight & Guiding Philosophy**:
  Finishing a multi-topic Classroom together is a genuine social milestone. Praise the circle first with their collective effort (voices, minutes articulated, notes/stamps exchanged), then offer a warm, low-pressure nudge to keep the momentum going without forcing a new invite link.
- **Architectural & Product Landing**:
  1. **Completion & Collective Stats Helper (`lib/classroom-types.ts`)**:
     - Added `getClassroomCompletionSummary` computing `allMembersFinishedFinalTopic`, `allMembersCompletedEverySlot` ("Full Sweep"), pending final-slot members, total takes, total duration articulated, and total appreciations + margin notes.
  2. **Editorial Circle Complete Card (`app/classroom/[code]/ClassroomDetailClient.tsx`)**:
     - Replaces the archived banner when all members finish the final topic, using `--gold` framing, member avatars, collective recap pills, and a hairline-separated extension footer (`Add +3 Topics` and `Custom Topic`, plus `?extend=1` deep-link support).
     - Preserves the `"Classroom Closed & Archived"` banner only for early manual closes, and refines the individual waiting banner when you finish 3/3 before your friends.
  3. **Hub & Push Alignment (`app/classroom/page.tsx`, `app/api/classroom/submit/route.ts`)**:
     - Completed Classrooms finished by all members now show a gold `All N/N Topics Complete` badge with a direct **Continue Circle** CTA, and the final submission triggers a celebratory `social_classroom_complete` push notification.
- **"Building in Public" Content Takeaway**:
  > *"Auto-archiving a finished group challenge into a cold 'Closed' banner kills the exact moment momentum is highest. Celebrate the full sweep first — total voices, minutes spoken, margin notes — then make adding the next 3 topics a single calm tap."*

---

## Post-Session & In-Room Friend Nudge for Push-Enabled Classroom Circles

- **Date / Phase**: 27 Nov 2026 — Phase 2, Social Classrooms Retention Loop
- **The Problem / Context**:
  After finishing a Classroom topic, a member only had passive automatic notifications or manual WhatsApp link-sharing to bring friends back. Unlike Duolingo's friend nudge loop, there was no intentional, lightweight 1-tap way to personally poke a friend who already opted into notifications.
- **User Insight & Guiding Philosophy**:
  A personal nudge from a friend carries far more social warmth than an automated system ping — as long as it only appears for friends who opted into push notifications, respects their quiet hours, and is rate-limited so it never feels spammy.
- **Architectural & Product Landing**:
  1. **Privacy-Safe Push Capability Lookup (`lib/push-sender.ts`, `app/api/classroom/[code]/route.ts`)**:
     - Added `getPushEnabledUserIds(userIds)` returning only the subset of Classroom member IDs with an active `enabled = true` push subscription (never exposing endpoints/keys).
     - Added `action: "nudge"` on `POST /api/classroom/[code]` with membership verification, a 6-hour per-friend cooldown, quiet-hours awareness (`quietSkipped`), and `social_classroom_nudge` push delivery.
  2. **Duolingo-Style Nudge Touchpoints (`store/useClassroomStore.ts`, `app/session/[id]/page.tsx`, `app/classroom/[code]/ClassroomDetailClient.tsx`)**:
     - **Post-Session (`StageComplete`)**: Right after submitting a Classroom take, surfaces a **"Your Take Is Live · Nudge Your Circle"** card for pending friends with notifications enabled.
     - **In-Room (`ClassroomDetailClient`)**: Upgrades the `"Waiting on"` list once you've recorded your take with inline 1-tap **Nudge** buttons (`Nudge` → `Nudged`, persisted across the 6-hour cooldown).
- **"Building in Public" Content Takeaway**:
  > *"Automated reminders tell you the app misses you. A 1-tap 'Sammy nudged you on Topic 2' tells you your friend is actually waiting to hear your voice. Gating the Nudge button to push-enabled friends with a 6-hour cooldown and quiet-hours check keeps it magical instead of noisy."*


---

## Classroom Deep-Linking, Public Classrooms & Zero-Friction Public Topic Primers

- **Date / Phase**: 02 Dec 2026 — Phase 2, Social Classrooms & Organic News-Jacking Distribution
- **The Problem / Context**:
  All Classroom share buttons (`Copy Link`, `Invite on WhatsApp`, `Share on X`) and server-side `generateMetadata` hardcoded `/classroom/[code]` and Topic 1 (`slots[0]`), ignoring whichever topic the user was currently viewing. Even more importantly, when a real-world conversation broke online (e.g., INEC and OCR technology in Nigeria) about a topic a scholar had already studied in a private Classroom a week earlier, sharing the raw Classroom link with strangers backfired: private circles are capped at 8 friends and gate visitors behind a "Join Classroom" wall instead of giving them the foundational brief and curated sources they came for.
- **User Insight & Guiding Philosophy**:
  Separate **private circle collaboration** from **public knowledge sharing**, while keeping voice privacy consent-first. A scholar should be able to: (1) share a **Public Topic Primer** for any individual topic so anyone online can read the foundation and curated sources with zero sign-up wall, (2) optionally toggle their own Classroom to **Public** so visitors can browse the entire syllabus, and (3) opt-in per topic to attach *their own* 90s voice explainer publicly without ever exposing a friend's private recording.
- **Architectural & Product Landing**:
  1. **Zero-Migration Visibility & Per-Take Consent (`lib/classroom-types.ts`, `lib/classroom-db.ts`, `app/api/classroom/[code]/route.ts`, `store/useClassroomStore.ts`)**:
     - Added `isPublic` on `Classroom` (mirrored on the host's `ClassroomMember.classroomPublic` inside the existing `members` JSONB column) and `publicAudioUserIds?: string[]` on `ClassroomSlot` (inside `slots` JSONB), requiring zero SQL migrations across both dedicated `classrooms` and event-sourced fallback tables.
     - Added `set_visibility` (host-only) and `toggle_public_audio` (per-member opt-in for their own recorded slot) actions.
  2. **Public Topic Primer Route (`app/classroom/[code]/topic/[slot]/page.tsx`, `TopicPrimerClient.tsx`)**:
     - Public, zero-login editorial page displaying the topic question, `"Studied by ..."` attribution, foundational brief, comprehension check, and curated sources via `/api/ai/research`, plus dynamic per-topic OG/X metadata.
     - Strictly filters audio server-side via `isSubmissionPublicOnSlot` so only explicitly opted-in takes are ever rendered, ending with Feynman CTAs (`Try a 90s Take` and `Start a Classroom`).
  3. **Deep-Linking & Dual Share Controls (`app/classroom/[code]/page.tsx`, `ClassroomDetailClient.tsx`)**:
     - Added `?topic=N` query-param deep-linking (synced on tab switch via `history.replaceState` and reflected in `generateMetadata`).
     - Kept the top Classroom Header for whole-classroom sharing (`/classroom/[code]`), added a host `Private Circle` / `Public Classroom` toggle, added a contextual `Share Topic N` tray inside the Topic Card (Public Topic Primer vs. Direct Classroom Topic Link), and added a 1-click `Private Take` / `Public on Primer` toggle next to `1x Speed` and `Re-record`.
- **"Building in Public" Content Takeaway**:
  > *"When a trending news debate hits a topic you studied with a friend last week, nobody on X wants to join your private 8-person study group — they want a 2-minute foundation + curated sources to follow the thread. Turning every Classroom topic into a zero-login Public Topic Primer (with opt-in voice explainers) turns private learning into organic public distribution."*


---

## One-Click PWA Install & Zero-Friction Daily Calendar Reminders

- **Date / Phase**: 02 Dec 2026 — Phase 2, Habit Retention & App-Like Distribution
- **The Problem / Context**:
  Fey already had Web Push notifications, a Web App Manifest, and a service worker, yet users had no obvious way to install Fey to their dock, taskbar, or home screen — and Web Push alone fails when browser permissions are blocked, unsupported, or not yet installed on iOS Safari.
- **User Insight & Guiding Philosophy**:
  Meet users where their daily habits already live. Pairing a **one-click "Install Fey as an app" flow** (putting Fey one tap away in its own standalone window) with a **zero-permission daily calendar reminder** (Apple/Outlook `.ics` + Google Calendar recurring event with a link back to Fey) creates a reliable habit loop across every device without nagging.
- **Architectural & Product Landing**:
  1. **Global Install Prompt Capture (`lib/pwa-install.ts`, `components/notifications/ServiceWorkerRegistrar.tsx`)**:
     - Captures `beforeinstallprompt` and `appinstalled` once at the root layout so the native install prompt is never missed across route transitions, with automatic standalone hiding, 14-day snooze on dismissal, and tailored 2-step guides for iOS Safari (*Add to Home Screen*) and macOS Safari (*Add to Dock*).
  2. **Zero-Backend Daily Calendar Reminders (`lib/calendar-reminder.ts`, `components/notifications/CalendarReminderCard.tsx`)**:
     - Generates RFC 5545 `.ics` files (`RRULE:FREQ=DAILY`, floating local time, `VALARM` at start, deep link to `/?source=calendar`) for Apple Calendar/Outlook and pre-filled recurring Google Calendar links with `ctz` timezone pinning.
  3. **Three-Touchpoint Integration & Manifest Polish (`app/session/[id]/page.tsx`, `app/profile/page.tsx`, `components/notifications/ReminderSettingsCard.tsx`, `app/page.tsx`, `app/manifest.ts`)**:
     - Surfaced inline on the post-sprint completion screen, inside Profile settings alongside Web Push reminders, and as a subtle dismissible banner on the Dashboard. Removed `orientation: "portrait"` from `app/manifest.ts` for desktop window resizing and added a `maskable` 512px icon entry for Android.
- **"Building in Public" Content Takeaway**:
  > *"Browser push permissions get blocked half the time. Putting a repeating 10-minute calendar block in the user's own Apple/Outlook/Google Calendar — plus a one-click 'Install as an app' button right after their first completed take — builds a real daily habit with zero backend cron jobs."*


---

## Single-Account Email Deduplication Across Devices

- **Date / Phase**: 02 Dec 2026 — Phase 2, Multi-Device Cloud Sync & Account Integrity
- **The Problem / Context**:
  When a user who already registered on one device (e.g. laptop) opened Fey on a second device (e.g. phone) and entered their same email in the **Sign Up** form, Supabase's default anti-enumeration behavior returned a fake `user` object with `identities: []` and `session: null` instead of an error. `signUpWithEmail` did not check for empty `identities`, and `public.user_profiles` lacked a unique index on `lower(email)`, allowing two separate profiles to be linked to the same email address.
- **User Insight & Guiding Philosophy**:
  One email must always map to one scholar profile across laptop, phone, and installed PWA windows. If a user accidentally tries to register with an email that already exists, Fey should never silently fork a second profile — it should seamlessly merge if the password matches, or guide them straight to Sign In.
- **Architectural & Product Landing**:
  1. **Duplicate-Signup Detection & Seamless Merge (`lib/auth-sync.ts`, `store/useAppStore.ts`)**:
     - `signUpWithEmail` now detects both explicit `"already registered"` errors and Supabase's obfuscated `identities.length === 0` response.
     - If the entered password matches the existing account, it transparently signs in and merges local + cloud progress into the single canonical `auth.users` ID; otherwise it returns `emailExists: true` without creating a profile.
  2. **Auto-Switch to Sign In (`components/auth/PreserveScholarshipModal.tsx`, `app/profile/page.tsx`)**:
     - Both registration forms automatically flip to **Sign In** mode with the email pre-filled whenever `emailExists` is returned.
  3. **Database-Level Guard (`supabase/migrations/20261202_unique_profile_email.sql`, `supabase/schema.sql`)**:
     - Added an idempotent deduplication migration + `CREATE UNIQUE INDEX user_profiles_email_unique_idx ON public.user_profiles (lower(email))` so Postgres enforces 1 email = 1 profile permanently.
- **"Building in Public" Content Takeaway**:
  > *"Supabase's `auth.signUp()` intentionally hides duplicate emails by returning a fake user with `identities: []`. If you don't check `user.identities.length === 0` AND put a `UNIQUE (lower(email))` index on your profiles table, users installing your app on their phone will silently split into two accounts."*


---

## Streamlined Two-Step Post-Session Flow & "Always Skip Reflection"

- **Date / Phase**: 03 Dec 2026 — Phase 2, Post-Session UX & Cognitive Load Reduction
- **The Problem / Context**:
  User feedback flagged that the post-session completion screen felt cluttered and overwhelming: 11–12 stacked cards competed with equal visual weight (inline Note Preview with 5 share buttons, separate Copy Text Card, Constellation banner, Recall Check, Achievements, 3-Day Habit Momentum, Push Reminder, Calendar Reminder, Install App, and Queue Tomorrow's Topic), burying `Back to Dashboard` two screen heights down. Meanwhile, the Reflection step had two identical skip buttons (`Skip >` and `Skip Reflection >`) with no way to opt out permanently.
- **User Insight & Guiding Philosophy**:
  Keep the curated post-session actions, but respect the user's mental energy right after speaking. Separate **celebration & proof** from **tomorrow's planning** so each screen has one clear focus and an immediate exit above the fold—and let users who prefer a faster cadence permanently skip Reflection without friction.
- **Architectural & Product Landing**:
  1. **Persistent "Always skip reflection" (`store/useAppStore.ts`, `app/session/[id]/page.tsx`, `app/profile/page.tsx`)**:
     - Added `settings.alwaysSkipReflection` (default `false`), surfaced as `Always skip reflection` at the bottom of `StageReflection` (keeping top-right `Skip` for one-time skips) and as a toggle in **Profile → Session preferences**.
     - When enabled, `handleSpeakDone` passes speaking duration and audio blob directly into `handleReflectionDone` and updates the progress header to `Research → Speak → Done`.
  2. **Two-Step `StageComplete` Flow (`app/session/[id]/page.tsx`)**:
     - **Step 1 (Session Summary)**: Compact hero + `+XP` / `Day Streak` tiles, unified inline chips for unlocked achievements and Constellation link, the 3-Question Recall Check card, a single-row `Share Note` (opening `ShareNoteModal`) + `Save Topic` utility bar, and immediately visible `Plan Tomorrow` / `Back to Dashboard` CTAs.
     - **Step 2 (Set Up Tomorrow)**: Slim 1-row 3-Day Habit Momentum strip, `Queue Tomorrow's Topic` with difficulty switcher, and a single `CalendarReminderCard` (removing duplicate inline share blocks and the redundant `InstallAppCard` from the sprint completion stack).
- **"Building in Public" Content Takeaway**:
  > *"Retention features die when you stack 10 of them on one completion screen. Splitting 'celebrate today' from 'plan tomorrow' into two calm steps—and letting power users toggle 'Always skip reflection'—kept every curated action while cutting post-session cognitive load in half."*


---

## Display-Layer Option Shuffling & Resume-in-Place Anti-Cheat Across All Quiz Modes

- **Date / Phase**: 03 Dec 2026 — Phase 2, Competitive Integrity & Fair Play
- **The Problem / Context**:
  Playtester feedback revealed two competitive-integrity bugs across Trivia and Quant Arena (Mathletics):
  1. **Option-A Bias**: 55.8% of raw trivia questions (589 of 1,055) had `answer: 0` (Option A) and only 1.4% (15) had `answer: 3` (Option D), and quiz UIs rendered `q.options` in raw array order. Mutating raw option order in `lib/trivia-questions.ts` would have broken historical league scores and accepted answer-contest overrides in Supabase.
  2. **Hard-Refresh Replay Loophole**: Hard-refreshing mid-quiz restarted Solo/Challenge Trivia, Solo/Challenge Mathletics, and Mathletics Leagues from Question 1 with a fresh timer, letting players preview answers and replay for a perfect score. Even Trivia Leagues only tracked `in_flight` state in `localStorage` (not synced to the server until completion).
- **User Insight & Guiding Philosophy**:
  Match how production daily/competitive quiz games (Wordle, Quizizz, Kahoot, Chess.com) balance **fairness** with **resilience**: never let a hard refresh replay a seen question or reset a timer, never punish an accidental mobile refresh with an instant forfeit if time remains, and keep canonical indices immutable for server grading and retroactive contest overrides.
- **Architectural & Product Landing**:
  1. **Seeded Fisher-Yates Display Permutation (`lib/trivia-questions.ts`, `TriviaGameClient.tsx`, `LeagueArenaClient.tsx`, `VatarTriviaClient.tsx`, `ResearchQuizCard.tsx`)**:
     - Added `getDisplayOptionOrder(options, seedKey)` to permute display order uniformly across A/B/C/D (~25% each) while passing canonical indices to grading, league storage, and `isAnswerAccepted()`. Pins `"All of the above"` / `"None of the above"` options to the final slot.
  2. **Resume-in-Place + Wall-Clock Timers (`lib/quiz-session-guard.ts`, `LeagueArenaClient.tsx`, `MathleticsLeagueClient.tsx`, `TriviaGameClient.tsx`, `MathleticsGameClient.tsx`)**:
     - Persists `startTime`, `questionStartedAt`, `questionIds`, and answered results on every click. On hard refresh, resumes at the exact next unanswered question with real wall-clock elapsed time deducted (auto-marking any expired question `-1` and advancing).
  3. **Server-Side Incremental Checkpoints (`app/api/trivia/league/score/route.ts`, `app/api/mathletics/league/score/route.ts`)**:
     - Added `inProgress: true` checkpoints (separate 40/min rate-limit bucket, no social push notifications) fired on each answered league question so even incognito or cross-device switches cannot replay Q1.
- **"Building in Public" Content Takeaway**:
  > *"Never shuffle your canonical question bank in place if you store answer indices in a database—permute at the display layer with a seeded Fisher-Yates map. And never trust `setInterval` for quiz timers: store wall-clock timestamps + incremental server checkpoints so a hard refresh resumes on the exact next question instead of restarting Q1."*


---

## Quant League Checkpoint Progression & Read-Time Score Self-Healing

- **Date / Phase**: 07 Dec 2026 — Phase 2, Competitive Integrity & Live Standings Reliability
- **The Problem / Context**:
  After introducing incremental `inProgress: true` server checkpoints for Quant (Mathletics) leagues, live standings began freezing at `1/1` correct even when players completed all 10 questions and accumulated 400+ agility points. Two defects in `persistMathleticsScoreRow` (`lib/mathletics-db.ts`) caused this:
  1. **Stale `total_questions` & `agility_score` on update**: After Q1 created the row with `total_questions: 1`, subsequent `.update()` calls omitted `total_questions` and `agility_score`. Because `normalizeMathleticsScore` clamps `score` to `totalQuestions`, every finished day was capped at `1/1` in the UI even though `question_results` held all 10 answers.
  2. **Strict points-only advancement gate**: The update guard (`score.points > prior.points`) skipped writes whenever a later answer was wrong or timed out (0 points added), freezing the row mid-round and blocking the final submission if the last question was missed.
- **User Insight & Guiding Philosophy**:
  Anti-cheat checkpoints must never corrupt the scoreboard they are meant to protect. When a schema bug freezes historical rows, players shouldn't have to replay a day or wait on a manual database backfill—the read layer should deterministically self-heal from the authoritative per-question log.
- **Architectural & Product Landing**:
  1. **Monotonic Progress Updates (`lib/mathletics-db.ts`, commit `62c5499`)**:
     - Updated `persistMathleticsScoreRow` to advance an existing `(league_code, user_id, day_number)` row whenever `newPoints > priorPoints` **or** points are tied and more questions have been answered (`newAnswered > priorAnswered`).
     - Added `total_questions` to every update payload and conditionally updated `agility_score` only on `mathletics_scores` (preserving compatibility with the `league_scores` fallback table).
  2. **Zero-Migration Read-Time Self-Healing (`lib/mathletics-league.ts`, commit `62c5499`)**:
     - Enhanced `normalizeMathleticsScore` to derive `totalQuestions` and `score` using `Math.max` against `questionResults.length` and `questionResults.filter(r => r.correct).length`, and `points` from `Math.max(points, agilityScore)`. Existing frozen `1/1` rows immediately display their true counts on next read without a DB migration.
- **"Building in Public" Content Takeaway**:
  > *"When you add anti-cheat checkpoints that create a DB row on Question 1, make sure your upsert advances on **progress** (questions answered), not just **score**—otherwise a wrong final answer freezes the whole round. And if you store per-question results alongside summary columns, your normalizer can self-heal past rows on read with zero migrations."*


---

## Unified Live Arenas Hub Across Trivia, Quant, and Online Articulate

- **Date / Phase**: 07 Dec 2026 — Phase 2, Parlor Discoverability & Cross-Game Navigation
- **The Problem / Context**:
  The `Live Arenas` card at the top of `/games` (`components/games/ActiveArenasShowcase.tsx`) only surfaced Naija Trivia friendship leagues and 1v1 challenges. Players competing in multi-day Quant (Mathletics) leagues or returning to an active Online Articulate room had no visibility on `/games` and had to drill into each individual game page to find their active sessions.
- **User Insight & Guiding Philosophy**:
  `/games` is the front door to the entire Fey Parlor. If a player has an unfinished daily drop in Quant, a pending drop in Trivia, or a live Articulate room with friends waiting, all of them belong in one unified **Live Arenas** tray ordered by urgency—not siloed by game engine.
- **Architectural & Product Landing**:
  1. **Cross-Game Arena Aggregation (`components/games/ActiveArenasShowcase.tsx`, commit `7cf4b77`)**:
     - Added local + cloud hydration for active Quant leagues (`/api/mathletics/league`) alongside Trivia leagues and challenges, merging local and cloud scores to compute each day's status, rank, and points.
     - Tagged every arena card with a subtle game identifier (`Trivia`, `Quant`, `Articulate`) and ordered the unified grid by urgency: pending daily drops → live Articulate matches → Articulate lobbies → completed-today leagues → active challenges, capped at 6 visible cards with a `"Show all N arenas"` toggle.
  2. **Device-Local Articulate Room Registry (`lib/articulate-recent.ts`, `app/play/room/[code]/page.tsx`, commit `7cf4b77`)**:
     - Added a lightweight `localStorage` registry (`fey_articulate_recent_rooms`) updated on room join and cleared on leave/kick.
     - On `/games` load, `ActiveArenasShowcase` re-fetches live state from `/api/articulate/room?code=...` for each recent room, displays live team scores or lobby status with a one-tap **Rejoin** action and dismiss (`X`) button, and automatically prunes rooms that are `game_over`, 404, kicked, or inactive for >24 hours.
- **"Building in Public" Content Takeaway**:
  > *"Don't make players hunt through 4 sub-menus to find the game they're already playing. A unified 'Live Arenas' tray that pulls pending daily drops, live multiplayer rooms, and open challenges into one urgency-sorted shelf turns a collection of mini-games into one cohesive parlor."*


---

## De-"Vibe-Coding" the Public Landing Page (`/about`): Alternating Print Bands, De-Boxing & Unified Geometry

- **Date / Phase**: 08 Dec 2026 — Phase 2, Brand Craft & Public Conversion Polish
- **The Problem / Context**:
  Users kept giving feedback that Fey's landing page felt "obviously vibe-coded." At first we suspected the warm archival parchment color, but benchmarking against another crafted speaking MVP (`withcadence.xyz`, which uses nearly the exact same warm paper palette) revealed the real culprits: nested `rounded-2xl` cards inside cards ("box-itis"), Lucide icons inside tinted rounded squares on every section, pill/badge soup, heavy bold headings everywhere, a floating `You dey feel am? | Safety` widget overlapping the hero card on desktop, duplicate "How it works" steps, a CSS Grid `min-w-0` overflow clipping Friend Classrooms on 390px phones, lazy-loaded SVG avatars showing blank in headless captures, and an uncollapsed 9-question FAQ inflating mobile page height.
- **User Insight & Guiding Philosophy**:
  Warm archival paper is an asset, not a liability—what signals human craft is **restraint, rhythm, and consistency**. Replacing nested boxes with alternating full-bleed paper/sand/dark-ink bands, lighter Lora display typography, hairline rules, and one unified corner geometry (`rounded-xl` cards + `rounded-lg` controls) keeps Fey warm and inviting while eliminating generic AI-Tailwind tells.
- **Architectural & Product Landing**:
  1. **Alternating Editorial Bands (`components/marketing/LandingPageView.tsx`)**:
     - Replaced stacked rounded cards with full-bleed alternating bands (`#F7F5F0` archival limestone ↔ `#EFECE5` warm sand ↔ `#16190D` deep archival ink for **"Why Fey exists"** and the closing CTA/footer).
     - Replaced the 4 boxed "How it works" cards and 4 boxed "Who it's for" cards with hairline-divided typographic columns and ledgers; removed nested outer wrappers around Archetypes and the 23-Discipline Explorer.
     - Wrapped the 9-question FAQ inside a native `<details>` collapsible section (zero JS, stays 100% SSR + JSON-LD crawlable while cutting ~600px off mobile scroll).
  2. **Unified Warm Geometry & Interruptible Widgets (`LandingTopicSpinner.tsx`, `ParlorShowcaseDeck.tsx`, `InteractiveCategoryExplorer.tsx`, `InteractiveClassroomPreview.tsx`)**:
     - Unified every showcase card to `rounded-xl` + warm `--border` + `4px` top accent rule and controls to `rounded-lg`.
     - Removed the duplicate 3-step checklist from the idle Hero Spinner, trimmed the 16th orphan discipline pill so the grid sits in 2 balanced rows, fixed the mobile `min-w-0` CSS Grid right-edge clipping in Friend Classrooms, removed `loading="lazy"` on tiny 2KB local SVG avatars, and switched blocking `AnimatePresence mode="wait"` to `mode="popLayout"` with velocity-aware touch swiping.
  3. **Mobile Nav & Clean Hero (`LandingMobileMenu.tsx`, `components/ui/AppLayout.tsx`)**:
     - Added a lightweight `sm:hidden` mobile menu popover (`origin-top-right`, Escape/outside-click close) so phone visitors can reach every landing section, and hid `<FloatingFeedbackWidget />` on public landing routes (`/about` and un-onboarded `/`) so it never overlaps the hero card.
  4. **Signed-In Home Page Alignment (`app/page.tsx`)**:
     - Applied the same editorial de-boxing pass to the logged-in dashboard: made **Today's Topic** the single elevated broadside card (`rounded-xl`, `#FCFBF8`, `4px` burgundy top rule), converted **Daily Quests** into a 3-row hairline notebook checklist, de-boxed **Study Stats**, **Your Parlor Stats**, **Recent Sprints**, **Achievements**, and passive Classroom/Parlor nudges onto the archival paper canvas, while keeping the 4 expressive emoji artwork game cards on **The Parlor** tab intact.
- **"Building in Public" Content Takeaway**:
  > *"When people say your app looks 'vibe-coded,' it's rarely your color palette. It's box-in-box-in-box Tailwind cards, Lucide icons inside tinted rounded squares, and 4 pills per card. Swapping half our boxes for alternating paper bands, hairline rules, and lighter serif display type made Fey feel hand-built in one afternoon."*


---

## Friend Streaks: Zero-Link Mutual Accountability Pacts & Peer-Voice Notifications

- **Date / Phase**: 08 Dec 2026 — Phase 2, Social Retention & Web Push Loop
- **The Problem / Context**:
  Fey's existing Web Push reminders were strictly solo ("Your daily topic is ready") or tied to single-event games. Meanwhile, friends who already played Trivia Challenges, Trivia Leagues, Quant Leagues, or Classrooms together had no way to keep each other accountable across days without manually pasting WhatsApp links every time.
- **User Insight & Guiding Philosophy**:
  If you've already played a game or shared a Classroom with someone on Fey, they should automatically appear as a contact. Starting a 7-, 14-, or 30-day **Friend Streak** should require zero link-sharing — just a mutual opt-in, an account, and notifications enabled — with any Fey activity (Speaking Sprint, Trivia, Quant, or Articulate) counting for the day, and reminders written in a warm, encouraging peer voice that turns slightly more pressing late at night before quiet hours.
- **Architectural & Product Landing**:
  1. **Schema (`supabase/migrations/20261208_friend_streaks.sql`)**:
     - Added `public.friend_streaks` with deterministic `pair_key`, mutual `pending → active` opt-in, `target_days` (`7 | 14 | 30`), per-player local activity dates, 12-hour manual nudge rate-limiting, and per-window scheduled push tracking.
  2. **Auto-Contacts & Core Rules (`lib/friend-streaks.ts`, `app/api/friend-streaks/route.ts`)**:
     - Automatically derives contacts from shared history across `league_scores`, `mathletics_scores`, `trivia_scores`, and `classrooms`, enriched with `user_profiles` and live Web Push readiness (`getPushEnabledUserIds`).
     - Supports `invite`, `accept`, `decline`, `end`, `nudge` (12h cooldown), and automatic `checkin` (capped at 5 active Friend Streaks per user).
     - Fires instant non-blocking peer pushes via `after(...)` when a friend invites, accepts, plays first today, or locks in a shared day.
  3. **Scheduled Peer-Voice Cron (`lib/friend-streak-reminders.ts`, `app/api/push/cron/route.ts`)**:
     - Wired into the existing 15-minute reminder cron with two timezone-aware windows respecting `22:00–08:00` quiet hours: an encouraging afternoon nudge (`14:00–17:30`) and a slightly pressing evening nudge (`20:30–21:45`), capped at 1 Friend Streak push per user per window.
  4. **Universal Activity Check-In & Streak Calendar UI (`store/useAppStore.ts`, `lib/push-notifications.ts`, `components/ui/FriendStreaksTab.tsx`, `components/ui/StreakCalendarModal.tsx`, `app/page.tsx`)**:
     - Hooked `syncFriendStreakCheckin` (deduplicated once per user per local day) into all 5 `advanceStreakState` call sites so any Fey activity counts automatically.
     - Added a `Calendar | Friend Streaks` tab switcher to `StreakCalendarModal` (plus `Earlier / Later` month browsing for the calendar) with a readiness checklist, incoming invites, active progress bars, 1-tap Nudge, and `/?calendar=friends` deep-linking from push notifications.
- **"Building in Public" Content Takeaway**:
  > *"The best friend graph is the one your users already built by playing together. By auto-deriving contacts from shared Trivia leagues, Quant duels, and Classrooms, starting a 30-day Friend Streak on Fey takes one tap — no invite links, just a mutual opt-in and reminders that sound like your friend nudging you before midnight."*


---

## Self-Hosted 5-Minute Reminder Cron via Supabase `pg_cron` + Opt-In & Holdout Fixes

- **Date / Phase**: 08 Dec 2026 — Phase 2, Web Push Reliability & Retention
- **The Problem / Context**:
  Users noticed that Fey's daily practice reminders were not arriving at their chosen time (e.g., 3:30pm). Live inspection of GitHub Actions (`push-reminders.yml`, scheduled `*/15 * * * *`) revealed that GitHub heavily throttles frequent `schedule` crons on free repositories — runs were firing only 2–3 times per day with **6 to 13 hour gaps**. Because `DAILY_WINDOW_MIN` is 60 minutes, any reminder falling in those gaps silently missed its window and never fired. In addition, three app-side issues compounded the confusion: (1) `subscribeToReminders()` stamped `last_practiced_at = now` on every opt-in (suppressing same-day reminders when enabled from `/profile`), (2) `isInReminderHoldout()` silently excluded 10% of subscriptions even when `/profile` showed `ACTIVE`, and (3) `/profile` didn't explain when today's reminder was intentionally skipped because the user had already practiced.
- **User Insight & Guiding Philosophy**:
  *"Why can't I build the cron job for Fey instead of outsourcing?"* Because Vercel Hobby is serverless and limits native crons to once per day, Next.js can't run its own background loop — but Fey already owns an always-on Postgres server in Supabase. Moving the 5-minute trigger into Supabase `pg_cron` + `pg_net` keeps the entire reminder pipeline self-owned, version-controlled in `supabase/migrations/`, and immune to GitHub Actions throttling with zero new vendors.
- **Architectural & Product Landing**:
  1. **Supabase `pg_cron` + `pg_net` Scheduler (`supabase/migrations/20261208_push_reminders_pg_cron.sql`)**:
     - Added an idempotent SQL migration creating `public.trigger_fey_push_reminders()` (`SECURITY DEFINER`, revoked from `PUBLIC`) that reads `fey_cron_secret` (and optional `fey_base_url`) from `vault.decrypted_secrets` and POSTs `/api/push/cron` every 5 minutes (`*/5 * * * *`) via `net.http_post`.
     - Retained `.github/workflows/push-reminders.yml` as a backup and manual `?dryRun=1` trigger.
  2. **Accurate `last_practiced_at` on Subscribe (`lib/push-notifications.ts`, `app/api/push/subscribe/route.ts`, `components/notifications/ReminderOptInCard.tsx`, `components/notifications/ReminderSettingsCard.tsx`)**:
     - Made `lastPracticedAt` explicit instead of defaulting to `new Date().toISOString()` on every opt-in: post-sprint opt-ins pass `now`, `/profile` passes `now` only if `streak.lastDate === todayStr()` (otherwise `null`), and background subscription syncs leave existing `last_practiced_at` untouched.
  3. **Opt-In Holdout Gate & Transparent Schedule Copy (`lib/reminder-rules.ts`, `components/notifications/ReminderSettingsCard.tsx`, `app/profile/page.tsx`)**:
     - Gated the 10% holdout group behind `FEY_REMINDER_HOLDOUT_ENABLED=1` so early users who explicitly enable reminders always receive them.
     - Added a clear status line under the `/profile` time selector stating whether the next reminder arrives today or tomorrow (when the user has already practiced today).
- **"Building in Public" Content Takeaway**:
  > *"Never trust GitHub Actions `*/15 * * * *` for user-facing reminders — ours was silently running 6 to 13 hours late, missing every 60-minute send window. If you're on Vercel Hobby + Supabase, `pg_cron` + `pg_net` + Vault gives you an exact 5-minute cron you own inside your own database, with zero third-party cron services."*


---

## Global Friend Streak Invite Banner on Login + Immediate High-Urgency Push Linking

- **Date / Phase**: 08 Dec 2026 — Phase 2, Social Loop Visibility & Push Reliability
- **The Problem / Context**:
  Incoming Friend Streak invites were only visible if the recipient manually opened their Streak Calendar and switched to the Friend Streaks tab. In addition, if a user enabled notifications before signing in, their `push_subscriptions.user_id` could remain unlinked until they visited the Friend Streaks tab, causing instant invite push notifications to miss their device. Meanwhile, iOS Chrome users saw Safari-only setup instructions and the Friend Streaks list displayed developer jargon (`Push ready`).
- **User Insight & Guiding Philosophy**:
  Social invites should never hide inside a nested modal tab — the moment someone logs in (or switches back to Fey), an incoming Friend Streak invite should surface immediately as a clean banner with 1-click Accept/Decline, alongside an immediate high-urgency Web Push when the invite is sent.
- **Architectural & Product Landing**:
  1. **Global Login Invite Banner (`components/notifications/FriendStreakInviteBanner.tsx`, `components/ui/AppLayout.tsx`)**:
     - Mounted at the top of the signed-in app shell so incoming Friend Streak invites appear on login (and refresh on window focus/visibility) across every page, with direct `Accept`, `Decline`, and session-scoped dismiss controls.
     - Automatically links any already-granted browser push endpoint to `authUserId` via `PATCH /api/push/subscribe` on login so social pushes always resolve to the user's device.
  2. **High-Urgency Social Push (`lib/push-sender.ts`, `app/api/friend-streaks/route.ts`, `app/api/push/subscribe/route.ts`)**:
     - Added `userId` support to `PATCH /api/push/subscribe` and `urgency` support to `sendSocialPushToUsers(...)`, sending Friend Streak invite pushes with `urgency: "high"`.
  3. **Post-Game Friend Streak Nudge + Bundled Notification Opt-In (`components/notifications/PostGameFriendStreakModal.tsx`, `LeagueArenaClient.tsx`, `MathleticsLeagueClient.tsx`, `TriviaGameClient.tsx`, `ClassroomDetailClient.tsx`)**:
     - Added a post-game modal shown after finishing a Trivia League, Quant League, Trivia Challenge, or Classroom session with friends, pre-selecting a friend from the game just played (with `7d / 14d / 30d` goal pills, 7-day dismiss snooze, and automatic fallback to `ReminderOptInCard` when no eligible friend exists so two modals never stack).
     - Bundled 1-tap `subscribeToReminders(...)` directly into both the post-game *"Start streak & turn on alerts"* button and the login invite banner's **Accept** button on Android/Desktop; on iPhone browser tabs, lets the streak be created immediately and displays 3-step Home Screen instructions + a 1-tap WhatsApp ping fallback when the friend hasn't enabled alerts yet, before redirecting to `/?calendar=friends`.
  4. **Plain-Language UX Polish (`components/ui/FriendStreaksTab.tsx`, `components/notifications/ReminderSettingsCard.tsx`)**:
     - Replaced `Push ready` with `Notifications on` and updated the iOS Home Screen instructions to cover both Safari and Chrome plus Step 3 (*"Open Fey from your Home Screen to turn on notifications"*).
- **"Building in Public" Content Takeaway**:
  > *"If a friend invites you to a 7-day streak and the invite only lives inside a sub-tab of a calendar modal, nobody will ever accept it. Surface social invites at the top of the app the second they log in, and link their push subscription automatically on sign-in."*


---

## Web Push RFC 8030 `Topic` Header Normalization (Fixed Silent Friend Streak Push Failures)

- **Date / Phase**: 08 Dec 2026 — Phase 2, Web Push Reliability
- **The Problem / Context**:
  Manual Friend Streak nudges (and invites, accepts, check-ins, and scheduled Friend Streak pushes) were failing silently and never arriving on devices. Inspection of `node_modules/web-push/src/web-push-lib.js` showed that `web-push` enforces RFC 8030 strictly on `options.topic`: at most **32 characters** from the URL-safe Base64 set (`[A-Za-z0-9_-]`). Because `lib/push-sender.ts` passed `topic: payload.tag` directly, tags like `friend-streak-nudge-${pairKey}` (~95 chars containing `::`) caused `webpush.sendNotification()` to throw synchronously before any HTTP request was sent.
- **User Insight & Guiding Philosophy**:
  Any notification tag (including composite UUID pair keys) must be safe for delivery at the shared transport layer rather than relying on every caller to remember RFC 8030 header constraints.
- **Architectural & Product Landing**:
  1. **Shared Topic Sanitizer (`lib/push-sender.ts`)**: Added `toWebPushTopic(tag)` which keeps valid short tags (`^[A-Za-z0-9_-]{1,32}$`) verbatim and deterministically SHA-256 `base64url`-hashes anything longer or containing invalid characters into 32 compliant characters.
  2. **High-Urgency, Quiet-Hours-Exempt Manual Friend Actions (`app/api/friend-streaks/route.ts`)**: Upgraded manual `invite`, `accept`, and `nudge` pushes to `urgency: "high"` with `respectQuietHours: false` so direct friend taps (such as a late-night pre-midnight streak nudge) deliver immediately like a chat message, while all automated cron reminders continue to respect `22:00–08:00` quiet hours.
- **"Building in Public" Content Takeaway**:
  > *"The sneakiest Web Push bug: RFC 8030 limits the `Topic` header to 32 URL-safe Base64 characters. Pass a UUID-based tag like `friend-streak-nudge-<uuid>::<uuid>` and `web-push` throws before making a single network call. Hash long tags into 32 `base64url` chars inside your shared sender once, and every notification across the app works."*


---

## Cookie-Backed SSR Onboarding Hint (Eliminated Landing Page Flash on Refresh)

- **Date / Phase**: 08 Dec 2026 — Phase 2, Perceived Performance & Polish
- **The Problem / Context**:
  Both the public marketing landing page (`<LandingPageView />`) and the signed-in dashboard share the `/` route, while `isOnboarded` lives only in `localStorage` via Zustand `persist`. Because Next.js SSR cannot read `localStorage`, both `app/page.tsx` and `components/ui/AppLayout.tsx` guarded initial render with `if (!mounted || !isOnboarded)` and fell back to the standalone landing page. On every browser refresh of `/`, signed-in scholars saw a brief flash of the public homepage (and missing sidebar) before client hydration swapped in the dashboard.
- **User Insight & Guiding Philosophy**:
  Returning scholars should never feel logged out when they hit refresh, while logged-out visitors and search crawlers should still receive full server-rendered landing page HTML at `/`.
- **Architectural & Product Landing**:
  1. **Lightweight First-Party Cookie Mirror (`lib/onboarding-cookie.ts`)**: Added `ONBOARDED_COOKIE_NAME = "fey_onboarded"` and `setOnboardedCookie(onboarded)` (`SameSite=Lax`, 1-year `max-age`, `Secure` on HTTPS).
  2. **SSR Cookie Read (`app/layout.tsx`, `components/ui/AppLayout.tsx`)**: Made `RootLayout` read `cookies()` and pass `initialOnboarded` into `AppLayout` (and expose it via `useInitialOnboarded()` context). When `initialOnboarded` is `true`, `AppLayout` renders the full app shell (Sidebar + MobileBottomNav) on SSR and first paint, and syncs the cookie automatically in `useEffect` whenever `isOnboarded` changes (backfilling existing onboarded users and clearing on logout/localStorage reset).
  3. **Hydration-Safe Dashboard Shell (`app/page.tsx`, `store/useAppStore.ts`)**: When `!mounted && initialOnboarded`, `/` renders a matching editorial dashboard skeleton instead of `<LandingPageView />`, avoiding both the homepage flash and React hydration mismatches while preserving 100% SSR landing HTML for logged-out visitors. Store actions (`loginWithCloud`, `createAccount`, `logoutFromCloud`, `resetUserData`) also update the cookie synchronously.
- **"Building in Public" Content Takeaway**:
  > *"When your marketing page and logged-in app share `/`, storing auth/onboarding state only in `localStorage` guarantees a landing-page flash on every refresh. Mirror a single boolean into a lightweight first-party cookie so SSR renders the app shell for returning users and the full landing page for crawlers — zero flash, zero SEO loss."*


---

## Responsive Two-Row Standings Layout on Mobile (Eliminated Leaderboard Score Overlap)

- **Date / Phase**: 08 Dec 2026 — Phase 2, Mobile UI Polish
- **The Problem / Context**:
  On narrow mobile viewports (~375px), leaderboard rows in Cumulative Standings (`LeagueArenaClient.tsx`), Live Standings (`MathleticsLeagueClient.tsx`), and Challenge Leaderboards (`TriviaLeaderboardView.tsx`) paired a `min-w-0` identity cluster (rank badge, avatar, username, and completion subtitle) with a wide `shrink-0` score cluster (`25/40 (63%)`, `3085 agility pts` badge, day status, and expand chevron) on a single horizontal flex row. Because the `shrink-0` score cluster consumed nearly the entire card width, flexbox compressed the left cluster and caused the score text and badges to collide directly over the rank medal, avatar, and subtitle.
- **User Insight & Guiding Philosophy**:
  Dense competitive standings need every metric (rank, identity, accuracy, agility points, and daily status) readable at a glance on mobile without truncating numbers or colliding elements.
- **Architectural & Product Landing**:
  1. **Single-DOM Grid-to-Flex Standings Row (`LeagueArenaClient.tsx`, `MathleticsLeagueClient.tsx`)**: Switched each expandable standing button to a mobile CSS Grid (`grid-cols-[minmax(0,1fr)_auto]`) that places scholar identity + expand chevron on row 1 and spans the accuracy, agility points pill, and daily status cleanly across row 2 with a subtle divider—then switches back to the single-row `sm:flex` layout on `sm:` (`>= 640px`) via `sm:order-*` without duplicating DOM controls.
  2. **Header & Share Controls Wrapping**: Updated standings card headers to stack cleanly on mobile (`flex-col sm:flex-row`) with `whitespace-nowrap shrink-0` on action buttons (`Share on X`) and tighter mobile card padding (`p-4 sm:p-6`).
  3. **Challenge Leaderboard Parity (`TriviaLeaderboardView.tsx`)**: Applied the same mobile two-row stacking (`flex-col sm:flex-row`) to both standard and pinned user challenge rows.
- **"Building in Public" Content Takeaway**:
  > *"Putting a `shrink-0` metric pill cluster next to a `min-w-0` avatar + username row is a guaranteed mobile overlap trap. Use a mobile CSS Grid to put identity + chevron on row 1 and scores across row 2, then flip back to `sm:flex` with `sm:order-*`—one DOM tree, zero overlap at 320px."*


---

## Admin Console Overhaul: Clean Telemetry, Social/Retention Health, Query Deduplication & Passcode Visibility

- **Date / Phase**: 10 Dec 2026 — Phase 2, Operations & Observability
- **The Problem / Context**:
  Over ~45 commits since the last admin console update, Fey shipped Speak-to-Unlock Classrooms, Friend Streaks, Web Push + `pg_cron` reminders, and first-party `/s` short links—none of which were visible in `/admin`. Meanwhile, four silent data/UX bugs had accumulated:
  1. `league_scores` queries in `lib/admin-engagement.ts` did not filter out `__LEAGUE_SYNC__` (`day_number <= 0`) rows or embedded `classroom_state` / `classroom_submission` fallback rows, inflating Trivia League round counts.
  2. `topScholars` was sliced to 30 rows before being passed to `AdminScholarsTab`, causing scholars ranked #31+ to show `0 hrs` / `0 rounds` in both the table and CSV export.
  3. `/admin` fired 4 separate API calls (`overview`, `feedback`, `safety/report`, `users`) even though `/api/admin/overview` already queried those tables (and queried `user_profiles` twice), while `pendingContests` stayed `0` until the Answer Contests tab was manually opened.
  4. The admin login input had no show/hide password toggle, and Feature Controls still referenced legacy `/community` ("Community Audio Salons"), raw emoji copy, and a hardcoded `enablePassThePhone` badge.
- **User Insight & Guiding Philosophy**:
  An operations console must reflect the product as it actually exists today—never silently double-counting internal sync rows or hiding new retention loops—and should be effortless to sign into and inspect on mobile or desktop.
- **Architectural & Product Landing**:
  1. **Accurate Engagement & Full Scholar Lookup (`lib/admin-engagement.ts`, `components/admin/AdminScholarsTab.tsx`)**: Filtered out `__LEAGUE_SYNC__` / `day_number <= 0` and `classroom_state` rows from `league_scores` and `mathletics_scores`; extracted dedicated + fallback Classroom submissions into a 5th `classroom` engagement pillar; returned a compact `scholarStatsById` map for all scholars so `AdminScholarsTab` and CSV exports are accurate past rank #30.
  2. **Social, Retention & System Health Panel (`components/admin/PlatformHealthPanel.tsx`, `components/admin/AdminOverviewTab.tsx`)**: Added live telemetry cards for Classrooms (total/active/public/voice takes), Friend Streaks (active/pending/completed/longest/nudges today), Web Push & Cron Health (active devices, last push timestamp, 24h send count, paused & 3+ ignored devices), `/s` Short Links breakdown, and Live Games count.
  3. **Single-Pass Overview Hydration & Contest Badge (`app/api/admin/overview/route.ts`, `app/admin/page.tsx`)**: Passed preloaded `users` into `getAdminEngagement(range, users)` to eliminate duplicate `user_profiles` reads; included `feedbackList`, `incidentList`, `userList`, and `contests.pending` in `/api/admin/overview` so `/admin` hydrates in one request and displays pending contest counts immediately.
  4. **Passcode Visibility & Feature Controls Refresh (`app/admin/page.tsx`, `lib/feature-flags.ts`, `components/admin/GamesEngagementPanel.tsx`)**: Added an accessible `Eye`/`EyeOff` show/hide toggle to the passcode field, updated `enableCommunitySalons` copy/route to Speak-to-Unlock Classrooms (`/classroom`), stripped emoji/legacy "Math" labels, and made the Feature Controls tab badge and summary card reflect all switches dynamically.
- **"Building in Public" Content Takeaway**:
  > *"When you use append-only fallback rows in an existing Postgres table to ship fast without waiting on migrations, your admin analytics will silently count internal sync rows as real user sessions unless you filter them out at the telemetry layer too."*


---

## Unified Editorial Sound Engine, Global Mute Toggle & Tier 1 Game Audio

- **Date / Phase**: 10 Dec 2026 — Phase 2, Tactile Polish & Game Feel
- **The Problem / Context**:
  User feedback requested sound effects across Fey. While `lib/sound.ts` already provided a zero-latency Web Audio buzzer synthesizer for Articulate and raw `playAudioTone` beeps (`880Hz sine` / `220Hz sawtooth`) for Trivia League, solo Trivia, Mathletics, and Articulate's card/spinner/victory interactions were completely silent—and there was no global mute control for users playing in quiet environments.
- **User Insight & Guiding Philosophy**:
  Sound in Fey should match its classical, distraction-free editorial brand—warm pentatonic chimes, soft wooden ticks, and muted thuds rather than harsh arcade oscillators—while respecting user silence preferences and never spoiling hidden answers in end-of-round review modes.
- **Architectural & Product Landing**:
  1. **Semantic Web Audio Palette (`lib/sound.ts`)**: Added `playSfx(effect, options)` with low-pass-filtered warm envelopes across a shared C-major-9 / pentatonic palette (`correct` with combo pitch escalation, `wrong`, `tick`, `spinTick`, `spinLand`, `pass`, `complete`, `victory`, `claim`, `click`). Zero audio asset downloads and `< 2ms` latency via the pre-warmed `AudioContext`.
  2. **Global Mute State & Toggle (`store/useAppStore.ts`, `components/ui/SoundToggle.tsx`, `components/ui/AppLayout.tsx`, `components/ui/Sidebar.tsx`)**: Added persisted `settings.soundEnabled` (default `true`) synced to `lib/sound.ts` so every `playSfx`, `playAudioTone`, and `playBuzzerSound` call respects mute automatically. Surfaced a clean Lucide `Volume2`/`VolumeX` toggle in both the mobile top bar and desktop sidebar.
  3. **Tier 1 Game Wiring (`TriviaGameClient.tsx`, `LeagueArenaClient.tsx`, `MathleticsGameClient.tsx`, `SpinnerView.tsx`, `SpeakerView.tsx`, `GameOver.tsx`, `app/play/room/[code]/page.tsx`)**:
     - **Solo Trivia & Mathletics**: Combo-escalating `correct` chimes, muted `wrong` thuds, neutral `click` in end-of-round review mode (avoiding answer spoilers), 5-second countdown `tick`, and `complete` / `victory` (>=80%) chimes.
     - **Trivia League**: Replaced raw `880Hz sine` and `220Hz sawtooth` tones with semantic `correct`, `wrong`, and `claim` chimes.
     - **Articulate**: Added decelerating cubic-out wooden peg `spinTick` + `spinLand` lock-in chord on `SpinnerView`, `correct`/`pass` card feedback + 5s urgency ticks in `SpeakerView` & online rooms, and `victory` fanfare on `GameOver`.
- **"Building in Public" Content Takeaway**:
  > *"You don't need 2MB of MP3 assets to make a web game feel tactile. A single low-pass-filtered Web Audio pentatonic palette gives you `< 2ms` combo chimes, wooden countdown ticks, and decelerating spinner clicks—just remember to play a neutral tap instead of a right/wrong chime when answers are hidden until the end of the quiz."*


---

## Tier 2 Sound Cues: Bleed-Free Solo Sprint Mic Cues & Habit/Roulette Feedback

- **Date / Phase**: 10 Dec 2026 — Phase 2, Core Learning & Habit Polish
- **The Problem / Context**:
  After shipping Tier 1 game sound effects, Fey's core daily learning and habit surfaces (Solo Sprints, Daily Vows, Topic Roulette, Scholar's Seal, and Proof Card exports) were still silent. For Solo Sprints specifically, naive audio cues during recording would bleed into the user's live microphone capture (`MediaRecorder`).
- **User Insight & Guiding Philosophy**:
  Audio in core learning loops should feel like a quiet studio and tactile printshop—gentle before/after recording boundaries with absolute silence during active speech, plus restrained celebratory feedback when claiming Daily Vows, spinning the roulette, or stamping a Proof Card.
- **Architectural & Product Landing**:
  1. **Studio & Printshop Presets (`lib/sound.ts`)**: Added `micStart` (G4 → C5 ascending studio cue), `micStop` (C5 → G4 descending studio cue), and `stamp` (warm muted thump + brass harmonic) to `playSfx`.
  2. **Bleed-Free Solo Sprint Flow (`app/session/[id]/page.tsx`)**: Wired `tick` on the 3-2-1 pre-recording countdown, `micStart` at `0` *before* `startRecording()` opens `MediaRecorder`, `micStop` immediately *after* `mediaRecorder.stop()`, and `complete` when finishing the session—with zero sound emitted while the microphone is live.
  3. **Dashboard Habits & Proof Cards (`app/page.tsx`, `components/notes/ShareNoteModal.tsx`)**: Wired `spinTick` + `spinLand` onto Topic Roulette spins and focus-category switches, `claim` onto Daily Vow XP claims, `stamp` onto Scholar's Seal purchases, and `stamp` onto Proof Card clipboard copy / PNG download.
- **"Building in Public" Content Takeaway**:
  > *"If your app records live voice clips, never play timer warnings or UI chimes while `MediaRecorder` is active—they'll bleed straight into the user's audio playback. Place studio cues strictly outside the capture window: before `start()` and after `stop()`."*


---

## Deep Mobile-Native Ergonomics: Bottom Sheets, Dynamic Viewports, Keyboard Hints & GPU Relief

- **Date / Phase**: 10 Dec 2026 — Phase 2, Mobile-Native Craft & Responsiveness
- **The Problem / Context**:
  Even with a solid CSS mobile baseline (`viewport-fit=cover`, `touch-action: manipulation`, gated button `:hover`), real-phone usage still exposed web-app tells: Tiptap's `14px` `contenteditable` triggered iOS Safari auto-zoom, ~26 modals used static `90vh`/`85vh` heights without `overscroll-contain` (burying submit buttons behind software keyboards and chaining scroll), zero inputs declared mobile keyboard hints, the mobile drawer lacked swipe-to-dismiss/`inert`/Escape handling, immersive routes carried a dead `4rem` bottom padding band, several 3–5 column grids crushed on 360px phones, Constellation tooltips were hover-only, and `body::before` painted a full-viewport fixed SVG `feTurbulence` filter on every mobile scroll frame.
- **User Insight & Guiding Philosophy**:
  Feeling native on a phone isn't about shrinking desktop layouts—it's about respecting the platform layer: dynamic viewports that respond to the keyboard, thumb-zone bottom sheets, truthful keyboard types, 44px touch targets, tap-accessible inspectors, and zero wasted GPU overdraw on mid-range mobile devices.
- **Architectural & Product Landing**:
  1. **CSS, GPU & PWA Baseline (`app/globals.css`, `app/layout.tsx`)**: Extended coarse-pointer `16px` zoom protection to `.tiptap, [contenteditable="true"]`; disabled the full-viewport `body::before` SVG `feTurbulence` noise layer on `(pointer: coarse)` and `prefers-reduced-motion`; defined the missing `.no-scrollbar` / `.scrollbar-none` utilities; added `appleWebApp` standalone metadata in `app/layout.tsx`.
  2. **Mobile Shell, Drawer & Touch Targets (`components/ui/AppLayout.tsx`, `components/ui/MobileBottomNav.tsx`, `components/ui/Sidebar.tsx`)**: Shared `isImmersiveRoute(pathname)` so `#fey-mobile-scroll` drops bottom-nav padding on full-screen flows; added swipe-left-to-close, `Escape`, and mobile `inert` focus isolation to the drawer; expanded mobile top-bar and drawer close controls to `40–44px` hit areas.
  3. **Bottom Sheets, `dvh`, `overscroll-contain` & Safe-Area Toasts**: Upgraded 18 creation/share/join/game modals across `components/` and `app/` to mobile bottom sheets (`items-end sm:items-center`, `rounded-t-3xl sm:rounded-*`, `max-h-[92dvh]`, `overscroll-contain`, safe-area bottom padding) and fixed notch/home-indicator collisions on floating toasts in `app/play/room/[code]/page.tsx` and `app/play/page.tsx`.
  4. **Mobile Keyboard Hints & Narrow-Screen Grids**: Added `inputMode`, `enterKeyHint`, `autoCapitalize`, and `autoCorrect` across join-code, search, email, and username fields; made cramped 3–5 column grids responsive in Solo Sprint star ratings (`app/session/[id]/page.tsx`), Articulate Setup (`app/play/SetupScreen.tsx`), Mathletics duration picker (`MathleticsGameClient.tsx`), Podium image sizing (`app/podium/page.tsx`), and Articulate Guide tabs (`ArticulateGuideModal.tsx`); wired tap-to-inspect (`selected` / `isSelected`) onto all four Constellation node tooltip cards (`app/constellation/page.tsx`).
- **"Building in Public" Content Takeaway**:
  > *"Fixing `input { font-size: 16px }` isn't enough if your app uses a rich-text editor—iOS Safari auto-zooms `contenteditable` under 16px too. And if your modal still uses `max-h-[90vh]` instead of `dvh`, the software keyboard will silently swallow your submit button."*


---

## IndexedDB Audio Vault & Quota-Safe Store Persistence (Fixing Solo Sprint `QuotaExceededError`)

- **Date / Phase**: 10 Dec 2026 — Phase 2, Storage Reliability & Audio Persistence
- **The Problem / Context**:
  Clicking **Continue** after finishing a Solo Sprint recording failed silently in the UI and threw `Uncaught (in promise) QuotaExceededError: Failed to execute 'setItem' on 'Storage': Setting the value of 'fey-app-store' exceeded the quota` inside `completeSession`. Because `useAppStore` serialized Base64 speaking recordings (`audioBase64`) directly into `localStorage` (~5MB origin limit shared across all Fey stores and research caches), power users hit the quota after just a handful of sprints. Even worse, `handleReflectionDone` set `isCompletingRef.current = true` before calling `completeSession` with no error recovery, permanently locking the **Continue** button once `setItem` threw.
- **User Insight & Guiding Philosophy**:
  Local-first voice recording should never break a user's core learning loop as they build a history of sprints. Text state (XP, streaks, notes, session metadata) belongs in `localStorage` for instant synchronous hydration, while binary/Base64 audio recordings belong in IndexedDB—and storage writes must fail gracefully instead of crashing user actions.
- **Architectural & Product Landing**:
  1. **IndexedDB Audio Vault (`lib/audio-idb.ts`)**: Added a lightweight `fey-audio-vault` IndexedDB store (`saveSessionAudio`, `loadAllSessionAudio`, `deleteSessionAudio`) to hold Base64 `data:` audio recordings outside the 5MB `localStorage` limit.
  2. **Lean `localStorage` + Transparent Rehydration (`store/useAppStore.ts`, `store/useClassroomStore.ts`)**: Updated `useAppStore` to mirror `data:` `audioBase64` recordings into IndexedDB on completion, audio update, cloud merge, and legacy rehydration, while stripping `data:` URIs (and transient modal booleans) in `partialize` so `fey-app-store` shrinks from ~5MB down to tens of kilobytes. On startup, `onRehydrateStorage` transparently migrates any existing inline `data:` audio to IndexedDB and hydrates recordings back into memory so existing audio players work unchanged. Also stripped inline `data:` `audioUrl` from `useClassroomStore`'s `partialize`.
  3. **Quota-Resilient Zustand Storage (`lib/safe-storage.ts`)**: Created `safeLocalStorage` and wired it via `createJSONStorage(() => safeLocalStorage)` across `useAppStore`, `useCommunityStore`, `useClassroomStore`, and `usePodiumStore`. On `QuotaExceededError`, it automatically evicts expendable `fey-research-v*` caches, strips oversized inline `data:` media URIs as a second fallback, and warns instead of throwing into React handlers.
  4. **Completion Lock Recovery (`app/session/[id]/page.tsx`)**: Wrapped `completeSession(...)` in `try/catch` inside `handleReflectionDone` so any unexpected failure resets `isCompletingRef.current = false` instead of deadlocking the **Continue** button.
- **"Building in Public" Content Takeaway**:
  > *"Storing Base64 audio in Zustand's default `localStorage` works great during demos—until your most engaged users record their 5th sprint, hit the 5MB origin quota, and their 'Continue' button silently dies. Keep text state in `localStorage`, offload audio blobs to IndexedDB, and wrap `setItem` in a quota-resilient adapter that never throws into a click handler."*


---

## Hierarchical Admin Feature Controls (Games Sub-Trees & Study Rooms Grouping)

- **Date / Phase**: 10 Dec 2026 — Phase 2, Admin Operations & Feature Flag UX
- **The Problem / Context**:
  The `/admin` Feature Controls tab rendered all 9 platform feature flags in a single flat list (`Platform Feature Switches`), mixing standalone games, sub-modes (e.g. `1v1 Trivia Challenges`, `Trivia Friendship Leagues`, `Trivia Scholar Leaderboards`), Articulate's local vs. online modes, and Classrooms together with no visual hierarchy or sectioning.
- **User Insight & Guiding Philosophy**:
  Operational feature flags should mirror the product's mental model: **Games** grouped with all toggleable game modes and sub-menus clearly nested under their parent game, followed by **Study Rooms & Classrooms** in its own dedicated section.
- **Architectural & Product Landing**:
  1. **Data-Driven Section & Parent Metadata (`lib/feature-flags.ts`)**: Added `FEATURE_SECTIONS` (`games`, `study_rooms`) plus `section`, `groupLabel`/`groupRoute`, and `parentKey` fields to `FeatureDefinition` so any new feature flag automatically renders in the right section and hierarchy.
  2. **Grouped Feature Controls Component (`components/admin/FeatureControlsPanel.tsx`, `app/admin/page.tsx`)**: Extracted the switches UI into a dedicated panel rendering separate **Games** and **Study Rooms & Classrooms** cards with live `X / Y ACTIVE` badges and quick-open route links. Within **Games**, Articulate's local and online modes sit inside an indented Articulate sub-group, and Naija Trivia Arcade's 3 sub-modes nest directly beneath the parent Trivia switch with a muted `Parent hidden` badge whenever the parent switch is off.
- **"Building in Public" Content Takeaway**:
  > *"Flat feature-flag lists don't scale past five switches. Adding `section` and `parentKey` metadata directly onto your flag definitions lets your admin UI render real product hierarchy—and immediately show when child modes are shadowed by a disabled parent switch."*


---

## Smart Games SEO Quick Wins: Intent-Matched Metadata, Per-Game Structured Data & Below-the-Fold Editorial Guides

- **Date / Phase**: 11 Dec 2026 — Phase 2, SEO & Organic Acquisition
- **The Problem / Context**:
  Fey's baseline SEO had only 9 routes in `app/sitemap.ts` (omitting `/games/mathletics` completely), `/games` didn't target `"smart games"` in its `<title>` or canonical metadata, and all five game surfaces (`/games`, `/games/trivia`, `/games/mathletics`, `/play`, `/podium`) were interactive UI shells with minimal crawlable editorial copy, no per-route `VideoGame` / `BreadcrumbList` / `FAQPage` JSON-LD, and sparse internal cross-linking between games.
- **User Insight & Guiding Philosophy**:
  Ranking for broad head terms like `"smart games"` starts by giving every game route a clean, intent-matched primary keyword cluster, rich structured data, and helpful below-the-fold rules & FAQs that search engines and AI answer engines can index—without cluttering active gameplay above the fold.
- **Architectural & Product Landing**:
  1. **Centralized Game SEO Registry (`lib/seo.ts`)**: Expanded `SITE_KEYWORDS` with `"smart games"` and browser/brain game clusters, and added `GAME_SEO_CONTENT` holding per-route `title`, `description`, `keywords`, `canonicalPath`, `howToPlay`, `faq`, and `relatedLinks` for `/games`, `/games/trivia`, `/games/mathletics`, `/play`, and `/podium`.
  2. **Per-Game & Breadcrumb Structured Data (`components/seo/JsonLd.tsx`)**: Added `gameJsonLd(slug)` (`VideoGame` with `isAccessibleForFree: true`) and `breadcrumbJsonLd(items)` (`BreadcrumbList`), wired alongside `FAQPage` JSON-LD across all five game routes.
  3. **Editorial Below-the-Fold Guide (`components/seo/GameSeoGuide.tsx`)**: Built a reusable, semantic-HTML guide component (3-step how-to-play cards, native `<details>/<summary>` FAQs, and internal cross-link cards) rendered cleanly below the fold on `/games`, `/games/trivia`, `/games/mathletics`, and strictly on the initial `setup`/`lobby` states of `/play` and `/podium` so active gameplay and presenter mode stay distraction-free.
  4. **Sitemap & GEO Sync (`app/sitemap.ts`, `public/llms.txt`)**: Added `/games/mathletics` to `sitemap.ts`, raised `/games` priority to `0.95`, added explicit `alternates.canonical` across game layouts, and aligned `public/llms.txt` with the `"smart games"` / `"smart browser games"` positioning.
- **"Building in Public" Content Takeaway**:
  > *"Interactive web games are invisible to Google when the page is just a button and a canvas. Adding a clean, below-the-fold 'How to Play + FAQ + Related Games' guide on the lobby screen—paired with `VideoGame`, `FAQPage`, and `BreadcrumbList` JSON-LD—gives crawlers rich semantic context while keeping gameplay 100% distraction-free."*


---

## Programmatic SEO Engine: Static Content Hubs from Existing Topic, Trivia & Podium Banks

- **Date / Phase**: 11 Dec 2026 — Phase 2, Programmatic SEO & Organic Acquisition
- **The Problem / Context**:
  Fey already held ~1 MB of curated domain content inside `lib/topics.ts` (22 disciplines, 1,000+ prompts), `lib/trivia-questions.ts` (1,000+ Nigerian & general knowledge Q&As with explanations), and `lib/podium-topics.ts` (60+ PowerPoint Party hot takes), yet 0% of it was crawlable by search engines because it only hydrated inside interactive client screens. Meanwhile, generating 1,000 single-sentence pages would risk thin-content penalties.
- **User Insight & Guiding Philosophy**:
  Turn existing high-value content banks into **high-depth, zero-thin-content static hubs** that match real mid-tail search intent (*"PowerPoint party topics"*, *"Nigerian history trivia questions"*, *"Feynman Technique topics"*), give visitors immediate interactive value with zero JS overhead, and funnel organic traffic directly into live Fey games and daily speaking sessions.
- **Architectural & Product Landing**:
  1. **Deterministic Programmatic Helpers (`lib/programmatic-seo.ts`)**: Built URL-safe category slugging, balanced Easy/Medium/Hard trivia sample selection with explanations, grouped Podium prompt lists, and category aggregations derived directly from `TOPIC_BANK`, `TRIVIA_QUESTIONS`, and `PODIUM_TOPICS`.
  2. **PowerPoint Party Directory (`app/podium/topics/page.tsx`)**: Server-rendered directory of all 60+ curated Podium prompts grouped by category with jump-nav anchors, talking-point seeds, `ItemList` + `FAQPage` + `BreadcrumbList` JSON-LD, and direct CTAs into `/podium`.
  3. **Trivia Category Preview Hubs (`app/games/trivia/[category]/page.tsx`)**: Statically generated (`generateStaticParams`) pages for `history`, `pop-culture`, `general-knowledge`, and `sports` featuring 12 balanced sample questions with zero-JS `<details>` answer/explanation reveals, `Quiz` + `FAQPage` + `BreadcrumbList` JSON-LD, and cross-links.
  4. **Feynman Topic Library (`app/topics/page.tsx`, `app/topics/[category]/page.tsx`)**: Master directory plus 22 statically generated discipline hubs grouping prompts across Novice, Scholar, and Expert tiers with tags, discipline-specific FAQs, and adjacent-discipline cross-links.
  5. **Sitemap & Internal Link Mesh (`app/sitemap.ts`, `lib/seo.ts`, `public/llms.txt`)**: Expanded the dynamic sitemap from 10 to **38 rich indexable URLs** and wired cross-links from `/games`, `/games/trivia`, `/podium`, and `public/llms.txt` into the new directories.
- **"Building in Public" Content Takeaway**:
  > *"Before writing a single blog post for SEO, audit your `lib/` folder. Most interactive apps already sit on hundreds of kilobytes of curated prompts, questions, and datasets invisible to Google—grouping them into 25–40 high-depth static hubs beats 1,000 thin doorway pages every time."*


---

## Universal Mobile & Desktop Viewport Tightening: Fixing Horizontal Scroll Bleed, `100vh` Slack & Control Selection

- **Date / Phase**: 11 Dec 2026 — Phase 2, Mobile-Native PWA Polish
- **The Problem / Context**:
  Even with `overflow-x: clip` on `html, body` and a locked mobile app shell in `AppLayout.tsx`, the installed PWA still felt loose and could drift sideways on phones. Two subtle CSS issues caused it: (1) `#fey-mobile-scroll` set `overflow-y: auto` without `overflow-x: hidden`, which per the CSS Overflow spec silently coerces `overflow-x` to `auto` on the main scroll container; (2) 26 route wrappers still used `min-h-screen` / `h-screen` (`100vh`), creating dead vertical scroll slack inside the mobile shell (and classic `100vh` clipping on standalone pages), while `html, body` used `max-width: 100vw` (which includes desktop/Android scrollbar width). Additionally, navigation links (`nav a`, `header a`, `[role="tab"]`, `.nav-item`) were not covered by the `user-select: none` control rule.
- **User Insight & Guiding Philosophy**:
  Fix the universal viewport and touch-control defects first in a way that improves both desktop web and mobile PWA without altering desktop scrolling or text selection inside real reading content.
- **Architectural & Product Landing**:
  1. **Scroll Container X-Axis Lock (`components/ui/AppLayout.tsx`)**: Added `w-full max-w-full min-w-0 overflow-x-hidden` alongside `overflow-y-auto` on `#fey-mobile-scroll` (resetting cleanly to `md:overflow-visible` on desktop) and `max-w-full overflow-x-clip` on standalone `<main>` wrappers.
  2. **Root Width & UI Control Selection (`app/globals.css`)**: Replaced `max-width: 100vw` with `width: 100%; max-width: 100%` on `html, body`, and expanded `user-select: none` / `-webkit-touch-callout: none` to cover `[role="tab"]`, `nav a`, `header a`, `.nav-item`, `.btn-terra`, `.btn-olive`, and `.btn-ghost` while preserving full text selection in prose and notes.
  3. **Zero Legacy `100vh` Across Routes (14 route files)**: Replaced `min-h-screen` / `h-screen` with `min-h-dvh` on standalone routes (`/note/[code]`, `/admin`, `/podium/slides/[code]`) and `min-h-full md:min-h-dvh` (or `h-full md:h-dvh`) on in-shell routes so short screens fill the inner mobile viewport cleanly without dead scroll slack.
  4. **Scoped Standalone PWA & Touch Polish (`app/globals.css`, `components/ui/AppLayout.tsx`, `components/ui/MobileBottomNav.tsx`, `components/ui/Sidebar.tsx`)**: Added `@media (display-mode: standalone)` rules (hidden inner scrollbars on `#fey-mobile-scroll`, no iOS image/SVG long-press callouts on nav/button graphics, locked `overscroll-behavior: none`), scoped vertical `overscroll-behavior: none` and `.nav-item:active` press feedback to `@media (pointer: coarse)` so desktop keeps natural vertical scrolling, gated `.react-flow__controls-button:hover` behind `@media (hover: hover) and (pointer: fine)`, extended `touch-action: manipulation` to `[role="tab"], label, summary`, and added horizontal `env(safe-area-inset-left/right)` padding for landscape notched phones.
- **"Building in Public" Content Takeaway**:
  > *"CSS gotcha that makes PWAs drift sideways even when `body` has `overflow-x: clip`: putting `overflow-y: auto` on your inner app-shell scroll container without `overflow-x: hidden` silently turns `overflow-x` into `auto`. Pair it with `min-h-full md:min-h-dvh` instead of `min-h-screen` and the whole shell snaps into place without touching desktop."*


---

## AI Search (GEO) Readiness: `llms-full.txt`, Smart Games Comparison Page & Enriched Entity Graph

- **Date / Phase**: 11 Dec 2026 — Phase 2, Generative Engine Optimization (GEO)
- **The Problem / Context**:
  AI answer engines (ChatGPT Search, Perplexity, Gemini, Claude, Google AI Overviews) synthesize recommendations from extractable facts, neutral comparison tables, and machine-readable dossiers—not marketing copy. While Fey already had `public/llms.txt` and AI-welcoming `robots.ts` rules, it lacked a full citation-ready Markdown dossier (`llms-full.txt`), a `<head>` discovery link, a neutral comparison/alternatives page for `"alternative to Articulate / Kahoot / Lumosity / PowerPoint Night"` queries, and free-access/keyword/screenshot metadata on the root `WebApplication` JSON-LD entity.
- **User Insight & Guiding Philosophy**:
  Make Fey effortless for LLMs to parse, verify, and quote verbatim by providing one canonical, neutral source of truth across Markdown (`llms.txt` + `llms-full.txt`), semantic HTML comparison tables (`/games/alternatives`), and enriched Schema.org JSON-LD.
- **Architectural & Product Landing**:
  1. **Full AI Dossier (`public/llms-full.txt`, `public/llms.txt`, `app/layout.tsx`)**: Added a structured Markdown reference containing Fey's extractable spec sheet, comparison matrix, core learning modes, FAQs, and all key directory URLs, linked from `llms.txt` and advertised via `<link rel="alternate" type="text/plain" href="/llms.txt" title="LLMs.txt" />` in `app/layout.tsx`.
  2. **Neutral Comparison & Alternatives Hub (`app/games/alternatives/page.tsx`)**: Built a server-rendered comparison table mapping high-intent searches (*Online Articulate / Taboo*, *PowerPoint Night*, *Kahoot / Trivia Crack*, *Lumosity / Brilliant drills*) to Fey's free browser modes, paired with `ItemList`, `FAQPage`, and `BreadcrumbList` JSON-LD and wired into `app/sitemap.ts` (now **39 indexable URLs**) and `lib/seo.ts`.
  3. **Enriched Entity Graph (`components/seo/JsonLd.tsx`)**: Added `isAccessibleForFree: true`, `browserRequirements`, `keywords`, `image`, and expanded `teaches`/`audienceType` on the site-wide `WebApplication` schema.
- **"Building in Public" Content Takeaway**:
  > *"AI search engines rarely quote marketing slogans—they quote neutral comparison tables and clean spec sheets. Shipping `llms-full.txt` alongside a factual `/games/alternatives` comparison table gives ChatGPT, Perplexity, and Gemini exact, verifiable facts to cite."*


---

## Decoupling League "Days" from "Drops" & Scalable Focus Window for High-Volume Drops

- **Date / Phase**: 11 Dec 2026 — Phase 2, Competitive League Scalability & UX Consistency
- **The Problem / Context**:
  Live Games cards and League arenas mixed "Day" and "Drop" inconsistently (e.g., `DAY 5/8` paired with `Play Drop` on Trivia cards vs. `DAY 2/5` paired with `Play Day 2` on Quant cards). More fundamentally, both Trivia and Quant leagues overloaded `durationDays` to represent both calendar length and total playable rounds. As a result, playing 6 host-unlocked drops in a single day made the game look like 6 calendar days had passed, while a long-running league (e.g. 39 calendar days with ongoing host-added drops) risked being prematurely marked as completed once elapsed days exceeded the initial drop count. Rendering every drop directly in a flat grid also would not scale once leagues grow to dozens or hundreds of drops.
- **User Insight & Guiding Philosophy**:
  **Drops** (playable rounds) and **Days** (calendar age of the league) are independent dimensions. A league running for 39 days might have 1,000 drops played if the host keeps unlocking new rounds—both numbers should remain accurate, clear, and uncluttered as leagues scale.
- **Architectural & Product Landing**:
  1. **Zero-Migration Separation of Calendar Age & Drops (`lib/trivia-league.ts`, `lib/mathletics-league.ts`)**: Extended `getLeagueStatus` / `getMathleticsLeagueStatus` and `computeUserLeagueSummary` / `computeUserMathleticsLeagueSummary` to compute uncapped `elapsedDays` (calendar days since `startDate`) separately from `totalDrops`, `unlockedDrops`, and `nextDropNumber`, keeping a league live whenever unlocked playable drops remain or unlimited mode is active.
  2. **Unified Drop Terminology Across Live Games & Lounges (`components/games/ActiveArenasShowcase.tsx`, `components/trivia/TriviaLeagueLounge.tsx`, `components/mathletics/MathleticsLeagueLounge.tsx`)**: Standardized badges and CTAs across both Trivia and Quant to `Drop X/Y` + `Play Drop X` (keeping `Sprint Duel` for 1-round Quant duels), while surfacing calendar age separately as `Day N`.
  3. **Focus Window + Collapsible Archive (`components/games/DropsBrowser.tsx`)**: Built a reusable drops browser wired into both `LeagueArenaClient.tsx` and `MathleticsLeagueClient.tsx`. Leagues with ≤ 6 drops render a clean direct grid; leagues with > 6 drops automatically switch to a **Focus** view (active/next drops + 2 recent completed + 2 upcoming locked), a collapsible **Completed Archive** (`Drops 1–N`) with 12-item incremental loading, and `Focus / Active / Completed / Locked` filter tabs—rendering only the visible slice so even 1,000-drop leagues stay fast.
- **"Building in Public" Content Takeaway**:
  > *"When a daily game gets fun enough that hosts unlock 6 rounds in one sitting, 'Day 6' stops making sense. Separating calendar age (`Day 39`) from round count (`Drop 1,000`)—and replacing flat grids with a Focus Window + collapsible archive—keeps both the mental model and the DOM clean at scale."*


---

## Reversible "Close Game / Reopen Game" for Trivia Leagues (Preserving Reusable Links)

- **Date / Phase**: 12 Dec 2026 — Phase 2, Trivia League Lifecycle & Link Continuity
- **The Problem / Context**:
  Trivia Friendship Leagues exposed a destructive `Delete League` button in Host Controls and the Trivia Lounge. Once deleted, the league row and all player scores were permanently removed from Supabase—breaking shared WhatsApp/X links if a group wanted to revisit standings or reuse the same league link for another session later. Additionally, `startDailyRound` still checked calendar `status.isCompleted`, which silently blocked playing unlocked drops on older reused links (e.g., Day 51 of a 3-drop host-paced league).
- **User Insight & Guiding Philosophy**:
  Give hosts a non-destructive **Close Game** option instead of Delete so shared links never rot, standings remain intact, and the host can reopen the exact same link anytime to keep playing.
- **Architectural & Product Landing**:
  1. **Schema-Safe Close/Reopen Persistence (`lib/trivia-league.ts`, `app/api/trivia/league/route.ts`, `app/games/trivia/league/[code]/page.tsx`)**: Added `isClosed`, `closedAt`, and `closedUpdatedAt` to `FriendshipLeague`, persisted inside `daily_seed_map` (`_closed`, `_closedAt`, `_closedUpdatedAt`) and mirrored into `__LEAGUE_SYNC__` fallback rows in `league_scores` when Supabase RLS blocks direct `UPDATE`. `mergeLeagueState` resolves bidirectional toggles (`close ↔ reopen`) by comparing `closedUpdatedAt` timestamps so newer server or local toggles always win.
  2. **Closed-State Enforcement (`app/api/trivia/league/score/route.ts`, `lib/league-reminders.ts`, `lib/trivia-league.ts`)**: Score submissions return `403` when a league is closed, scheduled push reminders skip closed leagues, and `computeUserLeagueSummary` moves closed leagues out of Active/Live Games into the Concluded tab.
  3. **Host Controls & Lounge UX (`app/games/trivia/league/[code]/LeagueArenaClient.tsx`, `components/trivia/TriviaLeagueLounge.tsx`)**: Replaced `Delete League` with `Close Game` / `Reopen Game` in Host Controls, the arena header bar, and host cards in `TriviaLeagueLounge` (participants can still remove/leave a league from their own list without affecting the host's link). Removed the stale calendar `status.isCompleted` guard in `startDailyRound` so reopened links work immediately regardless of calendar age.
- **"Building in Public" Content Takeaway**:
  > *"Shared game links live forever in group chats. Replacing 'Delete League' with reversible 'Close Game / Reopen Game'—stored schema-safely with timestamped sync metadata—keeps every shared URL alive so friends can pick the same tournament back up weeks later."*

---

## Recency-First Ordering Across Live Games & League Lounges

- **Date / Phase**: 17 Dec 2026 — Phase 2, Live Games Feed & Local Storage Ordering
- **The Problem / Context**:
  `getAllLocalLeagues()` and `getAllLocalMathleticsLeagues()` read keys by scanning `localStorage` (`localStorage.key(i)`), which yields arbitrary browser hash-table order. In `ActiveArenasShowcase` ("Live Games"), Trivia pending drops were rendered before Quant pending drops without recency sorting, caught-up leagues and challenges were also unsorted, and older leagues (e.g., Day 63 / Day 71) could appear above newly created games or push new Quant leagues below the 6-card visible fold.
- **User Insight & Guiding Philosophy**:
  Most recent games should always appear at the top so newly created or joined leagues, drops, rooms, and challenges are immediately visible without digging through older active games.
- **Architectural & Product Landing**:
  1. **Recency-Sorted Local League Getters (`lib/trivia-league.ts`, `lib/mathletics-league.ts`)**: Sorted `getAllLocalLeagues()` and `getAllLocalMathleticsLeagues()` descending by `createdAt` (falling back to `startDate`), automatically ordering `TriviaLeagueLounge`, `MathleticsLeagueLounge`, and `TriviaLeaderboardView` newest-first.
  2. **Unified Recency Sorting in Live Games (`components/games/ActiveArenasShowcase.tsx`)**: Combined Trivia and Quant pending drops into one recency-sorted list (newest first), added recency tie-breaking to online Articulate rooms (`last_activity_at || updated_at || created_at`), combined and sorted `doneToday` leagues newest-first, and sorted `activeChallenges` by `createdAt` descending so user-created challenges sit above older curated ones.
- **"Building in Public" Content Takeaway**:
  > *"Never trust `localStorage` iteration order for user-facing feeds. Sorting locally cached leagues and interleaving multi-game drops by `createdAt` ensures the game you just created is always card #1—not buried behind a 70-day-old tournament."*


---

## Live Answer-Contest Sync & Retroactive Solo Trivia Regrading

- **Date / Phase**: 17 Dec 2026 — Phase 2, Answer Contests & Scoring Integrity
- **The Problem / Context**:
  When a player contested a trivia answer and the AI referee was unavailable (sending the contest to `/admin`), upholding the contest in the Admin Portal did not update an already-open `Results & Analysis` screen—`fetchAndApplyAnswerOverrides()` only ran once on mount, and the server override cache had a 30s TTL. Worse, while League Trivia stored per-question `selected` answers for retroactive regrading, Solo/Random Trivia rounds (`triviaHistory`) only stored final `score`, `pct`, and `xpEarned`, so admin-upheld points never updated past solo rounds or credited missing XP.
- **User Insight & Guiding Philosophy**:
  When an admin upholds a contested answer, the player should see their score, agility points, and XP update automatically—whether they are still sitting on the Results screen or return later—without needing a manual reload or losing credit in Solo mode.
- **Architectural & Product Landing**:
  1. **Live Override Sync & Shorter Server TTL (`lib/trivia-answer-overrides.ts`, `lib/trivia-contests.ts`)**: Added `startAnswerOverridesSync()` to fetch on mount, re-fetch on `window.focus` / `visibilitychange`, and lightly poll while visible, with serialized diff checks in `setAnswerOverrides()` to prevent redundant re-renders. Lowered server `OVERRIDE_TTL_MS` from 30s to 5s so serverless instances reflect admin verdicts promptly.
  2. **Idempotent Retroactive Solo Regrading (`store/useAppStore.ts`)**: Extended `TriviaHistoryItem` with optional `selectedAnswers` and `isChallenge`, and added `reconcileTriviaHistoryWithOverrides(questionLookup)` (taking the question lookup map from trivia views so `useAppStore` stays lean without bundling the 1,000+ question bank). When an override credits a previously missed question, the round's `score`, `pct`, `gradeLabel`, `categoryBreakdown`, and `xpEarned` upgrade in place and `addXP(xpDelta)` credits the exact difference idempotently.
  3. **Live UI Feedback (`app/games/trivia/TriviaGameClient.tsx`, `app/games/trivia/league/[code]/LeagueArenaClient.tsx`, `components/trivia/ContestAnswerButton.tsx`)**: Wired `startAnswerOverridesSync()` and `reconcileTriviaHistoryWithOverrides()` into both Solo and League trivia; updated `ResultsScreen` to recompute XP dynamically, display a `Contest Upheld · +N point awarded` badge, and mark upheld items in Answer Review; updated `ContestAnswerButton` to flip pending contests to upheld live.
- **"Building in Public" Content Takeaway**:
  > *"If an admin awards a contested point and the player's screen still says `0/15`, the feature feels broken. Storing per-question `selectedAnswers` alongside an idempotent override reconciler—plus focus-triggered override syncing—turns answer contests into real-time, retroactive justice across both Solo and League play."*


---

## Resilient Daily Push Reminders (Removing Narrow Cron Windows, Adding Vercel Cron Safety Net) & Admin Broadcast Console

- **Date / Phase**: 30 Dec 2026 — Phase 2, Retention & Member Re-Engagement
- **The Problem / Context**:
  Event-driven social pushes (e.g., friend played a shared game or nudged a Friend Streak) delivered reliably because they fire inline from API routes via `sendSocialPushToUsers`, while daily practice reminders were not arriving. Three compounding causes created silent drops: (1) `planReminder` enforced a narrow 60-minute upper cutoff (`local.minutes < reminder_minutes + 60`), so any GitHub Actions cron throttle (>60m) or unconfigured `pg_cron` permanently dropped that day's reminder; (2) no built-in Vercel Cron existed in `vercel.json` as a zero-setup daily fallback, and `POST /api/push/subscribe` did not clamp `reminder_minutes` out of quiet hours (`22:00–08:00`); (3) `syncPracticeActivity` only updated `last_practiced_at` when `localStorage` held the device endpoint, allowing active multi-device players to accumulate `consecutive_ignored` until `paused_at` silently stopped daily reminders while social pushes continued. Additionally, there was no admin interface to inspect push skip diagnostics or send one-off re-engagement broadcasts (such as a New Year message) to registered members.
- **User Insight & Guiding Philosophy**:
  Daily reminders are the backbone of habit formation—they must degrade gracefully when a sub-hourly scheduler is delayed instead of silently dropping, and founders need first-class observability and a safe, quiet-hours-aware broadcast composer inside `/admin` to re-engage members for seasonal moments like New Year.
- **Architectural & Product Landing**:
  1. **Resilient Daily Eligibility & Diagnostics (`lib/reminder-rules.ts`, `lib/push-cron-runner.ts`, `app/api/push/cron/route.ts`)**: Removed the 60-minute upper cutoff so any unpractised user is eligible for their daily reminder from their chosen `reminder_minutes` until `QUIET_START_MIN` (`22:00`), guarded by `dailySentToday`. Added `diagnoseReminder()` to surface exact skip reasons (`before_reminder_time`, `practiced_today`, `already_sent_today`, `quiet_hours`, `min_gap`, `paused`) in dry-run outputs.
  2. **Zero-Setup Daily Fallback & Cross-Device Practice Sync (`vercel.json`, `app/api/push/subscribe/route.ts`, `lib/push-notifications.ts`)**: Added `vercel.json` with a daily cron (`0 19 * * *` → 20:00 WAT) hitting `/api/push/cron` as a built-in safety net alongside Supabase `pg_cron` and GitHub Actions. Clamped `POST /api/push/subscribe` `reminder_minutes` into `08:00–21:30` and allowed `PATCH /api/push/subscribe` to fall back to `userId` so activity on any device resets `consecutive_ignored` and `paused_at`.
  3. **Admin Notifications & Broadcast Console (`app/api/admin/push/route.ts`, `components/admin/AdminNotificationsTab.tsx`, `app/admin/page.tsx`)**: Added a server-authorized Notifications tab in `/admin` with live fleet health, per-reason skip diagnostics, 1-click Cron Dry-Run / Live Trigger / Resume Auto-Paused controls, and a Broadcast Composer with editable presets (including **New Year 2027**), audience filtering (`Registered Members` vs `All Subscribers`), quiet-hours protection, test-to-self, and recipient dry-run preview.
- **"Building in Public" Content Takeaway**:
  > *"Why event-driven push notifications worked while daily reminders silently vanished: a 60-minute eligibility window plus a throttled cron equals zero deliveries. Replacing the upper cutoff with 'anytime after their habit time before quiet hours'—and adding a built-in daily Vercel Cron fallback plus an Admin Broadcast & Diagnostics tab—makes daily retention resilient by default."*


---

## Custom Trivia Studio & One-Time Host Pass Foundation (Phase A: Manual + AI Question Builder)

- **Date / Phase**: 30 Dec 2026 — Phase 2, Monetization Foundation & Custom Parlor Games
- **The Problem / Context**:
  Fey's Trivia Leagues grew organically because hosts shared links with friends, but hosts could only play built-in bank questions—there was no way to create custom event, study-group, or inside-joke trivia, and no early monetization wedge baked into the product. Introducing subscriptions too early creates friction in casual/emerging-market social play, while unrestricted AI question generation risks runaway token costs.
- **User Insight & Guiding Philosophy**:
  Monetize **only the host** via **One-Time Host Passes with clear caps** so guests always join and play 100% free (preserving the viral loop). Pair manual editing with capped AI drafting ("AI drafts, humans curate") and require a signed-in account for custom creators so drafts and Host Passes stay tied to their profile across devices.
- **Architectural & Product Landing**:
  1. **Caps, Validation & Paystack-Ready Pass Schema (`lib/custom-trivia.ts`, `supabase/migrations/20261230_host_passes.sql`)**: Defined Free (`10 questions`, `1 AI starter batch of 5 Qs`, `15 players`) vs. One-Time Host Pass (`50 questions`, `5 AI batches`, `100 players`, `₦3,000 / ~$4`) specs, strict question sanitization, and a server-verified `host_passes` table ready for Phase B Paystack checkout.
  2. **Structured AI Question Generator (`app/api/ai/generate-trivia/route.ts`)**: Added a Gemini Flash endpoint requiring a signed-in `userId` with IP + per-user rate limits that generates validated 4-option multiple-choice drafts from any topic prompt or pasted notes.
  3. **Zero-Migration Trivia League Integration (`lib/trivia-league.ts`, `app/api/trivia/league/route.ts`, `app/api/trivia/league/score/route.ts`, `app/games/trivia/league/[code]/LeagueArenaClient.tsx`)**: Embedded sanitized custom questions and player caps into `daily_seed_map` (`_isCustom`, `_customTier`, `_maxPlayers`, `_customQuestions`) so Custom Trivia immediately reuses live leaderboards, shareable links, session resume, push alerts, and Close/Reopen, while enforcing the per-game player cap server-side.
  4. **Standalone Custom Trivia Hub, Parlor Card & Top-Level Admin Gate (`app/games/page.tsx`, `app/games/custom-trivia/page.tsx`, `components/trivia/CustomTriviaHub.tsx`, `components/trivia/CustomTriviaStudio.tsx`, `lib/feature-flags.ts`, `components/admin/FeatureControlsPanel.tsx`)**: Promoted Custom Trivia out of Naija Trivia's Leagues tab into a standalone game in `/games` (The Parlor) with its own `/games/custom-trivia` hub (Create Game studio, My Games list, Join by Code, and `localStorage` draft auto-save), gated behind a top-level `enableCustomTrivia` toggle in `/admin` → Feature Controls (defaulting to `false` / hidden across UI and APIs until Paystack checkout is wired).
- **"Building in Public" Content Takeaway**:
  > *"Monetize the host, never the guest. By building Custom Trivia on top of our existing league engine—with a free 10-question taste and capped one-time Host Passes for 50-question/100-player events—we protect the viral link loop while keeping AI costs under a cent per game."*


---

## 1-Tap Landing Intent Screen ("What Brings You to Fey Today?")

- **Date / Phase**: 30 Dec 2026 — Phase 2, Onboarding Simplification & Conversion
- **The Problem / Context**:
  Early user feedback showed that Fey's games felt complicated on first arrival. Clicking "Get Started" on the landing page dropped visitors straight into profile onboarding and a full multi-mode dashboard (Study sprints, Classrooms, 4–5 Parlor games, Solo vs. 1v1 vs. Multi-day Leagues), forcing newcomers to decode product structure before experiencing value.
- **User Insight & Guiding Philosophy**:
  Ask one plain-English question—*"What brings you to Fey today?"*—and route newcomers directly to the exact experience they came for in 1–2 taps, without ever blocking returning users or direct invite links.
- **Architectural & Product Landing**:
  1. **Intent Router Component & Shareable `/start` Route (`components/marketing/IntentRouterView.tsx`, `app/start/page.tsx`)**: Built a 4-card plain-English intent screen (*Host a Game with Friends*, *Play a Quick Solo Brain Game*, *Practice Thinking & Speaking*, *I Have a Friend's Code* with smart 4-char/6-char code auto-detection), dynamically respecting `/admin` Feature Controls (including `enableCustomTrivia`) and emitting `intent_selected` analytics events to PostHog.
  2. **Landing Page Integration (`app/page.tsx`)**: Wired `LandingPageView`'s primary CTA (`onStartClick`) to open `IntentRouterView` as a modal first, while preserving direct `?login=1` / `?onboard=1` links and leaving all shared invite links completely uninterrupted.
- **"Building in Public" Content Takeaway**:
  > *"When users say your product feels complicated, the fix usually isn't removing features—it's adding a 1-tap intent screen. Route newcomers by what they came to do ('Host a game', 'Play solo', 'I have a code') instead of dumping them into every tab you built."*


---

## Mobile Touch Physics, Restraint-First Motion & Editorial UI Polish Pass

- **Date / Phase**: 30 Dec 2026 — Phase 2, Mobile-Native Feel & Design Engineering Polish
- **The Problem / Context**:
  Twelve mobile bottom sheets across Fey displayed a visual grab-handle pill (`w-10 h-1`) that did not respond to dragging, creating a "dead affordance" on mobile/PWA. The mobile sidebar drawer only snapped closed on `onTouchEnd` without tracking the finger, several inline states (ResearchReader selection pill & cue tray, FriendStreaks feedback banner) teleported in/out, destructive game actions relied on blocking browser `window.confirm()` dialogs, the mobile header feedback button used a generic `Sparkles` icon labeled `Pulse`, and a few brand/emoji stragglers (`Broadside Proof Card`, raw emojis in buttons/headers) remained.
- **User Insight & Guiding Philosophy**:
  Keep daily-use surfaces fast and calm (no decorative motion on high-frequency navigation or analytics charts), and spend the motion budget where physical feedback genuinely removes friction: honoring visual touch affordances with real 1:1 gestures, smoothing jarring state swaps, and replacing OS confirm dialogs with deliberate press-and-hold interactions.
- **Architectural & Product Landing**:
  1. **Reusable Swipeable Bottom Sheet (`components/ui/MobileSheetPanel.tsx`)**: Built a mobile-only (`< 640px`) Framer Motion sheet container using `useDragControls` bound exclusively to a generous top grab-handle hit area (so inner vertical scrolling never fights dismissal), with rubber-band top resistance (`dragElastic={{ top: 0.08, bottom: 0.55 }}`), velocity-aware dismissal (`offset.y > 90 || velocity.y > 480`), spring snap-back, and `useReducedMotion()` fallback. Wired across all 12 mobile bottom sheets (`FocusCategoryModal`, `StreakCalendarModal`, `NewGameActionModal`, `CreateLeagueModal`, `CreateMathleticsLeagueModal`, `ShareNoteModal`, `ShareTriviaModal`, `CreateClassroomModal`, `JoinClassroomModal`, `CreateRoomModal`, `JoinRoomModal`, `LobbyQueueModal`).
  2. **1:1 Mobile Sidebar Drawer & Clear Feedback Pill (`components/ui/AppLayout.tsx`)**: Upgraded the mobile drawer to track `onTouchMove` 1:1 with `translate3d`, subtle rubber-banding past `0`, and velocity-based close. Replaced the mobile top bar `Sparkles` + `Pulse` button with `MessageSquareHeart` + `Feedback` for immediate clarity.
  3. **Tactile Press States, Spatial Popovers & Hero Accent Polish (`app/page.tsx`, `components/research/ResearchReader.tsx`, `components/ui/FriendStreaksTab.tsx`)**: Fixed the Dashboard hero card's top maroon rule so it clips cleanly inside `overflow-hidden rounded-xl`, added `:active` press scale (`scale(0.97)`) to the secondary Daily Topic actions, animated the ResearchReader selection pill from its text origin and cue additions/removals, and wrapped the FriendStreaks feedback banner in `AnimatePresence`.
  4. **Hold-to-Confirm & Brand Stragglers (`components/ui/HoldToConfirmButton.tsx`, `app/play/page.tsx`, `app/play/SpeakerView.tsx`, `components/games/ShareTriviaModal.tsx`, `components/games/ArticulateGuideModal.tsx`, `app/play/room/[code]/components/RoomGuesserView.tsx`)**: Created a `clip-path` hold-to-confirm button (`1.4s linear` fill, `200ms ease-out` snap-back, pointer + keyboard accessible) to replace native `window.confirm()` on Pass-the-Phone `End Session` and `Quit Game`, renamed `Broadside Proof Card` → `Shareable Score Card`, and replaced raw emojis in UI controls/badges with Lucide icons (`Trophy`, `Map`, `Dice5`).
- **"Building in Public" Content Takeaway**:
  > *"Never draw a mobile bottom-sheet grab handle that doesn't drag. Fixing dead affordances with one shared `useDragControls` sheet wrapper upgraded 12 modals at once—and made the PWA feel noticeably more native without adding a single decorative animation."*


---

## Admin Portal Editorial Sidebar Architecture & Console Polish

- **Date / Phase**: 30 Dec 2026 — Phase 2, Operations & Admin UX Polish
- **The Problem / Context**:
  The `/admin` console had grown to 7 distinct views (`Overview`, `Feedback`, `Safety Reports`, `Scholars`, `Notifications`, `Feature Controls`, `Answer Contests`) crammed into a single horizontal scrolling tab bar. Sections lacked logical grouping, forced horizontal scrolling on narrower viewports, mixed inconsistent page headers across tabs, and rendered the consumer-facing `FloatingFeedbackWidget` over admin controls.
- **User Insight & Guiding Philosophy**:
  An operations console with 7+ views belongs in a persistent, grouped vertical sidebar that matches Fey's warm archival sand `.surface-panel` navigation rather than a cramped horizontal tab strip—giving every section clear hierarchy, scannable live status badges, and a consistent editorial header.
- **Architectural & Product Landing**:
  1. **Grouped Editorial Admin Sidebar (`components/admin/AdminSidebar.tsx`)**: Created a persistent left sidebar (`w-64` on desktop, responsive slide-over drawer with Escape dismissal on mobile) grouping views into **Insights** (*Overview*), **Community** (*Scholars*, *Feedback*, *Safety Reports*, *Answer Contests*), and **Operations** (*Notifications*, *Feature Controls*), complete with semantic live badges (`--red` pending reports, `--gold` pending contests/hidden flags) and a footer utility dock (*Supabase Live / Memory Fallback* indicator, *PostHog Analytics*, *Return to Fey*, *Sign Out*).
  2. **Unified Workspace Shell & View Polish (`app/admin/page.tsx`, `components/admin/AdminOverviewTab.tsx`, `components/admin/AdminNotificationsTab.tsx`, `components/ui/AppLayout.tsx`)**: Added a sticky section context bar showing active title, subtitle, last-synced timestamp, and refresh control; upgraded the passcode gate with `FeyLogo` and `.surface-hero` / `.btn-terra` styling; standardized `tabular-nums`, `--gold` star semantics, and crisp hover borders on clickable KPI cards; removed duplicate tab headers; and hid `FloatingFeedbackWidget` on `/admin`.
- **"Building in Public" Content Takeaway**:
  > *"Horizontal tab bars break down the moment an internal admin tool crosses five views. Moving `/admin` to a grouped vertical sidebar with live status badges and a single sticky context bar made the console feel like a real operations desk instead of a row of bolted-on tabs."*


---

## Scheduled Push Broadcasts & `@username` Personalization with Neutral Fallbacks

- **Date / Phase**: 30 Dec 2026 — Phase 2, Admin Notifications & Retention Ops
- **The Problem / Context**:
  Admin broadcasts could only be sent immediately and used identical copy for every subscriber. Admins couldn't queue notifications in advance for specific times (like New Year's morning or weekend drops), nor address scholars by username without risking awkward blank or `"Scholar"` greetings for guests.
- **User Insight & Guiding Philosophy**:
  Let admins write naturally with `@username` (automatically falling back to a warm neutral word like `friend` when a recipient has no real username), preview both variants live before sending, and schedule broadcasts for any time of day using the existing 5-minute reminder scheduler.
- **Architectural & Product Landing**:
  1. **Shared Broadcast & Personalization Engine (`lib/admin-broadcasts.ts`)**: Added `personalizeBroadcastText` (`@username` token replacement, stripping leading `@`, treating empty/`Scholar`/`Guest`/`Anonymous`/`User` as missing and swapping in the configurable fallback defaulting to `"friend"`), unified `executeBroadcast` across immediate sends, single-device test pushes, and scheduled runs, and implemented atomic `scheduled` → `sending` claiming in `dispatchScheduledBroadcasts` so overlapping 5-minute `pg_cron` and 15-minute GitHub Actions pings can never double-send.
  2. **Database & API Wiring (`supabase/migrations/20261230_scheduled_push_broadcasts.sql`, `supabase/schema.sql`, `app/api/admin/push/route.ts`, `lib/push-cron-runner.ts`)**: Added `scheduled_push_broadcasts` (service-role RLS, partial index on due scheduled rows) plus an in-memory fallback for local dev, exposed `schedule_broadcast`, `cancel_scheduled`, and `send_scheduled_now` actions on `/api/admin/push`, and hooked `dispatchScheduledBroadcasts` into `runPushReminderCron`.
  3. **Composer & Queue UI (`components/admin/AdminNotificationsTab.tsx`)**: Added one-click `Insert @username` pills, editable neutral fallback selector (`friend`, `there`, `scholar`, or custom), dual live preview (*With username: Chidi* vs. *Fallback: friend*), `Send Now` vs. `Schedule for Later` date/time picker, and a **Scheduled Broadcast Queue** card with `Send Now` and `Cancel` actions.
- **"Building in Public" Content Takeaway**:
  > *"Personalizing a push with `@username` fails the moment a guest gets 'Hey Scholar,' or 'Hey ,'. Resolving usernames server-side with a customizable neutral fallback ('friend') and showing a side-by-side live preview makes every broadcast feel handwritten—and hooking scheduled broadcasts into our existing 5-minute `pg_cron` loop with atomic status claiming prevents double-sends for free."*


---

## Multi-Channel Admin Broadcasts (Resend Email + Push Fallback)

- **Date / Phase**: 30 Dec 2026 — Phase 2, Full-Reach Member Communications
- **The Problem / Context**:
  Web Push can only reach devices where a user explicitly clicked "Allow" on browser notifications—leaving the majority of registered Fey scholars unreachable for major moments like New Year's Eve or feature launches.
- **User Insight & Guiding Philosophy**:
  Give admins a single composer that reaches **100% of registered accounts** without spamming push-enabled users twice: choose **Push + Email Fallback** (push if opted-in, Fey-branded editorial email for every other registered member), **Email (All Registered)**, or **Web Push Only**, reusing the exact same `@username` personalization and 5-minute scheduled queue.
- **Architectural & Product Landing**:
  1. **Zero-Dependency Resend Email Sender (`lib/email-sender.ts`)**: Sends HTML + plain-text emails via `https://api.resend.com/emails` styled in Fey's archival cream (`#F7F5F0`), white card, and terracotta (`#7A1C2E`) top-rule broadside palette using `RESEND_API_KEY` and `RESEND_FROM_EMAIL`.
  2. **Unified Channel Execution & Scheduled Support (`lib/admin-broadcasts-shared.ts`, `lib/admin-broadcasts.ts`, `app/api/admin/push/route.ts`, `supabase/migrations/20261230_scheduled_broadcasts_channel.sql`)**: Added `channel: "push" | "email" | "both"`, deduplicating registered emails and excluding push-reached `user_id`s on `"both"` so each scholar receives exactly one touchpoint; added `testEmail` single-recipient testing and `channel` column migration.
  3. **Composer UI (`components/admin/AdminNotificationsTab.tsx`)**: Added 3-card Delivery Channel picker, `Email (Resend)` readiness badge in Server Config, inline `Send Test Email` bar, and channel badges across the Scheduled Broadcast Queue and history.
- **"Building in Public" Content Takeaway**:
  > *"Browser push permissions cap your reach to a fraction of registered users. Adding a 'Push + Email Fallback' mode—sending push to opted-in devices and an editorial Resend email to everyone else—lets one message reach 100% of registered members without double-notifying anyone."*


---

## Notification Opt-In Step Baked Into Onboarding & Cloud Auth Subscription Re-Linking

- **Date / Phase**: 30 Dec 2026 — Phase 2, Retention & Broadcast Reach
- **The Problem / Context**:
  Previously, Fey only prompted for Web Push notifications after a user completed a speaking sprint, joined a league/classroom, or visited `/profile`. New users who explored Fey without finishing a full sprint right away never received a notification prompt, shrinking the reachable audience for daily practice nudges and founder broadcasts. Additionally, guest users who enabled push before signing up for a cloud account kept their local device ID on `push_subscriptions.user_id` instead of migrating to their Supabase `authUserId`.
- **User Insight & Guiding Philosophy**:
  Bake a calm, one-tap notification opt-in right into the final moment of onboarding—after the user has unlocked their archetype and signed their card, when excitement and commitment are highest—while respecting browser constraints (no jarring auto-prompts, automatic skip when already enabled/blocked/unsupported, and clear 2-tap Home Screen guidance for iOS Safari).
- **Architectural & Product Landing**:
  1. **Final Onboarding Step (`components/auth/OnboardingModal.tsx`)**: Added a `notifications` phase after `reveal` with a 30-minute daily reminder time selector (`8:00am`–`9:30pm`), a single `--terra` `"Turn On Notifications"` CTA that calls `subscribeToReminders` directly on user tap (required on mobile/iOS), a `"Maybe later"` escape hatch that records the standard 7-day snooze so post-sprint prompts don't double-nag, iPhone Safari `"Add to Home Screen"` instructions for `ios-needs-install`, and automatic bypass when notifications are unsupported, already granted, or blocked.
  2. **Seamless Cloud Auth Re-Linking (`lib/push-notifications.ts`, `store/useAppStore.ts`)**: Added `linkPushSubscriptionToUser(userId)` (fire-and-forget `PATCH /api/push/subscribe`) and hooked it into `registerWithCloud` and `loginWithCloud`, ensuring push subscriptions created during guest onboarding immediately migrate to the user's Supabase ID so registered-audience broadcasts and `@username` personalization reach them.
- **"Building in Public" Content Takeaway**:
  > *"Asking for push permission on page load kills conversion, but waiting until after a user's first full session misses everyone who browses first. Placing a one-tap notification step right after users claim their identity in onboarding—and auto-migrating that push subscription when they later create a cloud account—grows reachable users from day one without adding friction."*


---

## Daily Quant: Leading With Adaptive Learning & Positioning Speed Sprints / Leagues as Side Quests

- **Date / Phase**: 30 Dec 2026 — Phase 2, Balanced Quantitative Learning & Habit Loops
- **The Problem / Context**:
  Quant (`/games/mathletics`) was previously a purely timed 25-second arcade game (`Arena`, `Leagues`, `Titans`). While fun for competition, it gave learners no way to diagnose their baseline level across the 6 mathematical domains, no calm untimed space to actually absorb mental-math shortcuts, and no structured daily habit to fix weak areas over time. Meanwhile, a naive 18-question diagnostic (Easy + Medium + Hard × 6 categories) risked chasing new users away before they saw value.
- **User Insight & Guiding Philosophy**:
  Keep the timed Arena and Leagues completely open anytime, and pair them with a **Practice Plan** that turns Quant into a balanced daily learning loop:
  1. **Low-friction 12-question adaptive Level Check** (2 questions per category: Medium first, then adaptively Hard if right or Easy if missed) gives a 4-tier skill profile (`Needs Foundation`, `Building`, `Solid`, `Strong`) in ~3 minutes—plus 1-tap shortcuts to infer a profile from past Arena rounds or manually pick focus areas.
  2. **60 / 25 / 15 Balanced Daily Mix** (60% focus areas matched to current tier, 25% spaced-review of missed/tricky questions, 15% confidence maintenance) so daily practice improves weak spots without feeling like punishment.
  3. **One unified daily reminder**—tailor Fey's existing daily push and calendar reminders to the active Quant plan rather than double-notifying users.
- **Architectural & Product Landing**:
  1. **Adaptive Diagnostic & Practice Engine (`lib/quant-plan.ts`)**: Built `buildDiagnosticRound1`/`buildDiagnosticRound2`, `scoreDiagnosticAssessment`, `inferAssessmentFromHistory`, `buildDailyPracticeQuestions` (60/25/15 mix with difficulty matched to category tier), rolling skill & spaced-review updaters (`updateSkillsAndMissedQueue`), and compact zero-migration push token encoding (`__quant:<done>/<total>:<focus>`).
  2. **Persisted Store Slice (`store/useAppStore.ts`, v12)**: Added `quantPlan` state (assessments, per-category mastery, active/completed plans, missed-question review queue) and actions (`saveQuantAssessment`, `startQuantPracticePlan`, `updateQuantPracticePlan`, `completeQuantPracticeSession`, `recordQuantArenaAnswers`, `endQuantPracticePlan`, `removeQuantMissedQuestion`), tying Practice Plan completions into Fey's unified streak and letting regular Arena rounds refine the Math Profile.
  3. **Daily Quant Homepage, Recovery Drill, Feynman Review Notebook & Hub Surfaces (`components/mathletics/QuantPracticePlan.tsx`, `app/games/mathletics/MathleticsGameClient.tsx`, `app/games/page.tsx`, `app/page.tsx`)**: Made **Daily Quant** the default Quant home view with **25s Speed Sprint**, **Leagues & Friend Duels**, and **Titans** as Side Quests; added a tailored post-session **Recovery Drill** (*Retry Today's Misses* + auto-adjustment callout on low scores); upgraded the **Review Notebook** with `By Period` (`Today` / `This Week` / `Earlier`) vs `By Topic` grouping, inline personal Feynman notes during play and in the notebook, and a 1-click **Drill Notebook** button; and surfaced active Daily Quant banners with 1-click `?start=practice` / `?start=recheck` deep-links on both `/games` and the main Home Dashboard.
  4. **Zero-Migration Plan-Aware Notifications (`lib/reminder-rules.ts`, `lib/push-notifications.ts`, `components/notifications/ReminderOptInCard.tsx`, `lib/calendar-reminder.ts`, `components/notifications/CalendarReminderCard.tsx`)**: Encoded active Quant plan progress into the existing `push_subscriptions.categories` column (stripped during topic selection) so `diagnoseReminder` automatically tailors the user's single daily push and deep-links to `/games/mathletics?tab=plan`, paired with `context="quant_plan"` soft opt-in and Quant-specific recurring `.ics` / Google Calendar reminders.
- **"Building in Public" Content Takeaway**:
  > *"You don't need an 18-question exam to diagnose a learner's math level. A 12-question 2-step adaptive check (Medium first → Hard if right, Easy if missed) gives a 4-tier read across all 6 topics in 3 minutes—and encoding active plan state as a compact token in our existing push subscription column unlocked plan-aware daily reminders with zero database migrations."*


---

## "Which Nigerian Politician Are You?" — Culturally Rooted Viral Acquisition Game & Peak-Curiosity Micro-Onboarding

- **Date / Phase**: 31 Dec 2026 — Phase 2, Pre-Beta Viral Growth & Acquisition Funnel
- **The Problem / Context**:
  Cold visitors arriving from WhatsApp Status or X/Twitter often bounce if confronted with an upfront signup wall or an abstract learning prompt. We needed a fast, culturally resonant temporary game that draws Nigerian users in immediately, earns organic group-chat sharing, and still converts a meaningful fraction into onboarded Fey accounts.
- **User Insight & Guiding Philosophy**:
  Root the quiz in **everyday Nigerian dilemmas** (VI restaurant bill splits, ₦18,500 Bolt surges during rain, WhatsApp group subtweets, owambe entrances, NEPA outages) rather than dry policy trivia, and apply **value-first peak-curiosity capture**: ask only for a display name before Q1, then present a 10-second account-claim & pre-matched topic-category onboarding step right after Q10 collation (with a soft skip escape hatch so viral sharing stays frictionless).
- **Architectural & Product Landing**:
  1. **5-Trait Cultural Matching & Coalition Engine (`lib/politician-quiz.ts`)**: Built 10 balanced satirical Nigerian political archetypes (Peter Obi, Bola Ahmed Tinubu, Goodluck Jonathan, Nyesom Wike, Dino Melaye, Olusegun Obasanjo, Godswill Akpabio, Ngozi Okonjo-Iweala, Atiku Abubakar, Nasir El-Rufai), 12 relatable scenario questions with live Constituency Pulse micro-reactions, vector + cultural-affinity scoring returning `% Match` + `Running Mate`, 2-player `getCoalitionCompatibility`, and zero-database `lz-string` challenge links (`?c=...`).
  2. **HTML5 Canvas Electoral Match Cards & Mobile Web Share (`lib/politician-card-canvas.ts`)**: Added zero-dependency PNG export in both `story` (`1080×1920` for WhatsApp Status / IG Story) and `landscape` (`1200×630` for X / LinkedIn) styled in Fey's editorial cream/olive/wine-red/gold broadside aesthetic, with text clamping for long names/coalitions and `navigator.share({ files })` 1-tap mobile sharing (falling back to PNG download on desktop).
  3. **Dynamic OG Preview Images (`app/api/og/politician/route.tsx`, `app/games/politician/page.tsx`)**: Added an `ImageResponse` OG route rendering custom `1200×630` preview cards for both the default quiz and shared `?c=...` challenge links so WhatsApp and X previews display the challenger's match and Running Mate directly.
  4. **Gamified Route, Resilient State & Share-or-Signup Unlock Gate (`app/games/politician/PoliticianQuizClient.tsx`)**: Implemented 1-tap auto-advance with optional 12s gut-instinct timer, per-question `fastFlags` (preventing back-button streak overcounts), hydration-safe `useSyncExternalStore` result persistence (only auto-restoring once unlocked or signed in, and guarding against repeat `+100 XP` claims), self-challenge link detection, a unified post-collation **"Share with 1 Friend OR Create Free Fey Account (+100 XP)"** unlock gate (using intent-based unlock with `visibilitychange` return detection), and a post-result **"Defend Your Manifesto (60s)"** bridge into a Fey vocal sprint.
  5. **Swipeable Multi-Campaign Parlor Carousel & Returning-Player Card (`components/games/CampaignBannersCarousel.tsx`, `lib/feature-flags.ts`, `app/games/page.tsx`)**: Replaced the hardcoded banner on `/games` with a registry-driven `CampaignBannersCarousel` that renders cleanly as a single card when 1 campaign is active and automatically upgrades into a native CSS scroll-snap swipeable carousel (with mobile touch-swipe, pagination dots, and desktop prev/next controls) whenever 2+ campaigns are live—while surfacing the user's last matched politician with highlighted `View Details` + `Retake` (`?retake=1`) actions.
- **"Building in Public" Content Takeaway**:
  > *"The best viral acquisition quiz doesn't feel like a funnel—it feels like a group-chat inside joke. By gating zero friction at Question 1, offering a soft '+100 XP & Save Card' micro-onboarding at peak curiosity right after collation, and embedding 2-player Coalition Compatibility into zero-DB challenge links, every share becomes both entertainment and a personalized onboarding entry point."*


---

## Fey Admin Campaign Performance Telemetry (`campaign_events` & Admin Campaigns Tab)

- **Date / Phase**: 31 Dec 2026 — Phase 2, Campaign Attribution & Growth Observability
- **The Problem / Context**:
  Limited-time viral acquisition campaigns (starting with `politician_2027` ahead of the Jan 16, 2027 Nigerian elections) needed dedicated funnel visibility inside Fey Admin—separate from general platform metrics—so we can measure landing-to-completion drop-off, WhatsApp/X share virality, challenge-link lift, match distribution across all 10 personas, and Fey account conversion rate in real time.
- **User Insight & Guiding Philosophy**:
  Treat temporary growth games as measurable **campaigns** with one reusable event pipeline and a dedicated Admin **Campaigns** tab featuring live publish/hide controls, funnel health, and a 1-click **"Copy Stats Post"** generator for second-wave social updates.
- **Architectural & Product Landing**:
  1. **Schema & Telemetry API (`supabase/migrations/20261231_campaign_events.sql`, `lib/campaign-tracker.ts`, `app/api/campaigns/track/route.ts`)**: Added `campaign_events` (`campaign_slug`, `event_type`, `session_id`, `matched_result`, `channel`, `source`, `metadata`) with an in-memory server fallback buffer so local dev and pre-migration deploys still report live metrics without errors.
  2. **Quiz Instrumentation (`app/games/politician/PoliticianQuizClient.tsx`)**: Wired lightweight `keepalive` pings across all 8 funnel milestones (`view` with `utm_source` / `challenge_link` attribution, `start`, `complete`, `share`, `card_export`, `signup_convert`, `capture_skip`, `manifesto_sprint`).
  3. **Multi-Campaign Registry & Admin Portal (`lib/campaigns-registry.ts`, `app/api/admin/campaigns/route.ts`, `components/admin/AdminCampaignsTab.tsx`, `components/admin/AdminSidebar.tsx`, `app/admin/page.tsx`)**: Centralized campaign definitions in `CAMPAIGNS_REGISTRY` (with automatic discovery for any ad-hoc `campaign_slug` in `campaign_events`), returning both an all-campaigns portfolio rollup + selectable campaign switcher cards and a deep-dive view per campaign (KPI cards, 6-step conversion funnel, dynamic result breakdown with 1-click stats-post export, traffic sources, share channels, 14-day trend, and per-campaign feature-flag visibility toggle).
- **"Building in Public" Content Takeaway**:
  > *"A viral side-game isn't a growth strategy until you can see the exact funnel from WhatsApp click → completion → share → signup inside your own admin dashboard—and turn live match-distribution stats into your second-wave social post with one click."*


---

## Resend Email Broadcasts, Smart Push+Email Fallback & Live Admin Email Preview

- **Date / Phase**: 31 Dec 2026 — Phase 2, Retention & Subscriber Communications
- **The Problem / Context**:
  Fey's admin broadcast tool previously reached only opted-in Web Push devices, leaving registered scholars who hadn't enabled browser notifications (especially on iOS Safari/Chrome) unreachable. In addition, sending an email broadcast from `/admin` only showed a compact push-style text preview, making it hard to inspect the actual editorial email layout, sender header, or `@username` fallback before dispatching.
- **User Insight & Guiding Philosophy**:
  Use one unified composer for Web Push and Resend email broadcasts with a **Push + Email Fallback** default so opted-in devices get a push and everyone else receives an editorial email without double-pinging anyone—and render a **live visual HTML Email Preview** right inside `/admin` matching the exact card subscribers receive in their inbox.
- **Architectural & Product Landing**:
  1. **Resend Editorial Email Sender (`lib/email-sender.ts`)**: Added `sendBroadcastEmail` and `buildBroadcastEmailHtml` targeting Resend's REST API from `RESEND_FROM_EMAIL` (default `Fey <hello@fey.lokinlabs.com.ng>`), rendering a warm-paper (`#F7F5F0`) card with a wine-red (`#7A1C2E`) top rule, `FEY · THINK DEEPER` eyebrow, Georgia serif heading, multi-paragraph body, CTA button, and plain-text fallback.
  2. **Multi-Channel Broadcast Engine & Schema (`lib/admin-broadcasts.ts`, `lib/admin-broadcasts-shared.ts`, `app/api/admin/push/route.ts`, `supabase/migrations/20261230_scheduled_broadcasts_channel.sql`)**: Added `channel` (`'push' | 'email' | 'both'`) across immediate, scheduled, and cron-dispatched broadcasts, deduplicating `both` mode so registered accounts with an eligible push device are excluded from the email fallback list, plus a single-recipient `testEmail` endpoint.
  3. **Live Visual Email Preview in `/admin` (`components/admin/AdminNotificationsTab.tsx`)**: Added an inbox-style live preview card mirroring `buildBroadcastEmailHtml` (including `From` / `Subj` header strip, full rendered editorial card, CTA destination path, an `Email | Push` toggle in `Push + Email` mode, and an `@Chidi | Fallback` persona toggle when `@username` is used).
- **"Building in Public" Content Takeaway**:
  > *"Don't spam users on both push and email—use Push + Email Fallback to reach every registered member once on the best channel they have, and put a live visual inbox preview right next to the composer so you never send a blind broadcast."*


---

## Editorial Reintroduction Emails & Structured Broadside Email Renderer

- **Date / Phase**: 31 Dec 2026 — Phase 2, Retention & Brand Storytelling
- **The Problem / Context**:
  Because Fey's admin email composer shared the original Web Push 240-character body limit and rendered only flat plain paragraphs with a generic `"Open Fey"` button, admin emails read like short push nudges rather than clear editorial letters. Registered scholars who had signed up earlier had no concise, memorable email reintroducing what Fey actually is (90-second Feynman voice sprints, 7-day Classrooms, and The Parlor games).
- **User Insight & Guiding Philosophy**:
  An email inbox is a calm reading surface, not a push banner. Give email broadcasts proper editorial breathing room (up to 2,500 characters) and structured broadside typography—section headings, pull quotes, and scannable feature highlights—paired with ready-to-send "Reintroducing Fey" presets written in Fey's warm, plainspoken voice.
- **Architectural & Product Landing**:
  1. **Channel-Aware Limits & Shared Editorial Parser (`lib/admin-broadcasts-shared.ts`, `app/api/admin/push/route.ts`)**: Raised `MAX_TITLE_LENGTH` to 110 and decoupled `getMaxBodyLength(channel)` (`2,500` chars for `"email"`, `240` chars for `"push"` / `"both"`), requiring zero database migrations since `scheduled_push_broadcasts.body` is already `TEXT`. Added `parseEditorialEmailBlocks` (supporting `## Section`, `> Pull quote`, `- **Highlight** — description`, `---`, and inline `**bold**`) plus destination-aware CTA labels via `getEmailCtaLabel`.
  2. **Upgraded Resend Editorial Template (`lib/email-sender.ts`)**: Upgraded `buildBroadcastEmailHtml` to render Fey's warm-cream broadside aesthetic (`#F4EFE6` canvas, `#FDFCFA` card, `#7A1C2E` wine-red top rule & CTA, `#444E2C` forest-olive eyebrows, italic serif pull-quotes, structured bullet rows, and clean plain-text fallback).
  3. **Reintroduction Presets & 1:1 Live Preview (`components/admin/AdminNotificationsTab.tsx`)**: Added four ready-to-send editorial email presets (*Reintroducing Fey*, *New Year 2027 Letter*, *Meet The Parlor*, and *The 90-Second Habit*) alongside short push nudges, auto-switching channel to `"email"` when an editorial preset is picked, expanding the composer textarea with a subtle formatting guide, and upgrading the Live Email Preview to render the exact same parsed editorial blocks.
- **"Building in Public" Content Takeaway**:
  > *"When you bolt email onto a push-notification composer, your emails end up sounding like 2-line reminders. Decoupling the character budget and adding a tiny shared markdown-to-broadside parser turned our admin tool into an editorial letter studio without touching a single database column."*


---

## In-Place Editing for Scheduled Broadcasts

- **Date / Phase**: 31 Dec 2026 — Phase 2, Admin Communications Ergonomics
- **The Problem / Context**:
  Once a broadcast was queued in `scheduled_push_broadcasts`, admins could only send it early or cancel and recreate it from scratch—making small copy tweaks, channel changes, or rescheduling tedious.
- **User Insight & Guiding Philosophy**:
  Let admins click **Edit** on any upcoming queued broadcast to load it straight back into the composer, adjust any field or timestamp, and save in place without losing the draft or risking a race condition with the 5-minute cron.
- **Architectural & Product Landing**:
  1. **Atomic Guarded Update (`lib/admin-broadcasts.ts`, `app/api/admin/push/route.ts`)**: Added `updateScheduledBroadcast` and the `update_scheduled` admin API action, restricting updates to `status = 'scheduled'` rows with full channel-aware length validation and future-timestamp checks.
  2. **Composer Edit Mode (`components/admin/AdminNotificationsTab.tsx`)**: Added an **Edit** button on each queued item that hydrates the composer (including local timezone `datetime-local` formatting), highlights an active edit banner with **Cancel Edit**, and switches the primary CTA to **Save Changes**.
- **"Building in Public" Content Takeaway**:
  > *"Scheduled queues feel fragile when the only escape hatch is 'Cancel and start over.' Guarding updates with `WHERE status = 'scheduled'` gives admins safe in-place editing right up until the cron claims the row."*


---

## Feature Flag Persistence Hardening & Pass-the-Phone Default-Off Fix

- **Date / Phase**: 31 Dec 2026 — Phase 2, Admin Reliability & Deployment Safety
- **The Problem / Context**:
  Turning off **Pass-the-Phone (Local Articulate)** in `/admin` → Feature Controls appeared to succeed, but every new deployment automatically flipped it back on. Three compounding bugs caused this: (1) `updateFeatureFlag` and `updateMultipleFeatureFlags` in `lib/feature-flags.ts` called `supabase.from("feature_flags").upsert(...)` without checking the returned `{ error }`—because `@supabase/supabase-js` resolves DB/RLS/missing-table errors rather than throwing, failed writes silently updated only the current serverless container's in-memory cache and returned HTTP 200; (2) `getFeatureFlags()` used a permanent `hasInitializedFromDb` boolean so warm serverless instances never re-read Supabase after cold start; and (3) `DEFAULT_FEATURE_FLAGS.enablePassThePhone` (plus the `supabase/schema.sql` seed and `/play` fallbacks) defaulted to `true`, so every fresh deployment or cold instance reverted Pass-the-Phone back on.
- **User Insight & Guiding Philosophy**:
  An admin toggle must never lie: if Supabase fails to persist a change (missing `SUPABASE_SERVICE_ROLE_KEY`, RLS rejection, or missing table), fail loudly, revert the switch, and tell the admin exactly why—while ensuring multi-instance serverless caches refresh automatically and Pass-the-Phone defaults to `false` until explicitly enabled.
- **Architectural & Product Landing**:
  1. **Strict DB Write Verification & TTL Cache (`lib/feature-flags.ts`, `lib/supabase.ts`)**: Checked `{ error }` on every Supabase `feature_flags` read and upsert, throwing descriptive errors for RLS (`42501`) and missing-table (`42P01`) failures instead of swallowing them; replaced the infinite `hasInitializedFromDb` flag with a 15-second TTL cache (`CACHE_TTL_MS = 15_000`) plus `forceRefresh` for admin reads; exposed `isSupabaseServiceRole` and `getFeatureFlagsWithStatus` diagnostics; and changed `DEFAULT_FEATURE_FLAGS.enablePassThePhone` (and `supabase/schema.sql` seed + `app/play` fallbacks) to `false`.
  2. **Uncached Admin Reads & Loud Error Surfacing (`app/api/admin/features/route.ts`, `app/api/features/route.ts`, `store/useFeatureStore.ts`, `app/admin/page.tsx`)**: Added `fetchAdminFeatures()` calling `GET /api/admin/features` (`Cache-Control: no-store`) instead of the CDN-cached `/api/features` (whose edge cache was also tightened to `s-maxage=15, stale-while-revalidate=30`); reverted optimistic updates and re-broadcast on save failure; and added a Persistence Warning banner + `--red` error toast in `/admin` whenever `SUPABASE_SERVICE_ROLE_KEY` is missing or a Supabase write fails.
- **"Building in Public" Content Takeaway**:
  > *"The sneakiest serverless bug in Supabase apps is forgetting that `await supabase.from(...).upsert(...)` does NOT throw on RLS or table errors—it returns `{ error }`. If you pair an unchecked upsert with an in-memory cache, your admin toggles look completely saved until the very next deployment wipes them."*


---

## The Constituency Canopy — Living Botanical Viral Share Tree (`campaign_tree_nodes`)

- **Date / Phase**: 31 Dec 2026 — Phase 2, Compounding Viral Loops & Social Artifacts
- **The Problem / Context**:
  Standard 1-to-1 quiz sharing (`A → B`) ends once friend B finishes playing; there is no visible social artifact showing how a share chain propagates across friend groups (`A → B → C, D, E → F, G, H`) or giving players a reason to check back and re-share.
- **User Insight & Guiding Philosophy**:
  Turn referral chains into an **artistic, living botanical tree** aligned with Fey's editorial aesthetic: tapered olive-bark branches spreading upward on warm parchment, where every completed player blooms as a pointed leaf tinted in their matched politician's signature color.
- **Architectural & Product Landing**:
  1. **Schema & Tree API (`supabase/migrations/20261231_campaign_tree.sql`, `app/api/campaigns/tree/route.ts`)**: Added `campaign_tree_nodes` keyed by short 7-character node IDs (`parent_id`, `root_id`, `depth`, `user_id`, `result_payload`, unique `(campaign_slug, session_id)` so retakes update the leaf color in place without breaking child branches, signed-in users sync their saved Electoral Card and tree seamlessly across devices, plus self-parenting guards and an in-memory fallback buffer).
  2. **Botanical SVG Canopy (`components/games/CampaignCanopyTree.tsx`)**: Built a weighted upward-fanning organic Bézier tree layout with politician-colored pointed leaf paths, antique-gold focus halo, tap-to-inspect leaf cards (name, match %, generation, inviter), politician color-filter legend, and zoom controls.
  3. **Short Share Links (`/p/[id]`), Referral Chaining & Canopy Page (`app/p/[id]/page.tsx`, `app/api/og/politician/route.tsx`, `app/games/politician/PoliticianQuizClient.tsx`, `app/games/politician/tree/page.tsx`, `app/games/politician/tree/PoliticianTreeClient.tsx`, `components/admin/AdminCampaignsTab.tsx`)**: Replaced scary 115-character `?c=...` base64 share URLs with clean 38-character `/p/<nodeId>` links that resolve directly from `campaign_tree_nodes` on the server (preserving full dynamic OG previews, instant Coalition Checks, and automatic tree chaining while keeping older `?c=...` links 100% backward-compatible).
- **"Building in Public" Content Takeaway**:
  > *"Don't show users a boring '3 friends invited' counter. Turn their share chain into a living botanical tree where every friend blooms as a leaf colored by their quiz result—suddenly people check back to watch their branch grow and screenshot their group's canopy."*


---

## Unified Trivia "Questions Explored" Counter Across Solo & History (Store v13)

- **Date / Phase**: 1 Jan 2027 — Phase 2, Trivia Stats Integrity
- **The Problem / Context**:
  Users saw conflicting "Questions Explored" counts between Naija Trivia's **History** tab and **Solo** setup tab. Three bugs caused the drift: (1) `saveTriviaRound` in `store/useAppStore.ts` never merged `round.questionIds` into `seenTriviaQuestionIds`, so League Drops and 1v1 Challenges incremented History without updating Solo's explored bank counter; (2) Solo marked questions seen on round start rather than completion, allowing abandoned runs to inflate Solo ahead of History; and (3) History summed raw `h.total` across all rounds (double-counting replayed decks) while Solo counted unique curated bank IDs in `seenTriviaQuestionIds`.
- **User Insight & Guiding Philosophy**:
  If two screens show the same metric ("Questions Explored"), they must read from the same single source of truth and tally cleanly—including questions answered in Leagues and 1v1 Challenges.
- **Architectural & Product Landing**:
  1. **Single-Write Seen Tracking & v13 Backfill (`store/useAppStore.ts`)**: Merged `round.questionIds` into `seenTriviaQuestionIds` inside `saveTriviaRound` (mirroring Mathletics) and added a one-time `v12 → v13` store migration to backfill `seenTriviaQuestionIds` from existing `triviaHistory` entries without overriding future manual resets.
  2. **Completion-Only Marking (`app/games/trivia/TriviaGameClient.tsx`, `app/games/trivia/league/[code]/LeagueArenaClient.tsx`)**: Removed premature start-of-round `markTriviaQuestionsSeen` calls in Solo so abandoned runs don't burn fresh questions, and added `markTriviaQuestionsSeen` to the league background-expiry recovery path.
  3. **Aligned History Stat (`components/games/TriviaHistoryView.tsx`)**: Computed `Questions Explored` from unique curated `TRIVIA_QUESTIONS` present in `seenTriviaQuestionIds` (matching Solo's counter), with a subtle `{totalAnswered} total answered` subtext whenever replayed/custom questions make total attempts exceed unique bank questions.
- **"Building in Public" Content Takeaway**:
  > *"Users notice immediately when two tabs disagree on the same number. Never compute 'Questions Explored' by summing round totals on one screen and deduplicating a separate seen-IDs array on another—derive both from one store-level write path and backfill legacy users in a one-time migration."*


---

## Completed Multi-Day Drop History, Final Standings & Post-Completion Extensions

- **Date / Phase**: 2 Jan 2027 — Phase 2, Multi-Day Trivia Leagues & History Retention
- **The Problem / Context**:
  When a player completed the final drop of a multi-day league (such as a 14-day drop) after its scheduled calendar window had elapsed, `computeUserLeagueSummary` flipped `isOngoing` to `false` and `isCompleted` to `true`, causing the league to vanish immediately from Active Arenas and the Active Leagues tab. Worse, the Trivia **History** tab (`TriviaHistoryView`) only displayed solo rounds and ignored completed leagues completely—leaving no game summary, no final standings, and no obvious path to extend a concluded tournament. In addition, extending a concluded `host_controlled` league incremented `durationDays` without unlocking the first newly added drop, leaving it stuck in the concluded state.
- **User Insight & Guiding Philosophy**:
  Finishing a 14-day drop should feel like an earned milestone, not a disappearing act. Players should immediately find their completed multi-day games in **History** (and the **Concluded** lounge tab) with a clear game summary, full final standings, and one-click host extensions to keep the momentum going.
- **Architectural & Product Landing**:
  1. **Full Standings Hydration (`app/api/trivia/league/route.ts`, `lib/trivia-league.ts`)**: Extended `GET /api/trivia/league?userId=...&username=...` to include `scoresByCode` (already hydrated via `hydrateLeagueFromScoreRows` for every league), and added `saveLocalLeagueScores`, `isLeagueHost`, and `buildExtendedLeagueState` helpers in `lib/trivia-league.ts`. Extending a concluded or closed league now deterministically generates missing day seeds, recalculates `endDate`, reopens closed leagues, and unlocks the first newly added drop (`prevDuration + 1`) so it immediately returns to Active play.
  2. **Reusable Concluded League Card (`components/trivia/ConcludedLeagueCard.tsx`)**: Built a shared summary card displaying status, date span, 4-stat summary strip (Winner, Your Finish, Your Accuracy, Drops Completed), expandable Final Standings (top 3 with inline toggle for all players), and inline Host Extension controls (`+1 Drop`, `+3 Drops`, `+7 Drops`, or `+ Add Custom Drop` via `?addDrop=1`).
  3. **History, Lounge & Arena Integration (`components/games/TriviaHistoryView.tsx`, `components/trivia/TriviaLeagueLounge.tsx`, `app/games/trivia/TriviaGameClient.tsx`, `app/games/trivia/league/[code]/LeagueArenaClient.tsx`)**: Surfaced completed multi-day drops in the Trivia **History** tab with section filters (`All`, `Completed Drops`, `Solo Rounds`), updated the History tab badge count to include concluded leagues, upgraded the Lounge's **Concluded** tab to use `ConcludedLeagueCard`, and unified Arena extension logic around `buildExtendedLeagueState`.
- **"Building in Public" Content Takeaway**:
  > *"Never let a 14-day tournament vanish the second a player submits Drop 14. Archive it directly into History with final standings and one-click extensions—and make sure extending a concluded host-paced game also unlocks the first new drop so it actually comes back to life."*
