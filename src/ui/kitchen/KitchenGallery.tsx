"use client";

import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Clock3, Search, UtensilsCrossed, X } from "lucide-react";
import { extractTopTags, extractTopics, foodSearchTerms, matchesFoodTerms, UNTOPICED } from "@/core/kitchen-topics";
import { RECIPE_CATEGORIES, type Recipe } from "@/core/recipe";
import { recipeCategory } from "@/ui/i18n";
import { FoodGuidePanel } from "./FoodGuidePanel";
import { RecipeCard } from "./RecipeCard";
import { foodItemMatches, type KitchenCard } from "./recipe-card";

const GUIDE_CATEGORY = "饮食指南";
type Category = NonNullable<Recipe["category"]> | "";
type Filters = { category: Category; search: string; quick: boolean; tag: string };
const emptyFilters: Filters = { category: "", search: "", quick: false, tag: "" };

type GalleryProps = {
  cards: KitchenCard[]; guides: Recipe[]; topicNames: string[]; writable: boolean; firstAction: ReactNode;
  initialTopic?: string; initialFood?: string;
};

function replaceKitchenQuery(change: (params: URLSearchParams) => void) {
  const url = new URL(window.location.href);
  change(url.searchParams);
  window.history.replaceState(null, "", url);
}

function readTopic(topic: string, names: string[], generalCount: number) {
  if (names.includes(topic)) return topic;
  return topic === UNTOPICED && names.length > 0 && generalCount > 0 ? topic : "";
}

function TopicBar({ topicCounts, total, selected, select }: {
  topicCounts: ReturnType<typeof extractTopics>; total: number; selected: string; select: (topic: string) => void;
}) {
  const t = useTranslations("app.kitchen");
  const { topics, untopicedCount } = topicCounts;
  if (!topics.length) return null;
  const options = [{ name: "", count: total }, ...topics];
  if (untopicedCount) options.push({ name: UNTOPICED, count: untopicedCount });
  return (
    <div className="a-kitchen-topics" role="group" aria-label={t("topic")}>
      {options.map(({ name, count }) => (
        <button type="button" key={name} aria-pressed={selected === name} onClick={() => select(name)}>
          {t("counted", { name: topicLabel(name, t), n: count })}
        </button>
      ))}
    </div>
  );
}

function topicLabel(name: string, t: ReturnType<typeof useTranslations<"app.kitchen">>) {
  if (name === UNTOPICED) return t("untopiced");
  return name || t("all");
}

function cardCategory(card: KitchenCard) {
  return card.isGuide ? GUIDE_CATEGORY : card.category;
}

function GalleryFilters({ cards, filters, update }: {
  cards: KitchenCard[]; filters: Filters; update: (patch: Partial<Filters>) => void;
}) {
  const t = useTranslations("app.kitchen");
  const counts = new Map<Category, number>();
  for (const card of cards) {
    const category = cardCategory(card) ?? "";
    counts.set(category, (counts.get(category) ?? 0) + 1);
  }
  const categories = RECIPE_CATEGORIES.filter((category) => counts.has(category));
  return (
    <div className="a-kitchen-filters">
      <div className="a-kitchen-categories" role="group" aria-label={t("category")}>
        <button type="button" aria-pressed={!filters.category} onClick={() => update({ category: "" })}>{t("all")}</button>
        {categories.map((category) => (
          <button type="button" key={category} aria-pressed={filters.category === category} onClick={() => update({ category })}>
            {t("counted", { name: recipeCategory(t, category), n: counts.get(category)! })}
          </button>
        ))}
      </div>
      <div className="a-kitchen-tools">
        <label className="a-kitchen-search"><Search size={16} /><input type="search" aria-label={t("search")} placeholder={t("search")}
          value={filters.search} onChange={(event) => update({ search: event.target.value })} /></label>
        <button type="button" aria-pressed={filters.quick} onClick={() => update({ quick: !filters.quick })}><Clock3 size={15} />{t("quick")}</button>
      </div>
    </div>
  );
}

function GalleryTags({ cards, topic, activeTag, select }: {
  cards: KitchenCard[]; topic: string; activeTag: string; select: (tag: string) => void;
}) {
  const t = useTranslations("app.kitchen");
  const tags = extractTopTags(cards.map((card) => ({ tags: card.allTags, topic: card.topic })), topic);
  if (!tags.length) return null;
  return (
    <div className="a-kitchen-tags" role="group" aria-label={t("tags")}>
      {tags.map(({ tag }) => <button type="button" key={tag} aria-pressed={tag === activeTag} onClick={() => select(tag === activeTag ? "" : tag)}>{tag}</button>)}
    </div>
  );
}

function guideMatches(guide: Recipe, term: string, food: string) {
  const terms = foodSearchTerms(food.toLowerCase());
  const items = guide.food_items ?? [];
  const reminders = guide.reminders ?? [];
  return Boolean(
    (term && (items.some((item) => foodItemMatches(item, term)) || reminders.some((text) => text.toLowerCase().includes(term))))
    || (terms.length && (items.some((item) => terms.some((word) => foodItemMatches(item, word)))
      || reminders.some((text) => matchesFoodTerms(terms, text)))),
  );
}

function galleryResults({ cards, guides, topic, filters, pickedFood }: {
  cards: KitchenCard[]; guides: Recipe[]; topic: string; filters: Filters; pickedFood: string;
}) {
  const inTopic = ({ topic: name }: { topic?: string }) => {
    if (topic === UNTOPICED) return !name;
    return !topic || name === topic;
  };
  const scopedCards = cards.filter(inTopic);
  const scopedGuides = guides.filter(inTopic);
  const term = filters.search.trim().toLowerCase();
  const specificTopic = Boolean(topic && topic !== UNTOPICED);
  const expanded = scopedGuides.filter((guide) =>
    specificTopic || filters.category === GUIDE_CATEGORY || guideMatches(guide, term, pickedFood));
  const expandedSlugs = new Set(expanded.map(({ slug }) => slug));
  const foodTerms = foodSearchTerms(pickedFood);
  const matches = scopedCards.filter((card) =>
    !expandedSlugs.has(card.slug) && matchesFilters(card, filters, term) && matchesPickedFood(card, foodTerms));
  return { scopedCards, term, specificTopic, expanded, matches };
}

function matchesFilters(card: KitchenCard, { category, tag, quick }: Filters, term: string) {
  return (!category || cardCategory(card) === category) && (!tag || card.allTags.includes(tag))
    && card.search.includes(term) && (!quick || (card.minutes ?? Infinity) <= 30);
}

function matchesPickedFood(card: KitchenCard, terms: string[]) {
  return !terms.length || (!card.isGuide && matchesFoodTerms(terms, card.search));
}

function hasDishFilters(filters: Filters, term: string, pickedFood: string, guideMatchesSearch: boolean) {
  return Boolean(filters.quick || filters.tag || pickedFood || (term && !guideMatchesSearch)
    || (filters.category && filters.category !== GUIDE_CATEGORY));
}

function EmptyGallery({ firstAction }: { firstAction: ReactNode }) {
  const t = useTranslations("app.kitchen");
  return <section className="a-kitchen-empty">
    <UtensilsCrossed size={32} /><h2>{t("empty")}</h2><p>{t("agentHint")}</p>{firstAction}
  </section>;
}

function GalleryDishes({ matches, specificTopic, pickedFood, showEmpty, clearFood, reset, dishesRef }: {
  matches: KitchenCard[]; specificTopic: boolean; pickedFood: string; showEmpty: boolean;
  clearFood: () => void; reset: () => void; dishesRef: Ref<HTMLDivElement>;
}) {
  const t = useTranslations("app.kitchen");
  return (
    <div id="kitchen-dishes" className="a-kitchen-dishes" ref={dishesRef}>
      {pickedFood && <div className="a-food-picked">
        <button type="button" className="btn btn-glass" onClick={clearFood} aria-label={t("guide.clearPicked", { name: pickedFood })}>
          {t("guide.picked", { name: pickedFood })}<X size={16} aria-hidden="true" />
        </button>
      </div>}
      {matches.length > 0 && <div className="a-recipe-grid">
        {matches.map((card) => <RecipeCard key={card.slug} card={card} showTopic={!specificTopic} />)}
      </div>}
      {showEmpty && <div className="a-kitchen-empty" role="status">
        <p>{t("noMatches")}</p><button type="button" className="btn btn-glass" onClick={reset}>{t("reset")}</button>
      </div>}
    </div>
  );
}

function useGalleryFilters({ topicNames, initialTopic = "", initialFood = "" }: GalleryProps, untopicedCount: number) {
  const query = useSearchParams();
  const topic = readTopic(query ? query.get("topic") ?? "" : initialTopic, topicNames, untopicedCount);
  const pickedFood = (query ? query.get("food") ?? "" : initialFood).trim();
  const [filters, setFilters] = useState(emptyFilters);
  const dishesRef = useRef<HTMLDivElement>(null);
  const scrollToFood = useRef("");
  useEffect(() => {
    const dishes = dishesRef.current;
    if (!dishes || !pickedFood || scrollToFood.current !== pickedFood) return;
    scrollToFood.current = "";
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    dishes.scrollIntoView?.({ block: "start", behavior: reducedMotion ? "instant" : "smooth" });
  }, [pickedFood]);
  function update(patch: Partial<Filters>) {
    setFilters((previous) => ({ ...previous, ...patch }));
  }
  function selectTopic(value: string) {
    scrollToFood.current = "";
    update({ category: "", tag: "" });
    replaceKitchenQuery((params) => {
      if (value) params.set("topic", value);
      else params.delete("topic");
      params.delete("food");
    });
  }
  function pickFood(name: string) {
    const nextFood = name !== pickedFood ? name : "";
    scrollToFood.current = nextFood;
    if (nextFood) setFilters(emptyFilters);
    replaceKitchenQuery((params) => {
      if (nextFood) params.set("food", nextFood);
      else params.delete("food");
    });
  }
  function reset() {
    setFilters(emptyFilters);
    pickFood("");
  }
  return { topic, pickedFood, filters, update, selectTopic, pickFood, reset, dishesRef };
}

export function KitchenGallery(props: GalleryProps) {
  const { cards, guides, writable, firstAction } = props;
  const common = useTranslations("common");
  const topicCounts = extractTopics(cards);
  const { topic, pickedFood, filters, update, selectTopic, pickFood, reset, dishesRef } = useGalleryFilters(props, topicCounts.untopicedCount);
  if (!cards.length) return <EmptyGallery firstAction={firstAction} />;
  const { scopedCards, term, specificTopic, expanded, matches } = galleryResults({ cards, guides, topic, filters, pickedFood });
  const dishes = scopedCards.filter((card) => !card.isGuide);
  const guideMatchesSearch = expanded.some((guide) => guideMatches(guide, term, ""));
  const showEmpty = matches.length === 0 && (!expanded.length || hasDishFilters(filters, term, pickedFood, guideMatchesSearch));
  return (
    <>
      <TopicBar topicCounts={topicCounts} total={cards.length} selected={topic} select={selectTopic} />
      <GalleryFilters cards={scopedCards} filters={filters} update={update} />
      <GalleryTags cards={scopedCards} topic={topic} activeTag={filters.tag} select={(tag) => update({ tag })} />
      {expanded.map((guide) => (
        <FoodGuidePanel key={guide.slug} guide={guide} dishes={dishes} writable={writable}
          searchTerm={term} pickedFood={pickedFood} onPickFood={pickFood} />
      ))}
      <GalleryDishes matches={matches} specificTopic={specificTopic} pickedFood={pickedFood} showEmpty={showEmpty}
        clearFood={() => pickFood("")} reset={reset} dishesRef={dishesRef} />
      {expanded.length > 0 && <footer className="a-guide-disclaimer">{common("disclaimer")}</footer>}
    </>
  );
}
