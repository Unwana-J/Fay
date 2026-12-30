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
    scenarioTag: "VI Group Dinner",
    prompt:
      "The restaurant bill lands and someone ordered a ₦180,000 seafood platter nobody asked for. Your move?",
    options: [
      {
        id: "q1-a",
        label: "Open the calculator and audit every line item.",
        sublabel: "\"Who ordered this? Let us verify before paying.\"",
        deltas: { frugality: 22, strategy: 6, diplomacy: 4 },
        affinity: { "peter-obi": 18, "ngozi-okonjo-iweala": 10 },
        reaction: "Treasury Alert: You just saved the table ₦180,000.",
      },
      {
        id: "q1-b",
        label: "Quietly pay your share plus extra so nobody argues.",
        sublabel: "Then mute the WhatsApp group for 3 weeks.",
        deltas: { diplomacy: 22, frugality: 4, bluntness: -8 },
        affinity: { "goodluck-jonathan": 18 },
        reaction: "Blood pressure remained at a calm 110/70.",
      },
      {
        id: "q1-c",
        label: "Stand up and address the table at full volume.",
        sublabel: "Nobody is sneaking a platter onto your invoice.",
        deltas: { bluntness: 22, showmanship: 12, diplomacy: -8 },
        affinity: { "nyesom-wike": 18, "nasir-el-rufai": 14, "olusegun-obasanjo": 8 },
        reaction: "The waiter has stepped back to a safe distance.",
      },
      {
        id: "q1-d",
        label: "Smile — you already know the restaurant owner.",
        sublabel: "One quick call and 30% disappears off the bill.",
        deltas: { strategy: 22, showmanship: 8, diplomacy: 8 },
        affinity: { "bola-tinubu": 18, "atiku-abubakar": 12, "godswill-akpabio": 10 },
        reaction: "Back-channel diplomacy just handled the invoice.",
      },
    ],
  },
  {
    id: 2,
    scenarioTag: "Lagos Rain + Bolt",
    prompt:
      "It drizzles for 6 minutes and Bolt quotes ₦18,500 for a 15-minute ride. What do you do?",
    options: [
      {
        id: "q2-a",
        label: "Refuse on principle. Trek to the main road or take BRT.",
        sublabel: "\"We cannot normalize wasteful spending.\"",
        deltas: { frugality: 24, bluntness: 6, showmanship: -6 },
        affinity: { "peter-obi": 22 },
        reaction: "Fiscal discipline intact. Shoes slightly damp.",
      },
      {
        id: "q2-b",
        label: "Record a dramatic 45-second rant on IG Story.",
        sublabel: "Then still book the ride in comfort.",
        deltas: { showmanship: 24, bluntness: 10, frugality: -10 },
        affinity: { "dino-melaye": 20, "godswill-akpabio": 10, "nyesom-wike": 6 },
        reaction: "Your story already has 48 laugh reactions.",
      },
      {
        id: "q2-c",
        label: "Call one of your guys — a ride pulls up in 4 minutes.",
        sublabel: "Network beats surge pricing every time.",
        deltas: { strategy: 22, diplomacy: 6, frugality: 4 },
        affinity: { "bola-tinubu": 20, "atiku-abubakar": 14 },
        reaction: "Logistics resolved through strategic alliances.",
      },
      {
        id: "q2-d",
        label: "Compare three ride apps, check traffic, negotiate a flat rate.",
        sublabel: "Calm execution under Lagos weather conditions.",
        deltas: { diplomacy: 14, strategy: 14, frugality: 10 },
        affinity: { "ngozi-okonjo-iweala": 18, "goodluck-jonathan": 10 },
        reaction: "Optimal route secured. Arrival time updated.",
      },
    ],
  },
  {
    id: 3,
    scenarioTag: "Group Chat Subtweet",
    prompt:
      "Someone drops a thinly veiled shade about you in the friends WhatsApp group. Your reply?",
    options: [
      {
        id: "q3-a",
        label: "Send a 14-paragraph open letter to the entire group.",
        sublabel: "\"I write this out of deep concern for your conduct...\"",
        deltas: { bluntness: 20, strategy: 10, showmanship: 8 },
        affinity: { "olusegun-obasanjo": 22 },
        reaction: "The group chat has gone completely silent to read.",
      },
      {
        id: "q3-b",
        label: "Drop a 40-second voice note singing a playful diss track.",
        sublabel: "Turn the tension into pure entertainment.",
        deltas: { showmanship: 24, bluntness: 12, diplomacy: -4 },
        affinity: { "dino-melaye": 22, "nyesom-wike": 8 },
        reaction: "Three people just forwarded your voice note.",
      },
      {
        id: "q3-c",
        label: "Drop a razor-sharp reply with timestamped screenshots and 3 bullet points.",
        sublabel: "Demolish the argument permanently in 90 seconds.",
        deltas: { strategy: 16, diplomacy: 10, frugality: 8, bluntness: 14 },
        affinity: { "nasir-el-rufai": 22, "ngozi-okonjo-iweala": 18, "peter-obi": 10 },
        reaction: "Receipts verified. Argument demolished.",
      },
      {
        id: "q3-d",
        label: "Send a calm 'God bless us all' and move on.",
        sublabel: "Refuse to donate your peace to group-chat drama.",
        deltas: { diplomacy: 24, bluntness: -10, strategy: 6 },
        affinity: { "goodluck-jonathan": 22 },
        reaction: "Graceful exit. Now they look like the villain.",
      },
    ],
  },
  {
    id: 4,
    scenarioTag: "Lagos → Abuja Flight",
    prompt:
      "You have a 2-day work trip to Abuja. How are you packing and arriving at the airport?",
    options: [
      {
        id: "q4-a",
        label: "One carry-on bag you hold yourself. Zero luggage fee.",
        sublabel: "Economy window seat, bottle of water in hand.",
        deltas: { frugality: 24, diplomacy: 6, showmanship: -8 },
        affinity: { "peter-obi": 22 },
        reaction: "Zero excess baggage. Maximum efficiency.",
      },
      {
        id: "q4-b",
        label: "Crisp statement outfit, designer shades, camera ready.",
        sublabel: "The terminal is basically a runway.",
        deltas: { showmanship: 24, frugality: -10, bluntness: 4 },
        affinity: { "dino-melaye": 20, "godswill-akpabio": 10, "nyesom-wike": 8 },
        reaction: "Airport staff just asked if you're filming a music video.",
      },
      {
        id: "q4-c",
        label: "Immaculate Ankara, synced calendar, straight to meetings.",
        sublabel: "You already reviewed the briefing deck mid-flight.",
        deltas: { strategy: 16, diplomacy: 16, frugality: 8 },
        affinity: { "ngozi-okonjo-iweala": 22 },
        reaction: "Three meetings cleared before lunch.",
      },
      {
        id: "q4-d",
        label: "Fly in fresh from Dubai — three allies are already waiting at Arrivals.",
        sublabel: "Protocol and bags handled before you even step out.",
        deltas: { strategy: 24, diplomacy: 10, showmanship: 6 },
        affinity: { "atiku-abubakar": 24, "bola-tinubu": 16, "olusegun-obasanjo": 6 },
        reaction: "Protocol seamless. The inner circle delivers.",
      },
    ],
  },
  {
    id: 5,
    scenarioTag: "Saturday Owambe",
    prompt:
      "It is a big Lagos wedding reception. How do you make your appearance?",
    options: [
      {
        id: "q5-a",
        label: "Pull up with big energy — the talking drummer spots you immediately.",
        sublabel: "If you are attending, everyone will know you arrived.",
        deltas: { showmanship: 22, bluntness: 14, frugality: -8 },
        affinity: { "nyesom-wike": 18, "dino-melaye": 16 },
        reaction: "A live band has mysteriously materialized behind you.",
      },
      {
        id: "q5-b",
        label: "Hit the dance floor doing your own completely unbothered steps.",
        sublabel: "Zero rhythm, 100% confidence, elders applauding.",
        deltas: { bluntness: 16, showmanship: 14, strategy: 6 },
        affinity: { "olusegun-obasanjo": 22 },
        reaction: "Unmatched dance-floor authority.",
      },
      {
        id: "q5-c",
        label: "Grab the MC mic, rebrand it 'Uncommon Celebration', and drop a viral toast.",
        sublabel: "Everyone is laughing before you even sit down.",
        deltas: { showmanship: 20, diplomacy: 14, strategy: 8 },
        affinity: { "godswill-akpabio": 22, "dino-melaye": 8 },
        reaction: "Three tables just started recording your speech.",
      },
      {
        id: "q5-d",
        label: "Eat jollof quietly, drop a sensible envelope, slip out early.",
        sublabel: "No spraying cash for Instagram optics.",
        deltas: { frugality: 18, diplomacy: 14, showmanship: -8 },
        affinity: { "peter-obi": 14, "goodluck-jonathan": 14, "ngozi-okonjo-iweala": 10 },
        reaction: "You beat Third Mainland Bridge traffic by 90 minutes.",
      },
    ],
  },
  {
    id: 6,
    scenarioTag: "NEPA Takes Light",
    prompt:
      "Light goes out 10 minutes before your biggest presentation of the year. Instant reflex?",
    options: [
      {
        id: "q6-a",
        label: "Already had an inverter, power bank, and hotspot on standby.",
        sublabel: "You don't rely on hope when you can build redundancy.",
        deltas: { strategy: 18, diplomacy: 12, frugality: 8 },
        affinity: { "ngozi-okonjo-iweala": 22 },
        reaction: "Zero downtime. Slide 1 starts on the dot.",
      },
      {
        id: "q6-b",
        label: "Deliver a fiery 2-minute speech about why systems fail.",
        sublabel: "Then crush the presentation on mobile data anyway.",
        deltas: { bluntness: 22, showmanship: 10, strategy: 6 },
        affinity: { "nyesom-wike": 18, "nasir-el-rufai": 16, "olusegun-obasanjo": 14 },
        reaction: "The audience is awake and slightly intimidated.",
      },
      {
        id: "q6-c",
        label: "Compare our grid megawatts to three other countries.",
        sublabel: "Pull up the exact numbers from memory while tethering.",
        deltas: { frugality: 16, strategy: 14, bluntness: 8 },
        affinity: { "peter-obi": 20, "ngozi-okonjo-iweala": 8 },
        reaction: "Comparative statistics deployed in under 15 seconds.",
      },
      {
        id: "q6-d",
        label: "Crack a deadpan joke on the mic so the room laughs while power returns.",
        sublabel: "Nothing is worth a heart attack — keep the vibe alive.",
        deltas: { diplomacy: 20, showmanship: 12, strategy: 6 },
        affinity: { "goodluck-jonathan": 18, "godswill-akpabio": 18, "atiku-abubakar": 14 },
        reaction: "Tension dissolved. Everyone forgot the lights went out.",
      },
    ],
  },
  {
    id: 7,
    scenarioTag: "12-Person Birthday Trip",
    prompt:
      "You get put in charge of organizing a 12-person weekend getaway. What is your leadership style?",
    options: [
      {
        id: "q7-a",
        label: "Scrap everyone's messy ideas, enforce the masterplan spreadsheet, strict 7am cutoff.",
        sublabel: "Every naira and minute accounted for — zero chaos.",
        deltas: { frugality: 18, strategy: 18, bluntness: 14, diplomacy: 4 },
        affinity: { "nasir-el-rufai": 24, "ngozi-okonjo-iweala": 18, "peter-obi": 14 },
        reaction: "Old itinerary demolished. New masterplan live.",
      },
      {
        id: "q7-b",
        label: "Pitch Dubai first, then delegate logistics to 3 loyal lieutenants.",
        sublabel: "You steer the vision; your circle runs the errands.",
        deltas: { strategy: 24, diplomacy: 10, showmanship: 6 },
        affinity: { "atiku-abubakar": 24, "bola-tinubu": 18 },
        reaction: "Delegation mastered. Everybody knows their assignment.",
      },
      {
        id: "q7-c",
        label: "Book the loudest villa, custom shirts, and a surprise DJ.",
        sublabel: "If the group trip doesn't trend, did it even happen?",
        deltas: { showmanship: 24, frugality: -12, bluntness: 6 },
        affinity: { "dino-melaye": 20, "nyesom-wike": 10 },
        reaction: "Budget exceeded, memories legendary.",
      },
      {
        id: "q7-d",
        label: "Rebrand it 'Uncommon Weekend', chair the planning call, and keep banter flowing.",
        sublabel: "Big-host energy — everyone leaves with a memorable quote.",
        deltas: { diplomacy: 16, showmanship: 16, strategy: 10 },
        affinity: { "godswill-akpabio": 22, "goodluck-jonathan": 8 },
        reaction: "The group chat now has an official agenda and a theme song.",
      },
    ],
  },
  {
    id: 8,
    scenarioTag: "Queue Cutter",
    prompt:
      "You've been waiting 25 minutes in line and someone strolls right to the front like they own the place.",
    options: [
      {
        id: "q8-a",
        label: "Call them out immediately so the whole hall hears.",
        sublabel: "\"Excuse me! Are the rest of us invisible?\"",
        deltas: { bluntness: 24, showmanship: 10, diplomacy: -8 },
        affinity: { "nyesom-wike": 20, "nasir-el-rufai": 20, "olusegun-obasanjo": 12 },
        reaction: "They quietly walked to the back of the queue.",
      },
      {
        id: "q8-b",
        label: "Deliver one calm, icy sentence that makes them rethink life.",
        sublabel: "No shouting — just pure executive authority.",
        deltas: { diplomacy: 16, bluntness: 12, strategy: 12 },
        affinity: { "ngozi-okonjo-iweala": 22 },
        reaction: "Immediate compliance without raising your voice.",
      },
      {
        id: "q8-c",
        label: "Let it go — you refuse to fight a stranger over 5 minutes.",
        sublabel: "Your peace of mind is too expensive.",
        deltas: { diplomacy: 22, bluntness: -10 },
        affinity: { "goodluck-jonathan": 22 },
        reaction: "Inner peace preserved. Karma will handle the rest.",
      },
      {
        id: "q8-d",
        label: "Tap the counter with chairman energy: 'Point of order — off the mic, please.'",
        sublabel: "Turn the awkwardness into a joke until they step back.",
        deltas: { showmanship: 16, diplomacy: 14, strategy: 12 },
        affinity: { "godswill-akpabio": 22, "bola-tinubu": 8 },
        reaction: "The whole line laughed and they quietly walked to the back.",
      },
    ],
  },
  {
    id: 9,
    scenarioTag: "Signature Comms",
    prompt:
      "When you really need to make a point to someone, what is your weapon of choice?",
    options: [
      {
        id: "q9-a",
        label: "Hard numbers, real-world comparisons, and 'go and verify'.",
        sublabel: "Let the data do the heavy lifting.",
        deltas: { frugality: 18, strategy: 14, diplomacy: 6 },
        affinity: { "peter-obi": 20, "ngozi-okonjo-iweala": 16 },
        reaction: "Fact-checkers are scrambling to keep up.",
      },
      {
        id: "q9-b",
        label: "A brutally honest, unforgettable speech with zero edits.",
        sublabel: "If it stings, it's because it's true.",
        deltas: { bluntness: 24, showmanship: 10 },
        affinity: { "nasir-el-rufai": 20, "olusegun-obasanjo": 18, "nyesom-wike": 18 },
        reaction: "Quote of the week already circulating.",
      },
      {
        id: "q9-c",
        label: "A theatrical voice note or viral hot-mic one-liner nobody can ignore.",
        sublabel: "Delivery is 80% of persuasion.",
        deltas: { showmanship: 24, bluntness: 8, diplomacy: 4 },
        affinity: { "dino-melaye": 20, "godswill-akpabio": 18 },
        reaction: "Instant classic. Replayed four times.",
      },
      {
        id: "q9-d",
        label: "A quiet 1-on-1 conversation behind closed doors.",
        sublabel: "Public noise solves nothing; private alignment wins.",
        deltas: { strategy: 22, diplomacy: 16, showmanship: -6 },
        affinity: { "bola-tinubu": 20, "atiku-abubakar": 16, "goodluck-jonathan": 12 },
        reaction: "Deal sealed before anyone knew talks began.",
      },
    ],
  },
  {
    id: 10,
    scenarioTag: "Estate WhatsApp",
    prompt:
      "The estate association wants to hike service charge by ₦120,000 and someone built an illegal kiosk by the gate. Your move?",
    options: [
      {
        id: "q10-a",
        label: "Demolish the kiosk by 6am Saturday — rules are rules, zero sentimentality.",
        sublabel: "If it is not on the masterplan, it has to go.",
        deltas: { bluntness: 22, strategy: 16, frugality: 8, diplomacy: -8 },
        affinity: { "nasir-el-rufai": 24, "nyesom-wike": 10 },
        reaction: "Masterplan restored before breakfast.",
      },
      {
        id: "q10-b",
        label: "Publish a 9-page open letter to the estate chairman auditing every receipt since 2018.",
        sublabel: "\"We demand transparency before any hike.\"",
        deltas: { bluntness: 18, frugality: 16, strategy: 12 },
        affinity: { "olusegun-obasanjo": 24, "peter-obi": 14 },
        reaction: "The estate chairman just turned off read receipts.",
      },
      {
        id: "q10-c",
        label: "Propose a calm reconciliation committee — let nobody fight over a kiosk.",
        sublabel: "Keep the estate peaceful and lower the temperature.",
        deltas: { diplomacy: 22, showmanship: 6, bluntness: -6 },
        affinity: { "goodluck-jonathan": 22, "godswill-akpabio": 12 },
        reaction: "A peace committee has been formed. Vibes intact.",
      },
      {
        id: "q10-d",
        label: "Call the chairman privately, cut a deal, and somehow end up running the next meeting.",
        sublabel: "Influence beats shouting in the group chat.",
        deltas: { strategy: 24, diplomacy: 10, showmanship: 4 },
        affinity: { "bola-tinubu": 20, "atiku-abubakar": 16 },
        reaction: "Quietly running the estate from behind the scenes.",
      },
    ],
  },
  {
    id: 11,
    scenarioTag: "The Comeback",
    prompt:
      "You just got turned down for a huge opportunity you worked on for months. What is your next move?",
    options: [
      {
        id: "q11-a",
        label: "Take a quick reset trip to Dubai, tweak the strategy, and go again next cycle.",
        sublabel: "Rejection is just a halftime break.",
        deltas: { strategy: 20, diplomacy: 14, showmanship: 8, frugality: -6 },
        affinity: { "atiku-abubakar": 26, "bola-tinubu": 12 },
        reaction: "Never out. Already drafting version 6.0.",
      },
      {
        id: "q11-b",
        label: "Tear down your whole approach from scratch — no excuses, rebuild it twice as sharp.",
        sublabel: "Audit every weakness with zero nostalgia.",
        deltas: { bluntness: 18, strategy: 18, frugality: 10 },
        affinity: { "nasir-el-rufai": 24, "ngozi-okonjo-iweala": 14 },
        reaction: "Old blueprint shredded. Zero nostalgia.",
      },
      {
        id: "q11-c",
        label: "Crack a dry joke about surviving worse since 1979 and write a blunt lesson-learned memo.",
        sublabel: "Unbothered elder energy.",
        deltas: { bluntness: 16, diplomacy: 12, strategy: 12 },
        affinity: { "olusegun-obasanjo": 24, "goodluck-jonathan": 10 },
        reaction: "Unbothered elder wisdom unlocked.",
      },
      {
        id: "q11-d",
        label: "Turn the setback into a viral motivational monologue with background music.",
        sublabel: "If life hands you lemons, shoot a blockbuster.",
        deltas: { showmanship: 24, bluntness: 8, diplomacy: 6 },
        affinity: { "dino-melaye": 22, "godswill-akpabio": 14 },
        reaction: "Your comeback video already hit 12k views.",
      },
    ],
  },
  {
    id: 12,
    scenarioTag: "The Legacy Question",
    prompt:
      "Five minutes after you leave a room, what do you secretly hope people say about you?",
    options: [
      {
        id: "q12-a",
        label: "\"Disciplined, sharp, and doesn't waste a single kobo.\"",
        deltas: { frugality: 22, diplomacy: 8, strategy: 8 },
        affinity: { "peter-obi": 20, "ngozi-okonjo-iweala": 12 },
        reaction: "A reputation built on receipts.",
      },
      {
        id: "q12-b",
        label: "\"Always three steps ahead — never gives up and always has a comeback plan.\"",
        deltas: { strategy: 24, diplomacy: 8, bluntness: 4 },
        affinity: { "atiku-abubakar": 24, "bola-tinubu": 20, "olusegun-obasanjo": 8 },
        reaction: "Respect earned across the entire room.",
      },
      {
        id: "q12-c",
        label: "\"Zero fake energy. Loud, loyal, and impossible to forget.\"",
        deltas: { bluntness: 18, showmanship: 18 },
        affinity: { "nyesom-wike": 18, "dino-melaye": 18 },
        reaction: "The room feels noticeably quieter now.",
      },
      {
        id: "q12-d",
        label: "\"Smooth, witty, and ran the room like an Uncommon Chairman.\"",
        deltas: { diplomacy: 18, showmanship: 14, strategy: 10 },
        affinity: { "godswill-akpabio": 20, "goodluck-jonathan": 14, "ngozi-okonjo-iweala": 8 },
        reaction: "Everyone already wants you hosting the next dinner.",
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

  // Score each politician by combining vector proximity (60%) + cultural affinity (40%)
  const maxAffinity = Math.max(1, ...Object.values(affinityScores));

  const ranked = POLITICIANS.map((pol) => {
    const sumSq = traitKeys.reduce((acc, t) => {
      const diff = normalizedTraits[t] - pol.traits[t];
      return acc + diff * diff;
    }, 0);
    const maxDist = Math.sqrt(traitKeys.length * 100 * 100);
    const vectorSimilarity = 1 - Math.sqrt(sumSq) / maxDist; // 0..1
    const affinityNorm = affinityScores[pol.id] / maxAffinity; // 0..1
    const composite = vectorSimilarity * 0.52 + affinityNorm * 0.48;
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
