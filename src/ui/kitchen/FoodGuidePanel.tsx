"use client";

import { useId, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { AlertTriangle, Pencil, Plus, Trash2 } from "lucide-react";
import { foodSearchTerms, matchesFoodTerms } from "@/core/kitchen-topics";
import type { Recipe, RecipeFoodItem } from "@/core/recipe";
import type { RecipeError } from "@/server/recipe-form";
import { recipeError } from "@/ui/i18n";
import { DeleteRecipe } from "./DeleteRecipe";
import { FoodItemDialog, ReminderDialog, saveGuideFields, type GuidePatch } from "./FoodGuideEditor";
import { RecipeEditor } from "./RecipeEditor";
import { foodItemMatches, type KitchenCard } from "./recipe-card";

type PanelProps = {
  guide: Recipe; dishes: KitchenCard[]; writable: boolean; topics: string[];
  searchTerm?: string; pickedFood?: string; onPickFood?: (name: string) => void; detailMode?: boolean;
};
type Entry = "food" | "reminder";
type EntryActions = {
  pending: boolean;
  edit: (kind: Entry, index?: number) => void;
  remove: (kind: Entry, index: number) => void;
};

function useGuideEditing(guide: Recipe) {
  const router = useRouter();
  const t = useTranslations("app.kitchen.guide");
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<{ kind: Entry; index?: number }>();
  const [error, setError] = useState<RecipeError>();
  const items = guide.food_items ?? [];
  const reminders = guide.reminders ?? [];

  function edit(kind: Entry, index?: number) {
    setError(undefined);
    setEditing({ kind, index });
  }
  function close() {
    setEditing(undefined);
    setError(undefined);
  }
  function save(patch: GuidePatch) {
    setError(undefined);
    start(async () => {
      const result = await saveGuideFields(guide, patch);
      if ("error" in result) { setError(result.error); return; }
      close();
      router.refresh();
    });
  }
  function remove(kind: Entry, index: number) {
    const label = kind === "food" ? items[index].name : reminders[index];
    if (!window.confirm(t("removeConfirm", { name: label }))) return;
    if (kind === "food") save({ food_items: items.filter((_, i) => i !== index) });
    else save({ reminders: reminders.filter((_, i) => i !== index) });
  }
  return { pending, editing, error, edit, close, save, remove };
}

function GuideHeader({ titleId, guide, topics, detailMode, actions }: {
  titleId: string; guide: Recipe; topics: string[]; detailMode?: boolean; actions?: EntryActions;
}) {
  const t = useTranslations("app.kitchen");
  return (
    <header className="a-guide-heading">
      <div className="a-guide-heading-title">
        <h2 id={titleId}>{detailMode ? t("guide.lookup") : <Link href={`/kitchen/${encodeURIComponent(guide.slug)}`}>{guide.title}</Link>}</h2>
        <span className="a-guide-count">{t("foodCount", { n: guide.food_items?.length ?? 0 })}</span>
      </div>
      {actions && <div className="a-guide-actions">
        <button className="btn btn-primary" type="button" disabled={actions.pending} onClick={() => actions.edit("food")}>
          <Plus size={16} />{t("addIngredient")}
        </button>
        <RecipeEditor recipe={guide} topics={topics} />
        <DeleteRecipe slug={guide.slug} title={guide.title} />
      </div>}
    </header>
  );
}

function EntryButtons({ kind, index, label, actions }: { kind: Entry; index: number; label: string; actions: EntryActions }) {
  const t = useTranslations("app.kitchen.guide");
  return (
    <div className="a-guide-entry-actions">
      <button type="button" className="a-icon-btn" aria-label={t("editEntry", { name: label })} disabled={actions.pending}
        onClick={() => actions.edit(kind, index)}><Pencil size={16} /></button>
      <button type="button" className="a-icon-btn" aria-label={t("removeEntry", { name: label })} disabled={actions.pending}
        onClick={() => actions.remove(kind, index)}><Trash2 size={16} /></button>
    </div>
  );
}

function GuideReminders({ reminders, term, actions }: { reminders: string[]; term: string; actions?: EntryActions }) {
  const t = useTranslations("app.kitchen.guide");
  const visible = reminders.map((text, index) => ({ text, index })).filter(({ text }) => text.toLowerCase().includes(term));
  if (!visible.length && !actions) return null;
  return (
    <section className="a-guide-reminders">
      <header>
        <h3>{t("reminders")}</h3>
        {actions && <button className="btn btn-glass" type="button" disabled={actions.pending} onClick={() => actions.edit("reminder")}>
          <Plus size={16} />{t("addReminder")}
        </button>}
      </header>
      {visible.length > 0 && <ul>{visible.map(({ text, index }) => (
        <li key={index}><span>{text}</span>
          {actions && <EntryButtons kind="reminder" index={index} label={text} actions={actions} />}
        </li>
      ))}</ul>}
    </section>
  );
}

function RelatedDishes({ name, topic, count, pickedFood, onPickFood }: {
  name: string; topic?: string; count: number; pickedFood?: string; onPickFood?: (name: string) => void;
}) {
  const t = useTranslations("app.kitchen.guide");
  const label = t("related", { n: count });
  if (!count) return null;
  if (onPickFood) return (
    <button className="a-food-related" type="button" aria-pressed={pickedFood === name} onClick={() => onPickFood(name)}>{label}</button>
  );
  const query = topic ? `topic=${encodeURIComponent(topic)}&` : "";
  return <Link className="a-food-related" href={`/kitchen?${query}food=${encodeURIComponent(name)}`}>{label}</Link>;
}

function FoodCard({ item, index, actions, related }: {
  item: RecipeFoodItem; index: number; actions?: EntryActions; related: React.ReactNode;
}) {
  const t = useTranslations("app.kitchen.guide");
  return (
    <article className="a-food-card">
      <header>
        <div><h3>{item.name}</h3>{item.group && <span className="a-guide-count">{item.group}</span>}</div>
        {actions && <EntryButtons kind="food" index={index} label={item.name} actions={actions} />}
      </header>
      {item.benefit && <p>{item.benefit}</p>}
      {item.caution && <div className="a-food-caution">
        <strong><AlertTriangle size={16} aria-hidden="true" />{t("caution")}</strong><p>{item.caution}</p>
      </div>}
      {related}
    </article>
  );
}

function FoodGroups({ counts, total, selected, select }: {
  counts: Map<string, number>; total: number; selected?: string; select: (group?: string) => void;
}) {
  const t = useTranslations("app.kitchen");
  return (
    <div className="a-food-groups" role="group" aria-label={t("group")}>
      <button type="button" aria-pressed={!selected} onClick={() => select()}>{t("counted", { name: t("all"), n: total })}</button>
      {[...counts].map(([label, n]) => (
        <button type="button" key={label} aria-pressed={selected === label} onClick={() => select(label)}>{t("counted", { name: label, n })}</button>
      ))}
    </div>
  );
}

function countFoodGroups(items: RecipeFoodItem[]) {
  const counts = new Map<string, number>();
  for (const { group } of items) {
    if (group) counts.set(group, (counts.get(group) ?? 0) + 1);
  }
  return counts;
}

function FoodGrid({ guide, dishes, searchTerm = "", pickedFood, onPickFood, actions }: Pick<
  PanelProps, "guide" | "dishes" | "searchTerm" | "pickedFood" | "onPickFood"
> & { actions?: EntryActions }) {
  const [group, setGroup] = useState<string>();
  const items = guide.food_items ?? [];
  const counts = countFoodGroups(items);
  const showGroups = counts.size > 1;
  const selected = group && showGroups && counts.has(group) ? group : undefined;
  const visible = items.map((item, index) => ({ item, index }))
    .filter(({ item }) => (!selected || item.group === selected) && foodItemMatches(item, searchTerm));
  return (
    <>
      {showGroups && <FoodGroups counts={counts} total={items.length} selected={selected} select={setGroup} />}
      {visible.length > 0 && <div className="a-food-grid">{visible.map(({ item, index }) => {
        const terms = foodSearchTerms(item.name);
        const count = dishes.filter((dish) => matchesFoodTerms(terms, dish.search)).length;
        return <FoodCard key={index} item={item} index={index} actions={actions} related={
          <RelatedDishes name={item.name} topic={guide.topic} count={count} pickedFood={pickedFood} onPickFood={onPickFood} />
        } />;
      })}</div>}
    </>
  );
}

function replaceEntry<T>(entries: T[], value: T, index?: number) {
  if (index === undefined) return [...entries, value];
  return entries.map((item, i) => i === index ? value : item);
}

function EntryEditor({ guide, editor }: { guide: Recipe; editor: ReturnType<typeof useGuideEditing> }) {
  const { editing, pending, error, close, save } = editor;
  if (!editing) return null;
  const { kind, index } = editing;
  const controls = { pending, error, close };
  if (kind === "reminder") {
    const reminders = guide.reminders ?? [];
    return <ReminderDialog {...controls} reminder={index === undefined ? undefined : reminders[index]}
      save={(value) => save({ reminders: replaceEntry(reminders, value, index) })} />;
  }
  const items = guide.food_items ?? [];
  const groups = [...countFoodGroups(items).keys()];
  return <FoodItemDialog {...controls} groups={groups} item={index === undefined ? undefined : items[index]}
    save={(item) => save({ food_items: replaceEntry(items, item, index) })} />;
}

export function FoodGuidePanel({ guide, writable, topics, detailMode, searchTerm, ...foodGrid }: PanelProps) {
  const common = useTranslations("common");
  const t = useTranslations("app.kitchen");
  const titleId = useId();
  const editor = useGuideEditing(guide);
  const actions = writable ? editor : undefined;
  const term = searchTerm?.trim().toLowerCase() ?? "";
  return (
    <section className="a-food-guide" aria-labelledby={titleId}>
      <GuideHeader titleId={titleId} guide={guide} topics={topics} detailMode={detailMode} actions={actions} />
      <GuideReminders reminders={guide.reminders ?? []} term={term} actions={actions} />
      <FoodGrid {...foodGrid} guide={guide} searchTerm={term} actions={actions} />
      {actions && !editor.editing && editor.error && <p className="a-form-err" role="alert">{recipeError(t, editor.error)}</p>}
      {writable && <EntryEditor guide={guide} editor={editor} />}
      <footer className="a-guide-disclaimer">{common("disclaimer")}</footer>
    </section>
  );
}
