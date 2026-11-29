import { getBasePath } from "@/lib/site";

export function Logo({ priority = false }: { priority?: boolean }) {
  const base = getBasePath();
  return (
    <>
      {/* next/image leaves public SVGs off the basePath when images are unoptimized. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="brand-lockup brand-lockup--dark"
        src={`${base}/brand/lockup-dunkel.svg`}
        alt=""
        width={253}
        height={32}
        fetchPriority={priority ? "high" : undefined}
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="brand-lockup brand-lockup--light"
        src={`${base}/brand/lockup-hell.svg`}
        alt=""
        width={253}
        height={32}
      />
    </>
  );
}
