/**
 * Forward drag over the plan's timeline.
 *
 * Each year the starting value compounds, then that year's contributions are
 * added at year end. The gross path uses the planning return. The net path
 * uses the planning return minus the expense ratio and minus commission on an
 * assumed turnover. New contributions are reduced by the front-end load, the
 * fund's entry brokerage, commission, and an FX spread on the unhedged dollar
 * share. The back-end load is taken off the final value.
 *
 * Historical commissions are reported separately. They are not charged again.
 */
export interface CostDrag {
  grossTerminal: number;
  netTerminal: number;
  drag: number;
  annualExpenseDrag: number;
  netAnnualReturn: number;
}

export function projectCostDrag(input: {
  startingValue: number;
  years: number;
  monthlyContribution: number;
  grossAnnualReturn: number;
  expenseRatio: number;
  /** Commission including VAT, as a fraction of value traded. */
  commissionRate: number;
  /** Fraction of the book traded one way each year. 0 is buy and hold. */
  annualTurnover: number;
  /** Spread applied to the dollar share of new contributions. */
  fxSpreadRate: number;
  usdWeight: number;
  frontEnd: number;
  backEnd: number;
}): CostDrag {
  const years = Math.max(0, Math.round(input.years));
  const payment = input.monthlyContribution * 12;
  const entry =
    input.frontEnd + input.commissionRate + input.fxSpreadRate * clamp01(input.usdWeight);
  const netRate = input.grossAnnualReturn - input.expenseRatio - input.annualTurnover * input.commissionRate;
  let gross = input.startingValue;
  let net = input.startingValue;
  for (let year = 0; year < years; year += 1) {
    gross = gross * (1 + input.grossAnnualReturn) + payment;
    net = net * (1 + netRate) + payment * (1 - entry);
  }
  net *= 1 - input.backEnd;
  return {
    grossTerminal: gross,
    netTerminal: net,
    drag: gross - net,
    annualExpenseDrag: input.startingValue * input.expenseRatio,
    netAnnualReturn: netRate,
  };
}

function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}
