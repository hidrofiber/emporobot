import type { ReactNode } from "react";

export type IconName =
  | "home"
  | "users"
  | "tag"
  | "flag"
  | "inbox"
  | "audit"
  | "mail"
  | "file"
  | "sun"
  | "moon"
  | "shield"
  | "back"
  | "more"
  | "check"
  | "clock"
  | "alert"
  | "search"
  | "download"
  | "lock";

export function Icon({ name }: { name: IconName }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths(name)}
    </svg>
  );
}

function paths(name: IconName): ReactNode {
  switch (name) {
    case "home":
      return (
        <>
          <path d="M4 11.5 12 4l8 7.5" />
          <path d="M6.5 10.5V20h11V10.5" />
        </>
      );
    case "users":
      return (
        <>
          <circle cx="9" cy="8.5" r="2.5" />
          <circle cx="16" cy="9" r="2" />
          <path d="M4.5 19c.4-3 2.4-4.5 4.5-4.5S13.1 16 13.5 19" />
          <path d="M14 14.6c1.7-.3 3.6.6 4.5 4.4" />
        </>
      );
    case "tag":
      return (
        <>
          <path d="M4 12.5V5h7.5L20 13.5 13.5 20 4 12.5z" />
          <circle cx="8.2" cy="9" r="1.1" />
        </>
      );
    case "flag":
      return (
        <>
          <path d="M6 4.5v15" />
          <path d="M6 5.5h9.5l-2 3.5 2 3.5H6" />
        </>
      );
    case "inbox":
      return (
        <>
          <path d="M3.5 13 6 19.5h12l2.5-6.5H15l-3 3.2-3-3.2H3.5z" />
          <path d="M8 5h8v8" />
        </>
      );
    case "audit":
      return (
        <>
          <path d="M7 5h10v14H7z" />
          <path d="M10 9h4M10 12h4M10 15h2.5" />
        </>
      );
    case "mail":
      return (
        <>
          <rect x="4" y="6" width="16" height="12" rx="1.5" />
          <path d="m5 8 7 5 7-5" />
        </>
      );
    case "file":
      return (
        <>
          <path d="M6 5h9l3 3v11H6z" />
          <path d="M15 5v4h4M9 13h6M9 16h4" />
        </>
      );
    case "sun":
      return (
        <>
          <circle cx="12" cy="12" r="3.5" />
          <path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" />
        </>
      );
    case "moon":
      return <path d="M15 4.5A7.5 7.5 0 1 0 19.5 13 6 6 0 0 1 15 4.5z" />;
    case "shield":
      return <path d="M12 3.5 19 6.5v5.2c0 4.3-2.9 7.2-7 8.8-4.1-1.6-7-4.5-7-8.8V6.5L12 3.5z" />;
    case "back":
      return <path d="M14 6 8 12l6 6" />;
    case "more":
      return (
        <>
          <circle cx="6" cy="12" r="1.2" fill="currentColor" stroke="none" />
          <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
          <circle cx="18" cy="12" r="1.2" fill="currentColor" stroke="none" />
        </>
      );
    case "check":
      return <path d="M5 12.5 9.5 17 19 7.5" />;
    case "clock":
      return (
        <>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 7.5V12l3 2" />
        </>
      );
    case "alert":
      return (
        <>
          <path d="M12 4.5 21 19.5H3L12 4.5z" />
          <path d="M12 10v4.5M12 17.2v.6" />
        </>
      );
    case "search":
      return (
        <>
          <circle cx="10.5" cy="10.5" r="5.5" />
          <path d="M14.8 14.8 19 19" />
        </>
      );
    case "download":
      return (
        <>
          <path d="M12 4.5v10M8 11.5l4 4 4-4" />
          <path d="M5 19.5h14" />
        </>
      );
    case "lock":
      return (
        <>
          <rect x="6" y="11" width="12" height="9" rx="1.5" />
          <path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3" />
        </>
      );
  }
}
