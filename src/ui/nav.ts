export function activeDomain(path: string) {
  if (path === "/") return "home";
  if (/^\/m\/[^/]+/.test(path)) return "health";
  const domain = path.split("/")[1];
  if (domain === "kitchen" || domain === "insurance") return domain;
  return undefined;
}

export function memberSwitchHref(path: string, memberId: string) {
  const base = `/m/${encodeURIComponent(memberId)}`;
  const section = path.match(/^\/m\/[^/]+\/(.+)$/)?.[1];
  if (section?.startsWith("indicators/")) return base + "/browse";
  if (section && ["browse", "records", "regimen", "profile"].includes(section)) return base + "/" + section;
  return base;
}

export function healthEntryHref(members: readonly { id: string }[], lastMemberId?: string) {
  const member = members.find(({ id }) => id === lastMemberId) ?? members[0];
  return member ? `/m/${encodeURIComponent(member.id)}` : "/";
}

function normalizePath(path: string) {
  try { return decodeURIComponent(path); } catch { return path; }
}

export function isMemberTabActive(path: string, href: string) {
  return normalizePath(path).replace(/^(\/m\/[^/]+)\/indicators\/.+$/, "$1/browse") === normalizePath(href);
}
