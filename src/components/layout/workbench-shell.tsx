"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Crest } from "@/components/ui/crest";
import { LogoutButton } from "@/features/auth/components/logout-button";
import { modules } from "@/modules/registry";

export function WorkbenchShell({ children }: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();
  const links = [{ id: "compass", name: "总览", href: "/" }, ...modules.filter((module) => module.status === "active")];
  return (
    <div className="workbench-shell">
      <a className="skip-link" href="#workbench-content">跳转到主要内容</a>
      <aside className="journal-sidebar">
        <Link href="/" className="journal-brand" aria-label="返回工作台总览">
          <Crest className="brand-crest" />
          <span>星旅手册<small>PERSONAL WORKBENCH</small></span>
        </Link>
        <div className="sidebar-rule" aria-hidden="true">◆</div>
        <p className="sidebar-caption">我的工作台</p>
        <nav className="journal-nav" aria-label="工作台导航">
          {links.map((link, index) => {
            const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
            return <Link href={link.href} key={link.id} aria-current={active ? "page" : undefined}>
              <Crest kind={link.id} className="nav-crest" />
              <span>{link.name}</span><small>{String(index + 1).padStart(2, "0")}</small>
            </Link>;
          })}
        </nav>
        <div className="sidebar-bottom">
          <Crest className="sidebar-watermark" />
          <p>记录日常 · 探索新知</p>
          <div className="sidebar-account"><span className="account-seal">旅</span><span>私人空间<small>仅自己可见</small></span><LogoutButton className="journal-logout" /></div>
        </div>
      </aside>
      <div className="journal-body" id="workbench-content" tabIndex={-1}>
        <header className="journal-topbar"><span>个人工作台 <i>/</i> {links.find((link) => link.href !== "/" && pathname.startsWith(link.href))?.name ?? "总览"}</span><span className="topbar-motto">每一份好奇，都有回响 <b aria-hidden="true">✧</b></span><div className="mobile-account"><LogoutButton className="text-xs text-accent" /></div></header>
        {children}
        <footer className="journal-footer"><span aria-hidden="true">◇ ───── ✦ ───── ◇</span><p>属于你的日常，值得认真收藏。</p></footer>
      </div>
    </div>
  );
}
