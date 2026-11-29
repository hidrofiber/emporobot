"use client";

import { Heart } from "lucide-react";
import { useState } from "react";

export function SaveButton({
  initiallySaved = false,
  label,
  savedLabel,
}: {
  initiallySaved?: boolean;
  label: string;
  savedLabel: string;
}) {
  const [saved, setSaved] = useState(initiallySaved);

  return (
    <button
      type="button"
      className={saved ? "save shape-ctrl is-saved" : "save shape-ctrl"}
      aria-pressed={saved}
      aria-label={saved ? savedLabel : label}
      onClick={() => setSaved((value) => !value)}
    >
      <Heart aria-hidden="true" fill={saved ? "currentColor" : "none"} />
    </button>
  );
}
