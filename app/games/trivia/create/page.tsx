import { redirect } from "next/navigation";

export default function LegacyCustomTriviaCreateRedirect() {
  redirect("/games/custom-trivia");
}
