"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { BookOpen, Bot, ChevronDown, HeartPulse, LayoutGrid, LogOut, Mail, MessageSquare, Settings, Shield, ShieldCheck, UtensilsCrossed } from "lucide-react";
import type { MemberStub } from "@/core/bundle";
import { avatarSrc, avatarUrl } from "@/avatars";
import { authClient } from "@/client/auth-client";
import { clearSignedInMark, setSignedInMark } from "@/client/signed-in-mark";
import { Avatar } from "./Avatar";
import { LocaleToggle } from "./LocaleToggle";
import { Logo, Wordmark } from "./Logo";
import { activeDomain, healthEntryHref, isMemberTabActive, memberSwitchHref } from "./nav";
import { Sortable } from "./Sortable";
import { useDropdown } from "./useDropdown";

export type ShellMember = Pick<MemberStub, "id" | "name"> & { avatar?: string };
/** avatar：预设头像 id（没有时显示首字母） */
export interface ShellUser { name: string; email: string; isAdmin?: boolean; avatar?: string }


/** 右上角账号头像与菜单；挂载时写官网登录态标记，退出时清掉 */
function AccountMenu({ user, path, selfHosted, docsHref }: { user: ShellUser; path: string; selfHosted: boolean; docsHref: string }) {
  const t = useTranslations("app.nav");
  const menu = useDropdown();
  const close = menu.setOpen;
  useEffect(() => { close(false); }, [path, close]);
  // 官网右上角的登录标记，自托管版没有官网
  useEffect(() => { if (!selfHosted) setSignedInMark(user.avatar); }, [user.avatar, selfHosted]);
  return (
    <div className="a-account" ref={menu.ref}>
      <button type="button" onClick={() => menu.setOpen(!menu.open)} aria-label={user.email}>
        <Avatar id={user.email} name={user.name || user.email} size={34} src={user.avatar ? avatarUrl(user.avatar) : undefined} />
      </button>
      {menu.open && (
        <div className="a-menu glass" style={{ background: "var(--glass-strong)" }}>
          <div className="who">{user.email}</div>
          <Link href="/settings"><Settings size={16} />{t("settings")}</Link>
          {!selfHosted && <Link href="/reminders"><Mail size={16} />{t("reminders")}</Link>}
          <a href={docsHref}><BookOpen size={16} />{t("docs")}</a>
          {!selfHosted && <Link href={`/feedback?from=${encodeURIComponent(path)}`}><MessageSquare size={16} />{t("feedback")}</Link>}
          {user.isAdmin && <Link href="/admin"><ShieldCheck size={16} />{t("admin")}</Link>}
          <button type="button" onClick={async () => { await authClient.signOut(); clearSignedInMark(); window.location.assign("/login"); }}>
            <LogOut size={16} />{t("signOut")}
          </button>
        </div>
      )}
    </div>
  );
}

type MemberNavProps = {
  members: ShellMember[]; current: ShellMember; path: string;
  sortable: boolean; reorderMembers: (ids: string[]) => Promise<void>;
};

function MemberMenu({ members, current, path, sortable, reorderMembers }: MemberNavProps) {
  const t = useTranslations("app.nav");
  const memberMenu = useDropdown();
  const closeMember = memberMenu.setOpen;
  useEffect(() => { closeMember(false); }, [path, closeMember]);

  const memberLink = (m: ShellMember) => (
    <Link href={memberSwitchHref(path, m.id)} className={m.id === current.id ? "on" : ""}>
      <Avatar id={m.id} name={m.name} size={22} src={avatarSrc(m.avatar)} />{m.name}
    </Link>
  );
  return (
    <div className="a-member" ref={memberMenu.ref}>
      <button type="button" onClick={() => memberMenu.setOpen(!memberMenu.open)} aria-expanded={memberMenu.open}>
        <Avatar id={current.id} name={current.name} size={26} src={avatarSrc(current.avatar)} />
        <span>{current.name}</span>
        <ChevronDown size={14} />
      </button>
      {memberMenu.open && (
        <div className="a-menu glass" style={{ background: "var(--glass-strong)" }}>
          {/* 只有云端模式有登录用户，本地 vault 模式不能排序 */}
          {sortable ? (
            <Sortable className="a-menu-sort" itemClassName="a-menu-item" save={reorderMembers} label={t("reorder")}
              items={members.map((m) => ({ id: m.id, node: memberLink(m) }))} />
          ) : members.map((m) => <div key={m.id}>{memberLink(m)}</div>)}
        </div>
      )}
    </div>
  );
}

function MemberTabs({ id, path }: { id: string; path: string }) {
  const t = useTranslations("app.nav");
  const tabs = [
    [`/m/${id}`, t("overview")], [`/m/${id}/browse`, t("indicators")], [`/m/${id}/records`, t("records")],
    [`/m/${id}/regimen`, t("regimen")], [`/m/${id}/profile`, t("profile")],
  ];

  return (
    <nav className="a-tabs" aria-label={t("health")}>
      {tabs.map(([href, label]) => <Link key={href} href={href} aria-current={isMemberTabActive(path, href) ? "page" : undefined}>{label}</Link>)}
    </nav>
  );
}

function DomainNav({ path, healthHref }: { path: string; healthHref: string }) {
  const t = useTranslations("app.nav");
  const active = activeDomain(path);
  const domains = [
    ["home", "/", LayoutGrid], ["health", healthHref, HeartPulse],
    ["kitchen", "/kitchen", UtensilsCrossed], ["insurance", "/insurance", Shield],
  ] as const;
  return (
    <nav className="a-nav" aria-label={t("family")}>
      {domains.map(([key, href, Icon]) => (
        <Link key={key} href={href} aria-current={active === key ? "page" : undefined}>
          <Icon size={16} />{t(key)}
        </Link>
      ))}
    </nav>
  );
}

const lastMemberKey = "deepfy:last-member";

function useLastMemberId(currentId?: string) {
  const [lastMemberId, setLastMemberId] = useState<string>();
  useEffect(() => {
    try {
      setLastMemberId(sessionStorage.getItem(lastMemberKey) ?? undefined);
    } catch { /* Storage may be unavailable. */ }
  }, []);
  useEffect(() => {
    if (!currentId) return;
    setLastMemberId(currentId);
    try {
      sessionStorage.setItem(lastMemberKey, currentId);
    } catch { /* Keep the in-memory selection. */ }
  }, [currentId]);
  return lastMemberId;
}

export function AppShell({ members, user, homeHref, docsHref, selfHosted, reorderMembers, children }: { members: ShellMember[]; user?: ShellUser; homeHref: string; docsHref: string; selfHosted: boolean; reorderMembers: (ids: string[]) => Promise<void>; children: React.ReactNode }) {
  const t = useTranslations("app.nav");
  const path = usePathname();
  const currentId = decodeURIComponent(path.match(/^\/m\/([^/]+)/)?.[1] ?? "");
  const current = members.find((m) => m.id === currentId);
  const lastMemberId = useLastMemberId(current?.id);
  return (
    <>
      <header className="a-bar">
        <div className="a-bar-inner glass">
          {/* 「家庭」已经回到 App 首页，logo 指向官网（自托管版回首页） */}
          <a href={homeHref} aria-label="Deepfy" className="logo"><span className="logo-full"><Wordmark size={20} /></span><span className="logo-mark"><Logo size={22} /></span></a>
          <DomainNav path={path} healthHref={healthEntryHref(members, lastMemberId)} />
          <div className="a-bar-right">
            {user ? (
              <Link href="/agents" className={`a-agents${path === "/agents" ? " on" : ""}`} aria-label={t("agents")}>
                <Bot size={16} /><span>{t("agents")}</span>
              </Link>
            ) : (
              <a href={docsHref} className="a-agents" aria-label={t("docs")}><BookOpen size={16} /><span>{t("docs")}</span></a>
            )}
            <LocaleToggle />
            {user && (
              <AccountMenu user={user} path={path} selfHosted={selfHosted} docsHref={docsHref} />
            )}
          </div>
        </div>
      </header>
      {current && (
        <div className="a-subbar">
          <div className="a-subbar-inner">
            <MemberMenu members={members} current={current} path={path} sortable={!!user} reorderMembers={reorderMembers} />
            <span className="a-subbar-sep" aria-hidden="true" />
            <MemberTabs id={encodeURIComponent(current.id)} path={path} />
          </div>
        </div>
      )}
      {children}
    </>
  );
}
