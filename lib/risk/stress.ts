import { ASSET_CLASSES } from "@/lib/allocation/types";
import type { AssetClass, Weights } from "@/lib/allocation/types";
import stressWindows from "@/lib/risk/stress-windows.json";
import { datedDrawdown } from "@/lib/risk/drawdown";

export type StressId = "gfc" | "covid";

export const STRESS_NOTES: Record<StressId, { title: string; window: string; proxies: Record<AssetClass, string> }> = {
  gfc: {
    title: "2008 crisis",
    window: "Nov 2007 – Dec 2009",
    proxies: {
      thai_equity: "THD (iShares MSCI Thailand) once it is listed. Earlier months use EEM, because THD listed in 2008. Not SET TRI.",
      global_equity: "SPY, a US large-cap proxy. ACWI did not cover late 2007.",
      em_equity: "EEM (iShares MSCI Emerging Markets).",
      bonds: "AGG, a US bond proxy, not Thai bonds.",
      gold: "GLD.",
      reit: "VNQ, a US property proxy, not Thai REITs.",
      cash: "BIL, dollar T-bills, not baht cash.",
    },
  },
  covid: {
    title: "2020 crash",
    window: "Feb 2020 – Dec 2020",
    proxies: {
      thai_equity: "THD (iShares MSCI Thailand). A Thailand proxy, not SET TRI.",
      global_equity: "ACWI ETF adjusted close. An ETF proxy, not the MSCI index.",
      em_equity: "EEM (iShares MSCI Emerging Markets).",
      bonds: "AGG, a US bond proxy, not Thai bonds.",
      gold: "GLD.",
      reit: "VNQ, a US property proxy, not Thai REITs.",
      cash: "BIL, dollar T-bills, not baht cash.",
    },
  },
};

interface Episode {
  months: string[];
  returns: Record<string, number[]>;
}

export function replayStress(weights: Weights, episodeId: StressId, start = 1): {
  maxDrawdown: number;
  peakDate: string;
  troughDate: string;
  endMultiple: number;
  path: { date: string; value: number; drawdown: number }[];
} {
  const episode = (stressWindows.episodes as Record<string, Episode>)[episodeId];
  let value = start;
  const points = [{ date: episode.months[0], value }];
  episode.months.forEach((month, index) => {
    let monthReturn = 0;
    for (const asset of ASSET_CLASSES) {
      monthReturn += (weights[asset] ?? 0) * (episode.returns[asset]?.[index] ?? 0);
    }
    value *= 1 + monthReturn;
    points.push({ date: month, value });
  });
  const drawdown = datedDrawdown(points);
  return {
    maxDrawdown: drawdown.maxDrawdown,
    peakDate: drawdown.peakDate,
    troughDate: drawdown.troughDate,
    endMultiple: start > 0 ? value / start : 0,
    path: points.map((point, index) => ({ ...point, drawdown: drawdown.path[index]?.drawdown ?? 0 })),
  };
}
