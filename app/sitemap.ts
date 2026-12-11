import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";
import {
  TRIVIA_CATEGORY_PAGES,
  getAllTopicCategoryPages,
} from "@/lib/programmatic-seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const staticRoutes: {
    path: string;
    priority: number;
    freq: MetadataRoute.Sitemap[number]["changeFrequency"];
  }[] = [
    { path: "/", priority: 1.0, freq: "daily" },
    { path: "/about", priority: 0.9, freq: "weekly" },
    { path: "/games", priority: 0.95, freq: "daily" },
    { path: "/games/alternatives", priority: 0.9, freq: "weekly" },
    { path: "/games/trivia", priority: 0.9, freq: "daily" },
    { path: "/games/mathletics", priority: 0.9, freq: "daily" },
    { path: "/play", priority: 0.9, freq: "weekly" },
    { path: "/podium", priority: 0.9, freq: "weekly" },
    { path: "/podium/topics", priority: 0.85, freq: "weekly" },
    { path: "/discover", priority: 0.95, freq: "daily" },
    { path: "/topics", priority: 0.9, freq: "weekly" },
    { path: "/classroom", priority: 0.85, freq: "daily" },
    { path: "/constellation", priority: 0.6, freq: "monthly" },
  ];

  const triviaCategoryRoutes = TRIVIA_CATEGORY_PAGES.map((cat) => ({
    path: `/games/trivia/${cat.slug}`,
    priority: 0.85,
    freq: "weekly" as const,
  }));

  const topicCategoryRoutes = getAllTopicCategoryPages().map((cat) => ({
    path: `/topics/${cat.slug}`,
    priority: 0.8,
    freq: "weekly" as const,
  }));

  return [...staticRoutes, ...triviaCategoryRoutes, ...topicCategoryRoutes].map((r) => ({
    url: `${SITE_URL}${r.path === "/" ? "" : r.path}`,
    lastModified: now,
    changeFrequency: r.freq,
    priority: r.priority,
  }));
}
