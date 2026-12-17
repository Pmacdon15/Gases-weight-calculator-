"use client";

import { useState } from "react";
import { LBS, type Truck } from "@/lib/data";

type Props = {
  truck?: Truck;
  unit: "kg" | "lbs";
  names: string[];
  onSave: (truck: Omit<Truck, "id">) => void;
  onCancel: () => void;
};

const toUnit = (kg: number | undefined, unit: "kg" | "lbs") => (kg == null ? "" : String(Math.round(unit === "lbs" ? kg * LBS : kg)));

// Add or edit a truck: its name, and either GVWR and tare or its total capacity.
export function TruckForm({ truck, unit, names, onSave, onCancel }: Props) {
  const [name, setName] = useState(truck?.name ?? "");
  const [mode, setMode] = useState<"gvwr" | "cap">(truck && truck.gvwr == null ? "cap" : "gvwr");
  const [gvwr, setGvwr] = useState(toUnit(truck?.gvwr, unit));
  const [tare, setTare] = useState(toUnit(truck?.tare, unit));
  const [cap, setCap] = useState(toUnit(truck?.gvwr == null ? truck?.cap : undefined, unit));
  const [error, setError] = useState("");

  const kg = (text: string) => {
    const v = Number(text.replace(/,/g, ""));
    return unit === "lbs" ? v / LBS : v;
  };

  const payload = mode === "gvwr" ? kg(gvwr) - kg(tare) : kg(cap);
  const preview = payload > 0 ? Math.round(unit === "lbs" ? payload * LBS : payload).toLocaleString() + " " + unit : null;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim().replace(/\s+/g, " ");
    if (!n) return setError("Give the truck a name.");
    if (n.length > 60) return setError("Use a shorter name.");
    if (names.some((x) => x.toLowerCase() === n.toLowerCase())) return setError("There's already a truck with that name.");
    if (mode === "gvwr") {
      const g = kg(gvwr);
      const t = kg(tare);
      if (!(g > 0)) return setError("Enter the GVWR.");
      if (!(t >= 0) || tare.trim() === "") return setError("Enter the tare weight.");
      if (!(g - t > 0)) return setError("The tare must be less than the GVWR.");
      onSave({ name: n, cap: g - t, gvwr: g, tare: t });
    } else {
      const c = kg(cap);
      if (!(c > 0)) return setError("Enter the total capacity.");
      onSave({ name: n, cap: c });
    }
  }

  return (
    <form className="truck-form" onSubmit={submit} noValidate>
      <label className="field">
        <span>Truck name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ford E-Series rental" autoFocus maxLength={60} />
      </label>

      <fieldset className="segmented" aria-label="How is its payload known?">
        <button type="button" aria-pressed={mode === "gvwr"} onClick={() => setMode("gvwr")}>
          GVWR and tare
        </button>
        <button type="button" aria-pressed={mode === "cap"} onClick={() => setMode("cap")}>
          Total capacity
        </button>
      </fieldset>

      {mode === "gvwr" ? (
        <div className="field-row">
          <label className="field">
            <span>GVWR ({unit})</span>
            <input inputMode="decimal" value={gvwr} onChange={(e) => setGvwr(e.target.value)} placeholder="4500" />
          </label>
          <label className="field">
            <span>Tare ({unit})</span>
            <input inputMode="decimal" value={tare} onChange={(e) => setTare(e.target.value)} placeholder="2600" />
          </label>
        </div>
      ) : (
        <label className="field">
          <span>Total capacity ({unit})</span>
          <input inputMode="decimal" value={cap} onChange={(e) => setCap(e.target.value)} placeholder="1500" />
        </label>
      )}

      <p className="form-note">{preview ? `Payload: ${preview}` : "\u00a0"}</p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary">
          {truck ? "Save changes" : "Add truck"}
        </button>
      </div>
    </form>
  );
}
