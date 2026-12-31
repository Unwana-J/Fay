import LZString from "lz-string";

export type PoliticianTrait =
  | "frugality"
  | "showmanship"
  | "strategy"
  | "bluntness"
  | "diplomacy";

export const TRAIT_META: Record<
  PoliticianTrait,
  { label: string; shortLabel: string; description: string }
> = {
  frugality: {
    label: "Budget Discipline",
    shortLabel: "Frugality",
    description: "Refusal to spend one extra naira without receipts.",
  },
  showmanship: {
    label: "Main-Character Energy",
    shortLabel: "Showmanship",
    description: "Ability to turn a routine Tuesday into a headline event.",
  },
  strategy: {
    label: "Endgame Chess",
    shortLabel: "Strategy",
    description: "Playing three moves ahead while everyone else argues.",
  },
  bluntness: {
    label: "Zero Filter",
    shortLabel: "Bluntness",
    description: "Saying the loud part out loud without blinking.",
  },
  diplomacy: {
    label: "Calm Authority",
    shortLabel: "Diplomacy",
    description: "Keeping your blood pressure low and the room in order.",
  },
};

export type TraitVector = Record<PoliticianTrait, number>;

export type PoliticianId =
  | "peter-obi"
  | "bola-tinubu"
  | "goodluck-jonathan"
  | "nyesom-wike"
  | "dino-melaye"
  | "olusegun-obasanjo"
  | "godswill-akpabio"
  | "ngozi-okonjo-iweala"
  | "atiku-abubakar"
  | "nasir-el-rufai";

export interface PoliticianProfile {
  id: PoliticianId;
  name: string;
  shortName: string;
  initials: string;
  archetype: string;
  tagline: string;
  roast: string;
  signatureHabit: string;
  accentColor: string;
  sealLabel: string;
  /** Target trait profile (0–100) used for vector matching */
  traits: TraitVector;
  /** Suggested Fey Topic Categories for micro-onboarding */
  suggestedCategories: string[];
  /** Prompt for the optional 60s Fey vocal sprint bridge */
  manifestoPrompt: string;
}

export const POLITICIANS: PoliticianProfile[] = [
  {
    id: "peter-obi",
    name: "Peter Obi",
    shortName: "Peter Obi",
    initials: "PO",
    archetype: "The Radical Frugality Strategist",
    tagline: "Go and verify the receipt before you split the bill.",
    roast:
      "You carry your own luggage, mentally convert every restaurant menu into investment returns, and would rather trek two bus stops than pay ₦18,500 Bolt surge on principle.",
    signatureHabit: "Quoting exact percentages mid-conversation",
    accentColor: "#2C6E49",
    sealLabel: "FISCAL DISCIPLINE",
    traits: {
      frugality: 98,
      showmanship: 18,
      strategy: 72,
      bluntness: 52,
      diplomacy: 65,
    },
    suggestedCategories: ["Economics", "Personal Finance", "Politics"],
    manifestoPrompt:
      "In 60 seconds, pitch a realistic budget-cutting plan for your friend group's next Detty December hangout.",
  },
  {
    id: "bola-tinubu",
    name: "Bola Ahmed Tinubu",
    shortName: "Tinubu",
    initials: "BT",
    archetype: "The Endgame Architect",
    tagline: "You never rush the room — you already own the seating chart.",
    roast:
      "While everyone else is arguing in the group chat, you are quietly making three phone calls that settle the matter. You play the long game, collect loyal allies, and wait calmly for your turn.",
    signatureHabit: "Knowing 'a guy' in literally every building",
    accentColor: "#7A1C2E",
    sealLabel: "MASTER STRATEGIST",
    traits: {
      frugality: 38,
      showmanship: 55,
      strategy: 98,
      bluntness: 58,
      diplomacy: 62,
    },
    suggestedCategories: ["Politics", "Business", "History"],
    manifestoPrompt:
      "In 60 seconds, explain the single most underrated rule of building long-term influence and alliances.",
  },
  {
    id: "goodluck-jonathan",
    name: "Goodluck Jonathan",
    shortName: "GEJ",
    initials: "GJ",
    archetype: "The No-Wahala Diplomat",
    tagline: "Peace of mind is worth more than winning an argument.",
    roast:
      "You refuse to let anybody raise your blood pressure. You show up calm, smile through the chaos, leave the drama early, and somehow everyone misses you the moment you exit.",
    signatureHabit: "Walking away from avoidable stress with a quiet nod",
    accentColor: "#3B6360",
    sealLabel: "PEACEKEEPER",
    traits: {
      frugality: 55,
      showmanship: 25,
      strategy: 52,
      bluntness: 20,
      diplomacy: 98,
    },
    suggestedCategories: ["Politics", "Philosophy", "Culture"],
    manifestoPrompt:
      "In 60 seconds, make the case for why choosing peace over being right is actually the strongest move.",
  },
  {
    id: "nyesom-wike",
    name: "Nyesom Wike",
    shortName: "Wike",
    initials: "NW",
    archetype: "The Unfiltered Enforcer",
    tagline: "Maximum volume, zero subtweets, live band on standby.",
    roast:
      "You do not do passive-aggressive. If someone crosses you, you will address it at full volume with receipts, gestures, and a brass band playing your entrance music.",
    signatureHabit: "Turning a minor slight into a full press conference",
    accentColor: "#8B2635",
    sealLabel: "FULL VOLUME",
    traits: {
      frugality: 30,
      showmanship: 82,
      strategy: 70,
      bluntness: 98,
      diplomacy: 18,
    },
    suggestedCategories: ["Public Speaking", "Politics", "Culture"],
    manifestoPrompt:
      "In 60 seconds, defend why radical honesty beats polite corporate diplomacy every single time.",
  },
  {
    id: "dino-melaye",
    name: "Dino Melaye",
    shortName: "Dino",
    initials: "DM",
    archetype: "The Theatrical Showstopper",
    tagline: "Why walk into a room when you can make an entrance?",
    roast:
      "You treat everyday life like a Nollywood season finale. A slight inconvenience deserves a dramatic monologue, a signature outfit, and at least one spontaneous freestyle song.",
    signatureHabit: "Turning group-chat banter into a viral moment",
    accentColor: "#A67C1E",
    sealLabel: "BOX OFFICE",
    traits: {
      frugality: 12,
      showmanship: 99,
      strategy: 42,
      bluntness: 76,
      diplomacy: 30,
    },
    suggestedCategories: ["Culture", "Internet Culture", "Public Speaking"],
    manifestoPrompt:
      "In 60 seconds, explain why storytelling and showmanship matter just as much as substance.",
  },
  {
    id: "olusegun-obasanjo",
    name: "Olusegun Obasanjo",
    shortName: "OBJ",
    initials: "OO",
    archetype: "The Blunt Elder Statesman",
    tagline: "An unsolicited 14-paragraph open letter is already in drafts.",
    roast:
      "You have seen it all and you are not afraid to tell anybody the unvarnished truth with a straight face. You dance at parties with zero regard for the beat and still command the room.",
    signatureHabit: "Opening critiques with 'I write this out of deep concern'",
    accentColor: "#444E2C",
    sealLabel: "ELDER STATESMAN",
    traits: {
      frugality: 62,
      showmanship: 48,
      strategy: 76,
      bluntness: 92,
      diplomacy: 42,
    },
    suggestedCategories: ["History", "Politics", "Philosophy"],
    manifestoPrompt:
      "In 60 seconds, deliver a blunt, constructive open letter to your generation about one habit that needs to change.",
  },
  {
    id: "godswill-akpabio",
    name: "Godswill Akpabio",
    shortName: "Akpabio",
    initials: "GA",
    archetype: "The Uncommon Chairman",
    tagline: "Off the mic — prayers have already been sent to your mailboxes.",
    roast:
      "You can turn the most serious room into accidental stand-up comedy with one sentence on a hot mic. You rebrand ordinary hangouts as 'Uncommon' occasions, run the table like chairman of the day, and keep everyone laughing before the gavel drops.",
    signatureHabit: "Rebranding basic plans as 'Uncommon' and dropping viral one-liners",
    accentColor: "#8C6239",
    sealLabel: "UNCOMMON CHAIRMAN",
    traits: {
      frugality: 26,
      showmanship: 88,
      strategy: 78,
      bluntness: 64,
      diplomacy: 74,
    },
    suggestedCategories: ["Public Speaking", "Politics", "Culture"],
    manifestoPrompt:
      "In 60 seconds, deliver an 'Uncommon' chairman's opening speech for your friend group's next big hangout.",
  },
  {
    id: "ngozi-okonjo-iweala",
    name: "Ngozi Okonjo-Iweala",
    shortName: "NOI",
    initials: "NO",
    archetype: "The Receipts Technocrat",
    tagline: "Overqualified for the group chat, armed with a spreadsheet.",
    roast:
      "When you speak, everyone suddenly sits upright. You settle casual arguments with macroeconomic data, show up immaculately put-together, and have zero patience for vibes without numbers.",
    signatureHabit: "Turning a casual debate into a structured 3-point brief",
    accentColor: "#5A4565",
    sealLabel: "GLOBAL TECHNOCRAT",
    traits: {
      frugality: 84,
      showmanship: 28,
      strategy: 88,
      bluntness: 60,
      diplomacy: 86,
    },
    suggestedCategories: ["Economics", "Finance", "Business"],
    manifestoPrompt:
      "In 60 seconds, explain one complex economic idea so clearly that a 12-year-old could repeat it.",
  },
  {
    id: "atiku-abubakar",
    name: "Atiku Abubakar",
    shortName: "Atiku",
    initials: "AA",
    archetype: "The Eternal Comeback King",
    tagline: "Regroup in Dubai, stay calm, and come back with a fresher plan.",
    roast:
      "Rejection does not exist in your vocabulary. You will shoot your shot six times without flinching, casually mention 'when I was in Dubai last week', and show up to every new round convinced this is finally your season.",
    signatureHabit: "Refusing to ever quit and casually mentioning Dubai",
    accentColor: "#355070",
    sealLabel: "RELENTLESS COMEBACK",
    traits: {
      frugality: 24,
      showmanship: 56,
      strategy: 90,
      bluntness: 44,
      diplomacy: 78,
    },
    suggestedCategories: ["Business", "Politics", "Startups"],
    manifestoPrompt:
      "In 60 seconds, make the case for why relentless persistence beats raw talent every single time.",
  },
  {
    id: "nasir-el-rufai",
    name: "Nasir El-Rufai",
    shortName: "El-Rufai",
    initials: "NE",
    archetype: "The Masterplan Perfectionist",
    tagline: "This violates the masterplan. Delete it all and start over at 7am.",
    roast:
      "You have zero sentimentality for messy vibes. If the group-trip doc is chaotic, you will scrap the entire plan without asking permission, drop a razor-sharp two-line reply in the chat, and rebuild it properly yourself.",
    signatureHabit: "Tearing down broken plans with zero nostalgia",
    accentColor: "#6B3E26",
    sealLabel: "STRICT MASTERPLAN",
    traits: {
      frugality: 72,
      showmanship: 42,
      strategy: 86,
      bluntness: 96,
      diplomacy: 16,
    },
    suggestedCategories: ["Politics", "Product Management", "Economics"],
    manifestoPrompt:
      "In 60 seconds, argue why tearing down a broken system from scratch is better than patching it.",
  },
];

export const POLITICIAN_MAP: Record<PoliticianId, PoliticianProfile> =
  POLITICIANS.reduce((acc, p) => {
    acc[p.id] = p;
    return acc;
  }, {} as Record<PoliticianId, PoliticianProfile>);

export interface QuizOption {
  id: string;
  label: string;
  sublabel?: string;
  /** Trait deltas added to the player's running profile */
  deltas: Partial<TraitVector>;
  /** Subtle cultural affinity boost for signature Nigerian cues */
  affinity: Partial<Record<PoliticianId, number>>;
  /** Live 1-line editorial reaction shown briefly on tap */
  reaction: string;
}

export interface QuizQuestion {
  id: number;
  scenarioTag: string;
  prompt: string;
  options: QuizOption[];
}

export const POLITICIAN_QUESTIONS: QuizQuestion[] = [
  {
    id: 1,
    scenarioTag: "Dinner Bill",
    prompt:
      "Bill arrives at dinner and someone secretly ordered a ₦180k platter. What are you doing?",
    options: [
      {
        id: "q1-a",
        label: "Bring out calculator. \"Who ate this one? Everybody pay what you ordered.\"",
        deltas: { frugality: 22, strategy: 6, diplomacy: 4 },
        affinity: { "peter-obi": 18, "ngozi-okonjo-iweala": 10 },
        reaction: "You just saved yourself ₦180k. Respect.",
      },
      {
        id: "q1-b",
        label: "Cover the extra quietly so the night stays fun — no point ruining dinner over money.",
        deltas: { diplomacy: 22, frugality: 4, bluntness: -8 },
        affinity: { "goodluck-jonathan": 18 },
        reaction: "Zero stress. Blood pressure stayed calm.",
      },
      {
        id: "q1-c",
        label: "Call it out straight at the table — if you stay quiet, people will try it again next time.",
        deltas: { bluntness: 22, showmanship: 12, diplomacy: -8 },
        affinity: { "nyesom-wike": 18, "nasir-el-rufai": 14, "olusegun-obasanjo": 8 },
        reaction: "Even the waiter stepped back quietly.",
      },
      {
        id: "q1-d",
        label: "Relax — you already know the owner. One quick call and the bill drops.",
        deltas: { strategy: 22, showmanship: 8, diplomacy: 8 },
        affinity: { "bola-tinubu": 18, "atiku-abubakar": 12, "godswill-akpabio": 10 },
        reaction: "One phone call handled the whole table.",
      },
    ],
  },
  {
    id: 2,
    scenarioTag: "Rain + Bolt",
    prompt:
      "Small rain falls and Bolt says ₦18,500 for a 15-minute ride.",
    options: [
      {
        id: "q2-a",
        label: "Never. I will trek to the junction or enter bus before I dash Bolt ₦18k.",
        deltas: { frugality: 24, bluntness: 6, showmanship: -6 },
        affinity: { "peter-obi": 22 },
        reaction: "Shoes slightly wet, bank account intact.",
      },
      {
        id: "q2-b",
        label: "Pay it and enjoy the AC — life is too short to suffer in Lagos rain, gist about the price later.",
        deltas: { showmanship: 24, bluntness: 10, frugality: -10 },
        affinity: { "dino-melaye": 20, "godswill-akpabio": 10, "nyesom-wike": 6 },
        reaction: "Comfort first. Your story already has 48 laugh reactions.",
      },
      {
        id: "q2-c",
        label: "Call one of your guys. A car pulls up in 4 minutes.",
        deltas: { strategy: 22, diplomacy: 6, frugality: 4 },
        affinity: { "bola-tinubu": 20, "atiku-abubakar": 14 },
        reaction: "Having people always beats surge pricing.",
      },
      {
        id: "q2-d",
        label: "Check 3 ride apps, check traffic, and find the smartest route.",
        deltas: { diplomacy: 14, strategy: 14, frugality: 10 },
        affinity: { "ngozi-okonjo-iweala": 18, "goodluck-jonathan": 10 },
        reaction: "Calm head, best price, zero drama.",
      },
    ],
  },
  {
    id: 3,
    scenarioTag: "Group Chat Shade",
    prompt:
      "Someone throws shade at you in the friends WhatsApp group.",
    options: [
      {
        id: "q3-a",
        label: "Write a thorough, no-nonsense message laying out every fact so nobody twists the story.",
        deltas: { bluntness: 20, strategy: 10, showmanship: 8 },
        affinity: { "olusegun-obasanjo": 22 },
        reaction: "The whole group chat went dead silent to read.",
      },
      {
        id: "q3-b",
        label: "Drop a hilarious voice note roasting them back so the whole chat starts laughing.",
        deltas: { showmanship: 24, bluntness: 12, diplomacy: -4 },
        affinity: { "dino-melaye": 22, "nyesom-wike": 8 },
        reaction: "Three people already forwarded your voice note.",
      },
      {
        id: "q3-c",
        label: "Drop two screenshots and end the conversation in 10 seconds.",
        deltas: { strategy: 16, diplomacy: 10, frugality: 8, bluntness: 14 },
        affinity: { "nasir-el-rufai": 22, "ngozi-okonjo-iweala": 18, "peter-obi": 10 },
        reaction: "Case closed. Nobody could even reply.",
      },
      {
        id: "q3-d",
        label: "Reply \"God bless us all\" and protect your peace.",
        deltas: { diplomacy: 24, bluntness: -10, strategy: 6 },
        affinity: { "goodluck-jonathan": 22 },
        reaction: "Now they just look bitter for no reason.",
      },
    ],
  },
  {
    id: 4,
    scenarioTag: "Abuja Trip",
    prompt:
      "You have a 2-day trip to Abuja. How are you pulling up to the airport?",
    options: [
      {
        id: "q4-a",
        label: "One small bag you carry yourself. Economy seat, zero luggage fee.",
        deltas: { frugality: 24, diplomacy: 6, showmanship: -8 },
        affinity: { "peter-obi": 22 },
        reaction: "Light bag, heavy savings.",
      },
      {
        id: "q4-b",
        label: "Show up looking sharp — fresh fit, dark shades, good energy from the gate.",
        deltas: { showmanship: 24, frugality: -10, bluntness: 4 },
        affinity: { "dino-melaye": 22, "godswill-akpabio": 10, "nyesom-wike": 10 },
        reaction: "Even airport staff looked twice.",
      },
      {
        id: "q4-c",
        label: "Neat Ankara, laptop open at the gate, straight into meetings.",
        deltas: { strategy: 16, diplomacy: 16, frugality: 8 },
        affinity: { "ngozi-okonjo-iweala": 22 },
        reaction: "Three meetings finished before lunch.",
      },
      {
        id: "q4-d",
        label: "Coming in fresh from Dubai — your guys are already waiting at Arrivals.",
        deltas: { strategy: 24, diplomacy: 10, showmanship: 6 },
        affinity: { "atiku-abubakar": 24, "bola-tinubu": 16, "olusegun-obasanjo": 6 },
        reaction: "You didn't even touch your own suitcase.",
      },
    ],
  },
  {
    id: 5,
    scenarioTag: "Saturday Owambe",
    prompt:
      "Big Lagos wedding on Saturday. How do you show up?",
    options: [
      {
        id: "q5-a",
        label: "Bring the energy — greet everyone warmly, tip the band, and light up the hall.",
        deltas: { showmanship: 22, bluntness: 14, frugality: -8 },
        affinity: { "nyesom-wike": 22, "dino-melaye": 18 },
        reaction: "A live band has entered the chat.",
      },
      {
        id: "q5-b",
        label: "Straight to the dance floor doing your own steps with zero rhythm and 100% confidence.",
        deltas: { bluntness: 16, showmanship: 14, strategy: 6 },
        affinity: { "olusegun-obasanjo": 22 },
        reaction: "Unbothered. Elders are clapping for you.",
      },
      {
        id: "q5-c",
        label: "Grab the MC mic, call it an \"Uncommon Wedding\", and crack the whole hall up.",
        deltas: { showmanship: 20, diplomacy: 14, strategy: 8 },
        affinity: { "godswill-akpabio": 22, "dino-melaye": 8 },
        reaction: "Three tables are already recording you.",
      },
      {
        id: "q5-d",
        label: "Eat jollof quietly, drop a sensible envelope, and sneak out before traffic.",
        deltas: { frugality: 18, diplomacy: 14, showmanship: -8 },
        affinity: { "peter-obi": 14, "goodluck-jonathan": 14, "ngozi-okonjo-iweala": 10 },
        reaction: "You beat Third Mainland Bridge traffic by an hour.",
      },
    ],
  },
  {
    id: 6,
    scenarioTag: "NEPA Strikes",
    prompt:
      "Light goes out 10 minutes before your big Zoom call.",
    options: [
      {
        id: "q6-a",
        label: "No panic — inverter, power bank, and hotspot were already charged.",
        deltas: { strategy: 18, diplomacy: 12, frugality: 8 },
        affinity: { "ngozi-okonjo-iweala": 22 },
        reaction: "Zero stress. You joined the call on the dot.",
      },
      {
        id: "q6-b",
        label: "Speak your mind about unreliable power, switch to hotspot, and still crush the call.",
        deltas: { bluntness: 22, showmanship: 10, strategy: 6 },
        affinity: { "nyesom-wike": 18, "nasir-el-rufai": 16, "olusegun-obasanjo": 14 },
        reaction: "Everybody on the call woke up immediately.",
      },
      {
        id: "q6-c",
        label: "Tether immediately and drop real stats comparing Nigeria's power grid to other countries.",
        deltas: { frugality: 16, strategy: 14, bluntness: 8 },
        affinity: { "peter-obi": 20, "ngozi-okonjo-iweala": 8 },
        reaction: "You dropped 3 country stats in 15 seconds.",
      },
      {
        id: "q6-d",
        label: "Crack a quick joke to keep the room relaxed while your backup kicks in.",
        deltas: { diplomacy: 20, showmanship: 12, strategy: 6 },
        affinity: { "goodluck-jonathan": 18, "godswill-akpabio": 18, "atiku-abubakar": 14 },
        reaction: "Everyone laughed and forgot light even went out.",
      },
    ],
  },
  {
    id: 7,
    scenarioTag: "Birthday Trip",
    prompt:
      "They put you in charge of planning a 12-person birthday trip.",
    options: [
      {
        id: "q7-a",
        label: "Delete everyone's messy ideas. Drop a clean sheet — pay by Friday or stay home.",
        deltas: { frugality: 18, strategy: 18, bluntness: 14, diplomacy: 4 },
        affinity: { "nasir-el-rufai": 24, "ngozi-okonjo-iweala": 18, "peter-obi": 14 },
        reaction: "Old plan deleted. Everybody is suddenly serious.",
      },
      {
        id: "q7-b",
        label: "Suggest Dubai first, then let your 3 guys handle the actual stress.",
        deltas: { strategy: 24, diplomacy: 10, showmanship: 6 },
        affinity: { "atiku-abubakar": 24, "bola-tinubu": 18 },
        reaction: "You didn't lift a finger and everything got booked.",
      },
      {
        id: "q7-c",
        label: "Go big on the vibe — top villa, great music. People remember memories, not spreadsheets.",
        deltas: { showmanship: 24, frugality: -12, bluntness: 6 },
        affinity: { "dino-melaye": 20, "nyesom-wike": 10 },
        reaction: "Budget stretched, memories unforgettable.",
      },
      {
        id: "q7-d",
        label: "Name it \"Uncommon Weekend\", chair the call, and keep everyone laughing.",
        deltas: { diplomacy: 16, showmanship: 16, strategy: 10 },
        affinity: { "godswill-akpabio": 22, "goodluck-jonathan": 8 },
        reaction: "The trip now has a theme song and a chairman.",
      },
    ],
  },
  {
    id: 8,
    scenarioTag: "Queue Cutter",
    prompt:
      "You've been in line for 25 minutes and someone just walks straight to the front.",
    options: [
      {
        id: "q8-a",
        label: "Speak up on the spot — \"Excuse me, we've all been waiting here.\"",
        deltas: { bluntness: 24, showmanship: 10, diplomacy: -8 },
        affinity: { "nyesom-wike": 22, "nasir-el-rufai": 18, "olusegun-obasanjo": 12 },
        reaction: "They quietly walked to the back of the line.",
      },
      {
        id: "q8-b",
        label: "Give them one calm, cold sentence that makes them rethink their life.",
        deltas: { diplomacy: 16, bluntness: 12, strategy: 12 },
        affinity: { "ngozi-okonjo-iweala": 22 },
        reaction: "Didn't even raise your voice. Instant respect.",
      },
      {
        id: "q8-c",
        label: "Let it slide — 5 minutes is not worth ruining your good mood.",
        deltas: { diplomacy: 22, bluntness: -10 },
        affinity: { "goodluck-jonathan": 24 },
        reaction: "Peace of mind > winning a queue fight.",
      },
      {
        id: "q8-d",
        label: "Tap the counter and joke, \"Point of order — off the mic, go to the back.\"",
        deltas: { showmanship: 16, diplomacy: 14, strategy: 12 },
        affinity: { "godswill-akpabio": 22, "bola-tinubu": 8 },
        reaction: "The whole line laughed and they stepped back.",
      },
    ],
  },
  {
    id: 9,
    scenarioTag: "How You Argue",
    prompt:
      "When you really want to win an argument, what is your go-to move?",
    options: [
      {
        id: "q9-a",
        label: "Drop exact numbers and say \"go and verify.\"",
        deltas: { frugality: 18, strategy: 14, diplomacy: 6 },
        affinity: { "peter-obi": 20, "ngozi-okonjo-iweala": 16 },
        reaction: "Everyone is secretly Googling to check your stats.",
      },
      {
        id: "q9-b",
        label: "Say the raw, blunt truth with zero sugarcoating.",
        deltas: { bluntness: 24, showmanship: 10 },
        affinity: { "nasir-el-rufai": 20, "olusegun-obasanjo": 18, "nyesom-wike": 18 },
        reaction: "It stung a little, but they know you're right.",
      },
      {
        id: "q9-c",
        label: "Drop a dramatic voice note or one-liner everyone keeps quoting.",
        deltas: { showmanship: 24, bluntness: 8, diplomacy: 4 },
        affinity: { "dino-melaye": 20, "godswill-akpabio": 18 },
        reaction: "Replayed 4 times already.",
      },
      {
        id: "q9-d",
        label: "Pull them aside privately — no need to shout in public.",
        deltas: { strategy: 22, diplomacy: 16, showmanship: -6 },
        affinity: { "bola-tinubu": 20, "atiku-abubakar": 16, "goodluck-jonathan": 12 },
        reaction: "Settled quietly before anyone noticed.",
      },
    ],
  },
  {
    id: 10,
    scenarioTag: "Estate Drama",
    prompt:
      "Your estate wants to add ₦120k to service charge and someone built an illegal kiosk by the gate.",
    options: [
      {
        id: "q10-a",
        label: "Enforce the estate rules strictly — if one person breaks the layout, the whole estate loses order.",
        deltas: { bluntness: 22, strategy: 16, frugality: 8, diplomacy: -8 },
        affinity: { "nasir-el-rufai": 24, "nyesom-wike": 10 },
        reaction: "Kiosk gone before 8am. Order restored.",
      },
      {
        id: "q10-b",
        label: "Write a 9-page letter to the chairman asking where last year's money went.",
        deltas: { bluntness: 18, frugality: 16, strategy: 12 },
        affinity: { "olusegun-obasanjo": 24, "peter-obi": 14 },
        reaction: "The estate chairman just went offline.",
      },
      {
        id: "q10-c",
        label: "Suggest a quick peace meeting so nobody fights over a kiosk.",
        deltas: { diplomacy: 22, showmanship: 6, bluntness: -6 },
        affinity: { "goodluck-jonathan": 22, "godswill-akpabio": 12 },
        reaction: "Everyone calmed down. Peace committee formed.",
      },
      {
        id: "q10-d",
        label: "Call the chairman privately and somehow end up running the estate next month.",
        deltas: { strategy: 24, diplomacy: 10, showmanship: 4 },
        affinity: { "bola-tinubu": 20, "atiku-abubakar": 16 },
        reaction: "Quietly running the whole estate now.",
      },
    ],
  },
  {
    id: 11,
    scenarioTag: "The Bounce Back",
    prompt:
      "You just got rejected from a big opportunity you worked on for months. Next move?",
    options: [
      {
        id: "q11-a",
        label: "Take a quick Dubai break, reset, and apply again next round.",
        deltas: { strategy: 20, diplomacy: 14, showmanship: 8, frugality: -6 },
        affinity: { "atiku-abubakar": 26, "bola-tinubu": 12 },
        reaction: "You never give up. Version 6.0 loading.",
      },
      {
        id: "q11-b",
        label: "Trash the old plan completely and rebuild it twice as sharp.",
        deltas: { bluntness: 18, strategy: 18, frugality: 10 },
        affinity: { "nasir-el-rufai": 24, "ngozi-okonjo-iweala": 14 },
        reaction: "Old plan deleted. Zero excuses.",
      },
      {
        id: "q11-c",
        label: "Crack a dry joke about surviving worse and drop a blunt lesson-learned post.",
        deltas: { bluntness: 16, diplomacy: 12, strategy: 12 },
        affinity: { "olusegun-obasanjo": 24, "goodluck-jonathan": 10 },
        reaction: "Unbothered elder energy.",
      },
      {
        id: "q11-d",
        label: "Keep your head high, turn the story into great content, and rally everyone behind your next move.",
        deltas: { showmanship: 24, bluntness: 8, diplomacy: 6 },
        affinity: { "dino-melaye": 22, "godswill-akpabio": 16, "nyesom-wike": 10 },
        reaction: "Your comeback clip already hit 12k views.",
      },
    ],
  },
  {
    id: 12,
    scenarioTag: "Your Vibe",
    prompt:
      "5 minutes after you leave a room, what do people always say about you?",
    options: [
      {
        id: "q12-a",
        label: "\"Sharp, disciplined, and won't waste a single naira.\"",
        deltas: { frugality: 22, diplomacy: 8, strategy: 8 },
        affinity: { "peter-obi": 20, "ngozi-okonjo-iweala": 12 },
        reaction: "Certified receipt keeper.",
      },
      {
        id: "q12-b",
        label: "\"Always 3 steps ahead — never gives up and always has a plan.\"",
        deltas: { strategy: 24, diplomacy: 8, bluntness: 4 },
        affinity: { "atiku-abubakar": 24, "bola-tinubu": 20, "olusegun-obasanjo": 8 },
        reaction: "Everyone respects the long game.",
      },
      {
        id: "q12-c",
        label: "\"Zero fake energy. Loud, funny, and impossible to forget.\"",
        deltas: { bluntness: 18, showmanship: 18 },
        affinity: { "nyesom-wike": 18, "dino-melaye": 18 },
        reaction: "The room feels way quieter now.",
      },
      {
        id: "q12-d",
        label: "\"Smooth, funny, and ran the whole room effortlessly.\"",
        deltas: { diplomacy: 18, showmanship: 14, strategy: 10 },
        affinity: { "godswill-akpabio": 20, "goodluck-jonathan": 14, "ngozi-okonjo-iweala": 8 },
        reaction: "You're already invited to the next hangout.",
      },
    ],
  },
];

export interface QuizResult {
  primary: PoliticianProfile;
  matchPct: number;
  runningMate: PoliticianProfile;
  runningMatePct: number;
  traits: TraitVector;
  topTraits: PoliticianTrait[];
}

export const POLITICIAN_LAST_RESULT_KEY = "fey_politician_last_result";
export const POLITICIAN_STORAGE_EVENT = "fey_politician_storage_change";

export interface SavedPoliticianRecord {
  playerName: string;
  result: QuizResult;
  fastCount: number;
  timedMode: boolean;
}

export function parseSavedPoliticianRecord(
  raw: string | null | undefined
): SavedPoliticianRecord | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as SavedPoliticianRecord;
    if (
      parsed?.result?.primary?.id &&
      parsed.result.primary.id in POLITICIAN_MAP
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Computes the user's matched politician, running mate, and 5-trait Political DNA.
 */
export function calculatePoliticianResult(
  selectedOptionIds: string[]
): QuizResult {
  const rawTraits: TraitVector = {
    frugality: 35,
    showmanship: 35,
    strategy: 35,
    bluntness: 35,
    diplomacy: 35,
  };

  const affinityScores: Record<PoliticianId, number> = {
    "peter-obi": 0,
    "bola-tinubu": 0,
    "goodluck-jonathan": 0,
    "nyesom-wike": 0,
    "dino-melaye": 0,
    "olusegun-obasanjo": 0,
    "godswill-akpabio": 0,
    "ngozi-okonjo-iweala": 0,
    "atiku-abubakar": 0,
    "nasir-el-rufai": 0,
  };

  selectedOptionIds.forEach((optId, idx) => {
    const q = POLITICIAN_QUESTIONS[idx];
    if (!q) return;
    const opt = q.options.find((o) => o.id === optId);
    if (!opt) return;

    (Object.keys(opt.deltas) as PoliticianTrait[]).forEach((trait) => {
      rawTraits[trait] += opt.deltas[trait] ?? 0;
    });

    (Object.keys(opt.affinity) as PoliticianId[]).forEach((pid) => {
      affinityScores[pid] += opt.affinity[pid] ?? 0;
    });
  });

  // Normalize user traits to 8..98 for clean display & comparison
  const normalizedTraits: TraitVector = {
    frugality: clamp(Math.round(rawTraits.frugality), 8, 98),
    showmanship: clamp(Math.round(rawTraits.showmanship), 8, 98),
    strategy: clamp(Math.round(rawTraits.strategy), 8, 98),
    bluntness: clamp(Math.round(rawTraits.bluntness), 8, 98),
    diplomacy: clamp(Math.round(rawTraits.diplomacy), 8, 98),
  };

  const traitKeys: PoliticianTrait[] = [
    "frugality",
    "showmanship",
    "strategy",
    "bluntness",
    "diplomacy",
  ];

  // Compute each politician's maximum achievable affinity across the 12 questions
  // so no persona gets an unfair advantage just from appearing on more options.
  const maxPossibleAffinity: Record<PoliticianId, number> = {
    "peter-obi": 0,
    "bola-tinubu": 0,
    "goodluck-jonathan": 0,
    "nyesom-wike": 0,
    "dino-melaye": 0,
    "olusegun-obasanjo": 0,
    "godswill-akpabio": 0,
    "ngozi-okonjo-iweala": 0,
    "atiku-abubakar": 0,
    "nasir-el-rufai": 0,
  };

  POLITICIAN_QUESTIONS.forEach((q) => {
    (Object.keys(maxPossibleAffinity) as PoliticianId[]).forEach((pid) => {
      const bestOnQ = Math.max(0, ...q.options.map((o) => o.affinity[pid] ?? 0));
      maxPossibleAffinity[pid] += bestOnQ;
    });
  });

  // Mean-center a 5-trait vector so extreme personas (Wike, Dino, GEJ, El-Rufai)
  // are matched by personality shape rather than penalized for low traits.
  const centerVector = (v: TraitVector): number[] => {
    const vals = traitKeys.map((t) => v[t]);
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    return vals.map((x) => x - mean);
  };

  const cosineCentered = (a: TraitVector, b: TraitVector): number => {
    const ca = centerVector(a);
    const cb = centerVector(b);
    let dot = 0;
    let magA = 0;
    let magB = 0;
    for (let i = 0; i < ca.length; i++) {
      dot += ca[i] * cb[i];
      magA += ca[i] * ca[i];
      magB += cb[i] * cb[i];
    }
    if (magA === 0 || magB === 0) return 0.5;
    // Map [-1, 1] -> [0, 1]
    return (dot / (Math.sqrt(magA) * Math.sqrt(magB)) + 1) / 2;
  };

  // Score each politician by combining centered trait-shape similarity (22%)
  // + per-politician normalized cultural affinity (78%)
  const ranked = POLITICIANS.map((pol) => {
    const shapeSimilarity = cosineCentered(normalizedTraits, pol.traits);
    const affinityNorm =
      maxPossibleAffinity[pol.id] > 0
        ? affinityScores[pol.id] / maxPossibleAffinity[pol.id]
        : 0;
    const composite = shapeSimilarity * 0.22 + affinityNorm * 0.78;
    return { pol, composite };
  }).sort((a, b) => b.composite - a.composite);

  const first = ranked[0];
  const second = ranked[1];

  const matchPct = clamp(Math.round(74 + first.composite * 24), 76, 98);
  const runningMatePct = clamp(
    Math.min(matchPct - 4, Math.round(64 + second.composite * 24)),
    62,
    matchPct - 3
  );

  const topTraits = [...traitKeys]
    .sort((a, b) => normalizedTraits[b] - normalizedTraits[a])
    .slice(0, 3);

  return {
    primary: first.pol,
    matchPct,
    runningMate: second.pol,
    runningMatePct,
    traits: normalizedTraits,
    topTraits,
  };
}

// ─── Coalition Compatibility (2-Player Challenge Links) ───────────────────────

export interface CoalitionCompatibility {
  score: number;
  ticketTitle: string;
  verdict: string;
}

const SPECIAL_COALITIONS: Record<string, CoalitionCompatibility> = {
  "peter-obi+ngozi-okonjo-iweala": {
    score: 96,
    ticketTitle: "The Receipts Dream Team",
    verdict: "Every kobo audited, every slide footnoted. Zero vibes, 100% surplus.",
  },
  "peter-obi+dino-melaye": {
    score: 41,
    ticketTitle: "Austerity Meets Convoy",
    verdict: "One cancelled the refreshments; the other booked a 12-piece band.",
  },
  "peter-obi+nyesom-wike": {
    score: 54,
    ticketTitle: "Quiet Math, Loud Delivery",
    verdict: "One brings the spreadsheet, the other brings the microphone. Chaotic but effective.",
  },
  "bola-tinubu+nyesom-wike": {
    score: 88,
    ticketTitle: "The Power-Broker Ticket",
    verdict: "Back-room chess plus front-stage volume. Nobody in the group chat is winning this vote.",
  },
  "bola-tinubu+godswill-akpabio": {
    score: 92,
    ticketTitle: "The Senate Floor Alliance",
    verdict: "Back-room chess meets front-row gavel banter. Motion carried.",
  },
  "godswill-akpabio+dino-melaye": {
    score: 86,
    ticketTitle: "The Viral Clip Ticket",
    verdict: "Zero quiet meetings, 100% trending audio. The group chat will never recover.",
  },
  "godswill-akpabio+nyesom-wike": {
    score: 82,
    ticketTitle: "South-South Fireworks",
    verdict: "One drops a hot-mic punchline, the other brings a full brass band.",
  },
  "godswill-akpabio+peter-obi": {
    score: 52,
    ticketTitle: "Uncommon Austerity",
    verdict: "One audits the jollof budget, the other rebrands the refreshments as Uncommon Hospitality.",
  },
  "goodluck-jonathan+nyesom-wike": {
    score: 62,
    ticketTitle: "Good Cop, Loud Cop",
    verdict: "One calms the room down right after the other flips the table.",
  },
  "dino-melaye+nyesom-wike": {
    score: 79,
    ticketTitle: "Box-Office Coalition",
    verdict: "Zero quiet days. Every meeting ends in a viral clip.",
  },
  "olusegun-obasanjo+nyesom-wike": {
    score: 68,
    ticketTitle: "The Zero-Filter Alliance",
    verdict: "Open letters on Monday, live press conferences on Tuesday.",
  },
  "atiku-abubakar+bola-tinubu": {
    score: 85,
    ticketTitle: "The Heavyweight Rematch",
    verdict: "Two lifelong strategists on one ticket. Nobody knows who is driving, but the convoy is massive.",
  },
  "atiku-abubakar+peter-obi": {
    score: 76,
    ticketTitle: "The 2019 Throwback Ticket",
    verdict: "One is pitching Dubai, the other is still auditing the flight receipt.",
  },
  "nasir-el-rufai+nyesom-wike": {
    score: 78,
    ticketTitle: "Demolition & Brass Band",
    verdict: "Zero chill, maximum volume. Anything not on the masterplan is gone by Friday.",
  },
  "nasir-el-rufai+goodluck-jonathan": {
    score: 49,
    ticketTitle: "Fire & Still Water",
    verdict: "One just demolished the group-trip doc; the other is peacefully ordering jollof.",
  },
};

export function getCoalitionCompatibility(
  a: PoliticianId,
  b: PoliticianId
): CoalitionCompatibility {
  if (a === b) {
    return {
      score: 84,
      ticketTitle: "The Mirror Ticket",
      verdict:
        "Two captains with the exact same instincts. Unstoppable — until you both want the mic.",
    };
  }

  const key1 = `${a}+${b}`;
  const key2 = `${b}+${a}`;
  if (SPECIAL_COALITIONS[key1]) return SPECIAL_COALITIONS[key1];
  if (SPECIAL_COALITIONS[key2]) return SPECIAL_COALITIONS[key2];

  const polA = POLITICIAN_MAP[a];
  const polB = POLITICIAN_MAP[b];
  const keys: PoliticianTrait[] = [
    "frugality",
    "showmanship",
    "strategy",
    "bluntness",
    "diplomacy",
  ];
  const avgDiff =
    keys.reduce((acc, t) => acc + Math.abs(polA.traits[t] - polB.traits[t]), 0) /
    keys.length;

  // Sweet spot: some shared ground + complementary contrast
  const score = clamp(Math.round(92 - avgDiff * 0.72), 38, 92);

  if (score >= 80) {
    return {
      score,
      ticketTitle: "High-Trust Coalition",
      verdict:
        "Balanced instincts and complementary strengths. Your friend group would actually vote for this ticket.",
    };
  }
  if (score >= 60) {
    return {
      score,
      ticketTitle: "Strategic Compromise",
      verdict:
        "Different playbooks, same ambition. Expect spirited debates and surprisingly solid results.",
    };
  }
  return {
    score,
    ticketTitle: "High-Risk Entertainment",
    verdict:
      "Wildly opposite instincts. The manifesto will be chaotic, but the group chat will never be bored.",
  };
}

// ─── Portable URL Challenge Payload (lz-string) ───────────────────────────────

export interface PoliticianChallengePayload {
  /** Challenger display name */
  n: string;
  /** Challenger matched politician ID */
  p: PoliticianId;
  /** Challenger match % */
  m: number;
  /** Challenger running mate ID */
  r: PoliticianId;
}

export function encodePoliticianChallenge(
  payload: PoliticianChallengePayload
): string {
  try {
    return LZString.compressToEncodedURIComponent(JSON.stringify(payload));
  } catch {
    return "";
  }
}

export function decodePoliticianChallenge(
  code: string | null | undefined
): PoliticianChallengePayload | null {
  if (!code) return null;
  try {
    const raw = LZString.decompressFromEncodedURIComponent(code);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PoliticianChallengePayload>;
    if (
      typeof parsed.n === "string" &&
      typeof parsed.p === "string" &&
      parsed.p in POLITICIAN_MAP &&
      typeof parsed.m === "number" &&
      typeof parsed.r === "string" &&
      parsed.r in POLITICIAN_MAP
    ) {
      return {
        n: parsed.n.slice(0, 32),
        p: parsed.p as PoliticianId,
        m: clamp(Math.round(parsed.m), 50, 99),
        r: parsed.r as PoliticianId,
      };
    }
    return null;
  } catch {
    return null;
  }
}
