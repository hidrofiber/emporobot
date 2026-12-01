import { useState, type ReactNode } from "react";
import { Logo } from "@/components/logo";
import type { Locale } from "@/i18n/routing";
import { adminHref } from "@/lib/admin/paths";
import { initials, type AdminCopy, type AdminRole } from "@/lib/admin/copy";
import { formatIdleRemaining } from "@/lib/admin/session";
import { getBasePath } from "@/lib/site";
import { writeThemeChoice } from "@/lib/theme";
import { Icon, type IconName } from "./icons";

export type AdminView = "overview" | "visitors" | "users" | "listings" | "reports" | "waitlist" | "audit";

const LIVE: { id: AdminView; label: (copy: AdminCopy) => string; icon: IconName }[] = [
  { id: "users", label: (copy) => copy.users, icon: "users" },
  { id: "listings", label: (copy) => copy.listings, icon: "tag" },
  { id: "reports", label: (copy) => copy.reports, icon: "flag" },
  { id: "waitlist", label: (copy) => copy.waitlist, icon: "inbox" },
  { id: "audit", label: (copy) => copy.audit, icon: "audit" },
];

const LATER: { id: string; label: (copy: AdminCopy) => string; icon: IconName }[] = [
  { id: "complaints", label: (copy) => copy.complaints, icon: "mail" },
  { id: "transparency", label: (copy) => copy.transparency, icon: "file" },
];

export function AdminShell({
  locale,
  copy,
  email,
  role,
  remainingMs,
  view,
  theme,
  counts,
  onView,
  onSignOut,
  children,
}: {
  locale: Locale;
  copy: AdminCopy;
  email: string | null;
  role: AdminRole;
  remainingMs: number;
  view: AdminView;
  theme: "light" | "dark";
  counts?: { listings: number; reports: number };
  onView: (view: AdminView) => void;
  onSignOut: () => void;
  children: ReactNode;
}) {
  const [more, setMore] = useState(false);
  const roleLabel = role === "owner" ? copy.roleOwner : copy.roleAdmin;
  const base = getBasePath();

  return (
    <div className="admin-app" data-more={more ? "open" : undefined} data-view={view}>
      <div className="shell">
        <aside className="sidebar" aria-label={copy.nav}>
          <a className="side-brand" href={adminHref(locale, base)}>
            <Logo />
            <span className="tag shape-ctrl">{copy.adminTag}</span>
          </a>
          <nav className="nav">
            <ViewButton view={view} id="overview" icon="home" label={copy.overview} onView={onView} />
            <ViewButton view={view} id="visitors" icon="shield" label={copy.visitors} onView={onView} />
            {LIVE.map((item) => (
              <ViewButton key={item.id} view={view} id={item.id} icon={item.icon} label={item.label(copy)} count={item.id === "listings" ? counts?.listings : item.id === "reports" ? counts?.reports : undefined} onView={onView} />
            ))}
            <div className="nav-later">
              <p className="klabel">{copy.later}</p>
              {LATER.map((item) => (
                <Soon key={item.id} icon={item.icon} label={item.label(copy)} soon={copy.unavailable} />
              ))}
            </div>
          </nav>
          <Account copy={copy} email={email} roleLabel={roleLabel} remainingMs={remainingMs} locale={locale} theme={theme} onSignOut={onSignOut} />
        </aside>
        <div>
          <header className="mobar">
            <a href={adminHref(locale, base)} aria-label={copy.overview}>
              <Logo />
            </a>
            <span className="tag shape-ctrl">{copy.adminTag}</span>
          </header>
          <nav className="bottomnav" aria-label={copy.mobileNav}>
            <a className={view === "overview" ? "is-on" : undefined} href={adminHref(locale, base)} aria-current={view === "overview" ? "page" : undefined} onClick={(event) => { event.preventDefault(); onView("overview"); setMore(false); }}>
              <Icon name="home" />
              {copy.overview}
            </a>
            <ViewButton view={view} id="users" icon="users" label={copy.users} onView={(next) => { onView(next); setMore(false); }} />
            <ViewButton view={view} id="listings" icon="tag" label={copy.listings} count={counts?.listings} onView={(next) => { onView(next); setMore(false); }} />
            <ViewButton view={view} id="waitlist" icon="inbox" label={copy.waitlist} onView={(next) => { onView(next); setMore(false); }} />
            <button type="button" className={more || view === "reports" || view === "audit" ? "more-btn is-on" : "more-btn"} aria-expanded={more} aria-controls="admin-more" onClick={() => setMore((open) => !open)}>
              <Icon name="more" />
              {copy.more}
            </button>
          </nav>
          <div className="more-sheet" id="admin-more" role="menu" aria-label={copy.moreMenu}>
            <ViewButton view={view} id="visitors" icon="shield" label={copy.visitors} onView={(next) => { onView(next); setMore(false); }} />
            <ViewButton view={view} id="reports" icon="flag" label={copy.reports} count={counts?.reports} onView={(next) => { onView(next); setMore(false); }} />
            <ViewButton view={view} id="audit" icon="audit" label={copy.audit} onView={(next) => { onView(next); setMore(false); }} />
            {LATER.map((item) => (
              <Soon key={item.id} icon={item.icon} label={item.label(copy)} soon={copy.unavailable} />
            ))}
            <div className="more-tools">
              <Account copy={copy} email={email} roleLabel={roleLabel} remainingMs={remainingMs} locale={locale} theme={theme} onSignOut={onSignOut} />
            </div>
          </div>
          <main className="main" id="inhalt">{children}</main>
        </div>
      </div>
    </div>
  );
}

function ViewButton({
  view,
  id,
  icon,
  label,
  count,
  onView,
}: {
  view: AdminView;
  id: AdminView;
  icon: IconName;
  label: string;
  count?: number;
  onView: (view: AdminView) => void;
}) {
  const on = view === id;
  return (
    <button type="button" className={on ? "nav-btn shape-ctrl is-on" : "nav-btn shape-ctrl"} aria-pressed={on} onClick={() => onView(id)}>
      <Icon name={icon} />
      {label}
      {count && count > 0 ? <span className={id === "reports" ? "ncount is-alert" : "ncount"}>{count}</span> : null}
    </button>
  );
}

function Soon({ icon, label, soon }: { icon: IconName; label: string; soon: string }) {
  return (
    <span className="nav-off shape-ctrl" aria-disabled="true">
      <Icon name={icon} />
      {label}
      <span className="soon">{soon}</span>
    </span>
  );
}

function Account({
  copy,
  email,
  roleLabel,
  remainingMs,
  locale,
  theme,
  onSignOut,
}: {
  copy: AdminCopy;
  email: string | null;
  roleLabel: string;
  remainingMs: number;
  locale: Locale;
  theme: "light" | "dark";
  onSignOut: () => void;
}) {
  const base = getBasePath();
  return (
    <div className="side-foot">
      <div className="who">
        <span className="avatar shape-pill">{initials(email)}</span>
        <div>
          <strong>{email ?? copy.adminTag}</strong>
          <small>{roleLabel} · {copy.twoFactor}</small>
        </div>
      </div>
      <p className="session">{formatIdleRemaining(remainingMs, locale)}</p>
      <div className="theme-toggle shape-ctrl" role="group" aria-label={copy.theme}>
        <button type="button" className={theme === "light" ? "is-on" : undefined} aria-pressed={theme === "light"} onClick={() => writeThemeChoice("light")}>
          <Icon name="sun" /> {copy.light}
        </button>
        <button type="button" className={theme === "dark" ? "is-on" : undefined} aria-pressed={theme === "dark"} onClick={() => writeThemeChoice("dark")}>
          <Icon name="moon" /> {copy.dark}
        </button>
      </div>
      <div className="lang-row" role="group" aria-label={copy.language}>
        <a href={adminHref("de", base)} hrefLang="de" lang="de" aria-current={locale === "de" ? "page" : undefined}>DE</a>
        <a href={adminHref("en", base)} hrefLang="en" lang="en" aria-current={locale === "en" ? "page" : undefined}>EN</a>
      </div>
      <button className="btn btn-ghost btn-block shape-ctrl" type="button" onClick={onSignOut}>{copy.signOut}</button>
    </div>
  );
}
