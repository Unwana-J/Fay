import type { Metadata } from "next";
import CustomTriviaHub from "@/components/trivia/CustomTriviaHub";

export const metadata: Metadata = {
  title: "Custom Trivia — Fey",
  description:
    "Create your own custom trivia game from scratch or draft questions with AI, then share one link with friends.",
};

export default function CustomTriviaPage() {
  return <CustomTriviaHub />;
}
