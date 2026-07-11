"use client";
import { SlotId, TurnAction, RngValue } from "@/types";
import { useBattleStore } from "@/store/battleStore";
import { MoveSearch } from "@/components/team-builder/MoveSearch";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { gen9 } from "@/lib/dex";

const ACTIVE_SLOTS: SlotId[] = ["p1a", "p1b", "p2a", "p2b"];
const SLOT_LABELS: Record<SlotId, string> = { p1a: "P1-A", p1b: "P1-B", p2a: "P2-A", p2b: "P2-B" };

function SlotComposer({ slot }: { slot: SlotId }) {
  const { state, pendingActions, setPendingAction, setForced, forcedOverrides } = useBattleStore();
  const bp = state?.active[slot];
  if (!bp || bp.fainted) return null;

  const pending = pendingActions[slot];
  const sp = gen9.species.get(bp.set.species);
  const benched = slot.startsWith("p1") ? state?.sides.p1.benched : state?.sides.p2.benched;

  const targets = ACTIVE_SLOTS.filter(s => s !== slot && state?.active[s] && !state.active[s]?.fainted);

  return (
    <div className="space-y-1.5 p-2 border rounded-lg bg-card">
      <p className="text-xs font-medium">{SLOT_LABELS[slot]} — {sp?.name ?? bp.set.species}</p>

      <div className="flex gap-1 flex-wrap">
        {bp.set.moves.filter(Boolean).map(m => (
          <Button key={m} size="xs" variant={pending?.kind === "move" && (pending as Extract<TurnAction, {kind:"move"}>).move === m ? "default" : "outline"}
            onClick={() => setPendingAction(slot, { kind: "move", slot, move: m!, targets: targets.filter(t => !t.startsWith(slot[0] + slot[1])) })}
          >
            {m}
          </Button>
        ))}
      </div>

      {pending?.kind === "move" && (
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">Targets</p>
          <div className="flex gap-1 flex-wrap">
            {targets.map(t => {
              const tsp = gen9.species.get(state?.active[t]?.set.species ?? "");
              const isSelected = (pending as Extract<TurnAction, {kind:"move"}>).targets.includes(t);
              return (
                <Button key={t} size="xs" variant={isSelected ? "default" : "outline"}
                  onClick={() => {
                    const mv = pending as Extract<TurnAction, {kind:"move"}>;
                    const newTargets = isSelected ? mv.targets.filter(x => x !== t) : [...mv.targets, t];
                    setPendingAction(slot, { ...mv, targets: newTargets });
                  }}
                >
                  {SLOT_LABELS[t]} {tsp?.name ?? t}
                </Button>
              );
            })}
          </div>

          <div className="flex gap-2 items-center">
            <label className="flex items-center gap-1 text-xs">
              <input type="checkbox" checked={(pending as Extract<TurnAction, {kind:"move"}>).mega ?? false}
                onChange={e => setPendingAction(slot, { ...(pending as Extract<TurnAction, {kind:"move"}>), mega: e.target.checked })} />
              Mega Evolve
            </label>
          </div>
        </div>
      )}

      {benched && benched.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">Switch to:</p>
          <div className="flex gap-1 flex-wrap">
            {benched.map((b, idx) => {
              const bsp = gen9.species.get(b.set.species);
              const isSelected = pending?.kind === "switch" && (pending as Extract<TurnAction, {kind:"switch"}>).toBenchIndex === idx;
              return (
                <Button key={idx} size="xs" variant={isSelected ? "default" : "ghost"}
                  onClick={() => setPendingAction(slot, { kind: "switch", slot, toBenchIndex: idx })}>
                  {bsp?.name ?? b.set.species}
                </Button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function TurnComposer() {
  const { state, pendingActions, resolveTurn, clearPendingActions, forcedOverrides, setForced, rngPolicy, setRngPolicy } = useBattleStore();
  if (!state) return null;

  const allSlotsFilled = ACTIVE_SLOTS
    .filter(s => state.active[s] && !state.active[s]?.fainted)
    .every(s => s in pendingActions);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        {ACTIVE_SLOTS.map(slot => <SlotComposer key={slot} slot={slot} />)}
      </div>

      {/* RNG overrides */}
      <details className="text-xs">
        <summary className="cursor-pointer text-muted-foreground font-medium">RNG overrides</summary>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {(["crit", "accuracy", "secondary", "damageRoll", "speedTie"] as const).map(key => (
            <label key={key} className="flex items-center gap-1">
              <span className="w-20 capitalize">{key}:</span>
              <select className="text-xs border rounded px-1 bg-background"
                value={forcedOverrides[key] === undefined ? "" : String(forcedOverrides[key])}
                onChange={e => setForced(key, e.target.value === "" ? undefined : e.target.value === "true" ? true : e.target.value === "false" ? false : Number(e.target.value))}>
                <option value="">Policy</option>
                <option value="true">Yes</option>
                <option value="false">No</option>
              </select>
            </label>
          ))}
        </div>
      </details>

      <div className="flex gap-2">
        <Button onClick={resolveTurn} disabled={!allSlotsFilled} className="flex-1">
          Simulate Turn {state.turn}
        </Button>
        <Button variant="outline" size="sm" onClick={clearPendingActions}>Clear</Button>
      </div>
    </div>
  );
}
