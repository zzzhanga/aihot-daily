import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./site-nav.module.css";

type SiteNavProps = {
  active: "aihot" | "first-party" | "media";
  status: string;
  tools?: ReactNode;
};

const tabs = [
  { id: "aihot", label: "AI HOT 精选", href: "/" },
  { id: "first-party", label: "一手雷达", href: "/first-party" },
  { id: "media", label: "媒体观察", href: "/media" },
] as const;

export function SiteNav({ active, status, tools }: SiteNavProps) {
  return (
    <header className={styles.header} id="top">
      <div className={styles.inner}>
        <Link className={styles.brand} href="/" aria-label="AI 日知社首页">
          <span className={styles.brandSeal}>AI</span>
          <span>
            <strong>日知社</strong>
            <small>DAILY SIGNAL</small>
          </span>
        </Link>

        <nav className={styles.tabs} aria-label="一级栏目">
          {tabs.map((tab) => (
            <Link
              key={tab.id}
              href={tab.href}
              data-active={active === tab.id ? "true" : undefined}
              aria-current={active === tab.id ? "page" : undefined}
            >
              {tab.label}
            </Link>
          ))}
        </nav>

        <div className={styles.status}>
          <span aria-hidden="true"><i /><i /><i /></span>
          {status}
        </div>

        {tools && <div className={styles.tools}>{tools}</div>}
      </div>
    </header>
  );
}
