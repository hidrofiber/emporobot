export function categoryPressed(current: string, id: string) {
  return current === id;
}

export function cardImageLabel(title: string, example: string) {
  return `${title}, ${example}`;
}
