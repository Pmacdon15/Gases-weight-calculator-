"use client";

import { useState } from "react";
import { GAS, ITEMS, LBS, PICKABLE, circlesOf, gasesOf, toggleGas, totals, type Gas, type Truck } from "@/lib/data";
import { useSaved } from "@/lib/storage";
import { TruckForm } from "./TruckForm";

const swatch = (g: Gas) => (g.colors.length > 1 ? `linear-gradient(90deg, ${g.colors[0]} 50%, ${g.colors[1]} 50%)` : g.colors[0]);

function Dot({ gas, size = 16 }: { gas: Gas; size?: number }) {
  return <span className="dot" style={{ width: size, height: size, background: swatch(gas) }} aria-hidden />;
}

type Panel = null | "trucks" | { edit: string } | "new" | "weights" | "gases";

export function LoadCalculator() {
  const [s, setS, ready] = useSaved();
  const [panel, setPanel] = useState<Panel>(null);
  const [undo, setUndo] = useState<typeof s.load | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  // The cylinder row in "take off" mode: its gas circles take off 1 of that gas instead of adding.
  const [taking, setTaking] = useState<string | null>(null);

  const unit = s.unit;
  const num = (kg: number) => Math.round(unit === "lbs" ? kg * LBS : kg).toLocaleString();
  const fmt = (kg: number) => `${num(kg)} ${unit}`;

  const truck = s.trucks.find((t) => t.id === s.truckId) ?? s.trucks[0];
  const tot = totals(s.load, s.weights);
  // Lightest to heaviest, by the weights the user set (ties keep ITEMS's order).
  const byWeight = [...ITEMS].sort((a, b) => (s.weights[a.id] ?? a.kg) - (s.weights[b.id] ?? b.kg));
  const left = truck.cap - tot.kg;
  const over = left < 0;
  const pct = truck.cap > 0 ? (tot.kg / truck.cap) * 100 : 0;
  const status = over ? "Overweight" : pct >= 85 ? "Near limit" : tot.kg === 0 ? "Ready to load" : "Within payload";
  const spec =
    truck.gvwr != null ? `GVWR ${num(truck.gvwr)} − tare ${num(truck.tare ?? 0)} = ${fmt(truck.cap)}` : `Capacity ${fmt(truck.cap)}`;

  const put = (id: string, gas: string) => {
    setUndo(null);
    setTaking(null);
    setS((p) => ({ ...p, load: { ...p.load, [id]: [...(p.load[id] ?? []), gas].slice(0, 300) } }));
  };
  // Takes off 1 cylinder of that row: the last one of the given gas, or the last one added.
  const takeOff = (id: string, gas?: string) => {
    setUndo(null);
    if ((s.load[id] ?? []).length <= 1) setTaking(null);
    setS((p) => {
      const row = [...(p.load[id] ?? [])];
      const at = gas ? row.lastIndexOf(gas) : row.length - 1;
      if (at < 0) return p;
      row.splice(at, 1);
      const load = { ...p.load };
      if (row.length) load[id] = row;
      else delete load[id];
      return { ...p, load };
    });
  };
  // Minus: with only 1 gas in the row it takes 1 off; with more it lets you pick the gas.
  const minus = (id: string) => {
    if (taking === id) return setTaking(null);
    if (new Set(s.load[id] ?? []).size <= 1) return takeOff(id);
    setTaking(id);
  };
  const clear = () => {
    if (!tot.n) return;
    setTaking(null);
    setUndo(s.load);
    setS((p) => ({ ...p, load: {} }));
  };

  const saveTruck = (data: Omit<Truck, "id">, id?: string) => {
    setS((p) => {
      if (id) return { ...p, trucks: p.trucks.map((t) => (t.id === id ? { id, ...data } : t)) };
      const t = { id: "t" + Date.now().toString(36), ...data };
      return { ...p, trucks: [...p.trucks, t], truckId: t.id };
    });
    setPanel("trucks");
  };
  const deleteTruck = (id: string) => {
    setS((p) => {
      const trucks = p.trucks.filter((t) => t.id !== id);
      return { ...p, trucks, truckId: p.truckId === id ? trucks[0].id : p.truckId };
    });
    setConfirmDelete(null);
  };

  const editing = panel && typeof panel === "object" ? s.trucks.find((t) => t.id === panel.edit) : undefined;
  const otherNames = (id?: string) => s.trucks.filter((t) => t.id !== id).map((t) => t.name);

  return (
    <>
      <header className="site-header">
        <div className="site-header-inner">
          <div className="wordmark">
            <strong>Gas Load</strong>
            <span>Truck load calculator</span>
          </div>
        </div>
      </header>
      <main className="app" aria-busy={!ready}>
        <section className="summary">
          <div className="truck-row">
            <label className="truck-select">
              <span className="sr-only">Truck</span>
              <select value={truck.id} onChange={(e) => setS((p) => ({ ...p, truckId: e.target.value }))}>
                {s.trucks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn btn-on-brand" onClick={() => setPanel("trucks")}>
              Edit trucks
            </button>
          </div>

          <p className={"hero" + (over ? " is-over" : "")}>{over ? `${fmt(-left)} over` : `${fmt(left)} left`}</p>
          <p className="meta tnum">
            Loaded {fmt(tot.kg)}
            {tot.n ? ` · ${tot.n} ${tot.n === 1 ? "cylinder" : "cylinders"}` : ""}
          </p>

          <div
            className="bar"
            role="meter"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(pct)}
            aria-label={`${status}, ${Math.round(pct)}% of payload`}
          >
            {over ? (
              <>
                <span className="fill" style={{ flex: truck.cap }} />
                <span className="notch" />
                <span className="fill over" style={{ flex: -left }} />
              </>
            ) : (
              <span className="fill" style={{ width: `${Math.max(pct, tot.kg ? 2 : 0)}%` }} />
            )}
          </div>
          <p className={"status" + (over ? " is-over" : pct >= 85 ? " is-near" : "")}>
            {over || pct >= 85 ? "⚠ " : ""}
            {status} · {spec}
          </p>
        </section>

        <section className="details">
          {tot.gases.length > 0 && (
            <ul className="gas-totals">
              {tot.gases.map((g) => (
                <li key={g.id}>
                  <Dot gas={g} />
                  <span className="gas-name">{g.name}</span>
                  <span className="tnum">
                    ×{g.n} · {fmt(g.kg)}
                  </span>
                </li>
              ))}
              <li className="gas-total">
                <span className="gas-name">Total</span>
                <span className="tnum">
                  ×{tot.n} · {fmt(tot.kg)}
                </span>
              </li>
            </ul>
          )}

          <div className="summary-actions">
            <button className="btn" onClick={() => setS((p) => ({ ...p, unit: p.unit === "kg" ? "lbs" : "kg" }))}>
              {unit === "kg" ? "Show lbs" : "Show kg"}
            </button>
            {undo ? (
              <button
                className="btn btn-primary"
                onClick={() => {
                  setS((p) => ({ ...p, load: undo }));
                  setUndo(null);
                }}
              >
                Undo clear
              </button>
            ) : (
              <button className="btn" onClick={clear} disabled={!tot.n}>
                Clear load
              </button>
            )}
          </div>
        </section>

        <div className="section-head">
          <h2 className="section-title">Cylinders</h2>
          <button className="link" onClick={() => setPanel("gases")}>
            Edit gases
          </button>
        </div>
        <section className="cylinders" aria-label="Cylinders">
          {byWeight.map((it) => {
            const row = s.load[it.id] ?? [];
            const kg = s.weights[it.id] ?? it.kg;
            const off = taking === it.id;
            const mixed = new Set(row).size > 1;
            return (
              <div className={"cyl" + (off ? " taking" : "")} key={it.id}>
                <div className="cyl-head">
                  <span className="cyl-name">{it.name}</span>
                  <span className={"cyl-sub tnum" + (row.length ? " has" : "")}>
                    {off ? "Tap a gas to take off" : row.length ? `× ${row.length} · ${fmt(kg * row.length)}` : `${fmt(kg)} each`}
                  </span>
                </div>
                <button
                  className={"ring" + (off ? " on" : "")}
                  onClick={() => minus(it.id)}
                  disabled={!row.length}
                  aria-label={off ? `Done taking off ${it.name}` : mixed ? `Choose a ${it.name} to take off` : `Take off 1 ${it.name}`}
                  aria-pressed={mixed || off ? off : undefined}
                  style={{ visibility: row.length ? "visible" : "hidden" }}
                >
                  {off ? "✓" : "−"}
                </button>
                <div className="discs">
                  {circlesOf(it, s.gases, s.load).map((id) => {
                    const g = GAS[id];
                    const count = row.filter((x) => x === id).length;
                    return (
                      <button
                        key={id}
                        className="disc"
                        style={{ background: swatch(g) }}
                        onClick={() => (off ? takeOff(it.id, id) : put(it.id, id))}
                        disabled={off && !count}
                        aria-label={
                          off
                            ? `Take off 1 ${it.name} ${g.name}, ${count} on`
                            : `Add ${it.name} ${g.name}${count ? `, ${count} on` : ""}`
                        }
                        title={`${off ? "Take off" : "Add"} ${it.name} ${g.name}`}
                      >
                        <span>{g.key}</span>
                        {count > 0 && <em className="badge">{count}</em>}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>

        <section className="legend" aria-label="Gas colors">
          {PICKABLE.map((g) => (
            <span key={g.id}>
              <Dot gas={g} size={12} /> {g.key} {g.name}
            </span>
          ))}
          <button className="link" onClick={() => setPanel("weights")}>
            Edit cylinder weights
          </button>
        </section>

        {panel && (
          <div className="sheet-backdrop" onClick={() => setPanel(null)}>
            <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
              {panel === "trucks" && (
                <>
                  <div className="sheet-head">
                    <h2>Trucks</h2>
                    <button className="ring" onClick={() => setPanel(null)} aria-label="Close">
                      ×
                    </button>
                  </div>
                  <ul className="truck-list">
                    {s.trucks.map((t) => (
                      <li key={t.id}>
                        <div>
                          <strong>{t.name}</strong>
                          <span className="tnum">
                            {t.gvwr != null ? `GVWR ${num(t.gvwr)} − tare ${num(t.tare ?? 0)} = ` : "Capacity "}
                            {fmt(t.cap)}
                          </span>
                        </div>
                        {confirmDelete === t.id ? (
                          <div className="row-actions">
                            <button className="btn btn-small" onClick={() => setConfirmDelete(null)}>
                              Keep
                            </button>
                            <button className="btn btn-small btn-danger" onClick={() => deleteTruck(t.id)}>
                              Delete
                            </button>
                          </div>
                        ) : (
                          <div className="row-actions">
                            <button className="btn btn-small" onClick={() => setPanel({ edit: t.id })}>
                              Edit
                            </button>
                            <button
                              className="btn btn-small"
                              onClick={() => setConfirmDelete(t.id)}
                              disabled={s.trucks.length < 2}
                              aria-label={`Delete ${t.name}`}
                            >
                              Delete
                            </button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                  <button className="btn btn-primary btn-wide" onClick={() => setPanel("new")} disabled={s.trucks.length >= 30}>
                    + Add truck
                  </button>
                </>
              )}

              {(panel === "new" || editing) && (
                <>
                  <div className="sheet-head">
                    <h2>{editing ? `Edit ${editing.name}` : "New truck"}</h2>
                  </div>
                  <TruckForm
                    key={editing?.id ?? "new"}
                    truck={editing}
                    unit={unit}
                    names={otherNames(editing?.id)}
                    onSave={(d) => saveTruck(d, editing?.id)}
                    onCancel={() => setPanel("trucks")}
                  />
                </>
              )}

              {panel === "gases" && (
                <>
                  <div className="sheet-head">
                    <h2>Gases for each cylinder</h2>
                    <button className="ring" onClick={() => setPanel(null)} aria-label="Close">
                      ×
                    </button>
                  </div>
                  <p className="sheet-note">
                    Tap a gas to add or remove it. A gas that is on the truck keeps its circle until you take those cylinders off.
                  </p>
                  <div className="gas-sets">
                    {byWeight.map((it) => {
                      const own = gasesOf(it, s.gases);
                      return (
                        <section key={it.id} className="gas-set" aria-label={`${it.name} gases`}>
                          <h3>
                            {it.name} <small className="tnum">{fmt(s.weights[it.id] ?? it.kg)}</small>
                          </h3>
                          <div className="chips">
                            {PICKABLE.map((g) => {
                              const on = own.includes(g.id);
                              return (
                                <button
                                  key={g.id}
                                  className="chip"
                                  aria-pressed={on}
                                  disabled={on && own.length === 1}
                                  onClick={() => setS((p) => ({ ...p, gases: toggleGas(it, p.gases, g.id) }))}
                                >
                                  <Dot gas={g} />
                                  {g.name}
                                  <span aria-hidden>{on ? "✓" : "+"}</span>
                                </button>
                              );
                            })}
                          </div>
                        </section>
                      );
                    })}
                  </div>
                  <button
                    className="btn btn-wide"
                    onClick={() => setS((p) => ({ ...p, gases: {} }))}
                    disabled={!Object.keys(s.gases).length}
                  >
                    Reset to standard gases
                  </button>
                </>
              )}

              {panel === "weights" && (
                <>
                  <div className="sheet-head">
                    <h2>Cylinder weights ({unit})</h2>
                    <button className="ring" onClick={() => setPanel(null)} aria-label="Close">
                      ×
                    </button>
                  </div>
                  <div className="weights">
                    {ITEMS.map((it) => {
                      const kg = s.weights[it.id] ?? it.kg;
                      const changed = s.weights[it.id] != null;
                      return (
                        <label key={it.id} className="weight-row">
                          <span>{it.name}</span>
                          <input
                            key={`${unit}-${kg}`}
                            inputMode="decimal"
                            defaultValue={num(kg).replace(/,/g, "")}
                            onBlur={(e) => {
                              const v = Number(e.target.value.replace(/,/g, ""));
                              const asKg = unit === "lbs" ? v / LBS : v;
                              setS((p) => {
                                const weights = { ...p.weights };
                                if (asKg > 0 && Math.round(asKg) !== it.kg) weights[it.id] = asKg;
                                else delete weights[it.id];
                                return { ...p, weights };
                              });
                            }}
                          />
                          <small>{changed ? `standard ${num(it.kg)}` : "standard"}</small>
                        </label>
                      );
                    })}
                  </div>
                  <button
                    className="btn btn-wide"
                    onClick={() => {
                      setS((p) => ({ ...p, weights: {} }));
                      setPanel(null);
                    }}
                  >
                    Reset to standard weights
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </main>
    </>
  );
}
