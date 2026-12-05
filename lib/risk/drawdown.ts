/** Peak-to-trough fall. The result is negative or zero, as a fraction of the peak. */
export function maxDrawdown(values: number[]): {
  maxDrawdown: number;
  peakIndex: number;
  troughIndex: number;
  path: number[];
} {
  let peak = values[0] ?? 0;
  let peakIndex = 0;
  let max = 0;
  let worstPeak = 0;
  let troughIndex = 0;
  const path: number[] = [];
  values.forEach((value, index) => {
    if (value > peak) {
      peak = value;
      peakIndex = index;
    }
    const drawdown = peak > 0 ? value / peak - 1 : 0;
    path.push(drawdown);
    if (drawdown < max) {
      max = drawdown;
      worstPeak = peakIndex;
      troughIndex = index;
    }
  });
  return { maxDrawdown: max, peakIndex: worstPeak, troughIndex, path };
}

export function datedDrawdown(points: { date: string; value: number }[]): {
  maxDrawdown: number;
  peakDate: string;
  troughDate: string;
  path: { date: string; drawdown: number }[];
} {
  const stats = maxDrawdown(points.map((point) => point.value));
  return {
    maxDrawdown: stats.maxDrawdown,
    peakDate: points[stats.peakIndex]?.date ?? "",
    troughDate: points[stats.troughIndex]?.date ?? "",
    path: points.map((point, index) => ({ date: point.date, drawdown: stats.path[index] ?? 0 })),
  };
}
