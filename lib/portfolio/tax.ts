/**
 * Thai and US tax sketches for a Bangkok investor.
 * Educational worksheet. Not a filing position and not licensed advice.
 *
 * Rules checked 5 December 2026. Sources are named on TAX_SOURCES.
 * A 2025 proposal to exempt foreign income remitted in the year it arose,
 * or the following year, had not been gazetted in the sources reviewed
 * through October 2026. This desk still applies Por. 161/2566 and Por. 162/2566.
 */

export const TAX_CHECKED = "2026-12-05";

export const TAX_SOURCES = {
  remittance:
    "Revenue Department instruction Por. 161/2566 (15 Sep 2023) as amended by Por. 162/2566 (20 Nov 2023), https://www.rd.go.th/fileadmin/user_upload/kormor/newlaw/dn161A.pdf. Revenue Department English note on foreign-sourced income, https://www.rd.go.th/fileadmin/user_upload/lorkhor/newspr/2024/FOREIGNERS_PAY_TAX2024.pdf. The department's foreign-tax-credit manual (November 2025) describes the same remittance rule.",
  remittanceDraft:
    "In May 2025 the Revenue Department described a draft that would exempt foreign income brought in during the year it arose or the following year. Secondary checks through October 2026, including the department's published list of new laws, did not show a Royal Gazette item. Do not rely on the draft.",
  dividendsThai:
    "Dividends from a Thai company are withheld at 10%. An individual can treat that as a final tax, or include the dividend and claim the credit. PwC Thai Tax 2025/26 booklet, laws as of 31 Dec 2025. REIT distributions to an individual are also withheld at 10%.",
  dividendsUs:
    "IRC default withholding on US-source dividends paid to a nonresident is 30% (IRS Publication 515, 2026). The US-Thailand income tax treaty, Article 10, reduces portfolio dividends to 15% when the broker has a valid Form W-8BEN. There is no US-Thailand estate tax treaty.",
  wrappers:
    "ThaiESG purchases from 1 Jan 2024 through 31 Dec 2026: up to 30% of assessable income, capped at 300,000 baht, held at least 5 years from each purchase. Revenue Department guide to the 2024 return and the 30 Jul 2024 department announcement. RMF: 30% of assessable income inside the shared 500,000 baht retirement bucket, held at least 5 years from the first purchase and until age 55, with no pause longer than one year. SSF: deductible only for units bought from 1 Jan 2020 through 31 Dec 2024, capped at 30% and 200,000 baht, and those units still need a 10-year hold.",
  brackets:
    "Personal income tax brackets in the PwC Thai Tax 2025/26 booklet, laws as of 31 Dec 2025: 0–150,000 exempt, then 5%, 10%, 15%, 20%, 25%, 30%, and 35% above 5,000,000. Personal allowance 60,000 baht. No 2026 change was found on 5 Dec 2026. The sketch ignores every other allowance and the expense deduction.",
  estate:
    "IRS, 'Estate tax for nonresidents not citizens of the United States', and Instructions for Form 706-NA (revised September 2025): a Form 706-NA is required when US-situated assets, together with certain adjusted taxable gifts, exceed 60,000 US dollars. The threshold is not indexed. Thailand has no US estate-tax treaty.",
} as const;

export const PIT_BRACKETS: { upTo: number; rate: number }[] = [
  { upTo: 150_000, rate: 0 },
  { upTo: 300_000, rate: 0.05 },
  { upTo: 500_000, rate: 0.1 },
  { upTo: 750_000, rate: 0.15 },
  { upTo: 1_000_000, rate: 0.2 },
  { upTo: 2_000_000, rate: 0.25 },
  { upTo: 5_000_000, rate: 0.3 },
  { upTo: Number.POSITIVE_INFINITY, rate: 0.35 },
];

export const PERSONAL_ALLOWANCE_THB = 60_000;
export const THAIESG_CAP_THB = 300_000;
export const THAIESG_INCOME_FRACTION = 0.3;
export const RMF_CAP_THB = 500_000;
export const SSF_CAP_THB = 200_000;
export const US_ESTATE_THRESHOLD_USD = 60_000;
export const THAI_DIVIDEND_WHT = 0.1;
export const US_DIVIDEND_WHT_TREATY = 0.15;
export const US_DIVIDEND_WHT_STATUTORY = 0.3;

export type RemittanceResult = {
  taxable: boolean;
  reason: string;
};

export function foreignRemittance(input: {
  daysInThailand: number;
  incomeDate: string;
  remitted: boolean;
}): RemittanceResult {
  if (!input.remitted) {
    return {
      taxable: false,
      reason: "Income that stays offshore is not in the Thai tax base under the remittance rule. Bringing it in later can change that.",
    };
  }
  if (input.incomeDate < "2024-01-01") {
    return {
      taxable: false,
      reason: "Por. 162/2566 leaves out assessable income that arose before 1 January 2024, even when it is brought in later. You have to be able to show that this is what the money is.",
    };
  }
  if (input.daysInThailand < 180) {
    return {
      taxable: false,
      reason: "The remittance rule applies to a tax resident: someone in Thailand for 180 days or more in the year the income arose. Fewer than 180 days leaves this foreign income outside the rule.",
    };
  }
  return {
    taxable: true,
    reason: "A resident who earned this abroad on or after 1 January 2024 and brings it into Thailand is taxed in the year it arrives, including when that year is later. Por. 161/2566. Foreign tax already paid may be creditable under a treaty. The 2025 draft exemption for income remitted within two tax years is not applied here.",
  };
}

export function pitOn(taxableIncome: number): number {
  if (!(taxableIncome > 0)) return 0;
  let tax = 0;
  let floor = 0;
  for (const bracket of PIT_BRACKETS) {
    const slice = Math.min(taxableIncome, bracket.upTo) - floor;
    if (slice > 0) tax += slice * bracket.rate;
    floor = bracket.upTo;
    if (taxableIncome <= bracket.upTo) break;
  }
  return tax;
}

/** A sketch: personal allowance only, then the published brackets. Not a return. */
export function remittedTaxSketch(input: { otherAssessable: number; remitted: number }): number {
  const net = input.otherAssessable + input.remitted - PERSONAL_ALLOWANCE_THB;
  return pitOn(net);
}

export function dividendWithholding(input: {
  gross: number;
  source: "thai" | "us";
  w8ben: boolean;
}): { rate: number; withheld: number; net: number } {
  const rate =
    input.source === "thai" ? THAI_DIVIDEND_WHT : input.w8ben ? US_DIVIDEND_WHT_TREATY : US_DIVIDEND_WHT_STATUTORY;
  const withheld = input.gross * rate;
  return { rate, withheld, net: input.gross - withheld };
}

export function thaiesgDeduction(input: { assessableIncome: number; purchase: number; purchaseDate: string }): {
  deductible: number;
  cap: number;
  holdYears: number;
  note: string;
} {
  if (input.purchaseDate < "2024-01-01" || input.purchaseDate > "2026-12-31") {
    return {
      deductible: 0,
      cap: 0,
      holdYears: 8,
      note: "The 300,000 baht, five-year terms apply to ThaiESG units bought from 1 January 2024 through 31 December 2026. Outside that window this desk does not invent a deduction. Terms after 2026 were described as moving back toward 100,000 baht and an eight-year hold. Confirm the notice before you subscribe.",
    };
  }
  const cap = Math.min(THAIESG_CAP_THB, THAIESG_INCOME_FRACTION * Math.max(0, input.assessableIncome));
  return {
    deductible: Math.min(Math.max(0, input.purchase), cap),
    cap,
    holdYears: 5,
    note: "Deductible up to 30% of assessable income and 300,000 baht. The cap is separate from the retirement bucket. Hold each purchase at least five years. Gains on a qualifying redemption are exempt. This is not a filing position.",
  };
}

export function rmfDeduction(input: {
  assessableIncome: number;
  purchase: number;
  otherRetirement: number;
}): { deductible: number; room: number; note: string } {
  const incomeCap = THAIESG_INCOME_FRACTION * Math.max(0, input.assessableIncome);
  const room = Math.max(0, RMF_CAP_THB - Math.max(0, input.otherRetirement));
  const cap = Math.min(incomeCap, room);
  return {
    deductible: Math.min(Math.max(0, input.purchase), cap),
    room: cap,
    note: "RMF shares a 500,000 baht bucket with the provident fund, GPF, private-school teacher fund, NSF, and pension-insurance premiums. It is also capped at 30% of assessable income. You generally hold until age 55 and at least five years from the first purchase, and you are not supposed to skip more than one year. This desk does not know your age.",
  };
}

export function ssfStatus(purchaseDate: string): { deductibleNow: boolean; holdYears: number; note: string } {
  if (purchaseDate >= "2020-01-01" && purchaseDate <= "2024-12-31") {
    return {
      deductibleNow: false,
      holdYears: 10,
      note: "SSF units bought from 1 January 2020 through 31 December 2024 could be deducted in that year, up to 30% of income and 200,000 baht. The deduction is not available again. Those units still need a ten-year hold from each purchase. A new purchase is not deductible.",
    };
  }
  return {
    deductibleNow: false,
    holdYears: 10,
    note: "New SSF purchases are not deductible. The exemption stopped at units bought through 31 December 2024.",
  };
}

export function estateExposure(usSitusUsd: number): {
  exceeds: boolean;
  threshold: number;
  excess: number;
  warning: string;
} {
  const excess = usSitusUsd - US_ESTATE_THRESHOLD_USD;
  const exceeds = excess > 0;
  return {
    exceeds,
    threshold: US_ESTATE_THRESHOLD_USD,
    excess: Math.max(0, excess),
    warning: exceeds
      ? `US-situs assets are above ${US_ESTATE_THRESHOLD_USD.toLocaleString("en-US")} US dollars. A nonresident who is not a US citizen can owe US estate tax on US-situated property above that threshold, and Thailand has no estate-tax treaty to raise it. US-listed shares and ETFs count, including ETFs that hold non-US stocks or Treasury bills. Thai fund units that feed a US ETF are not counted here. This is a warning, not a computation of Form 706-NA.`
      : `US-situs assets are at or under ${US_ESTATE_THRESHOLD_USD.toLocaleString("en-US")} US dollars, the Form 706-NA filing threshold for a nonresident who is not a US citizen. The threshold is not indexed, and Thailand has no estate-tax treaty. Crossing it is what this warning is for.`,
  };
}
