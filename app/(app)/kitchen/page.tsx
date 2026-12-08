import { getTranslations } from "next-intl/server";
import { extractTopics, isFoodGuide } from "@/core/kitchen-topics";
import { cloudMode } from "@/db/client";
import { PageHead } from "@/ui/blocks";
import { getReader } from "@/ui/repo";
import { KitchenGallery } from "@/ui/kitchen/KitchenGallery";
import { RecipeEditor } from "@/ui/kitchen/RecipeEditor";
import { recipeCard } from "@/ui/kitchen/recipe-card";

function queryValue(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function KitchenPage({ searchParams }: {
  searchParams?: Promise<{ topic?: string | string[]; food?: string | string[] }>;
} = {}) {
  const t = await getTranslations("app.kitchen");
  const recipes = await (await getReader()).listRecipes();
  const writable = cloudMode();
  const query = await searchParams;
  const initialTopic = queryValue(query?.topic);
  const initialFood = queryValue(query?.food);
  const guides = recipes.filter(isFoodGuide);
  const cards = recipes.map(recipeCard);
  const topicNames = extractTopics(recipes).topics.map(({ name }) => name);
  const defaultTopic = initialTopic && topicNames.includes(initialTopic) ? initialTopic : undefined;
  return (
    <>
      <PageHead eyebrow={t("eyebrow")} title={t("title")}
        right={writable ? <RecipeEditor topics={topicNames} defaultTopic={defaultTopic} followTopic /> : <span className="a-kitchen-local">{t("local")}</span>} />
      <KitchenGallery cards={cards} guides={guides} topicNames={topicNames} writable={writable}
        initialTopic={initialTopic} initialFood={initialFood} firstAction={writable && <RecipeEditor first />} />
    </>
  );
}
