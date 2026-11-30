import { double as twice } from './helper';
import * as helpers from './helper';
import { value } from './nested/value.js';
export function calculate(x: number): number { return twice(x) + helpers.double(x) + value(x); }
