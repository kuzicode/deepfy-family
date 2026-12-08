import type { Recipe } from "./recipe";

export const UNTOPICED = "__general__" as const;

export function isFoodGuide(r: Pick<Recipe, "category" | "food_items" | "reminders">): boolean {
  return r.category === "饮食指南" || (r.food_items?.length ?? 0) > 0 || (r.reminders?.length ?? 0) > 0;
}

export function extractTopics(recipes: Pick<Recipe, "topic">[]): {
  topics: { name: string; count: number }[];
  untopicedCount: number;
} {
  const counts = new Map<string, number>();
  let untopicedCount = 0;
  for (const { topic } of recipes) {
    if (topic) counts.set(topic, (counts.get(topic) ?? 0) + 1);
    else untopicedCount++;
  }
  const topics = Array.from(counts, ([name, count]) => ({ name, count }));
  topics.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "zh-CN"));
  return { topics, untopicedCount };
}

export function extractTopTags(
  recipes: Pick<Recipe, "tags" | "diet_tags" | "topic">[], activeTopic?: string, limit = 12,
): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const { tags, diet_tags } of recipes) {
    for (const tag of new Set([...(tags ?? []), ...(diet_tags ?? [])])) {
      if (tag && tag !== activeTopic) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  const topTags = Array.from(counts, ([tag, count]) => ({ tag, count }));
  topTags.sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, "zh-CN"));
  return topTags.slice(0, limit);
}

export function foodSearchTerms(foodName: string): string[] {
  return [...new Set(foodName.split(/[（）()/／、,，\s]+/u).filter(Boolean))];
}

export function matchesFoodTerms(terms: string[], recipeSearchText: string): boolean {
  const text = recipeSearchText.toLowerCase();
  return terms.some((term) => term.length > 0 && text.includes(term.toLowerCase()));
}
