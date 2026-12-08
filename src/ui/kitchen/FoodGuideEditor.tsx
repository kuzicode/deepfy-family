"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import { saveRecipeAction } from "../../../app/(app)/kitchen/actions";
import type { Recipe, RecipeFoodItem } from "@/core/recipe";
import type { RecipeError } from "@/server/recipe-form";
import { recipeError } from "@/ui/i18n";

export type GuidePatch = { food_items: RecipeFoodItem[] } | { reminders: string[] };

export async function saveGuideFields(guide: Recipe, patch: GuidePatch) {
  const form = new FormData();
  form.set("slug", guide.slug);
  form.set("title", guide.title);
  form.set("body", guide.body);
  form.set("keep_title", "1");
  form.set("keep_body", "1");
  if ("food_items" in patch) form.set("food_items", JSON.stringify(patch.food_items));
  else form.set("reminders", JSON.stringify(patch.reminders));
  try {
    return await saveRecipeAction(form);
  } catch {
    return { error: "saveFailed" as const };
  }
}

type DialogControls = { close: () => void; pending: boolean; error?: RecipeError };

function GuideDialog({ title, close, pending, error, submit, children }: DialogControls & {
  title: string; submit: (form: FormData) => void; children: ReactNode;
}) {
  const t = useTranslations("app.kitchen");
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} className="a-kitchen-dialog" aria-labelledby={id} onCancel={(event) => {
      event.preventDefault();
      if (!pending) close();
    }}>
      <header>
        <h2 id={id}>{title}</h2>
        <button type="button" className="a-icon-btn" aria-label={t("close")} disabled={pending} onClick={close}><X size={20} /></button>
      </header>
      <form className="a-kitchen-form" onSubmit={(event) => {
        event.preventDefault();
        if (!pending) submit(new FormData(event.currentTarget));
      }}>
        <fieldset disabled={pending}>
          {children}
          {error && <p className="a-form-err" role="alert">{recipeError(t, error)}</p>}
          <button type="submit" className="btn btn-primary">{t(pending ? "saving" : "guide.save")}</button>
        </fieldset>
      </form>
    </dialog>
  );
}

export function FoodItemDialog({ item, groups, save, ...controls }: DialogControls & {
  item?: RecipeFoodItem; groups: string[]; save: (item: RecipeFoodItem) => void;
}) {
  const t = useTranslations("app.kitchen");
  const groupList = useId();
  return (
    <GuideDialog {...controls} title={t(item ? "guide.editFoodTitle" : "addIngredient")} submit={(form) => {
      save({
        ...item, name: String(form.get("name")).trim(), group: String(form.get("group")).trim(),
        benefit: String(form.get("benefit")).trim(), caution: String(form.get("caution")).trim(),
      });
    }}>
      <label>{t("name")}<input className="field" name="name" defaultValue={item?.name} required /></label>
      <label>{t("group")}<input className="field" name="group" list={groupList} defaultValue={item?.group} /></label>
      <datalist id={groupList}>{groups.map((group) => <option key={group} value={group} />)}</datalist>
      <label>{t("guide.benefit")}<textarea className="field" name="benefit" rows={3} defaultValue={item?.benefit} /></label>
      <label>{t("guide.caution")}<textarea className="field" name="caution" rows={3} defaultValue={item?.caution} /></label>
    </GuideDialog>
  );
}

export function ReminderDialog({ reminder, save, ...controls }: DialogControls & {
  reminder?: string; save: (reminder: string) => void;
}) {
  const t = useTranslations("app.kitchen.guide");
  return (
    <GuideDialog {...controls} title={t(reminder === undefined ? "addReminder" : "editReminderTitle")}
      submit={(form) => save(String(form.get("reminder")).trim())}>
      <label>{t("reminder")}<textarea className="field" name="reminder" rows={4} defaultValue={reminder} required /></label>
    </GuideDialog>
  );
}
