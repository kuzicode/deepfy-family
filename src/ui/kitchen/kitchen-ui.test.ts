import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator, NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import zh from "../../../messages/zh.json";
import en from "../../../messages/en.json";
import Home from "../../../app/(app)/page";
import KitchenPage from "../../../app/(app)/kitchen/page";
import RecipePage from "../../../app/(app)/kitchen/[slug]/page";
import type { Recipe } from "@/core/recipe";
import type { MemberBundle } from "@/core/schema";
import { parseRecipeForm } from "@/server/recipe-form";
import { saveGuideFields } from "./FoodGuideEditor";
import { FoodGuidePanel } from "./FoodGuidePanel";
import { KitchenGallery } from "./KitchenGallery";
import { RecipeEditor } from "./RecipeEditor";
import { recipeCard } from "./recipe-card";

const { reader, cloudMode, saveRecipe, push, query, controls, testState } = vi.hoisted(() => ({
  reader: { listRecipes: vi.fn(), listMemberStubs: vi.fn(), getRecipe: vi.fn(), snapshot: vi.fn(), getMember: vi.fn() },
  cloudMode: vi.fn(),
  saveRecipe: vi.fn(),
  push: vi.fn(),
  query: vi.fn(),
  controls: [] as { type: string; props: Record<string, unknown> }[],
  testState: { openNextDialog: false },
}));

vi.mock("@/ui/repo", () => ({ getReader: () => reader }));
vi.mock("@/db/client", () => ({ cloudMode }));
vi.mock("@/server/member-avatars", () => ({ familyAvatars: () => new Map() }));
vi.mock("../../../app/(app)/actions", () => ({ createMemberAction: vi.fn(), reorderMembersAction: vi.fn() }));
vi.mock("../../../app/(app)/kitchen/actions", () => ({ saveRecipeAction: saveRecipe, deleteRecipeAction: vi.fn() }));
vi.mock("next/navigation", () => ({ useSearchParams: query, useRouter: () => ({ push, refresh: vi.fn() }) }));
vi.mock("next-intl/server", () => ({
  getLocale: () => "zh",
  getTranslations: (namespace: "app" | "app.kitchen" | "common") => createTranslator({ locale: "zh", messages: zh, namespace }),
}));
vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();
  function useState(initial?: unknown) {
    if (initial !== false || !testState.openNextDialog) return react.useState(initial);
    testState.openNextDialog = false;
    return react.useState(true);
  }
  return { ...react, useState };
});
vi.mock("react/jsx-dev-runtime", async (importOriginal) => {
  const runtime = await importOriginal<typeof import("react/jsx-dev-runtime")>();
  const jsxDEV: typeof runtime.jsxDEV = (...args) => {
    const [type, elementProps] = args;
    const props = elementProps as Record<string, unknown> | null;
    if (typeof type === "string" && props && (props.onClick || props.onSubmit)) controls.push({ type, props });
    return runtime.jsxDEV(...args);
  };
  return { ...runtime, jsxDEV };
});

const topic = "豆类小专题";
const guide: Recipe = {
  slug: "guide", title: "食材手记", category: "饮食指南", topic, body: "这是指南正文。",
  food_items: [
    { name: "鹰嘴豆", group: "豆类", benefit: "质地绵密", caution: "需要煮熟 Gelatinize" },
    { name: "南瓜", group: "瓜类", benefit: "口感软糯" },
  ],
  reminders: ["提前浸泡", "留意烹煮时间"],
};
const dish: Recipe = {
  slug: "stew", title: "鹰嘴豆炖菜", category: "炖菜", topic, body: "小火炖煮。",
  ingredients: [{ name: "鹰嘴豆" }], tags: ["家常", "简易", "素食", "第四标签"],
};
const everyday: Recipe = { slug: "rice", title: "杂粮饭", category: "主食", body: "大火蒸熟。" };

function render(element: React.ReactNode, locale: "en" | "zh" = "zh") {
  controls.length = 0;
  return renderToStaticMarkup(React.createElement(NextIntlClientProvider, {
    locale, messages: locale === "zh" ? zh : en, timeZone: "UTC", children: element,
  }));
}

function gallery(recipes: Recipe[], props: { initialTopic?: string; initialFood?: string } = {}) {
  return React.createElement(KitchenGallery, {
    cards: recipes.map(recipeCard), guides: recipes.filter((recipe) => recipe.slug === guide.slug),
    topicNames: recipes.some((recipe) => recipe.topic === topic) ? [topic] : [], writable: false, firstAction: null, ...props,
  });
}

function control(type: string, property: string, value: string) {
  const found = controls.find((control) => control.type === type && control.props[property] === value);
  expect(found, `Missing ${type} with ${property}=${value}`).toBeDefined();
  return found!.props;
}

function renderRecipe(recipe: Recipe, forMember?: string) {
  reader.getRecipe.mockResolvedValue(recipe);
  return RecipePage({
    params: Promise.resolve({ slug: recipe.slug }), searchParams: Promise.resolve({ for: forMember }),
  }).then((page) => render(page));
}

beforeEach(() => {
  vi.resetAllMocks();
  testState.openNextDialog = false;
  cloudMode.mockReturnValue(false);
  query.mockReturnValue(null);
  reader.listMemberStubs.mockResolvedValue([]);
  reader.listRecipes.mockResolvedValue([guide, dish, everyday]);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("专题展开速查面板并去重，分类和标签取当前专题范围", async () => {
  const page = await KitchenPage({ searchParams: Promise.resolve({ topic }) });
  const html = render(page);
  expect(html).toContain('class="a-kitchen-topics"');
  expect(html).toContain("全部 (3)");
  expect(html).toMatch(/aria-pressed="true">豆类小专题 \(2\)/);
  expect(html).toContain("日常菜谱 (1)");
  expect(html).toContain("炖菜 (1)");
  expect(html).toContain("饮食指南 (1)");
  expect(html).not.toContain("主食 (1)");
  expect(html).toMatch(/class="a-kitchen-tags"[^>]*>.*第四标签/);
  expect(html).toContain('class="a-food-guide"');
  expect(html).toContain("豆类 (1)");
  expect(html).toContain("瓜类 (1)");
  expect(html).toContain('class="a-food-caution"');
  expect(html).toContain(zh.common.disclaimer);
  expect(html.match(/href="\/kitchen\/guide"/g)).toHaveLength(1);
  const grid = html.split('class="a-recipe-grid"')[1];
  expect(grid).toContain(dish.title);
  expect(grid).not.toContain(dish.topic);
  expect(grid).not.toContain(guide.title);
  expect(reader.listRecipes).toHaveBeenCalledOnce();
  expect(reader.snapshot).not.toHaveBeenCalled();
  expect(reader.getMember).not.toHaveBeenCalled();
  expect(reader.listMemberStubs).not.toHaveBeenCalled();
});

it("旧家庭无专题时照常展示菜式和有内容的分类", () => {
  const html = render(gallery([everyday]));
  expect(html).not.toContain("a-kitchen-topics");
  expect(html).not.toContain("a-kitchen-tags");
  expect(html).toContain("主食 (1)");
  expect(html).not.toContain("炖菜 (0)");
  expect(html).toContain(everyday.title);
});

it("专题只有指南时不显示菜谱筛选无结果", () => {
  const html = render(gallery([guide, everyday], { initialTopic: topic }));
  expect(html).toContain(guide.title);
  expect(html).not.toContain(everyday.title);
  expect(html).not.toContain(zh.app.kitchen.noMatches);
});

it("列表展开两份指南时只在画廊末尾显示一次免责声明", async () => {
  const otherGuide = { ...guide, slug: "winter-guide", title: "冬日食材手记" };
  reader.listRecipes.mockResolvedValue([guide, otherGuide, dish]);
  const html = render(await KitchenPage({ searchParams: Promise.resolve({ topic }) }));
  expect(html.match(/class="a-food-guide"/g)).toHaveLength(2);
  expect(html.split(zh.common.disclaimer)).toHaveLength(2);
  expect(html.endsWith(`<footer class="a-guide-disclaimer">${zh.common.disclaimer}</footer>`)).toBe(true);
});

it.each([true, false])("指南列表和详情操作符合 writable=%s", async (writable) => {
  cloudMode.mockReturnValue(writable);
  const list = render(await KitchenPage({ searchParams: Promise.resolve({ topic }) }));
  const detail = await renderRecipe(guide);
  const [toolbar, content] = detail.split('<header class="a-recipe-hero"');
  expect(list).toContain('class="a-guide-heading"');
  expect(toolbar).toContain('class="a-kitchen-toolbar"');
  expect(list.includes(`</svg>${zh.app.kitchen.addIngredient}</button>`)).toBe(writable);
  for (const label of [zh.app.kitchen.edit, zh.app.kitchen.delete]) {
    const trigger = `</svg>${label}</button>`;
    expect(list).not.toContain(trigger);
    expect(toolbar.includes(trigger)).toBe(writable);
    expect(content).not.toContain(trigger);
  }
});

it("提醒文字和编辑按钮在列表项的内层容器，全部分组时卡片显示分组标签", async () => {
  cloudMode.mockReturnValue(true);
  const html = await renderRecipe(guide);
  expect(html).toMatch(/<li><div class="a-guide-reminder-row"><span>提前浸泡<\/span><div class="a-guide-entry-actions">/);
  expect(html).toMatch(/class="a-food-groups"[^>]*><button[^>]*aria-pressed="true">全部 \(2\)/);
  expect(html).toContain('<span class="a-food-group-tag">豆类</span>');
  expect(html).toContain('<span class="a-food-group-tag">瓜类</span>');
});

it("食材和提醒可按检索词筛选，英文文案与详情链接正常渲染", () => {
  const panel = (searchTerm?: string) => React.createElement(FoodGuidePanel, {
    guide, dishes: [recipeCard(dish)], writable: false, searchTerm, detailMode: true, disclaimer: true,
  });
  const html = render(panel("gElAtInIzE"), "en");
  expect(html).toContain("Caution");
  expect(html).toContain("Related dishes (1)");
  expect(html).toContain(`href="/kitchen?topic=${encodeURIComponent(topic)}&amp;food=${encodeURIComponent("鹰嘴豆")}"`);
  expect(html).toContain(en.common.disclaimer);
  expect(html).toContain("2 ingredients");
  expect(html).not.toContain("南瓜");
  const reminders = render(panel("浸泡"));
  expect(reminders).toContain("提前浸泡");
  expect(reminders).not.toContain("留意烹煮时间");
  expect(reminders).not.toContain("a-food-grid");
});

it("点击相关菜式时同步 URL，保留食材指南并可一键清除", () => {
  let url = new URL(`https://kitchen.invalid/kitchen?topic=${encodeURIComponent(topic)}`);
  const replaceState = vi.fn((_state: unknown, _title: string, next: URL) => { url = next; });
  const location = { get href() { return url.href; } };
  vi.stubGlobal("window", { location, history: { replaceState } });
  query.mockImplementation(() => url.searchParams);

  render(gallery([guide, dish, everyday]));
  (control("button", "className", "a-food-related").onClick as () => void)();
  expect(url.searchParams.get("food")).toBe("鹰嘴豆");
  const filtered = render(gallery([guide, dish, everyday]));
  expect(filtered).toContain('class="a-food-related" type="button" aria-pressed="true"');
  expect(filtered).toContain("含「鹰嘴豆」的菜式");
  expect(filtered).toContain(dish.title);
  expect(filtered).not.toContain(everyday.title);

  (control("button", "aria-label", "清除「鹰嘴豆」筛选").onClick as () => void)();
  expect(url.searchParams.toString()).toBe(`topic=${encodeURIComponent(topic)}`);
  render(gallery([guide, dish, everyday]));
  (control("button", "children", "全部 (3)").onClick as () => void)();
  expect(url.search).toBe("");
  expect(replaceState).toHaveBeenCalledTimes(3);
});

it("新建菜谱的折叠表单预填专题，未经改动的专题也传入保存 action", async () => {
  testState.openNextDialog = true;
  saveRecipe.mockResolvedValue({ slug: "new-dish" });
  const html = render(React.createElement(RecipeEditor, { topics: [topic], defaultTopic: topic }));
  const details = html.match(/<details[^>]*class="a-kitchen-details"[^>]*>/)?.[0];
  expect(details).toBe('<details class="a-kitchen-details">');
  const renderedTopic = html.match(/<input[^>]*name="topic"[^>]*value="([^"]*)"[^>]*>/)?.[1];
  expect(renderedTopic).toBe(topic);
  expect(html).toContain(`<option value="${topic}"></option>`);

  const element = { title: "新菜式", body: "炖至软烂。", topic: renderedTopic! };
  const NativeFormData = FormData;
  vi.stubGlobal("FormData", class extends NativeFormData {
    constructor(fields?: Record<string, string>) {
      super();
      for (const [name, value] of Object.entries(fields ?? {})) this.set(name, value);
    }
  });
  const form = control("form", "className", "a-kitchen-form");
  (form.ref as (fields: typeof element) => void)(element);
  await (form.onSubmit as (event: { currentTarget: typeof element; preventDefault: () => void }) => Promise<void>)({
    currentTarget: element, preventDefault: vi.fn(),
  });
  expect(saveRecipe).toHaveBeenCalledOnce();
  const saved = saveRecipe.mock.calls[0][0] as FormData;
  expect(parseRecipeForm(saved)).toMatchObject(element);
  expect(saved.has("keep_title")).toBe(false);
  expect(saved.has("keep_body")).toBe(false);
  expect(push).toHaveBeenCalledWith("/kitchen/new-dish");
});

it("指南保存仅提交相应列表，并请求保留现有标题与正文", async () => {
  saveRecipe.mockResolvedValue({ slug: guide.slug });
  await saveGuideFields({ ...guide, body: "" }, { reminders: [] });
  expect(Object.fromEntries(saveRecipe.mock.calls[0][0])).toEqual({
    slug: guide.slug, title: guide.title, body: "", keep_title: "1", keep_body: "1", reminders: "[]",
  });
});

it("指南页才查菜谱列表，保留指南正文并展示免责声明", async () => {
  const normal = await renderRecipe(dish);
  expect(reader.listRecipes).not.toHaveBeenCalled();
  expect(normal).not.toContain("a-food-guide");
  expect(normal).not.toContain(zh.common.disclaimer);

  const html = await renderRecipe(guide);
  expect(reader.listRecipes).toHaveBeenCalledOnce();
  expect(html).toContain('class="a-food-guide"');
  expect(html).toContain(`class="a-recipe-kicker">${topic} · 饮食指南`);
  expect(html).toContain('class="a-food-caution"');
  expect(html).toContain("相关菜式 (1)");
  expect(html).toContain(guide.body);
  expect(html.split(zh.common.disclaimer)).toHaveLength(2);
  expect(html.indexOf("a-food-guide")).toBeLessThan(html.indexOf("a-recipe-sections"));
});

it("指南详情有成员饮食评估时也只显示一次免责声明", async () => {
  const member: MemberBundle = {
    id: "sample", name: "示例成员", role: "member", records: [], notes: new Map(), logs: [],
  };
  reader.listMemberStubs.mockResolvedValue([member]);
  reader.getMember.mockResolvedValue({ member, catalog: new Map() });
  const html = await renderRecipe(guide, member.id);
  expect(html).toContain('class="a-food-guide"');
  expect(html).toContain('class="a-fit-columns"');
  expect(html.split(zh.common.disclaimer)).toHaveLength(2);
});

it("无专题且正文为空的指南可直达相关菜式", async () => {
  const html = await renderRecipe({ ...guide, topic: undefined, body: " \n" });
  expect(html).toContain(`href="/kitchen?food=${encodeURIComponent("鹰嘴豆")}"`);
  expect(html).not.toContain("a-recipe-sections");
  expect(html).toContain(zh.common.disclaimer);
});

it("首页优先展示菜式并保留总数，只有指南时回退到指南", async () => {
  const snapshot = { members: [], family: {}, issues: [], catalog: new Map() };
  reader.snapshot.mockResolvedValueOnce({ ...snapshot, recipes: [guide, dish, everyday] });
  const mixed = render(await Home());
  expect(mixed).toContain(dish.title);
  expect(mixed).toContain(everyday.title);
  expect(mixed).not.toContain(guide.title);
  expect(mixed).toContain("查看全部（3 道）");

  reader.snapshot.mockResolvedValueOnce({ ...snapshot, recipes: [guide] });
  const guidesOnly = render(await Home());
  expect(guidesOnly).toContain(guide.title);
  expect(guidesOnly).toContain("2 种食材");
});
