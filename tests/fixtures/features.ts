export const magnitude = (x: number): number => x < 0 ? -x : x;
export const greet = (name: string = "world"): string => name;
export function identity<T>(item: T): T { return item; }
export function loopSum(n: number): number {
  let i: number = 0;
  let total: number = 0;
  while (i < n) {
    total = total + i;
    i++;
  }
  if (total > 5) return total;
  else return 5;
}
export function total(xs: number[]): number {
  let out: number = 0;
  for (const x of xs) { out += x; }
  return out;
}
export function doubled(xs: number[]): number[] { return xs.map(x => x * 2); }
export function count(xs: number[]): number { return xs.length; }
export function positive(x: number): number { return +x; }
export function adjustedSum(xs: number[]): number {
  let total: number = 0;
  for (let x of xs) { x += 1; total += x; }
  return total;
}
export function scale(x: number): number {
  let result = x;
  result *= 3;
  result /= 2;
  return result;
}
export function isTruthy(x: number): boolean { return x ? true : false; }
export function nanNumber(x: number): boolean { return Number.isNaN(x); }
export function finiteNumber(x: number): boolean { return Number.isFinite(x); }
export function absolute(x: number): number { return Math.abs(x); }
export function sumReduced(xs: number[]): number { return xs.reduce((a, x) => a + x, 0); }
export function aboveOne(xs: number[]): number[] { return xs.filter(x => x > 1); }
export function truthyValues(xs: number[]): number[] { return xs.filter(x => x); }
export function anyTruthy(xs: number[]): boolean { return xs.some(x => x); }
export function allPositive(xs: number[]): boolean { return xs.every(x => x > 0); }
export function reciprocalMin(x: number, y: number): number { return 1 / Math.min(x, y); }
export function reciprocalMax(x: number, y: number): number { return 1 / Math.max(x, y); }
