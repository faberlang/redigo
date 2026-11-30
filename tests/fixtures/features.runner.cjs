// Execute the original TypeScript cases as the independent behavior oracle.
const f = require('./features.ts');
const show = value => {
  if (Array.isArray(value)) return `[${value.map(show).join(', ')}]`;
  if (typeof value === 'number') {
    if (value === Infinity) return 'inf';
    if (value === -Infinity) return '-inf';
    return Number.isInteger(value) ? `${value}.0` : String(value);
  }
  return String(value);
};
const xs = [1, 2, 3];
for (const value of [
  f.magnitude(-3.5), f.greet(), f.greet('hello'), f.identity(2.25),
  f.loopSum(5), f.loopSum(1), f.total(xs), f.doubled(xs),
  f.count(xs), f.count([]), f.positive(-2.5), f.adjustedSum(xs), f.total(xs), f.scale(3),
  f.isTruthy(0), f.isTruthy(-0), f.isTruthy(NaN), f.isTruthy(Infinity), f.isTruthy(-2),
  f.nanNumber(NaN), f.nanNumber(2), f.finiteNumber(NaN), f.finiteNumber(Infinity), f.finiteNumber(-2), f.absolute(-7), f.sumReduced(xs), f.sumReduced([]), f.aboveOne(xs), f.truthyValues([0, 2, -3]), f.truthyValues([]),
  f.anyTruthy([]), f.anyTruthy([0, -1]), f.allPositive([]), f.allPositive([1, 2]), f.allPositive([1, -2]),
  f.reciprocalMin(0, -0), f.reciprocalMin(-0, 0),
  f.reciprocalMax(0, -0), f.reciprocalMax(-0, 0), f.reciprocalMin(NaN, 1),
]) console.log(show(value));
