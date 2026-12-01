export const INFO_SLUGS = ["about", "dealers", "shipping", "help"] as const;

export type InfoSlug = (typeof INFO_SLUGS)[number];

export type InfoAction = {
  href: string;
  label: string;
};

export type InfoCard = {
  title?: string;
  text: string;
};

export type InfoFaqItem = {
  q: string;
  a: string;
};

export type InfoBlock =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "cards"; items: InfoCard[] }
  | { type: "note"; title: string; text: string }
  | { type: "faq"; title: string; items: InfoFaqItem[] }
  | { type: "actions" };

export type InfoPageCopy = {
  title: string;
  description: string;
  path: string;
  lead: string;
  actions?: {
    primary: InfoAction;
    secondary: InfoAction;
  };
  blocks: InfoBlock[];
};

export type InfoCatalog = {
  breadcrumb: string;
  home: string;
  about: InfoPageCopy;
  dealers: InfoPageCopy;
  shipping: InfoPageCopy;
  help: InfoPageCopy;
};
