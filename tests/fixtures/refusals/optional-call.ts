function identity(x: number): number { return x; }
export function callMaybe(x: number): number { return identity?.(x); }
