import { CATEGORIES, TOPIC_BANK, type Topic } from "@/lib/topics";
import {
  TRIVIA_QUESTIONS,
  type TriviaCategory,
  type TriviaQuestion,
} from "@/lib/trivia-questions";
import { PODIUM_TOPICS } from "@/lib/podium-topics";

/** Deterministic URL-safe slug for category names. */
export function slugifyCategory(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/* ───────────────────────────────────────────────────────────────────────────
 * 1. Trivia Category Pages (/games/trivia/[category])
 * ─────────────────────────────────────────────────────────────────────────── */

export type TriviaCategorySeo = {
  slug: string;
  category: TriviaCategory;
  name: string;
  title: string;
  description: string;
  heading: string;
  intro: string;
  keywords: string[];
  faq: { q: string; a: string }[];
};

export const TRIVIA_CATEGORY_PAGES: TriviaCategorySeo[] = [
  {
    slug: "history",
    category: "History",
    name: "Nigerian History Trivia",
    title: "Nigerian History Trivia Questions & Answers: Free Online Quiz · Fey",
    description:
      "Test your knowledge of Nigerian history with curated trivia questions and clear explanations—from pre-colonial kingdoms and independence to modern milestones. Play the full timed quiz free on Fey.",
    heading: "Nigerian History Trivia Questions & Answers",
    intro:
      "From the Kanem-Bornu and Oyo Empires to the 1914 amalgamation, 1960 independence, and modern political milestones—practise with sample questions below, then jump into the full timed quiz on Fey.",
    keywords: [
      "Nigerian history trivia",
      "Nigerian history quiz questions and answers",
      "Naija history quiz",
      "African history trivia online",
      "smart trivia games",
    ],
    faq: [
      {
        q: "What periods of Nigerian history are covered in Fey's trivia?",
        a: "Fey's History deck spans pre-colonial empires (Benin, Oyo, Kanem-Bornu, Sokoto), colonial resistance, the 1960 independence era, the First Republic, the Nigerian Civil War, and modern Nigerian milestones.",
      },
      {
        q: "Can I play Nigerian History trivia against friends?",
        a: "Yes. Start a timed round on Naija Trivia and share your 1v1 or group challenge link so friends answer the exact same questions under the clock.",
      },
      {
        q: "Are explanations included for every history question?",
        a: "Yes. Every question comes with a concise explanation so you learn the context behind dates, leaders, and historical events.",
      },
    ],
  },
  {
    slug: "pop-culture",
    category: "Pop Culture",
    name: "Nigerian Pop Culture & Afrobeats Trivia",
    title: "Nigerian Pop Culture & Afrobeats Trivia Questions: Free Quiz · Fey",
    description:
      "How well do you know Afrobeats, Nollywood, Nigerian slang, comedy, and cultural icons? Try curated Nigerian pop culture trivia questions with answers, then play the full timed quiz on Fey.",
    heading: "Nigerian Pop Culture & Afrobeats Trivia Questions",
    intro:
      "Put your knowledge of Afrobeats albums, classic Nollywood films, iconic Nigerian artists, literature, and everyday culture to the test. Preview sample questions below or launch the timed arcade.",
    keywords: [
      "Nigerian pop culture trivia",
      "Afrobeats trivia quiz",
      "Nollywood trivia questions",
      "Naija pop culture quiz",
      "smart party trivia games",
    ],
    faq: [
      {
        q: "What topics appear in Nigerian Pop Culture trivia?",
        a: "Questions cover Afrobeats and Fuji music, Nollywood classics, Nigerian authors and filmmakers, entertainment milestones, viral moments, and everyday cultural staples.",
      },
      {
        q: "Is this quiz good for game night with friends?",
        a: "Yes. You can play solo or create a live group challenge link on Naija Trivia to settle who knows Naija pop culture best.",
      },
    ],
  },
  {
    slug: "general-knowledge",
    category: "General Knowledge",
    name: "General Knowledge & Science Trivia",
    title: "Smart General Knowledge Trivia Questions & Answers: Free Quiz · Fey",
    description:
      "Challenge yourself with sharp general knowledge trivia covering geography, science, economics, world affairs, and Nigerian facts. Free timed quiz with explanations and leaderboards on Fey.",
    heading: "Smart General Knowledge Trivia Questions & Answers",
    intro:
      "Sharp, wide-ranging questions spanning geography, science, economics, world institutions, and everyday facts—built for curious minds who enjoy smart trivia over mindless guesswork.",
    keywords: [
      "general knowledge trivia",
      "smart general knowledge quiz",
      "free trivia questions and answers",
      "Nigerian general knowledge quiz",
      "smart games online",
    ],
    faq: [
      {
        q: "How hard are Fey's General Knowledge trivia questions?",
        a: "Questions are tiered across Easy, Medium, and Hard difficulties so you can warm up on essentials or test yourself on deeper science, geography, and economics facts.",
      },
      {
        q: "How many trivia questions does Fey have?",
        a: "Naija Trivia includes over 1,000 curated questions across History, Pop Culture, General Knowledge, and Sports, with local deduplication so rounds stay fresh.",
      },
    ],
  },
  {
    slug: "sports",
    category: "Sports",
    name: "Nigerian & World Sports Trivia",
    title: "Nigerian & World Sports Trivia Questions: Super Eagles & More · Fey",
    description:
      "Test your sports memory on the Super Eagles, AFCON legends, Olympic medalists, football records, and global athletics. Preview curated sports trivia questions and play timed rounds free on Fey.",
    heading: "Nigerian & World Sports Trivia Questions & Answers",
    intro:
      "From historic AFCON victories and Atlanta '96 Olympic gold to world football records and track legends—test your recall below, then challenge your friends in a timed trivia duel.",
    keywords: [
      "Nigerian sports trivia",
      "Super Eagles trivia quiz",
      "AFCON trivia questions",
      "football trivia quiz online",
      "sports quiz with friends",
    ],
    faq: [
      {
        q: "What sports are included in Fey's Sports trivia?",
        a: "The Sports bank highlights Nigerian and African football (Super Eagles, Super Falcons, AFCON), Olympic track and field, basketball, boxing, and major global sporting milestones.",
      },
      {
        q: "Can I challenge my football group chat?",
        a: "Yes. Play a round on Naija Trivia and drop your challenge link in WhatsApp or X so everyone answers the exact same set of questions.",
      },
    ],
  },
];

export function getTriviaCategorySeo(slug: string): TriviaCategorySeo | undefined {
  return TRIVIA_CATEGORY_PAGES.find((c) => c.slug === slug);
}

export function getTriviaCategoryCount(category: TriviaCategory): number {
  return TRIVIA_QUESTIONS.filter((q) => q.category === category).length;
}

/**
 * Deterministically picks a balanced set of sample questions (Easy / Medium / Hard)
 * that all include clear explanations for crawlable Q&A previews.
 */
export function getTriviaCategorySamples(
  category: TriviaCategory,
  perDifficulty = 4
): TriviaQuestion[] {
  const inCat = TRIVIA_QUESTIONS.filter(
    (q) => q.category === category && Boolean(q.explanation)
  );
  const easy = inCat.filter((q) => q.difficulty === "easy").slice(0, perDifficulty);
  const medium = inCat.filter((q) => q.difficulty === "medium").slice(0, perDifficulty);
  const hard = inCat.filter((q) => q.difficulty === "hard").slice(0, perDifficulty);
  return [...easy, ...medium, ...hard];
}

/* ───────────────────────────────────────────────────────────────────────────
 * 2. Feynman Topic Category Hubs (/topics & /topics/[category])
 * ─────────────────────────────────────────────────────────────────────────── */

export type TopicCategoryPage = {
  slug: string;
  category: string;
  count: number;
  topics: Topic[];
};

export function getAllTopicCategoryPages(): TopicCategoryPage[] {
  return CATEGORIES.map((category) => {
    const topics = TOPIC_BANK.filter((t) => t.category === category);
    return {
      slug: slugifyCategory(category),
      category,
      count: topics.length,
      topics,
    };
  }).filter((p) => p.count > 0);
}

export function getTopicCategoryPage(slug: string): TopicCategoryPage | undefined {
  return getAllTopicCategoryPages().find((p) => p.slug === slug);
}

/* ───────────────────────────────────────────────────────────────────────────
 * 3. Podium PowerPoint Party Topics (/podium/topics)
 * ─────────────────────────────────────────────────────────────────────────── */

export type PodiumTopicGroup = {
  category: string;
  topics: typeof PODIUM_TOPICS;
};

export function getPodiumTopicsGrouped(): PodiumTopicGroup[] {
  const map = new Map<string, typeof PODIUM_TOPICS>();
  for (const topic of PODIUM_TOPICS) {
    const existing = map.get(topic.category) ?? [];
    existing.push(topic);
    map.set(topic.category, existing);
  }
  return Array.from(map.entries())
    .map(([category, topics]) => ({ category, topics }))
    .sort((a, b) => b.topics.length - a.topics.length);
}
