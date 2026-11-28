import { describe, expect, it } from "vitest";
import { activeDomain, healthEntryHref, isMemberTabActive, memberSwitchHref } from "./nav";

describe("activeDomain", () => {
  it.each<[string, string | undefined]>([
    ["/", "home"], ["/m/kz", "health"], ["/m/kz/browse", "health"],
    ["/m/kz/indicators/ALT", "health"], ["/kitchen", "kitchen"],
    ["/kitchen/番茄炖牛腩", "kitchen"], ["/insurance", "insurance"],
    ["/insurance/detail", "insurance"], ["/agents", undefined], ["/settings", undefined],
    ["/kitchenette", undefined],
  ])("%s → %s", (path, expected) => {
    expect(activeDomain(path)).toBe(expected);
  });
});

describe("memberSwitchHref", () => {
  it.each([
    ["", ""], ["/browse", "/browse"], ["/records", "/records"],
    ["/regimen", "/regimen"], ["/profile", "/profile"], ["/indicators/ALT", "/browse"],
    ["/unknown", ""], ["/records/unknown", ""],
  ])("switches from /m/kz%s to the corresponding member page", (before, after) => {
    expect(memberSwitchHref("/m/kz" + before, "小明")).toBe("/m/%E5%B0%8F%E6%98%8E" + after);
  });
});

describe("healthEntryHref", () => {
  const members = [{ id: "first" }, { id: "小明" }];
  it("opens the last member and encodes their ID", () => {
    expect(healthEntryHref(members, "小明")).toBe("/m/%E5%B0%8F%E6%98%8E");
  });
  it("falls back to the first member or the home page", () => {
    expect(healthEntryHref(members, "deleted")).toBe("/m/first");
    expect(healthEntryHref(members)).toBe("/m/first");
    expect(healthEntryHref([], "deleted")).toBe("/");
  });
});

describe("isMemberTabActive", () => {
  it("selects the indicators tab on details for the same member", () => {
    const path = "/m/kz/indicators/ALT";
    expect(isMemberTabActive(path, "/m/kz/browse")).toBe(true);
    expect(isMemberTabActive(path, "/m/kz")).toBe(false);
    expect(isMemberTabActive(path, "/m/other/browse")).toBe(false);
    expect(isMemberTabActive("/m/kz/records", "/m/kz/records")).toBe(true);
    expect(isMemberTabActive("/m/小明/browse", "/m/%E5%B0%8F%E6%98%8E/browse")).toBe(true);
    expect(isMemberTabActive("/m/%E5%B0%8F%E6%98%8E/indicators/ALT", "/m/小明/browse")).toBe(true);
  });
});
