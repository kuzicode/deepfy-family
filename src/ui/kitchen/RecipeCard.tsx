import Link from "next/link";
import { useTranslations } from "next-intl";
import { Star } from "lucide-react";
import { recipeCategory, recipeDifficulty } from "@/ui/i18n";
import { RecipeCover } from "./RecipeCover";
import type { KitchenCard } from "./recipe-card";

function CardMeta({ card, showTopic }: { card: KitchenCard; showTopic: boolean }) {
  const t = useTranslations("app.kitchen");
  return (
    <div className="a-recipe-meta">
      {showTopic && card.topic && <span>{card.topic}</span>}
      {card.category && <span>{recipeCategory(t, card.category)}</span>}
      {card.foodCount > 0 && <span>{t("foodCount", { n: card.foodCount })}</span>}
      {card.minutes !== undefined && <span>{t("minutes", { n: card.minutes })}</span>}
      {card.difficulty && <span>{recipeDifficulty(t, card.difficulty)}</span>}
      {card.rating && <span role="img" aria-label={t("stars", { n: card.rating })}><Star size={12} />{card.rating}</span>}
    </div>
  );
}

export function RecipeCard({ card, heading: Heading = "h2", showTopic = true }: {
  card: KitchenCard; heading?: "h2" | "h3"; showTopic?: boolean;
}) {
  return (
    <Link className="a-recipe-card" href={`/kitchen/${encodeURIComponent(card.slug)}`}>
      <RecipeCover recipe={card} />
      <div className="a-recipe-card-copy">
        <Heading>{card.title}</Heading>
        <CardMeta card={card} showTopic={showTopic} />
        {!!card.tags.length && <div className="a-recipe-tags">{card.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>}
        {card.summary && <p>{card.summary}</p>}
      </div>
    </Link>
  );
}
