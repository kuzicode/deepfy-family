import type { Recipe, RecipeFoodItem } from "@/core/recipe";
import { isFoodGuide } from "@/core/kitchen-topics";
import { stripWikilinks } from "@/ui/markdown-html";

export function foodItemMatches({ name, group, benefit, caution }: RecipeFoodItem, term: string) {
  return [name, group, benefit, caution].some((value) => value?.toLowerCase().includes(term));
}

function recipeSearch(r: Recipe, tags: string[]) {
  const terms = [
    r.title, r.topic, ...tags, ...(r.ingredients ?? []).map((i) => i.name), ...(r.caution_tags ?? []), ...(r.allergens ?? []),
    ...(r.food_items ?? []).flatMap(({ name, group, benefit, caution }) => [name, group, benefit, caution].filter(Boolean)),
    ...(r.reminders ?? []),
  ];
  return terms.join("\n").toLowerCase();
}

export function recipeCard(r: Recipe) {
  const tags = [...new Set([...(r.diet_tags ?? []), ...(r.tags ?? [])])];
  const summary = stripWikilinks(r.body.slice(0, 1024)).replace(/^[ \t]*(?:\d+[.)]|[-*#]+)[ \t]+/gm, "");
  return {
    title: r.title, slug: r.slug, cover: r.cover, cover_style: r.cover_style, category: r.category,
    minutes: r.prep_minutes !== undefined && r.cook_minutes !== undefined ? r.prep_minutes + r.cook_minutes : undefined,
    topic: r.topic, isGuide: isFoodGuide(r), foodCount: r.food_items?.length ?? 0,
    difficulty: r.difficulty, rating: r.rating, allTags: tags, tags: tags.slice(0, 3),
    summary: summary.replace(/\s+/g, " ").trim().slice(0, 240),
    search: recipeSearch(r, tags),
  };
}

export type KitchenCard = ReturnType<typeof recipeCard>;
