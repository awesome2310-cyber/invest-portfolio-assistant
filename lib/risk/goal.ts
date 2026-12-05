/** Future value using the same order as the Monte Carlo: grow for the month, then add the contribution. */
export function goalValue(amount: number, monthly: number, annualRate: number, years: number): number {
  const months = Math.max(1, Math.round(years) * 12);
  const rate = annualRate / 12;
  let value = amount;
  const payment = Math.max(0, monthly);
  for (let month = 0; month < months; month += 1) value = value * (1 + rate) + payment;
  return value;
}
