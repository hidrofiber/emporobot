"use client";

import { Heart } from "lucide-react";
import { useState } from "react";

export function SaveButton({
  initiallySaved = false,
  label,
  savedLabel,
  text = false,
}: {
  initiallySaved?: boolean;
  label: string;
  savedLabel: string;
  text?: boolean;
}) {
  const [saved, setSaved] = useState(initiallySaved);
  const name = saved ? savedLabel : label;

  return (
    <button
      type="button"
      className={text ? "btn btn-ghost shape-ctrl save-text" : saved ? "save shape-ctrl is-saved" : "save shape-ctrl"}
      aria-pressed={saved}
      aria-label={text ? undefined : name}
      onClick={() => setSaved((value) => !value)}
    >
      <Heart aria-hidden="true" fill={saved ? "currentColor" : "none"} />
      {text ? <span>{name}</span> : null}
    </button>
  );
}
