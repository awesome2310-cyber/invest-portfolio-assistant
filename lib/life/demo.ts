import type { LifePlan } from "@/lib/life/types";

export const DEMO_LIFE: LifePlan = {
  goals: [
    {
      id: "retire",
      name: "Retirement",
      kind: "retirement",
      target: 8_000_000,
      timelineYears: 18,
      riskScore: 55,
      monthlyContribution: 12_000,
      alreadySaved: 1_500_000,
    },
    {
      id: "house",
      name: "House fund",
      kind: "house",
      target: 2_000_000,
      timelineYears: 6,
      riskScore: 35,
      monthlyContribution: 15_000,
      alreadySaved: 420_000,
    },
    {
      id: "school",
      name: "Education",
      kind: "education",
      target: 1_200_000,
      timelineYears: 9,
      riskScore: 45,
      monthlyContribution: 6_000,
      alreadySaved: 180_000,
    },
  ],
  debts: [
    { id: "card", name: "Credit card", balance: 42_000, annualRate: 0.16, monthlyPayment: 4_000 },
    { id: "car", name: "Car loan", balance: 210_000, annualRate: 0.049, monthlyPayment: 7_500 },
  ],
  household: {
    monthlyEssentials: 48_000,
    emergencyMonths: 6,
    extraCash: 80_000,
    salary: 90_000,
    pvdBalance: 640_000,
    pvdEmployeeRate: 0.05,
    pvdEmployerRate: 0.05,
    pvdReturn: 0.05,
    ssoMonths: 132,
    ssoAverageWage: 90_000,
    retirementSpending: 55_000,
  },
};
