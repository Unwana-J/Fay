import type { Metadata } from "next";
import IntentRouterView from "@/components/marketing/IntentRouterView";

export const metadata: Metadata = {
  title: "Quick Start — Fey",
  description:
    "Pick what brings you to Fey today—host a game with friends, play a quick solo brain game, practice 90-second speaking, or join with a code.",
};

export default function StartIntentPage() {
  return <IntentRouterView />;
}
