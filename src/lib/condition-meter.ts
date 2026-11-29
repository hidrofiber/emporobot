/** More filled dots means a better self-reported grade. Rank 1 is New (5 dots). */
export function conditionMeterOn(rank: number, step: number) {
  return step <= 6 - rank;
}
