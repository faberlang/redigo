export function filtered(xs: number[]): number[] {
  return xs.filter((x): x is number => x > 0);
}
