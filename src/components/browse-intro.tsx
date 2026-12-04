import { Link } from "@/i18n/navigation";

/** Breadcrumbs, heading and lead rendered by the server, outside any Suspense boundary. */
export function BrowseIntro({
  home,
  title,
  lead,
}: {
  home: string;
  title: string;
  lead: string;
}) {
  return (
    <>
      <div className="crumbs">
        <Link href="/">{home}</Link>
        <span aria-hidden="true">›</span>
        <b>{title}</b>
      </div>
      <div className="sec-head">
        <div>
          <h1 className="sec-title">{title}</h1>
          <p className="sec-sub">{lead}</p>
        </div>
      </div>
    </>
  );
}
