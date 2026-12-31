import type { Metadata } from "next";
import { Suspense } from "react";
import PoliticianTreeClient from "./PoliticianTreeClient";

export const metadata: Metadata = {
  title: "The Constituency Canopy · Which Nigerian Politician Are You? · Fey",
  description:
    "Watch your friend circle bloom into a living botanical tree — every leaf colored by the Nigerian politician they matched.",
};

export default function PoliticianTreePage() {
  return (
    <Suspense
      fallback={
        <div
          className="min-h-dvh flex items-center justify-center p-6"
          style={{ color: "var(--text-dim)" }}
        >
          Growing the Constituency Canopy…
        </div>
      }
    >
      <PoliticianTreeClient />
    </Suspense>
  );
}
