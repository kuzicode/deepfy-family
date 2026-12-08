import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { expect, it, vi } from "vitest";
import { newDek } from "@/server/crypto";
import { PgRepository } from "@/server/pg-repository";
import { kitchenDb } from "@/test/kitchen-db";
import { createMcpServer } from "./server";

it("通过 MCP 写入、搜索、筛选并还原饮食指南", async () => {
  vi.stubEnv("KZ_EDITION", "self");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-01T12:00:00Z"));
  const fixture = kitchenDb();
  const repo = new PgRepository(fixture.db, "household-a", newDek());
  const client = new Client({ name: "offline-kitchen-topics", version: "1" });
  const server = createMcpServer(repo, "2026-11-01", {
    writer: repo, audit: { tokenId: "test-token", tokenName: "test" }, appUrl: "https://test.invalid",
  });
  const [a, b] = InMemoryTransport.createLinkedPair();
  async function call(name: string, args: Record<string, unknown>) {
    const result = await client.callTool({ name, arguments: args });
    expect(result.isError).not.toBe(true);
    return JSON.parse((result.content as { text: string }[])[0].text);
  }
  try {
    await Promise.all([server.connect(a), client.connect(b)]);
    const guide = {
      title: "食材手记", body: "另见 [[厨房笔记]]。", category: "饮食指南", topic: " 家常豆类 ",
      food_items: [{ name: "豆腐", group: "豆制品", benefit: "口感嫩", caution: "小火加热", source: "手记" }],
      reminders: ["提前备料"], tags: ["周末"], diet_tags: ["清淡"],
    };
    const { slug, change_ids: [created] } = await call("save_recipe", guide);
    const original = await call("get_recipe", { slug });
    expect(original).toMatchObject({ ...guide, topic: "家常豆类" });
    const list = await call("list_recipes", { topic: " 家常豆类 " });
    expect(list).toMatchObject([{ slug, category: "饮食指南", topic: "家常豆类", food_item_count: 1 }]);
    expect(await call("list_recipes", { topic: "家常" })).toEqual([]);
    for (const query of ["家常", "豆腐", "豆制品", "口感嫩", "小火", "备料", "周末", "清淡"]) {
      expect(await call("list_recipes", { query })).toEqual(list);
    }
    expect(await call("list_recipes", { query: "冬瓜" })).toEqual([]);
    const { change_ids: [edited] } = await call("save_recipe", { slug, topic: "备餐", food_items: [], reminders: [] });
    const emptied = await call("list_recipes", { topic: "备餐" });
    expect(emptied).toMatchObject([{ slug, topic: "备餐" }]);
    expect(emptied[0]).not.toHaveProperty("food_item_count");
    const revertedAt = "2026-11-02T12:00:00.000Z";
    vi.setSystemTime(new Date(revertedAt));
    await repo.revertAgentChange(edited);
    expect(await call("get_recipe", { slug })).toEqual({ ...original, updatedAt: revertedAt });
    await repo.revertAgentChange(created);
    expect(await call("list_recipes", {})).toEqual([]);
  } finally {
    await client.close();
    fixture.close();
    vi.useRealTimers();
    vi.unstubAllEnvs();
  }
});
