import Link from "next/link";
import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { ArrowLeft, Star } from "lucide-react";
import { extractTopics, isFoodGuide } from "@/core/kitchen-topics";
import { assessRecipeForMember } from "@/core/recipe-health";
import { HealthFitPanel } from "@/ui/kitchen/HealthFitPanel";
import type { Recipe } from "@/core/recipe";
import { cloudMode } from "@/db/client";
import { recipeCategory, recipeDifficulty } from "@/ui/i18n";
import { Markdown } from "@/ui/Markdown";
import { getReader } from "@/ui/repo";
import { RecipeCover } from "@/ui/kitchen/RecipeCover";
import { RecipeEditor } from "@/ui/kitchen/RecipeEditor";
import { DeleteRecipe } from "@/ui/kitchen/DeleteRecipe";
import { IngredientChecklist } from "@/ui/kitchen/IngredientChecklist";
import { FoodGuidePanel } from "@/ui/kitchen/FoodGuidePanel";
import { recipeCard } from "@/ui/kitchen/recipe-card";

function RecipeHeader({ recipe: r }: { recipe: Recipe }) {
  const t = useTranslations("app.kitchen");
  const stats = [
    [t("servings"), r.servings], [t("prep"), r.prep_minutes === undefined ? undefined : t("minutes", { n: r.prep_minutes })],
    [t("cook"), r.cook_minutes === undefined ? undefined : t("minutes", { n: r.cook_minutes })],
    [t("difficulty"), r.difficulty && recipeDifficulty(t, r.difficulty)],
  ].filter(([, value]) => value !== undefined);
  return (
    <header className="a-recipe-hero">
      <RecipeCover recipe={r} />
      <div className="a-recipe-intro">
        <div className="a-recipe-kicker">{[r.topic, r.category && recipeCategory(t, r.category), r.cuisine].filter(Boolean).join(" · ")}</div>
        <h1>{r.title}</h1>
        {r.rating && <div className="a-recipe-stars" role="img" aria-label={t("stars", { n: r.rating })}>{Array.from({ length: r.rating }, (_, i) => <Star key={i} size={16} />)}</div>}
        {!!stats.length && <dl>{stats.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
        {(["diet_tags", "caution_tags", "allergens"] as const).map((key) => !!r[key]?.length && (
          <div className="a-recipe-tags" key={key}><b>{t(key)}</b>{r[key].map((tag, i) => <span key={i}>{tag}</span>)}</div>
        ))}
      </div>
    </header>
  );
}

function RecipeSections({ recipe, guide }: { recipe: Recipe; guide: boolean }) {
  const t = useTranslations("app.kitchen");
  const ingredients = recipe.ingredients ?? [];
  const showBody = !guide || Boolean(recipe.body.trim());
  if (!showBody && !ingredients.length) return null;
  return (
    <div className="a-recipe-sections">
      {ingredients.length > 0 && <IngredientChecklist key={recipe.slug} ingredients={ingredients} />}
      {showBody && <section className="a-kitchen-panel a-kitchen-method">
        <h2>{t(guide ? "guide.notes" : "steps")}</h2><Markdown source={recipe.body} />
      </section>}
    </div>
  );
}

export default async function RecipePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ for?: string | string[] }> }) {
  const slug = decodeURIComponent((await params).slug);
  const reader = await getReader();
  const [r, members, query] = await Promise.all([reader.getRecipe(slug), reader.listMemberStubs(), searchParams]);
  if (!r) notFound();
  const selected = members.find((m) => m.id === query.for);
  const found = selected && await reader.getMember(selected.id);
  const assessment = found && assessRecipeForMember(r, found.member, found.catalog);
  const t = await getTranslations("app.kitchen");
  const guide = isFoodGuide(r);
  const writable = cloudMode();
  const recipes = guide ? await reader.listRecipes() : [];
  const dishes = recipes.filter((recipe) => !isFoodGuide(recipe) && (!r.topic || recipe.topic === r.topic)).map(recipeCard);
  const topicNames = extractTopics(recipes).topics.map(({ name }) => name);
  return (
    <>
      <div className="a-kitchen-toolbar">
        <Link className="a-back" href="/kitchen"><ArrowLeft size={15} />{t("title")}</Link>
        {writable && <div><RecipeEditor recipe={r} topics={topicNames} /><DeleteRecipe slug={r.slug} title={r.title} /></div>}
      </div>
      <RecipeHeader recipe={r} />
      {guide && <FoodGuidePanel guide={r} dishes={dishes} writable={writable} detailMode disclaimer={!assessment} />}
      <RecipeSections recipe={r} guide={guide} />
      <HealthFitPanel slug={r.slug} members={members} selected={selected?.id} assessment={assessment} />
    </>
  );
}
