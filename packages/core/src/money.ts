// Money is an integer number of VND (NFR13.1). No floats anywhere in totals.

export function assertMoney(value: number): number {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError(`Invalid money amount: ${value}`);
  return value;
}

export function lineTotal(unitPrice: number, quantity: number): number {
  assertMoney(unitPrice);
  if (!Number.isSafeInteger(quantity) || quantity < 0) throw new RangeError(`Invalid quantity: ${quantity}`);
  return assertMoney(unitPrice * quantity);
}

export function sumMoney(values: Iterable<number>): number {
  let total = 0;
  for (const v of values) total += assertMoney(v);
  return assertMoney(total);
}
