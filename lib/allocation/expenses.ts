/**
 * Expense ratios, entry/exit fees, and FX-hedge facts for every instrument.
 * Ratios are decimals (0.006375 = 0.6375% of NAV per year).
 * A 0 on a share or a REIT is a real figure, not a blank: see the source line.
 *
 * Checked 5 December 2026. Rows that say "not re-read" were already in the
 * desk from an earlier issuer check and were not downloaded again on that date.
 */

export type HedgePolicy = "unhedged" | "full" | "dynamic" | "not_applicable";
export type EconomicCurrency = "THB" | "USD" | "global_basket";

export interface InstrumentFacts {
  expenseRatio: number;
  expenseSource: string;
  expenseUrl: string;
  /** Actual front-end load charged to the unitholder. Waived is 0. */
  frontEnd: number;
  /** Actual back-end load on redemption. */
  backEnd: number;
  /** Brokerage fee paid into the fund on subscription, where the factsheet separates it from the front-end load. */
  entryBrokerage: number;
  feeSource: string;
  hedge: HedgePolicy;
  /** Portion of foreign-currency exposure hedged into baht. Above 1 is capped at 1 in the exposure math. */
  hedgeRatio: number;
  hedgeSource: string;
  economic: EconomicCurrency;
  /** True when the investor holds a US-situs asset for US estate tax. A Thai feeder fund is not US-situs. */
  usSitus: boolean;
  usSitusNote: string;
}

const STOCK = "A listed share has no fund expense ratio. Commission is the broker's tariff, modeled on the account, not inside the share.";

export const INSTRUMENT_FACTS: Record<string, InstrumentFacts> = {
  tdex: {
    expenseRatio: 0.00509,
    expenseSource:
      "Total fund expenses 0.509% of NAV. ONEAM factsheet as of 30 Sep 2026, already recorded on this desk. Not re-downloaded on 5 Dec 2026.",
    expenseUrl: "https://www.one-asset.com/",
    frontEnd: 0,
    backEnd: 0,
    entryBrokerage: 0,
    feeSource: "SET ETF. The trading cost is the broker commission, not a fund load. Treated as 0 here.",
    hedge: "not_applicable",
    hedgeRatio: 0,
    hedgeSource: "Thai equity ETF. The assets are baht securities. No FX hedge is applicable.",
    economic: "THB",
    usSitus: false,
    usSitusNote: "Thai-listed ETF. Not a US-situs asset.",
  },
  "scbtp-thaiesg": {
    expenseRatio: 0.0063891647,
    expenseSource:
      "Total expense 0.63891647% of NAV, SCBAM summary prospectus for SCBTP(ThaiESG) as of 30 Sep 2026. The desk symbol is the accumulation class SCBTP(ThaiESGA). The e-channel class SCBTP(ThaiESGE) showed 0.13882652% on 31 Aug 2026 because the management fee was waived. Confirm the class.",
    expenseUrl: "https://www.scbam.com/medias/fund-doc/summary-prospectus/SCBTP(ThaiESG)_SUM_EN.pdf",
    frontEnd: 0,
    backEnd: 0,
    entryBrokerage: 0,
    feeSource:
      "Same prospectus: front-end, back-end, and switch fees were waived. Switching out to another company's ThaiESG was actually charged at 1% from 1 Aug 2025. This model uses the waived redemption, not that switch.",
    hedge: "not_applicable",
    hedgeRatio: 0,
    hedgeSource: "SCBAM prospectus: the fund invests without foreign investment risk. FX hedging is marked none.",
    economic: "THB",
    usSitus: false,
    usSitusNote: "Thai mutual fund units. Not a US-situs asset.",
  },
  ptt: {
    expenseRatio: 0,
    expenseSource: STOCK,
    expenseUrl: "https://www.set.or.th/",
    frontEnd: 0,
    backEnd: 0,
    entryBrokerage: 0,
    feeSource: "No fund load. Broker commission is on the account.",
    hedge: "not_applicable",
    hedgeRatio: 0,
    hedgeSource: "Thai listed share. Baht asset.",
    economic: "THB",
    usSitus: false,
    usSitusNote: "Thai share. Not a US-situs asset.",
  },
  aot: {
    expenseRatio: 0,
    expenseSource: STOCK,
    expenseUrl: "https://www.set.or.th/",
    frontEnd: 0,
    backEnd: 0,
    entryBrokerage: 0,
    feeSource: "No fund load. Broker commission is on the account.",
    hedge: "not_applicable",
    hedgeRatio: 0,
    hedgeSource: "Thai listed share. Baht asset.",
    economic: "THB",
    usSitus: false,
    usSitusNote: "Thai share. Not a US-situs asset.",
  },
  advanc: {
    expenseRatio: 0,
    expenseSource: STOCK,
    expenseUrl: "https://www.set.or.th/",
    frontEnd: 0,
    backEnd: 0,
    entryBrokerage: 0,
    feeSource: "No fund load. Broker commission is on the account.",
    hedge: "not_applicable",
    hedgeRatio: 0,
    hedgeSource: "Thai listed share. Baht asset.",
    economic: "THB",
    usSitus: false,
    usSitusNote: "Thai share. Not a US-situs asset.",
  },
  voo: {
    expenseRatio: 0.0003,
    expenseSource:
      "Vanguard expense ratio 0.03%, as already recorded on this desk from the issuer page. Not re-downloaded on 5 Dec 2026.",
    expenseUrl: "https://investor.vanguard.com/investment-products/etfs/profile/voo",
    frontEnd: 0,
    backEnd: 0,
    entryBrokerage: 0,
    feeSource: "US ETF. No fund load. Commission is the offshore broker's tariff.",
    hedge: "unhedged",
    hedgeRatio: 0,
    hedgeSource: "US-listed, US equities, quoted in dollars. Nothing hedges the baht.",
    economic: "USD",
    usSitus: true,
    usSitusNote: "Shares of a US-domiciled ETF are US-situs property for a nonresident decedent.",
  },
  vxus: {
    expenseRatio: 0.0005,
    expenseSource:
      "Vanguard expense ratio 0.05%, as already recorded on this desk. Not re-downloaded on 5 Dec 2026. It holds developed and emerging markets outside the US.",
    expenseUrl: "https://investor.vanguard.com/investment-products/etfs/profile/vxus",
    frontEnd: 0,
    backEnd: 0,
    entryBrokerage: 0,
    feeSource: "US ETF. No fund load.",
    hedge: "unhedged",
    hedgeRatio: 0,
    hedgeSource:
      "Unhedged. The share is a US dollar listing, and the underlying companies are mostly outside the United States, so the baht result moves with those currencies and with USD/THB.",
    economic: "global_basket",
    usSitus: true,
    usSitusNote:
      "The underlying stocks are not American. The ETF share itself is a US corporation's stock, so it is still US-situs.",
  },
  "k-us500x": {
    expenseRatio: 0.006375,
    expenseSource:
      "Total fee 0.6375% of NAV (management fee actually charged 0.5350%). KAsset factsheet for K-US500X-A(A) as of 30 Oct 2026. Feeder into iShares Core S&P 500 ETF.",
    expenseUrl: "https://www.kasikornasset.com/FundDocument/Fund_Fact_Sheet/K-US500X-A(A)_ENG.pdf",
    frontEnd: 0,
    backEnd: 0.0015,
    entryBrokerage: 0.001,
    feeSource:
      "Same factsheet: front-end fee maximum 3.00%, actually waived. Back-end fee maximum 3.00%, actually 0.15%. Brokerage fee-in maximum 0.75%, actually 0.10%. Brokerage fee-out waived.",
    hedge: "dynamic",
    hedgeRatio: 0.8196,
    hedgeSource:
      "Factsheet as of 30 Oct 2026: FX hedging is at the manager's discretion (dynamic). The printed hedge ratio that day was 81.96%. The benchmark is 90% hedged and 10% unhedged. The exposure split uses 81.96%.",
    economic: "USD",
    usSitus: false,
    usSitusNote:
      "You hold units of a Thai fund. The fund holds the US ETF. Those units are not US-situs property of the unitholder. The fund's own estate is a different question and is not modeled.",
  },
  vwo: {
    expenseRatio: 0.0007,
    expenseSource:
      "Vanguard expense ratio 0.07%, as already recorded on this desk. Not re-downloaded on 5 Dec 2026.",
    expenseUrl: "https://investor.vanguard.com/investment-products/etfs/profile/vwo",
    frontEnd: 0,
    backEnd: 0,
    entryBrokerage: 0,
    feeSource: "US ETF. No fund load.",
    hedge: "unhedged",
    hedgeRatio: 0,
    hedgeSource: "Unhedged emerging-markets ETF listed in dollars. Underlying currencies are not the baht.",
    economic: "global_basket",
    usSitus: true,
    usSitusNote: "US-domiciled ETF share. US-situs even though the stocks inside are not American.",
  },
  "k-fixed": {
    expenseRatio: 0.004906,
    expenseSource:
      "Total fee 0.4906% of NAV (management fee actually charged 0.4280%). KAsset factsheet for K-FIXED-A as of 30 Oct 2026. Matches the 0.491% already on this desk.",
    expenseUrl: "https://www.kasikornasset.com/FundDocument/Fund_Fact_Sheet/K-FIXED-A_ENG.pdf",
    frontEnd: 0,
    backEnd: 0,
    entryBrokerage: 0,
    feeSource:
      "Same factsheet: front-end maximum 1.00%, actually waived. Back-end maximum 0.50%, actually waived. The model uses the waived actual, not the maximum.",
    hedge: "not_applicable",
    hedgeRatio: 0,
    hedgeSource: "Thai government and investment-grade bonds. No foreign-currency hedge is required.",
    economic: "THB",
    usSitus: false,
    usSitusNote: "Thai mutual fund. Not a US-situs asset. This share class is not itself an RMF.",
  },
  bnd: {
    expenseRatio: 0.0003,
    expenseSource:
      "Vanguard expense ratio 0.03%, as already recorded on this desk. Not re-downloaded on 5 Dec 2026.",
    expenseUrl: "https://investor.vanguard.com/investment-products/etfs/profile/bnd",
    frontEnd: 0,
    backEnd: 0,
    entryBrokerage: 0,
    feeSource: "US ETF. No fund load.",
    hedge: "unhedged",
    hedgeRatio: 0,
    hedgeSource: "US investment-grade bonds, unhedged. The baht value moves with USD/THB.",
    economic: "USD",
    usSitus: true,
    usSitusNote:
      "The ETF is a US stock. US Treasury bonds held directly can be excluded from a nonresident's US estate; shares of a fund that holds them are not that exclusion.",
  },
  "k-gold": {
    expenseRatio: 0.009984,
    expenseSource:
      "Total fee 0.9984% of NAV (management fee actually charged 0.8560%). KAsset factsheet for K-GOLD-A(A) as of 30 Oct 2026. Feeder into SPDR Gold MiniShares.",
    expenseUrl: "https://www.kasikornasset.com/FundDocument/Fund_Fact_Sheet/K-GOLD-A(A)_ENG.pdf",
    frontEnd: 0,
    backEnd: 0,
    entryBrokerage: 0,
    feeSource: "Same factsheet: front-end fee none, back-end fee none.",
    hedge: "full",
    hedgeRatio: 1,
    hedgeSource:
      "Factsheet: the fund may fully hedge, policy is fully hedged, and the printed hedge ratio on 30 Oct 2026 was 101.23%. Exposure math caps that at 100% so the buckets add up. The gold price is not hedged. Only the exchange rate is.",
    economic: "THB",
    usSitus: false,
    usSitusNote: "Thai fund units. The master fund is not held in your name. Not counted as US-situs.",
  },
  iau: {
    expenseRatio: 0.0025,
    expenseSource:
      "iShares expense ratio 0.25%, as already recorded on this desk. Not re-downloaded on 5 Dec 2026.",
    expenseUrl: "https://www.ishares.com/us/products/239561/ishares-gold-trust-fund",
    frontEnd: 0,
    backEnd: 0,
    entryBrokerage: 0,
    feeSource: "US-listed trust. No mutual-fund load.",
    hedge: "unhedged",
    hedgeRatio: 0,
    hedgeSource: "Unhedged gold quoted in dollars. Baht value moves with gold and with USD/THB.",
    economic: "USD",
    usSitus: true,
    usSitusNote: "US-listed trust share. Counted as US-situs.",
  },
  cpnreit: {
    expenseRatio: 0.005287,
    expenseSource:
      "Manager fee 196.07 million, trustee fee 24.34 million and registrar fee 4.14 million baht in 2025, together 224.55 million. Average of net assets at 31 Dec 2024 (42,692.98 million) and 31 Dec 2025 (42,254.06 million) is 42,473.52 million. 224.55 / 42,473.52 = 0.529%. CPNREIT annual report 2025. This is the trust-level fee, not a mutual-fund TER. Property operating costs are already inside the distribution and are not added again.",
    expenseUrl: "https://hub.optiwise.io/storage/200/annual-reports/2025/cpnreit-ar2025-en.pdf",
    frontEnd: 0,
    backEnd: 0,
    entryBrokerage: 0,
    feeSource: "Listed trust. You pay broker commission, not a front-end load.",
    hedge: "not_applicable",
    hedgeRatio: 0,
    hedgeSource: "Thai property trust. Baht rents. No FX hedge.",
    economic: "THB",
    usSitus: false,
    usSitusNote: "Thai trust units. Not US-situs.",
  },
  whart: {
    expenseRatio: 0.003262,
    expenseSource:
      "Management fee 82,247,877, trustee fee 31,220,310 and registrar fee 6,458,087 baht in 2025, together 119,926,274. Average of net assets at 31 Dec 2024 (36,925,974,586) and 31 Dec 2025 (36,592,826,630) is 36,759,400,608. Ratio 0.326%. WHART financial statements for the year ended 31 Dec 2025. Interest and property costs are already inside the distribution and are not added again. The trust deed caps the manager fee and the trustee fee at 0.75% of net assets each.",
    expenseUrl: "https://whart.listedcompany.com/misc/fs/24022026-whart-fs-fy2025-en.pdf",
    frontEnd: 0,
    backEnd: 0,
    entryBrokerage: 0,
    feeSource: "Listed trust. You pay broker commission, not a front-end load.",
    hedge: "not_applicable",
    hedgeRatio: 0,
    hedgeSource: "Thai industrial and logistics trust. Baht rents. No FX hedge.",
    economic: "THB",
    usSitus: false,
    usSitusNote: "Thai trust units. Not US-situs.",
  },
  vnq: {
    expenseRatio: 0.0013,
    expenseSource:
      "Vanguard expense ratio 0.13%, as already recorded on this desk. Not re-downloaded on 5 Dec 2026.",
    expenseUrl: "https://investor.vanguard.com/investment-products/etfs/profile/vnq",
    frontEnd: 0,
    backEnd: 0,
    entryBrokerage: 0,
    feeSource: "US ETF. No fund load.",
    hedge: "unhedged",
    hedgeRatio: 0,
    hedgeSource: "US listed property, unhedged.",
    economic: "USD",
    usSitus: true,
    usSitusNote: "US-domiciled ETF. US-situs.",
  },
  "k-cash": {
    expenseRatio: 0.002652,
    expenseSource:
      "Total fee 0.2652% of NAV (management fee actually charged 0.2140%). KAsset factsheet for K-CASH-A as of 30 Oct 2026. Thai treasury bills, government bonds and Bank of Thailand paper.",
    expenseUrl: "https://www.kasikornasset.com/FundDocument/Fund_Fact_Sheet/K-CASH-A_ENG.pdf",
    frontEnd: 0,
    backEnd: 0,
    entryBrokerage: 0,
    feeSource: "Same factsheet: front-end fee none, back-end fee none.",
    hedge: "not_applicable",
    hedgeRatio: 0,
    hedgeSource: "Baht money-market fund. The factsheet states it is without foreign risk.",
    economic: "THB",
    usSitus: false,
    usSitusNote: "Thai money-market fund. Not US-situs.",
  },
  sgov: {
    expenseRatio: 0.0009,
    expenseSource:
      "iShares expense ratio about 0.09%, as already recorded on this desk. Not re-downloaded on 5 Dec 2026.",
    expenseUrl: "https://www.ishares.com/us/products/314116/ishares-0-3-month-treasury-bond-etf",
    frontEnd: 0,
    backEnd: 0,
    entryBrokerage: 0,
    feeSource: "US ETF. No fund load.",
    hedge: "unhedged",
    hedgeRatio: 0,
    hedgeSource: "US T-bills inside a dollar ETF. Unhedged, so this is dollar cash, not baht cash.",
    economic: "USD",
    usSitus: true,
    usSitusNote:
      "Counted as US-situs because it is a share of a US ETF. US Treasury bills you hold directly are generally excluded from a nonresident's gross estate. The ETF is not that holding.",
  },
};

export function factsFor(id: string): InstrumentFacts | undefined {
  return INSTRUMENT_FACTS[id];
}
