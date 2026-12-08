import { expect, it } from "vitest";
import { extractTopics, extractTopTags, foodSearchTerms, isFoodGuide, matchesFoodTerms, UNTOPICED } from "./kitchen-topics";

it("分类、食材速查和提醒都可以标识饮食指南", () => {
  expect(isFoodGuide({ category: "饮食指南" })).toBe(true);
  expect(isFoodGuide({ category: "凉拌", food_items: [{ name: "豆腐" }] })).toBe(true);
  expect(isFoodGuide({ reminders: ["提前备菜"] })).toBe(true);
  expect(isFoodGuide({ category: "凉拌", food_items: [], reminders: [] })).toBe(false);
  expect(isFoodGuide({})).toBe(false);
});

it("专题按篇数降序、同数按中文排序，并统计空专题", () => {
  expect(UNTOPICED).toBe("__general__");
  expect(extractTopics([{ topic: "冬日" }, {}, { topic: "凉拌" }, { topic: "春日" }, { topic: "" }, { topic: "凉拌" }]))
    .toEqual({
      topics: [{ name: "凉拌", count: 2 }, { name: "春日", count: 1 }, { name: "冬日", count: 1 }],
      untopicedCount: 2,
    });
  expect(extractTopics([])).toEqual({ topics: [], untopicedCount: 0 });
});

it("合并两类标签并在单篇内去重，按频次与中文排序，排除当前专题同名标签", () => {
  const recipes = [
    { topic: "家常", tags: ["蒸菜", "速查", "速查", "", "家常"], diet_tags: ["速查", "清淡"] },
    { topic: "周末", tags: ["拌菜"], diet_tags: ["家常", "速查"] },
    {},
  ];
  expect(extractTopTags(recipes, "家常")).toEqual([
    { tag: "速查", count: 2 }, { tag: "拌菜", count: 1 }, { tag: "清淡", count: 1 }, { tag: "蒸菜", count: 1 },
  ]);
  expect(extractTopTags(recipes, "家常", 2)).toEqual([{ tag: "速查", count: 2 }, { tag: "拌菜", count: 1 }]);
  expect(extractTopTags(recipes, undefined, 0)).toEqual([]);
  expect(extractTopTags([{ tags: Array.from({ length: 13 }, (_, i) => String(i)) }])).toHaveLength(12);
});

it.each([
  ["淡水鱼（鲈鱼 / 鲫鱼）", ["淡水鱼", "鲈鱼", "鲫鱼"]],
  ["豆腐 / 豆浆", ["豆腐", "豆浆"]],
  ["西红柿", ["西红柿"]],
  [" 豆腐(豆腐、豆干)／ 豆浆,豆花，豆皮\t黄豆 ", ["豆腐", "豆干", "豆浆", "豆花", "豆皮", "黄豆"]],
  ["（）/、,\t", []],
])("拆解复合食材名 %j", (name, terms) => {
  expect(foodSearchTerms(name)).toEqual(terms);
});

it("任一非空食材词命中即可匹配，忽略大小写", () => {
  const terms = foodSearchTerms("淡水鱼（鲈鱼 / 鲫鱼）");
  expect(matchesFoodTerms(terms, "清蒸鲈鱼 / 姜")).toBe(true);
  expect(matchesFoodTerms(terms, "牛肉炖番茄 / 洋葱")).toBe(false);
  expect(matchesFoodTerms(["TOFU"], "Silken Tofu")).toBe(true);
  expect(matchesFoodTerms(["", "鲈鱼"], "凉拌豆腐")).toBe(false);
  expect(matchesFoodTerms([], "清蒸鲈鱼")).toBe(false);
});
