export function categoryPressed(current: string, id: string) {
  return current === id;
}

export function cardImageLabel(title: string, example: string, highlight?: string | null) {
  const parts = [title, example];
  if (highlight) parts.push(highlight);
  return parts.join(", ");
}
