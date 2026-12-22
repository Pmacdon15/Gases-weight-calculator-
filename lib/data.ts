// The gases, cylinder sizes and starting trucks.
// Keep these in step with widget/widget.js (GASES, GROUP, ITEMS, TRUCKS): see AGENTS.md.

export type Gas = { id: string; name: string; short: string; key: string; colors: string[] };
export type Item = { id: string; name: string; kg: number; gases: string[] };
export type Truck = { id: string; name: string; cap: number; gvwr?: number; tare?: number };

export const LBS = 2.20462262;

export const GASES: Gas[] = [
  { id: "beer", name: "Beer gas", short: "Beer", key: "B", colors: ["#1E5BD8"] },
  { id: "pop", name: "Pop gas", short: "Pop", key: "P", colors: ["#1E5BD8", "#9AA3AE"] },
  { id: "n2", name: "Nitrogen", short: "N₂", key: "N", colors: ["#1E5BD8", "#111111"] },
  { id: "bo2", name: "Beverage oxygen", short: "Bev O₂", key: "O", colors: ["#1E5BD8", "#FFFFFF"] },
  { id: "co2", name: "Industrial CO₂", short: "CO₂", key: "C", colors: ["#111111", "#9AA3AE"] },
  { id: "mix", name: "Mixed gas", short: "Mix", key: "M", colors: ["#1E9E4A"] },
  { id: "ar", name: "Argon", short: "Argon", key: "Ar", colors: ["#0E5B2A", "#1E9E4A"] },
  { id: "in2", name: "Industrial N₂", short: "Ind N₂", key: "N", colors: ["#111111", "#1E9E4A"] },
  { id: "o2", name: "Oxygen", short: "O₂", key: "O", colors: ["#111111"] },
  { id: "ace", name: "Acetylene", short: "Acet.", key: "Ac", colors: ["#D32F2F"] },
  { id: "pro", name: "Propane", short: "Propane", key: "Pr", colors: ["#7B4A26"] },
  { id: "x", name: "No gas set", short: "Other", key: "?", colors: ["#7586AA"] },
];

export const GAS: Record<string, Gas> = Object.fromEntries(GASES.map((g) => [g.id, g]));

// Totals count by the gas itself: beer gas is mixed gas, pop gas is CO₂, both nitrogens are nitrogen and both oxygens are oxygen.
export const GROUP: Record<string, string> = { beer: "mix", pop: "co2", in2: "n2", bo2: "o2" };

// In the order of the TDG shipping document, so the weights can be copied straight down it.
// Mixed gas goes on the "Compressed Gas N.O.S." line.
// Pick by id in this order: GASES.filter would keep GASES's own order (Argon before Acetylene).
export const TOTALS: Gas[] = [
  GAS.ace,
  GAS.ar,
  { id: "co2", name: "CO₂", short: "CO₂", key: "C", colors: ["#111111", "#9AA3AE"] },
  { id: "n2", name: "Nitrogen", short: "N₂", key: "N", colors: ["#1E5BD8", "#111111"] },
  GAS.o2,
  GAS.pro,
  { id: "mix", name: "Mixed gas", short: "Mix", key: "M", colors: ["#1E9E4A"] },
  GAS.x,
];

const STANDARD = ["beer", "pop", "n2", "co2", "mix", "ar", "o2"];

// Lightest to heaviest, so the list reads like the scale. The page sorts again by the weights the user set.
export const ITEMS: Item[] = [
  { id: "c", name: "C", kg: 20, gases: ["beer", "pop", "n2"] },
  { id: "q80", name: "Q-80", kg: 20, gases: STANDARD },
  { id: "m125", name: "M-125", kg: 30, gases: ["mix", "in2", "ar", "o2", "co2"] },
  { id: "m", name: "M/Pro", kg: 40, gases: ["ace", "pro"] },
  { id: "k250", name: "K-250", kg: 68, gases: ["beer", "pop", "n2", "in2", "co2", "mix", "ar", "o2"] },
  { id: "t300", name: "T-300", kg: 80, gases: ["in2", "mix", "ar", "o2", "bo2"] },
  { id: "acel", name: "L", kg: 100, gases: ["ace", "ar", "mix"] },
  { id: "bulk", name: "Bulk Pack", kg: 2041, gases: ["in2", "co2", "mix", "ar", "o2"] },
];

export const TRUCKS: Truck[] = [
  { id: "van", name: "Van", cap: 1500 },
  { id: "med", name: "Medium", cap: 1900, gvwr: 4500, tare: 2600 },
];

export type Load = Record<string, string[]>;

// The gases the user chose for a cylinder size, by cylinder id. Missing ids use the standard list in ITEMS.
export type Choices = Record<string, string[]>;

// Every gas a cylinder size can be given.
export const PICKABLE: Gas[] = GASES.filter((g) => g.id !== "x");

export const gasesOf = (it: Item, choices: Choices) => choices[it.id] ?? it.gases;

// The circles on a size's row: its gases, plus any removed gas that is still on the truck, so it can be taken off.
export function circlesOf(it: Item, choices: Choices, load: Load) {
  const own = gasesOf(it, choices);
  return [...own, ...new Set((load[it.id] ?? []).filter((g) => g !== "x" && !own.includes(g)))];
}

// Adds the gas to the size, or removes it. A size keeps at least 1 gas, and going back to the standard list drops the choice.
export function toggleGas(it: Item, choices: Choices, gas: string): Choices {
  const own = gasesOf(it, choices);
  const next = own.includes(gas) ? own.filter((g) => g !== gas) : [...own, gas];
  if (!next.length) return choices;
  // Standard gases first in their usual order, then the added ones, so a circle comes back to its old place.
  const sorted = [...it.gases, ...PICKABLE.map((g) => g.id).filter((g) => !it.gases.includes(g))].filter((g) => next.includes(g));
  const out = { ...choices };
  if (sorted.join() === it.gases.join()) delete out[it.id];
  else out[it.id] = sorted;
  return out;
}

export type GasTotal = Gas & { kg: number; n: number };

export function totals(load: Load, weights: Record<string, number>) {
  const by: Record<string, { kg: number; n: number }> = {};
  let kg = 0;
  let n = 0;
  for (const it of ITEMS) {
    const each = weights[it.id] ?? it.kg;
    for (const g0 of load[it.id] ?? []) {
      const g = GROUP[g0] ?? g0;
      by[g] ??= { kg: 0, n: 0 };
      by[g].kg += each;
      by[g].n++;
      kg += each;
      n++;
    }
  }
  const gases: GasTotal[] = TOTALS.filter((g) => by[g.id]).map((g) => ({ ...g, ...by[g.id] }));
  return { kg, n, gases };
}
