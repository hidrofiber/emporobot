"use client";

import { useRef, useState, type KeyboardEvent } from "react";

/** Next gallery frame for arrow keys. Home and End jump. */
export function nextGalleryIndex(current: number, key: string, total: number) {
  if (total <= 0) return null;
  if (key === "Home") return 0;
  if (key === "End") return total - 1;
  if (key === "ArrowRight" || key === "ArrowDown") return (current + 1) % total;
  if (key === "ArrowLeft" || key === "ArrowUp") return (current - 1 + total) % total;
  return null;
}

export function ListingGallery({
  main,
  thumbs,
  exampleLabel,
  groupLabel,
}: {
  main: string[];
  thumbs: string[];
  exampleLabel: string;
  groupLabel: string;
}) {
  const [index, setIndex] = useState(0);
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const total = thumbs.length;

  function choose(next: number) {
    setIndex(next);
    buttons.current[next]?.focus();
  }

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    const next = nextGalleryIndex(index, event.key, total);
    if (next == null) return;
    event.preventDefault();
    choose(next);
  }

  return (
    <div className="det-gal">
      <div className={`gal-main shape-card gal-view-${index + 1}`}>
        <span className="robot-art" dangerouslySetInnerHTML={{ __html: main[index] ?? "" }} />
        <span className="gal-count" aria-hidden="true">
          {index + 1} / {total}
        </span>
        <span className="ex-tag">{exampleLabel}</span>
      </div>
      <div className="gal-thumbs" role="group" aria-label={groupLabel} onKeyDown={onKey}>
        {thumbs.map((svg, item) => {
          const selected = item === index;
          return (
            <button
              key={item}
              ref={(node) => {
                buttons.current[item] = node;
              }}
              type="button"
              className={selected ? "is-on" : undefined}
              aria-pressed={selected}
              aria-label={`${item + 1} / ${total}`}
              onClick={() => setIndex(item)}
            >
              <span className="robot-art" dangerouslySetInnerHTML={{ __html: svg }} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
