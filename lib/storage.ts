"use client";

import { useEffect, useRef, useState } from "react";
import { GAS, ITEMS, PICKABLE, TRUCKS, type Choices, type Load, type Truck } from "./data";

export type Saved = {
  v: 1;
  load: Load;
  trucks: Truck[];
  truckId: string;
  unit: "kg" | "lbs";
  // Cylinder weights the user changed, by cylinder id. Missing ids use the standard weight.
  weights: Record<string, number>;
  // Gases the user chose for a cylinder size, by cylinder id. Missing ids use the standard gases.
  gases: Choices;
};

const KEY = "gas-load:v1";

export const START: Saved = { v: 1, load: {}, trucks: TRUCKS, truckId: TRUCKS[0].id, unit: "kg", weights: {}, gases: {} };

const positive = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;

// Keeps only what still makes sense, so an old or hand-edited entry can't break the page.
function clean(raw: unknown): Saved {
  if (!raw || typeof raw !== "object") return START;
  const r = raw as Partial<Saved>;
  const trucks = Array.isArray(r.trucks)
    ? r.trucks.filter(
        (t) =>
          t &&
          typeof t.name === "string" &&
          typeof t.id === "string" &&
          positive(t.cap) &&
          (t.gvwr == null || positive(t.gvwr)) &&
          (t.tare == null || (Number.isFinite(t.tare) && t.tare >= 0)),
      )
    : [];
  const load: Load = {};
  for (const it of ITEMS) {
    const row = r.load?.[it.id];
    // Only gases the page knows: an unknown id would have no circle to draw and would break the page.
    if (Array.isArray(row)) load[it.id] = row.filter((g) => typeof g === "string" && Object.hasOwn(GAS, g));
  }
  const weights: Record<string, number> = {};
  for (const it of ITEMS) {
    const w = r.weights?.[it.id];
    if (positive(w)) weights[it.id] = w;
  }
  const gases: Choices = {};
  for (const it of ITEMS) {
    const row = r.gases?.[it.id];
    if (!Array.isArray(row)) continue;
    const known = [...new Set(row)].filter((id) => PICKABLE.some((g) => g.id === id));
    if (known.length) gases[it.id] = known;
  }
  const list = trucks.length ? trucks : TRUCKS;
  return {
    v: 1,
    load,
    trucks: list,
    truckId: list.some((t) => t.id === r.truckId) ? (r.truckId as string) : list[0].id,
    unit: r.unit === "lbs" ? "lbs" : "kg",
    weights,
    gases,
  };
}

// State kept in this browser's localStorage. Until it has been read, `ready` is false and nothing is written.
export function useSaved() {
  const [state, setState] = useState<Saved>(START);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    try {
      const text = window.localStorage.getItem(KEY);
      // Reading storage can only happen in the browser, after the first render.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (text) setState(clean(JSON.parse(text)));
    } catch {
      // Storage blocked or bad JSON: start fresh.
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      // Storage full or blocked: the page still works for this visit.
    }
  }, [state, ready]);

  return [state, setState, ready] as const;
}
