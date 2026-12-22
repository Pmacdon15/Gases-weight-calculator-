// Gas load calculator: cylinders by gas on the truck against its payload, with each gas's count and weight.
const M = Modifier, P = ColorProvider, { Normal, Medium, SemiBold, Bold } = FontWeight, middle = Alignment.CenterVertically, gap = Arrangement.spacedBy;
const K = { ground: P("#C0D4FE", "#152448"), ink: P("#111E3B", "#ECF2FE"), soft: P("#37486C", "#B3BDD1"), line: P("#7586AA", "#67728D"), box: P("#A8C4FE", "#21335E"), accent: P("#1B3D9C", "#ADC7FF"), onAccent: P("#FFFFFF", "#152448"), track: P("#9BAED5", "#495574") };
const OVER = P("#B3261E", "#FFB4AB");
const LBS = 2.20462262;
// The gases, each with the colors of its cylinder: 1 color, or 2 for a two-tone cap.
const GASES = [
  { id: "beer", name: "Beer gas", short: "Beer", key: "B", c: ["#1E5BD8"] }, { id: "pop", name: "Pop gas", short: "Pop", key: "P", c: ["#1E5BD8", "#9AA3AE"] },
  { id: "n2", name: "Nitrogen", short: "N₂", key: "N", c: ["#1E5BD8", "#111111"] }, { id: "bo2", name: "Beverage oxygen", short: "Bev O₂", key: "O", c: ["#1E5BD8", "#FFFFFF"] }, { id: "co2", name: "Industrial CO₂", short: "CO₂", key: "C", c: ["#111111", "#9AA3AE"] },
  { id: "mix", name: "Mixed gas", short: "Mix", key: "M", c: ["#1E9E4A"] }, { id: "ar", name: "Argon", short: "Argon", key: "Ar", c: ["#0E5B2A", "#1E9E4A"] },
  { id: "in2", name: "Industrial N₂", short: "Ind N₂", key: "N", c: ["#111111", "#1E9E4A"] }, { id: "o2", name: "Oxygen", short: "O₂", key: "O", c: ["#111111"] }, { id: "ace", name: "Acetylene", short: "Acet.", key: "Ac", c: ["#D32F2F"] },
  { id: "pro", name: "Propane", short: "Propane", key: "Pr", c: ["#7B4A26"] }, { id: "x", name: "No gas set", short: "Other", key: "?", c: ["#7586AA"] },
];
const GAS = Object.fromEntries(GASES.map(g => [g.id, g]));
// The totals count by the gas itself: beer gas is mixed gas, pop gas is CO₂, both nitrogens are nitrogen and both oxygens are oxygen.
const GROUP = { beer: "mix", pop: "co2", in2: "n2", bo2: "o2" };
// In the order of the TDG shipping document, so the weights can be copied straight down it. Mixed gas goes on "Compressed Gas N.O.S.".
const TOTALS = [
  ...["ace", "ar"].map(id => GAS[id]), { id: "co2", name: "CO₂", short: "CO₂", c: ["#111111", "#9AA3AE"] }, { id: "n2", name: "Nitrogen", short: "N₂", c: ["#1E5BD8", "#111111"] },
  ...["o2", "pro"].map(id => GAS[id]), { id: "mix", name: "Mixed gas", short: "Mix", c: ["#1E9E4A"] }, GAS.x,
];
const STANDARD = ["beer", "pop", "n2", "co2", "mix", "ar", "o2"];
// Which gases each size comes in, lightest to heaviest so the list reads like the scale.
const ITEMS = [["c", "C", 20, ["beer", "pop", "n2"]], ["q80", "Q-80", 20], ["m125", "M-125", 30, ["mix", "in2", "ar", "o2", "co2"]], ["m", "M/Pro", 40, ["ace", "pro"]],
  ["k250", "K-250", 68, ["beer", "pop", "n2", "in2", "co2", "mix", "ar", "o2"]], ["t300", "T-300", 80, ["in2", "mix", "ar", "o2", "bo2"]], ["acel", "L", 100, ["ace", "ar", "mix"]], ["bulk", "Bulk Pack", 2041, ["in2", "co2", "mix", "ar", "o2"]]]
  .map(([id, name, kg, gases]) => ({ id, name, kg, gases: gases ?? STANDARD }));
const TRUCKS = [{ id: "van", name: "Van", cap: 1500 }, { id: "med", name: "Medium", cap: 1900, gvwr: 4500, tare: 2600 }];

// SYSTEM, from parts.js
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const quiet = (K, text, onClick, size = 15, m = M, high = 32) => OutlinedButton(m.height(high), { onClick, shape: CircleShape, border: BorderStroke(1, K.line), colors: ButtonDefaults.outlinedButtonColors({ contentColor: K.ink }), contentPadding: PaddingValues({ horizontal: 12 }) }, say(text, size, FontWeight.Medium));
const pill = (text, onClick, fill, ink, m = M, high = 40) => Button(m.height(high), { onClick, shape: CircleShape, colors: ButtonDefaults.buttonColors({ containerColor: fill, contentColor: ink }), contentPadding: PaddingValues({ horizontal: 14 }) }, say(text, 15, FontWeight.SemiBold));
const fits = (room, pitch, ctx) => Math.max(1, Math.floor(room / (pitch * Math.min(ctx.fontScale, 1.2)) + (ctx.fontScale > 1 ? 0.15 : 0)));

const trucksOf = s => [...TRUCKS, ...(s.trucks ?? [])];
const truckOf = s => { const all = trucksOf(s); return all[(s.t ?? 0) % all.length]; };
// The load of a cylinder size is the list of its gases, in the order they were added. An older version kept only a count: those count as "No gas set".
// M and Pro are 1 row now: what an older version kept under "pro" belongs to M/Pro.
const rawOf = (s, id) => { const v = s.load?.[id]; return Array.isArray(v) ? v : v > 0 ? Array(v).fill("x") : []; };
const rowOf = (s, id) => (id === "m" ? [...rawOf(s, "pro"), ...rawOf(s, "m")] : rawOf(s, id));
const withRow = (load, id, row) => { const out = { ...load }; if (id === "m") delete out.pro; if (row.length) out[id] = row; else delete out[id]; return out; };
// The gases of a size: the person's own choice (s.gases), or else the standard ones. A removed gas that is still on the truck keeps its circle, so it can be taken off.
const PICKABLE = GASES.map(g => g.id).filter(id => id !== "x");
const gasesOf = (s, it) => s.gases?.[it.id] ?? it.gases;
const circlesOf = (s, it) => { const own = gasesOf(s, it); return [...own, ...new Set(rowOf(s, it.id).filter(g => g !== "x" && !own.includes(g)))]; };
const totals = s => {
  const by = {}; let kg = 0, n = 0;
  ITEMS.forEach(it => rowOf(s, it.id).forEach(g0 => { const g = GROUP[g0] ?? g0; by[g] = by[g] ?? { kg: 0, n: 0 }; by[g].kg += it.kg; by[g].n++; kg += it.kg; n++; }));
  return { kg, n, gases: TOTALS.filter(g => by[g.id]).map(g => ({ ...g, ...by[g.id] })) };
};
// The truck being set up, step by step: its name, then how its payload is known, then each number. An older version kept only a name in `pending`.
const setupOf = s => s.setup ?? (s.pending ? { name: s.pending, mode: null, gvwr: null } : null);
const stepOf = st => (!st ? "name" : !st.mode ? "mode" : st.mode === "cap" ? "capacity" : st.gvwr == null ? "GVWR" : "tare");
const numberIn = (text, unit) => { const m = String(text).replace(/(\d),(\d)/g, "$1$2").trim().match(/^(\d+(?:\.\d+)?)\s*(kg|lbs?)?$/i); return m ? (/^lb/i.test(m[2] ?? unit) ? +m[1] / LBS : +m[1]) : NaN; };
const save = (s, name, cap, gvwr, tare) => {
  const old = (s.trucks ?? []).find(x => x.name.toLowerCase() === name.toLowerCase());
  if (!old && (s.trucks ?? []).length >= 12) throw new Error("Truck list is full");
  const truck = { id: old ? old.id : "t" + s.next++, name, cap, ...(tare ? { gvwr, tare } : {}) };
  s.trucks = old ? s.trucks.map(x => (x.id === old.id ? truck : x)) : [...(s.trucks ?? []), truck];
  s.t = trucksOf(s).findIndex(x => x.id === truck.id); s.setup = null; s.pending = null;
};

widget = {
  initialState: { load: {}, t: 0, unit: "kg", items: [], trucks: [], next: 1, pending: null, setup: null, armed: null, off: null, gases: null, edit: false },
  actions: {
    // A gas circle adds 1 cylinder of that size with that gas. Minus takes 1 off: with 1 gas in the row, straight away;
    // with more, it puts the row in "take off" mode (s.off), where a gas circle takes off 1 of that gas, until minus is tapped again.
    put(ctx, a) {
      const s = ctx.state, row = rowOf(s, a.id); s.armed = null;
      if (s.off === a.id) { const at = row.lastIndexOf(a.gas); if (at < 0) return; const left = row.filter((_, i) => i !== at); s.load = withRow(s.load, a.id, left); if (!left.length) s.off = null; return; }
      if (row.length >= 300) return; s.load = withRow(s.load, a.id, [...row, a.gas]); s.off = null;
    },
    take(ctx, a) {
      const s = ctx.state, row = rowOf(s, a.id); s.armed = null;
      if (s.off === a.id) { s.off = null; return; }
      if (new Set(row).size > 1) { s.off = a.id; return; }
      s.load = withRow(s.load, a.id, row.slice(0, -1)); s.off = null;
    },
    // Edit mode: every size shows all gases, and a circle adds its gas to that size or removes it. A size keeps at least 1.
    edit(ctx) { const s = ctx.state; s.edit = !s.edit; s.off = null; s.armed = null; },
    swap(ctx, a) {
      const s = ctx.state, it = ITEMS.find(x => x.id === a.id), own = gasesOf(s, it), next = own.includes(a.gas) ? own.filter(g => g !== a.gas) : [...own, a.gas];
      if (!next.length) return;
      const sorted = [...it.gases, ...PICKABLE.filter(g => !it.gases.includes(g))].filter(g => next.includes(g)), out = { ...s.gases };
      if (sorted.join() === it.gases.join()) delete out[it.id]; else out[it.id] = sorted;
      s.gases = out;
    },
    clear(ctx) { ctx.state.load = {}; ctx.state.armed = null; ctx.state.off = null; },
    truck(ctx) { ctx.state.t = ((ctx.state.t ?? 0) + 1) % trucksOf(ctx.state).length; ctx.state.armed = null; },
    unit(ctx) { ctx.state.unit = ctx.state.unit === "kg" ? "lbs" : "kg"; },
    // The text of each step of a new truck. A name alone starts one; "Ford 4500 2800" or "Ford 2000" in 1 line also works.
    add(ctx, a) {
      const s = ctx.state, st = setupOf(s), step = stepOf(st), text = String(a.text ?? "").trim().replace(/\s+/g, " ");
      if (step === "name" || step === "mode") {
        const t = text.replace(/(\d),(\d)/g, "$1$2").match(/^(.*?)\s+(\d+(?:\.\d+)?)(?:\s+(\d+(?:\.\d+)?))?\s*(kg|lbs?)?$/i);
        if (t && t[1]) { const u = v => (/^lb/i.test(t[4] ?? s.unit) ? v / LBS : v), g = u(+t[2]), tare = t[3] ? u(+t[3]) : 0; if (!(g - tare > 0)) throw new Error("GVWR must be more than the tare"); if (t[1].length > 60) throw new Error("Use a shorter name"); return save(s, t[1], g - tare, g, tare); }
        if (text.length > 60) throw new Error("Use a shorter name");
        s.setup = { name: text, mode: null, gvwr: null }; s.pending = null; return;
      }
      const v = numberIn(text, s.unit);
      // Words in place of a number rename the new truck, and the step stays.
      if (isNaN(v)) { if (text.length > 60) throw new Error("Use a shorter name"); if (text) s.setup = { ...st, name: text }; return; }
      if (!(v > 0) && !(step === "tare" && v === 0)) throw new Error("Type a " + step + " above 0");
      if (step === "capacity") return save(s, st.name, v);
      if (step === "GVWR") { s.setup = { ...st, gvwr: v }; return; }
      if (!(st.gvwr - v > 0)) throw new Error("The tare must be less than the GVWR");
      save(s, st.name, st.gvwr - v, st.gvwr, v);
    },
    mode(ctx, a) { const st = setupOf(ctx.state); if (st) ctx.state.setup = { ...st, mode: a.mode, gvwr: null }; ctx.state.pending = null; },
    back(ctx) { const st = setupOf(ctx.state); if (!st) return; ctx.state.setup = st.gvwr != null ? { ...st, gvwr: null } : { ...st, mode: null }; ctx.state.pending = null; },
    cancel(ctx) { ctx.state.setup = null; ctx.state.pending = null; },
    // Deleting a saved truck takes 2 taps: the first arms it, the second deletes.
    remove(ctx) {
      const s = ctx.state, t = truckOf(s);
      if (!(s.trucks ?? []).some(x => x.id === t.id)) return;
      if (s.armed !== t.id) { s.armed = t.id; return; }
      s.trucks = s.trucks.filter(x => x.id !== t.id); s.t = 0; s.armed = null;
    },
  },
  leftOut: { large: ["put", "take", "swap"], small: ["put", "take", "edit", "swap", "truck", "unit", "add", "mode", "back", "cancel", "remove"], wide: ["put", "take", "edit", "swap", "unit", "add", "mode", "back", "cancel", "remove"], tall: ["put", "take", "edit", "swap", "add", "mode", "back", "cancel", "remove"] },
  render(ctx) {
    const s = ctx.state, W = ctx.width, H = ctx.height, E = edge(ctx), f = ctx.size, unit = s.unit === "lbs" ? "lbs" : "kg";
    const num = kg => Math.round(unit === "lbs" ? kg * LBS : kg).toLocaleString(ctx.locale), fmt = kg => num(kg) + " " + unit;
    const truck = truckOf(s), cap = truck.cap, tot = totals(s), left = cap - tot.kg, over = left < 0, pct = cap > 0 ? tot.kg / cap * 100 : 0;
    const custom = (s.trucks ?? []).some(x => x.id === truck.id), armed = custom && s.armed === truck.id;
    const heroText = over ? fmt(-left) + " over" : fmt(left) + " left";
    const status = over ? "Overweight" : pct >= 85 ? "Near limit" : tot.kg === 0 ? "Ready to load" : "Within payload";
    const spec = W < 330 ? "Payload " + fmt(cap) : truck.gvwr ? "GVWR " + num(truck.gvwr) + " − tare " + num(truck.tare) + " = " + fmt(cap) : "Capacity " + fmt(cap);
    const st = setupOf(s), step = stepOf(st);

    // A gas's color, flat or split in 2 halves, as a disc or a dot.
    const tones = (g, m, shape) => g.c.length > 1 ? Row(m.clip(shape), Box(M.weight(1).fillMaxHeight().background(g.c[0])), Box(M.weight(1).fillMaxHeight().background(g.c[1]))) : Box(m.background(g.c[0], shape));
    const dot = (g, d = 16) => Box(M.size(d).border(1, K.line, CircleShape).padding(1), tones(g, M.fillMaxSize(), CircleShape));
    // The shape: one bar of the payload, filled as far as the load goes; past the payload the rest is red behind a mark.
    const bar = (h = 14) => Row(M.fillMaxWidth().height(h).clip(CircleShape).background(K.track).semantics({ contentDescription: status + ", " + Math.round(pct) + "% of payload" }),
      over ? [Box(M.weight(cap).fillMaxHeight().background(K.accent)), Box(M.width(3).fillMaxHeight().background(K.ground)), Box(M.weight(-left).fillMaxHeight().background(OVER))]
        : tot.kg === 0 ? [Box(M.width(h).fillMaxHeight().background(K.accent, CircleShape)), Spacer(M.weight(1))]
          : [Box(M.weight(tot.kg).fillMaxHeight().background(K.accent)), left > 0 ? Spacer(M.weight(left)) : null]);

    const ring = (icon, says, onClick, m = M) => OutlinedButton(m.size(32), { onClick, shape: CircleShape, border: BorderStroke(1, K.line), colors: ButtonDefaults.outlinedButtonColors({ contentColor: K.ink }), contentPadding: PaddingValues(0) }, Icon(icon, M.size(20), { bold: true, contentDescription: says }));
    const statusLine = (m = M) => Row(m, { verticalAlignment: middle, horizontalArrangement: gap(6) }, over || pct >= 85 ? Icon("warning", M.size(20), { tint: over ? OVER : K.ink, bold: true }) : null,
      say(armed ? "Tap the bin again to delete " + truck.name : s.edit ? "Choose the gases of each cylinder" : status + " · " + spec, 13, armed || s.edit ? SemiBold : Normal, armed || s.edit ? K.ink : K.soft, M.weight(1), { maxLines: 2 }));
    const bin = ring("trash", armed ? "Delete " + truck.name + " now" : "Delete " + truck.name, action("remove"), M.alpha(custom ? 1 : 0));
    // Clear takes every cylinder off the truck: a button that says Clear where it has room, the reset icon in a narrow head.
    const clearBtn = f !== "wide" && W >= 170 ? quiet(K, "Clear", action("clear"), 15, M.semantics({ contentDescription: "Clear load" })) : ring("arrowCounterClockwise", "Clear load", action("clear"));
    const addBtn = W < 340 ? OutlinedButton(M.size(32), { onClick: action("add"), enabled: !st, shape: CircleShape, border: BorderStroke(1, K.line), colors: ButtonDefaults.outlinedButtonColors({ contentColor: K.ink }), contentPadding: PaddingValues(0) }, Icon("add", M.size(20), { bold: true, contentDescription: "New truck" })) : OutlinedButton(M.height(32).width(104), { onClick: action("add"), enabled: !st, shape: CircleShape, border: BorderStroke(1, K.line), colors: ButtonDefaults.outlinedButtonColors({ contentColor: K.ink }), contentPadding: PaddingValues({ horizontal: 12 }) }, say("+ Truck", 15, Medium));
    const unitBtn = (m = M) => quiet(K, W < 300 ? unit === "kg" ? "lbs" : "kg" : unit === "kg" ? "Show lbs" : "Show kg", action("unit"), 15, W < 300 ? m.semantics({ contentDescription: unit === "kg" ? "Show pounds" : "Show kilograms" }) : m);
    const truckBtn = ring("caretUpDown", "Next truck", action("truck"));
    const editBtn = ring(s.edit ? "check" : "edit", s.edit ? "Done choosing gases" : "Choose the gases of each cylinder", action("edit"));
    // The total on the truck, under what is left: its weight, and in larger cells its cylinders.
    const loaded = (long = true) => say("Loaded " + fmt(tot.kg) + (long && tot.n ? " · " + tot.n + (tot.n === 1 ? " cylinder" : " cylinders") : ""), 13, Normal, K.soft, M.fillMaxWidth(), { autoSize: TextAutoSize.StepBased({ minFontSize: 10, maxFontSize: 13 }), fontFeatureSettings: "tnum" });
    const top = (pick = false, withBin = false) => Row(M.fillMaxWidth(), { verticalAlignment: middle, horizontalArrangement: gap(8) },
      say(truck.name, 15, Normal, K.soft, M.weight(1), { autoSize: TextAutoSize.StepBased({ minFontSize: 10, maxFontSize: 15 }) }), pick ? truckBtn : null, withBin ? bin : null, clearBtn);
    const heroLine = (most = 34) => say(heroText, most, Bold, K.ink, M.fillMaxWidth(), { autoSize: TextAutoSize.StepBased({ minFontSize: 12, maxFontSize: most }) });

    // The new truck: a box in place of the cylinders that walks through each step and shows what is set so far.
    const factLine = () => st.mode === "cap" ? "Capacity: ?" : "GVWR " + (st.gvwr != null ? fmt(st.gvwr) : "?") + " · tare ?";
    const setupBox = m => Column(m.background(K.box, RoundedCornerShape(16)).padding({ horizontal: 14, vertical: 12 }), { verticalArrangement: gap(8) },
      Row(M.fillMaxWidth(), { verticalAlignment: middle, horizontalArrangement: gap(8) }, say("New truck", 13, Normal, K.soft, M.weight(1)), st.mode ? ring("arrowBendUpLeft", "Back a step", action("back")) : null, ring("x", "Cancel new truck", action("cancel"))),
      say(st.name, 17, SemiBold, K.ink, M.fillMaxWidth(), { maxLines: H < 340 ? 1 : 2 }),
      step === "mode" && H < 340 ? null : say(step === "mode" ? "How is its payload known?" : factLine(), 15, Normal, K.soft, M.fillMaxWidth(), { maxLines: 2, fontFeatureSettings: "tnum" }), Spacer(M.weight(1)),
      step === "mode" ? [pill("GVWR and tare", action("mode", { mode: "gvwr" }), K.accent, K.onAccent, M.fillMaxWidth()), quiet(K, "Total capacity", action("mode", { mode: "cap" }), 15, M.fillMaxWidth(), 40)]
        : pill("Type " + step + " in " + unit, action("add"), K.accent, K.onAccent, M.fillMaxWidth()));

    // By gas: each gas on the truck, its cylinders and their weight. With none, the key to the colors, or 1 calm line.
    const gasRow = g => Row(M.fillMaxWidth().fillParentMaxHeight(1 / gk), { verticalAlignment: middle, horizontalArrangement: gap(8) }, dot(g),
      Column(M.weight(1), { verticalArrangement: gap(2) }, say(g.name, 15, SemiBold, K.ink, M, { maxLines: 2 }), say("×" + g.n + " · " + fmt(g.kg), 13, Normal, K.soft, M.fillMaxWidth(), { autoSize: TextAutoSize.StepBased({ minFontSize: 10, maxFontSize: 13 }), fontFeatureSettings: "tnum" })));
    const keyRow = g => Row(M.fillMaxWidth().fillParentMaxHeight(1 / gk), { verticalAlignment: middle, horizontalArrangement: gap(8) }, dot(g), say(g.name, 15, Normal, K.soft, M.weight(1), { maxLines: 2 }));
    let gk = 1;
    const byGas = (k, m = M.weight(1).fillMaxWidth()) => { gk = k; return tot.gases.length ? LazyColumn(m, items(tot.gases, { key: g => g.id }, gasRow))
      : k < 3 ? Column(m, { verticalArrangement: Arrangement.Center }, say("Nothing loaded", 15, Normal, K.soft, M, { maxLines: 2 }))
        : LazyColumn(m, items(GASES.filter(g => g.id !== "x"), { key: g => g.id }, keyRow)); };
    const gasPitch = tot.gases.length ? (W < 200 ? 56 : 46) : (W < 200 ? 44 : 32);

    // The cylinders: each size with its weight, minus to take 1 off, and 1 circle for each gas it comes in.
    // In take-off mode a circle shows how many of its gas are on, in red, and the circles with none fade.
    const disc = (it, g, row, off) => {
      const c = row.filter(x => x === g.id).length, m = M.size(32).clip(CircleShape);
      if (off) return Box((c ? m.clickable(action("put", { id: it.id, gas: g.id })) : m.alpha(0.3)).semantics({ contentDescription: "Take off 1 " + it.name + " " + g.name + ", " + c + " on" }), { contentAlignment: Alignment.Center },
        tones(g, M.size(32), CircleShape), Box(M.size(24).background("#FFFFFF", CircleShape), { contentAlignment: Alignment.Center }, say(c ? "−" + c : g.key, 13, Bold, c ? "#B3261E" : "#111E3B", M, { textAlign: TextAlign.Center })));
      return Box(m.clickable(action("put", { id: it.id, gas: g.id })).semantics({ contentDescription: "Add " + it.name + " " + g.name }), { contentAlignment: Alignment.Center },
        tones(g, M.size(32), CircleShape), Box(M.size(24).background("#FFFFFF", CircleShape), { contentAlignment: Alignment.Center }, say(g.key, 13, Bold, "#111E3B", M, { textAlign: TextAlign.Center })));
    };
    // In edit mode: a gas that the size comes in is its usual circle, one that it doesn't is a small plus in the gas's color on a pale plate.
    const pick = (it, g) => { const own = gasesOf(s, it), on = own.includes(g.id), last = on && own.length === 1;
      return Box(M.size(32).clip(CircleShape).background(K.box).clickable(action("swap", { id: it.id, gas: g.id }), { enabled: !last }).semantics({ contentDescription: (on ? "Remove " : "Give ") + it.name + " " + g.name }), { contentAlignment: Alignment.Center },
        tones(g, M.size(on ? 32 : 24), CircleShape), Box(M.size(on ? 24 : 16).background("#FFFFFF", CircleShape), { contentAlignment: Alignment.Center }, on ? say(g.key, 13, Bold, "#111E3B", M, { textAlign: TextAlign.Center }) : Icon("add", M.size(12), { tint: "#111E3B", bold: true }))); };
    const discs = (ids, perLine, one) => { const lines = []; for (let i = 0; i < ids.length; i += perLine) lines.push(ids.slice(i, i + perLine)); return lines.map(l => Row({ horizontalArrangement: gap(1) }, l.map(id => one(GAS[id])))); };
    const cylRow = perLine => it => {
      const row = rowOf(s, it.id), q = row.length, off = q > 0 && s.off === it.id, ids = s.edit ? PICKABLE : circlesOf(s, it), own = gasesOf(s, it).length, sub = s.edit ? own + (own === 1 ? " gas" : " gases") : off ? "Tap a gas" : q ? "× " + q : num(it.kg) + " " + unit;
      const head = Column(M.weight(1), { verticalArrangement: gap(2) }, say(it.name, 13, SemiBold, K.ink, M.fillMaxWidth(), { autoSize: TextAutoSize.StepBased({ minFontSize: 10, maxFontSize: 13 }) }), say(sub, 13, Normal, q ? K.accent : K.soft, M.fillMaxWidth(), { autoSize: TextAutoSize.StepBased({ minFontSize: 10, maxFontSize: 13 }), fontFeatureSettings: "tnum" }));
      const minus = ring(off ? "x" : "minus", off ? "Done taking off " + it.name : new Set(row).size > 1 ? "Choose a " + it.name + " to take off" : "Take off 1 " + it.name, action("take", { id: it.id }), M.alpha(q && !s.edit ? 1 : 0));
      // A row whose circles don't fit on 1 line stacks them in 2 (or more) lines beside its name, and is that much taller.
      const n = ids.length, per = n <= perLine ? n : Math.min(perLine, Math.ceil(n / 2)), lines = Math.ceil(n / per);
      return Row(M.fillMaxWidth().height(Math.max(48, lines * 33 + 14)), { verticalAlignment: middle, horizontalArrangement: gap(4) }, head, minus,
        Column({ verticalArrangement: gap(1) }, discs(ids, per, g => (s.edit ? pick(it, g) : disc(it, g, row, off)))));
    };
    // Circles a line holds beside the name and minus: 8 on a wide large widget, fewer in a narrower one.
    const perLine = Math.max(3, Math.min(8, Math.floor((W - 2 * E - 36 - 60 + 1) / 33)));
    const cylinders = () => LazyColumn(M.weight(1).fillMaxWidth(), items(ITEMS, { key: it => it.id }, cylRow(perLine)));
    // The gases on the truck as small chips, 3 to a line, in large only.
    const per = W >= 330 ? 3 : 2, chips = () => { const g = tot.gases.slice(0, 2 * per), lines = [g.slice(0, per), g.slice(per, 2 * per)].filter(l => l.length);
      return Column(M.fillMaxWidth(), { verticalArrangement: gap(4) }, lines.map(l => Row(M.fillMaxWidth(), { horizontalArrangement: gap(8) },
        [0, 1, 2].slice(0, per).map(i => l[i] ? Row(M.weight(1), { verticalAlignment: middle, horizontalArrangement: gap(4) }, dot(l[i], 12), say(l[i].short + " ×" + l[i].n + " · " + num(l[i].kg), 13, Normal, K.ink, M.weight(1), { autoSize: TextAutoSize.StepBased({ minFontSize: 10, maxFontSize: 13 }), fontFeatureSettings: "tnum" })) : Spacer(M.weight(1)))))); };

    const narrow = W < 200;
    const root = c => Surface({ color: K.ground, contentColor: K.ink }, c);

    // a wide cell under 160 high: 1 row, the payload left and the gases
    if (f === "wide" && H < 160) return root(Row(M.fillMaxSize().padding({ start: E, end: 16, top: 12, bottom: 12 }), { verticalAlignment: middle, horizontalArrangement: gap(16) },
      Column(M.weight(1), { verticalArrangement: gap(4) }, top(), heroLine(20), H >= 120 ? loaded(false) : null), Column(M.weight(1.3).fillMaxHeight(), byGas(fits(H - 24, gasPitch, ctx)))));
    // small: the head over the gases on the truck
    if (f === "small" || (f === "wide" && W < 320)) return root(Column(M.fillMaxSize().padding({ horizontal: E, top: E, bottom: 6 }), { verticalArrangement: gap(6) },
      top(f !== "small"), heroLine(28), loaded(false), H >= 190 ? bar(10) : null, byGas(fits(H - E - 6 - 32 - 33 - 22 - (H >= 190 ? 34 : 18), gasPitch, ctx))));
    // wide: the head on the left, the gases on the right
    if (f === "wide") return root(Row(M.fillMaxSize().padding({ start: E, end: 16, top: E, bottom: 16 }), { horizontalArrangement: gap(16) },
      Column(M.weight(1).fillMaxHeight(), { verticalArrangement: gap(8) }, top(H < 230), heroLine(28), loaded(false), bar(12), Spacer(M.weight(1)),
        H >= 230 ? Row(M.fillMaxWidth(), { horizontalArrangement: gap(8) }, unitBtn(M.weight(1)), truckBtn) : null),
      Column(M.weight(1.3).fillMaxHeight(), byGas(fits(H - E - 16, gasPitch, ctx)))));
    // tall: the head, the bar, then the gases on the truck
    const feet = Row(M.fillMaxWidth(), { verticalAlignment: middle, horizontalArrangement: gap(8) }, unitBtn(M.weight(1)), f === "large" && H >= 340 ? editBtn : null, truckBtn, narrow ? null : addBtn);
    if (f === "tall" || narrow || H < 340) return root(Column(M.fillMaxSize().padding({ horizontal: E, top: E, bottom: 16 }), { verticalArrangement: gap(8) },
      top(), heroLine(34), loaded(!narrow), bar(14), byGas(fits(H - E - 16 - 32 - 40 - 24 - 14 - 32 - 32, gasPitch, ctx)), feet));
    // large: while a new truck is set up, its box takes the place of the load
    if (st) return root(Column(M.fillMaxSize().padding({ horizontal: E, top: E, bottom: 16 }), { verticalArrangement: gap(12) }, top(), setupBox(M.weight(1).fillMaxWidth())));
    // large: the head, the bar, the gases as chips, then each cylinder with its gas circles, then units, truck and a new truck
    return root(Column(M.fillMaxSize().padding({ horizontal: E, top: E, bottom: 16 }), { verticalArrangement: gap(8) },
      top(false, true), heroLine(34), loaded(), H >= 460 || armed || s.edit ? statusLine() : null, bar(14), tot.gases.length && !s.edit ? chips() : null,
      cylinders(), feet));
  },
};
