# Project Memory & Architecture Context: Fey

This file serves as the permanent persistent context and memory for AI assistants working on **Fey**. It captures the product vision, core architecture, key design decisions, and rules established throughout development.

For the full specification, refer to [`docs/PRD.md`](./docs/PRD.md).  
For the complete brand voice, design tokens, and UI standards, refer to [`docs/BRAND_IDENTITY.md`](./docs/BRAND_IDENTITY.md).

---

## 1. Product Vision & Philosophy

**Fey** (*"Think Deeper, Articulate Clearly"*) is an intellectual learning and vocal articulation platform built around the **Feynman Technique**:
- True understanding is proven when you can articulate a concept simply and concisely in your own voice under time constraints.
- Counteracts the "illusion of explanatory depth" created by passive reading or video watching.
- Classical, editorial, distraction-free aesthetic (forest olive, terracotta burgundy, antique gold, sage).

---

## 2. Key Product Decisions & Implemented Conventions

### 2.1. Topic Personalization & Preferences
- **Strict Isolation**: The daily suggested topic and roulette strictly draw from the user's selected interests (`favoriteCategories` and `enabledCategories`).
- **Store Migration v5**: Legacy unselected categories (like Psychology if not chosen during onboarding) are purged upon store hydration.
- **Focus Modal**: Users can click the Fey butterfly on the dashboard to trigger `FocusCategoryModal`, allowing targeted spinning on specific disciplines or navigating directly to `/discover`.

### 2.2. Audio Capture & Review Flow
- **Real Microphone Capture**: Both solo sprints (`/session/[id]`) and community salons (`/community/room/[roomId]`) use real browser microphone input via `navigator.mediaDevices.getUserMedia` and `MediaRecorder`.
- **In-Room Review & Retry**: Users can listen back to their recorded speech immediately after finishing and re-record before submitting.
- **Peer Playback**: In voting and closed salon phases, peer audio recordings are playable directly with animated waveform bars.
- **Persistence**: Audio clips are serialized to Base64 in Zustand local stores (`useAppStore`, `useCommunityStore`) and available in the user's `/library`.

### 2.3. Community Salons & Auth Flow
- **Decentralized URL Sharing**: Community rooms can be shared instantly via URL with base64-encoded state (`?code=...&r=...`), requiring zero database configuration to collaborate.
- **Auth Gate Experience**: If an unauthenticated or new user opens a room link, they are prompted to create their scholarly identity / login, and immediately redirected back into the active room without state loss.
- **Multi-Field Topic Search**: The `CreateRoomModal` supports fuzzy matching across title, category, and tags, as well as on-the-fly **Custom Topic** entry.

### 2.4. Games & The Parlor
- **The Podium (`/podium`)**: Party slide presentation game. Generates bold 5-slide decks with Gemini 3.8 Flash from 60+ hot-takes or custom topics. Features split-panel inline slide editing, photo/meme uploads with client canvas compression, presenter mode, and zero-database shareable deck links (`/podium/slides/[code]`).
- **Constellation Graph (`/constellation`)**: Interactive ReactFlow canvas showing topical proximity and recommending adjacent disciplines based on completed sessions.
- **Trivia Arcade (`/games/trivia`)**: 1,000+ curated questions with countdown timers, scoring multipliers, detailed explanations, and local deduplication. Includes head-to-head challenge links (`?q=...`) with TinyURL shortening, dynamic OG share preview cards, round history archiving with instant challenge resending, replay deck capabilities, and a live competitive Scholar Leaderboard combining Nigerian intellectual titans with real-time user rankings.
- **Word Description Party Game (`/play`)**: Local multiplayer team game with speech recognition and Google Gemini AI referee (`/api/ai/validate`).
- **Dashboard Parlor Launcher**: 3-card quick-access parlor section on the dashboard for instant game play.

### 2.5. Habit Formation & Retention Mechanics
- **Impromptu Articulation (Two-Minute Rule)**: Direct-to-speech sprint option on the daily suggested topic that bypasses research for users who want to prove their existing understanding in 90 seconds.
- **Daily Vows (3 Daily Quests)**: Deterministic daily micro-quests resetting at midnight (Daily Voice, Sustained Articulation, Conviction & Clarity) with claimable XP bonuses.
- **Loss Aversion (Scholar's Seal / Streak Freeze)**: Users hold seals (default 1) that automatically protect active streaks if they miss a single day. Additional seals can be acquired for 150 XP.
- **Store Migration v8**: Seamlessly hydrates user profiles with streak shields, quest tracking, difficulty preferences, and persisted trivia round history.

### 2.6. Viral Growth Loops & Social Proof
- **Portable URL State**: Notes and slide decks are compressed via `lz-string` directly into the URL (`/note/[code]`, `/podium/slides/[code]`), allowing instant public sharing without database dependencies.
- **Dynamic Server-Side OG Metadata**: Both notes and podium slides run through Next.js server components with `generateMetadata`, generating rich previews on WhatsApp, iMessage, Twitter/X, and LinkedIn.
- **Highlight-to-Tweet Tooltip**: Medium/Substack-style floating action pill on public dispatches; readers highlight any quote to tweet it formatted with attribution and source URL.
- **The Feynman Rebuttal Challenge**: High-converting contextual CTA replacing generic sign-up banners on shared notes and slides ("Disagree? Articulate your take in 90 seconds"), launching visitors straight into a 90s sprint on the same topic.
- **HTML5 Canvas Proof Card Generator (`lib/feynman-card-canvas.ts`)**: 1-click clipboard export of an aesthetic 1200x630 broadside proof card PNG for native image posting on social media.

### 2.7. Brand Identity, Design System & Universal Copy Rules (MANDATORY)
*Full reference: [`docs/BRAND_IDENTITY.md`](./docs/BRAND_IDENTITY.md)*
- **Anti-Jargon Lexicon**: Always use plain, natural, dignified terminology. Never use pseudo-academic or intimidating jargon:
  - Use `Challenge` instead of `Gauntlet` or `Invitational Gauntlet`.
  - Use `Quiz Schedule` instead of `Tournament Pacing & Drops Mode`.
  - Use `When Answers Are Shown` instead of `Review Cadence`.
  - Use `Speaking Time` / `Turn Duration` instead of `Speaking Sprint Duration`.
  - Use `Score to Win` instead of `Winning Target Score`.
  - Use `Topic Categories` instead of `Intellectual Pillars`.
  - Use `Shareable Score Cards` instead of `Broadside Proof Cards`.
- **No-Emoji Rule for UI Controls**: Never embed raw emojis into action buttons, pills, timers, or tabs (e.g. use `30s`, `45s`, `60s` instead of `⚡ 30s`; use Lucide vector icons `<Crown />`, `<Users />`, `<Flame />`, `<ShieldCheck />` instead of emojis).
- **Clean Action Buttons**: Do not clutter buttons with dual icons or icon sandwiches (e.g. no `<Sparkles /> Start Drop <ArrowRight />`). Use clean, punchy text: `Play Drop [X]`, `Start Solo Quiz`, `Create Room`.
- **Single Source of Status Truth**: Avoid repeating the exact same status message twice in a single card (e.g. do not show both a top pill and bottom footer saying `Score Locked` or `Locked · Complete Drop X`).
- **Color Semantics**:
  - `--terra` (`#7A1C2E` / Wine Red): Primary CTAs and key actions ONLY.
  - `--olive` (`#444E2C` / Forest Olive): Structural framing, badges, section titles, active states.
  - `--gold` (`#A67C1E` / Bronze Gold): Rewards, XP, achievements, streaks ONLY.
  - `--red` (`#B53A3A`): Urgency (<10s) and errors ONLY.

### 2.8. Continuous Architecture & Product Decision Logging (Building in Public)
*Full reference log: [`docs/DECISIONS_LOG.md`](./docs/DECISIONS_LOG.md)*
- **Automatic Logging Rule (MANDATORY)**: Whenever a smart, non-obvious product, design, or engineering decision is identified or landed during conversations and development, **proactively log it into `docs/DECISIONS_LOG.md`**.
- **Entry Structure**:
  - **Feature / Decision Title**
  - **Date / Phase**
  - **The Problem / Context** (Why the default/naive approach failed or what friction existed)
  - **User Insight & Guiding Philosophy** (The exact angle, user requirement, or product perspective)
  - **Architectural & Product Landing** (How we solved it technically, trade-offs, schemas, protocols)
  - **"Building in Public" Content Takeaway** (Tweetable headline, lesson for tech builders, thought leadership angle)

### 2.9. Brand Calendar, Motion Studio & Social Card Generator (`video/`)
*Full calendar: [`docs/BRAND_CALENDAR.md`](./docs/BRAND_CALENDAR.md) · Workspace skill: [`.agents/skills/fey-social-cards/SKILL.md`](./.agents/skills/fey-social-cards/SKILL.md)*
- **Go-to-Market Cadence**: Pre-launch awareness on **WhatsApp + LinkedIn** (Nov–Dec 2026, leveraging **The Parlor** for holiday/Christmas hangouts), expanding to **Instagram + TikTok** for the **Public Beta launch in early January 2027**.
- **Reusable Social Card Generator**: Run `node video/scripts/make-card.mjs` to export crisp Fey-branded PNGs (`broadside`, `chalkboard`, `puzzle`, `receipt`, `lesson` templates) in `linkedin` (`1200×1500`), `status` (`1080×1920`), `landscape` (`1600×900`), and `square` (`1080×1080`) formats into `video/out/cards/`.
- **Motion Video Compositions**: 65s launch film (`FeyBeta` / `FeyBetaVertical`) and 15s teaser (`FeyTeaser` / `FeyTeaserVertical`) built in Remotion inside `video/`, rendered via `node video/scripts/render-videos.mjs`.

---

## 3. Tech Stack & State Management
- **Framework**: Next.js 16 (App Router), React 19, TypeScript
- **Styling**: Tailwind CSS, CSS Custom Properties (`var(--fey-...)`), Framer Motion, Lucide icons
- **State Stores**:
  - `store/useAppStore.ts`: `useAppStore` (profile, daily topic, solo sessions, library, streak, daily quests, trivia stats, v7)
  - `store/usePodiumStore.ts`: `usePodiumStore` (phase state machine, slide editor, custom hot takes, saved decks)
  - `lib/community-store.ts`: `useCommunityStore` (rooms, room history, followed scholars)
  - `lib/game-store.ts`: `useGameStore` (party game state)
- **AI Endpoints**: Next.js App Router API handlers (`/api/ai/*`) using Google Gemini (`gemini-3.8-flash`)
- **Brand & Domain**: Fey under Lokin Labs (`fey.lokinlabs.com.ng`)

---

## 4. Current Architecture State & Next Horizons

| Layer | Current Status (Phase 1) | Target Next Status (Phase 2 & 3) |
| :--- | :--- | :--- |
| **Data Storage** | Local-First (`localStorage` via Zustand v7) | Supabase / PostgreSQL cloud synchronization |
| **Audio Storage** | Base64 in LocalStorage | Cloudflare R2 / AWS S3 pre-signed storage |
| **Room Real-time** | URL Payload + Poll/Refresh | WebSockets / LiveKit live synchronized salons |
| **Speech Review** | Self-rating (1–5) | Whisper transcription + Gemini Socratic critique |

---

## 5. Development Workflow & Git Push Protocol (MANDATORY PRE-PUSH GATE)

Before asking to commit or push **any** change to GitHub (`origin/main`), complete every step below in order. Do **not** skip a step or defer it to a follow-up commit:

1. **Decisions Log Check (`docs/DECISIONS_LOG.md`)**: Append an entry following Section 2.8 for every non-trivial feature, architectural change, or bug fix (and include `docs/DECISIONS_LOG.md` in the same commit). If a change is purely trivial (e.g., typo/copy tweak), explicitly state why no log entry was needed.
2. **Verification**: Run `npm run build` (or, if offline/Google Fonts is unreachable, `npx tsc --noEmit` + `npx eslint` on changed files and note the exact limitation).
3. **Structured Summary Before Push**: Present a clear summary covering:
   - **What changed** (root cause / product behavior)
   - **Files touched** (clickable links)
   - **Decisions Log entry** (title added, or reason skipped)
   - **Verification results** (what ran and what passed/failed)
4. **User Review Gate**: Stop and wait for the user to review the summary and approve or request adjustments. Never commit or push without explicit confirmation.
5. **Push on Confirmation**: Once approved, stage only the task's files (including `docs/DECISIONS_LOG.md`), commit, and push with `BypassSandbox: true`, then report the commit hash and pushed files.
