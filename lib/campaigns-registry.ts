import type { FeatureFlags } from "@/lib/feature-flags";
import { POLITICIANS } from "@/lib/politician-quiz";

export type CampaignStatus = "active" | "scheduled" | "ended";

export interface CampaignResultOptionMeta {
  id: string;
  name: string;
  shortName: string;
  initials: string;
  accentColor: string;
}

export interface CampaignDefinition {
  slug: string;
  name: string;
  subtitle: string;
  route: string;
  status: CampaignStatus;
  windowLabel: string;
  /** Optional admin feature flag key for 1-click Publish / Hide in Admin */
  featureFlagKey?: keyof FeatureFlags;
  /** Known result outcomes for rich breakdown charts (future campaigns can omit for auto-discovery) */
  resultOptions?: CampaignResultOptionMeta[];
  /** Base URL used when copying a live stats social post */
  shareUrl: string;
}

export const CAMPAIGNS_REGISTRY: CampaignDefinition[] = [
  {
    slug: "politician_2027",
    name: "Which Nigerian Politician Are You?",
    subtitle:
      "12 everyday Nigerian scenarios, 10 political archetypes, Coalition Compatibility links, and Share-or-Signup unlock.",
    route: "/games/politician",
    status: "active",
    windowLabel: "Jan 2027 Election Campaign",
    featureFlagKey: "enablePoliticianQuiz",
    resultOptions: POLITICIANS.map((p) => ({
      id: p.id,
      name: p.name,
      shortName: p.shortName,
      initials: p.initials,
      accentColor: p.accentColor,
    })),
    shareUrl: "https://fey.lokinlabs.com.ng/games/politician",
  },
];

export function getCampaignDefinition(
  slug: string
): CampaignDefinition | undefined {
  return CAMPAIGNS_REGISTRY.find((c) => c.slug === slug);
}
