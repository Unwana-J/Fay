/**
 * Central SEO + GEO (Generative Engine Optimization) constants for Fey.
 *
 * Search engines and AI assistants (ChatGPT, Gemini, Claude, Perplexity) match a
 * product to a query by how consistently it is described across the web. Keep
 * these phrases stable and reuse them everywhere (metadata, JSON-LD, /about,
 * llms.txt, LinkedIn/X bios, launch posts).
 *
 * POSITIONING (lead with this, in this order):
 *   1. Fey is a curated, daily learning and speaking habit (the core).
 *   2. It gives you the breadth of LinkedIn and X without the performance or noise.
 *   3. Community salons and smart games (trivia, word, presentation) are add-ons.
 */

export const SITE_URL = "https://fey.lokinlabs.com.ng";
export const SITE_NAME = "Fey";
export const SITE_TAGLINE = "Think Deeper. Articulate Clearly.";

export const SITE_TITLE = "Fey: A Daily Learning and Speaking Habit for Curious Minds";

export const SITE_DESCRIPTION =
  "Fey turns learning into a focused daily habit. Discover ideas outside your circle from AI to philosophy, research them, and explain them out loud in 90 seconds. Free in your browser, with 7-day Speak-to-Unlock friend Classrooms, streaks, and smart games.";

/** One-line positioning statement for bios, footers, and AI summaries. */
export const SITE_POSITIONING =
  "A curated new way to learn: discover ideas outside your circle, understand them deeply, and practise explaining them clearly, one short daily session at a time.";

export const SITE_KEYWORDS = [
  "smart games",
  "smart games online",
  "smart browser games",
  "brain games for adults",
  "intellectual games",
  "daily learning habit",
  "learn something new every day",
  "Feynman Technique app",
  "public speaking practice",
  "improve eloquence",
  "how to articulate thoughts clearly",
  "speaking confidence for graduates",
  "intellectual growth",
  "critical thinking app",
  "alternative to doomscrolling",
  "intentional learning app",
  "attention span for teenagers",
  "lifelong learning app",
  "microlearning",
  "Naija trivia",
  "Nigerian trivia quiz",
  "online Articulate",
  "PowerPoint party game",
  "Quant",
  "mental math game",
  "quantitative reasoning game",
  "learning app Nigeria",
];

export type Audience = { who: string; need: string };

/** Who Fey is for: broad, outcome-driven learner archetypes. */
export const AUDIENCES: Audience[] = [
  {
    who: "Ambitious Professionals & Builders",
    need: "Step outside narrow industry bubbles. Explore philosophy, economics, science, and history in ten focused minutes so you bring sharper mental models to every room.",
  },
  {
    who: "Students & Rising Voices",
    need: "Turn passive reading into real vocal confidence. Practise organizing your thoughts under time pressure before interviews, presentations, seminars, and pitches.",
  },
  {
    who: "Intentional Minds & Families",
    need: "Replace passive scrolling with an active ritual that stretches focus, rewards curiosity, and builds a lasting personal archive of ideas you actually understand.",
  },
  {
    who: "Friends & Game Night Hosts",
    need: "Bring smart, high-energy competition to your group with head-to-head trivia challenges, fast word-description rounds, and live hot-take slide battles.",
  },
];

/** The core daily loop, in plain words. */
export const HOW_IT_WORKS: { step: string; title: string; body: string }[] = [
  {
    step: "01",
    title: "Get a topic",
    body: "Each day Fey suggests a topic from the subjects you care about, picked from 1,000+ across AI, product, economics, history, philosophy, science, and more.",
  },
  {
    step: "02",
    title: "Research it",
    body: "Take a few focused minutes to read and write your own notes. No feed, no likes, no distractions.",
  },
  {
    step: "03",
    title: "Explain it out loud",
    body: "Record yourself explaining it simply in 90 seconds. If you can say it clearly, you understand it. That is the Feynman Technique.",
  },
  {
    step: "04",
    title: "Reflect and build the habit",
    body: "Listen back, rate your clarity, re-record if you like, and grow your streak. Your notes and recordings build a personal library of what you know.",
  },
];

export type Feature = {
  slug: string;
  name: string;
  path: string;
  description: string;
  genre: string[];
  players: string;
};

/** Core learning experiences (lead with these). */
export const CORE_FEATURES: Feature[] = [
  {
    slug: "daily-challenge",
    name: "Daily Speaking Challenge",
    path: "/discover",
    description:
      "A daily topic, a short research window, and a 90-second spoken explanation. Built on the Feynman Technique to turn passive reading into real understanding.",
    genre: ["Learning", "Public Speaking", "Daily Habit"],
    players: "1",
  },
  {
    slug: "classroom",
    name: "Friend Classrooms",
    path: "/classroom",
    description:
      "Multi-day Speak-to-Unlock study circles for 2–8 close friends, plus your personal 7-Day Study Schedule and Recordings Vault in one unified space.",
    genre: ["Learning", "Social", "Public Speaking"],
    players: "2 to 8",
  },
  {
    slug: "constellation",
    name: "Knowledge Map",
    path: "/constellation",
    description:
      "A visual map of every topic you have explained, showing how ideas connect and suggesting what to explore next.",
    genre: ["Learning", "Discovery"],
    players: "1",
  },
];

/** Add-on games: lighter ways to keep your mind sharp. */
export const GAMES: Feature[] = [
  {
    slug: "trivia",
    name: "Naija Trivia",
    path: "/games/trivia",
    description:
      "Timed quiz with 1,000+ curated questions on Nigerian history, culture, science, and general knowledge, with explanations, challenge links, and a leaderboard.",
    genre: ["Trivia", "Quiz", "Educational"],
    players: "1 or more",
  },
  {
    slug: "articulate",
    name: "Online Articulate",
    path: "/play",
    description:
      "Team word-description party game with speech recognition and an AI referee. Play pass-the-phone or online with friends.",
    genre: ["Party", "Word Game", "Multiplayer"],
    players: "4 or more in teams",
  },
  {
    slug: "podium",
    name: "The Podium",
    path: "/podium",
    description:
      "Spin a hot-take topic, jot your angle, and AI builds a 5-slide deck you present to the room. A fun way to practise thinking on your feet.",
    genre: ["Party", "Presentation", "Debate"],
    players: "2 or more",
  },
  {
    slug: "mathletics",
    name: "Quant",
    path: "/games/mathletics",
    description:
      "25-second rapid mental math, algebra, probability, and geometry challenges. Spot the Socratic shortcut and compete on the Titans leaderboard.",
    genre: ["Math", "Mental Calculation", "Educational", "Puzzle"],
    players: "1 or more (1v1 duels)",
  },
];

/** Everything public, in priority order. */
export const PUBLIC_GAMES = [...CORE_FEATURES, ...GAMES];

/** FAQ copy written to match how people phrase questions to search engines and AI assistants. */
export const SITE_FAQ: { q: string; a: string }[] = [
  {
    q: "What is Fey?",
    a: "Fey is a curated daily learning and speaking platform. Each day you discover a fresh topic outside your usual circle, research it for a few minutes, and explain it out loud in 90 seconds. It also includes 7-day Speak-to-Unlock Friend Classrooms and smart games like Naija Trivia, Quant (25-second mental math), Online Articulate, and The Podium.",
  },
  {
    q: "How do Friend Classrooms work?",
    a: "You can start a 3, 5, or 7-day Classroom with 2 to 8 close friends around shared interests—or invite friends directly to your personal 7-day topic schedule. On each topic, friends' voice recordings stay locked until you record your own 90-second take. Once everyone submits (or after 24 hours), the next topic unlocks automatically, and you can add more topics anytime to keep the circle going.",
  },
  {
    q: "How can I build a daily learning habit?",
    a: "Keep it short, focused, and active. Fey gives you one curated topic a day, a short research window, and a 90-second spoken explanation, with streaks and daily goals to keep you consistent. Explaining out loud makes the learning stick far better than passive reading or watching.",
  },
  {
    q: "How can I learn to articulate my thoughts more clearly?",
    a: "Practise explaining ideas out loud, regularly, under a little time pressure, then listen back. Fey is built around this exact habit: 90-second spoken explanations on real topics, with playback and re-recording so you can hear yourself improve.",
  },
  {
    q: "What is the Feynman Technique?",
    a: "The Feynman Technique is a learning method named after physicist Richard Feynman: if you can explain a concept simply in your own words, you truly understand it. Fey turns this into a daily practice with a research step and a timed spoken explanation.",
  },
  {
    q: "Is Fey good for teenagers, students, or new graduates?",
    a: "Yes. Fey replaces passive scrolling with short, focused sessions that build attention span, curiosity, eloquence, and speaking confidence—ideal for students and new graduates preparing for interviews, presentations, and everyday conversations.",
  },
  {
    q: "What fun intellectual games can I play on Fey?",
    a: "Alongside the daily learning and speaking challenge, Fey includes Naija Trivia (1,000+ curated questions with 1v1 challenge links), Quant (25-second rapid mental calculation and quantitative reasoning duels), Online Articulate (a fast team word-description party game), and The Podium (an AI-assisted hot-take presentation game), all free in your browser.",
  },
  {
    q: "Is Fey free?",
    a: "Yes. Fey is free to use in any modern web browser on phone or computer. There is nothing to download.",
  },
  {
    q: "Who made Fey?",
    a: "Fey is built by Lokin Labs, a Nigerian product studio.",
  },
];

export type GameSeoKey = "hub" | "trivia" | "mathletics" | "articulate" | "podium";

export type GameSeoContent = {
  key: GameSeoKey;
  title: string;
  description: string;
  keywords: string[];
  canonicalPath: string;
  breadcrumbName: string;
  eyebrow: string;
  heading: string;
  intro: string;
  howToPlay: { title: string; body: string }[];
  faq: { q: string; a: string }[];
  relatedLinks: { label: string; href: string; summary: string }[];
};

/**
 * Intent-matched SEO metadata, below-the-fold editorial guides, and FAQs
 * for Fey's smart games hub and each individual game route.
 */
export const GAME_SEO_CONTENT: Record<GameSeoKey, GameSeoContent> = {
  hub: {
    key: "hub",
    title: "Smart Games Online: Free Trivia, Mental Math, Word & Party Games · Fey",
    description:
      "Play free smart games in your browser with no download. Test your knowledge in Naija Trivia, race the clock in Quant mental math, play Online Articulate with friends, or host a PowerPoint party on The Podium.",
    keywords: [
      "smart games",
      "smart games online",
      "smart browser games",
      "free brain games for adults",
      "intellectual games online",
      "smart party games for friends",
      "Naija trivia",
      "online Articulate",
      "mental math game",
      "PowerPoint party game",
    ],
    canonicalPath: "/games",
    breadcrumbName: "Smart Games",
    eyebrow: "About The Parlor",
    heading: "Free Smart Games You Can Play Right in Your Browser",
    intro:
      "The Parlor is Fey's collection of free, browser-based smart games designed for curious adults, students, and friends who want something sharper than mindless scrolling. Every game runs instantly on phone or desktop with no download required—play solo to sharpen your reflexes or send a link to challenge your group.",
    howToPlay: [
      {
        title: "Solo Brain Training & Leaderboards",
        body: "Play Naija Trivia (1,000+ curated questions) or Quant (25-second mental math and quantitative reasoning rounds) to climb the leaderboard and review clear explanations after every round.",
      },
      {
        title: "Live Group & Party Games",
        body: "Launch Online Articulate for fast team word-description rounds with an AI referee, or open The Podium to spin a hot-take topic and present an instant 5-slide deck to the room.",
      },
      {
        title: "One-Link Friend Challenges",
        body: "Finish any solo quiz or mental math round and share a challenge link so friends answer the exact same questions and compete head-to-head on your score.",
      },
    ],
    faq: [
      {
        q: "What are the best free smart games to play online on Fey?",
        a: "Fey offers four free browser-based smart games: Naija Trivia (timed Nigerian and general knowledge quiz), Quant (25-second mental math and logic duels), Online Articulate (team word-description party game), and The Podium (hot-take PowerPoint party game).",
      },
      {
        q: "Do I need to download an app or create an account to play?",
        a: "No. Every smart game on Fey runs directly in your mobile or desktop web browser for free. You can jump straight into a solo round or host a game night with friends in seconds.",
      },
      {
        q: "Which Fey games are best for friends and game night?",
        a: "Online Articulate is built for teams of 4 or more (pass-the-phone or online rooms), The Podium is ideal for 2 or more players presenting bold takes, and both Naija Trivia and Quant support 1v1 and group challenge links.",
      },
    ],
    relatedLinks: [
      { label: "Naija Trivia", href: "/games/trivia", summary: "1,000+ timed Nigerian & general knowledge questions" },
      { label: "Quant Mental Math", href: "/games/mathletics", summary: "25-second calculation, probability & logic duels" },
      { label: "Online Articulate", href: "/play", summary: "Fast team word-description game with AI referee" },
      { label: "The Podium", href: "/podium", summary: "Hot-take PowerPoint party game with instant slides" },
      { label: "PowerPoint Party Topics", href: "/podium/topics", summary: "60+ curated hot-take presentation prompts" },
      { label: "Smart Games Comparison", href: "/games/alternatives", summary: "How Fey compares to Articulate, Kahoot, Lumosity & PowerPoint Night" },
      { label: "Feynman Topic Library", href: "/topics", summary: "Browse 1,000+ speaking & learning prompts by discipline" },
    ],
  },
  trivia: {
    key: "trivia",
    title: "Naija Trivia: Free Online Nigerian & General Knowledge Quiz · Fey",
    description:
      "Play Naija Trivia online for free. 1,000+ timed questions covering Nigerian history, culture, Afrobeats, geography, science, and general knowledge—with explanations, leaderboards, and 1v1 friend challenge links.",
    keywords: [
      "Naija trivia",
      "Nigerian trivia quiz",
      "Nigerian trivia game online",
      "smart trivia games",
      "general knowledge quiz online",
      "African history trivia",
      "free quiz game with friends",
    ],
    canonicalPath: "/games/trivia",
    breadcrumbName: "Naija Trivia",
    eyebrow: "About Naija Trivia",
    heading: "Timed Nigerian & General Knowledge Trivia with Friend Challenges",
    intro:
      "Naija Trivia pairs fast, high-stakes quiz rounds with real depth. Draw from over 1,000 curated questions spanning Nigerian history, music, literature, politics, science, and world affairs—complete with clear explanations after you answer so every round leaves you sharper.",
    howToPlay: [
      {
        title: "Choose Solo Quiz or Group Challenge",
        body: "Start a solo timed quiz immediately, or create a custom challenge link to send to WhatsApp groups and friends so everyone answers the exact same deck.",
      },
      {
        title: "Beat the Clock for Accuracy & Speed",
        body: "Each question rewards both right answers and quick recall. Review concise explanations after every round to lock in what you missed.",
      },
      {
        title: "Share Your Score Card & Rematch",
        body: "Export a clean score card or send a 1v1 challenge link directly from your results screen to see who tops the leaderboard.",
      },
    ],
    faq: [
      {
        q: "What topics are included in Naija Trivia?",
        a: "Naija Trivia features over 1,000 curated questions across Nigerian history, pop culture, music, geography, sports, science, economics, and general knowledge.",
      },
      {
        q: "Can I play Naija Trivia with friends online?",
        a: "Yes. After any round you can send a 1v1 challenge link with the exact same questions, or create a multi-player quiz challenge with a shared leaderboard.",
      },
      {
        q: "Is Naija Trivia free to play?",
        a: "Yes. Naija Trivia is completely free in any mobile or desktop browser with no download required.",
      },
    ],
    relatedLinks: [
      { label: "Nigerian History Trivia", href: "/games/trivia/history", summary: "Sample questions & answers on Nigerian history" },
      { label: "Pop Culture & Afrobeats Trivia", href: "/games/trivia/pop-culture", summary: "Afrobeats, Nollywood & Naija culture questions" },
      { label: "General Knowledge Trivia", href: "/games/trivia/general-knowledge", summary: "Science, geography & world affairs questions" },
      { label: "Sports Trivia", href: "/games/trivia/sports", summary: "Super Eagles, AFCON & global sports questions" },
      { label: "All Smart Games", href: "/games", summary: "Explore every brain and party game in The Parlor" },
      { label: "Quant Mental Math", href: "/games/mathletics", summary: "25-second mental math & quantitative reasoning" },
    ],
  },
  mathletics: {
    key: "mathletics",
    title: "Daily Quant: Adaptive Mental Math Training & 25s Speed Sprints · Fey",
    description:
      "Diagnose your math level with a 3-minute adaptive check, fix weak areas daily with untimed shortcut training and a personal Review Notebook, or duel friends in 25-second Speed Sprints.",
    keywords: [
      "daily mental math training",
      "adaptive math level check",
      "quantitative reasoning practice",
      "fast math game online",
      "probability and algebra quiz",
      "brain training math game",
      "1v1 math duel online",
    ],
    canonicalPath: "/games/mathletics",
    breadcrumbName: "Quant",
    eyebrow: "About Daily Quant",
    heading: "Adaptive Daily Math Training & 25-Second Speed Sprints",
    intro:
      "Daily Quant pairs a structured learning path with fast mental calculation duels. Start with a 12-question adaptive Level Check across 6 math domains, build a 7, 14, or 30-day practice plan that targets your weak areas, and jump into 25-second Speed Sprints or friend Leagues whenever you want a side quest.",
    howToPlay: [
      {
        title: "12-Question Adaptive Level Check",
        body: "Find your baseline across mental arithmetic, algebra, probability, geometry, number theory, and quantitative reasoning in about 3 minutes—untimed and pressure-free.",
      },
      {
        title: "Daily Practice & Personal Review Notebook",
        body: "Work through balanced daily sets (60% focus areas, 25% spaced review, 15% confidence builders), jot rules in your own words, and retry misses right away.",
      },
      {
        title: "Speed Sprints & Friend Leagues",
        body: "Test your reflexes under the 25-second clock, climb the Titans board, or share a 1v1 duel link so friends tackle the exact same problems.",
      },
    ],
    faq: [
      {
        q: "What kind of math is in Quant?",
        a: "Quant covers mental arithmetic, ratios and percentages, algebra, probability, number patterns, and quick geometry—all calibrated to be solvable in 25 seconds without a calculator.",
      },
      {
        q: "Is Quant good for interview prep or aptitude tests?",
        a: "Yes. Because every round trains fast mental estimation and pattern spotting under a strict 25-second clock, players use Quant to warm up for consulting, finance, and quantitative aptitude tests.",
      },
      {
        q: "Can I duel a friend in Quant?",
        a: "Yes. Finish a run and tap share to send a 1v1 challenge link so your friend gets the exact same problems and clock.",
      },
    ],
    relatedLinks: [
      { label: "All Smart Games", href: "/games", summary: "Explore every brain and party game in The Parlor" },
      { label: "Naija Trivia", href: "/games/trivia", summary: "1,000+ Nigerian & general knowledge quiz questions" },
      { label: "The Podium", href: "/podium", summary: "Hot-take PowerPoint party game with AI slides" },
      { label: "Daily Speaking Challenge", href: "/discover", summary: "Practise explaining ideas clearly in 90 seconds" },
    ],
  },
  articulate: {
    key: "articulate",
    title: "Online Articulate: Free Word Description Party Game for Friends · Fey",
    description:
      "Play Articulate online for free with friends. Describe words to your team before the timer runs out—with built-in speech recognition, an AI referee, pass-the-phone mode, and online multiplayer rooms.",
    keywords: [
      "online Articulate",
      "Articulate game online free",
      "word description party game",
      "smart party games for friends",
      "Taboo alternative online",
      "pass the phone party game",
      "game night word game",
    ],
    canonicalPath: "/play",
    breadcrumbName: "Online Articulate",
    eyebrow: "About Online Articulate",
    heading: "Play the Classic Word-Description Party Game Online or Pass-the-Phone",
    intro:
      "Online Articulate brings the fast-paced board game energy to any phone or laptop. Split into teams, spin a category, and describe as many words as you can before the timer hits zero—without saying the word itself or any part of it.",
    howToPlay: [
      {
        title: "Pass-the-Phone or Online Rooms",
        body: "Play together in the same living room on one phone, or create a live room code so friends can join from their own devices anywhere.",
      },
      {
        title: "Describe Fast Without Forbidden Clues",
        body: "Explain each card clearly to your teammates before your turn time expires. Built-in voice support and an AI referee keep rounds fair and fast.",
      },
      {
        title: "Race Around the Board to Win",
        body: "Every correct guess moves your team forward across categories—Action, Nature, Object, Person, World, and Random—until one team reaches the score to win.",
      },
    ],
    faq: [
      {
        q: "How do you play Online Articulate on Fey?",
        a: "Form two or more teams, pick your turn duration and score to win, and take turns describing words on screen to your teammates without saying the word, rhymes, or 'sounds like' clues. Each correct guess earns a point.",
      },
      {
        q: "Can we play Articulate online with friends in different locations?",
        a: "Yes. You can either play locally in pass-the-phone mode or start an online room and share the room link so friends join on their own phones.",
      },
      {
        q: "How many players do you need for Online Articulate?",
        a: "Online Articulate works best with 4 or more players split into teams of at least 2, making it ideal for game nights, hangouts, and team socials.",
      },
    ],
    relatedLinks: [
      { label: "All Smart Games", href: "/games", summary: "Explore every brain and party game in The Parlor" },
      { label: "The Podium", href: "/podium", summary: "Spin a hot take and present a 5-slide deck" },
      { label: "Naija Trivia", href: "/games/trivia", summary: "Timed Nigerian & general knowledge trivia" },
      { label: "Friend Classrooms", href: "/classroom", summary: "7-day Speak-to-Unlock study circles with friends" },
    ],
  },
  podium: {
    key: "podium",
    title: "The Podium: Free PowerPoint Party & Hot-Take Presentation Game · Fey",
    description:
      "Host an instant PowerPoint party online for free. Spin a spicy hot-take topic, jot your angle, and AI builds a bold 5-slide deck in seconds—ready to present live and share with a link.",
    keywords: [
      "PowerPoint party game",
      "PowerPoint party game online",
      "hot takes presentation game",
      "funny presentation party game",
      "AI slide game",
      "smart party games for adults",
      "impromptu speaking game",
    ],
    canonicalPath: "/podium",
    breadcrumbName: "The Podium",
    eyebrow: "About The Podium",
    heading: "Instant PowerPoint Party & Hot-Take Presentation Game",
    intro:
      "The Podium turns any hangout, team social, or game night into a high-energy PowerPoint party—without anyone spending two hours designing slides. Spin a bold prompt (or type your own), add a quick thesis, and let Fey build a sharp 5-slide presentation you can edit, present full-screen, and share with a link.",
    howToPlay: [
      {
        title: "Spin a Hot Take or Enter Your Own",
        body: "Pick from 60+ curated debate and hot-take prompts across culture, tech, relationships, and everyday life, or write a custom thesis for your group.",
      },
      {
        title: "Generate & Customize 5 Bold Slides",
        body: "Jot your angle and Fey generates a complete 5-slide deck in seconds. Tweak headlines, swap themes, or drop in your own photos and memes inline.",
      },
      {
        title: "Present Live & Share the Deck",
        body: "Launch full-screen presenter mode to defend your thesis to the room, then share a portable deck link so friends can flip through your slides afterward.",
      },
    ],
    faq: [
      {
        q: "What is a PowerPoint party game?",
        a: "A PowerPoint party is a group game where each player gives a short, funny, or passionate presentation on a hot-take or niche topic. The Podium automates the slide building so you can go from topic to presenting in under a minute.",
      },
      {
        q: "Can I add my own photos or edit the AI slides?",
        a: "Yes. After your 5-slide deck is generated, you can edit every slide's text inline, switch visual themes, and upload your own images or memes before presenting.",
      },
      {
        q: "Can I share my presentation deck after the game?",
        a: "Yes. Every Podium deck can be shared via a direct link so friends can view your slides in their browser without signing up.",
      },
    ],
    relatedLinks: [
      { label: "60+ PowerPoint Party Topics", href: "/podium/topics", summary: "Browse funny & bold presentation prompts with talking points" },
      { label: "All Smart Games", href: "/games", summary: "Explore every brain and party game in The Parlor" },
      { label: "Online Articulate", href: "/play", summary: "Fast team word-description party game" },
      { label: "Feynman Topic Library", href: "/topics", summary: "1,000+ curated topics to practise explaining clearly" },
    ],
  },
};
