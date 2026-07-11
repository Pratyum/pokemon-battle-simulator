"use client";
import { useState } from "react";
import { useBattleStore } from "@/store/battleStore";
import { useTeamStore } from "@/store/teamStore";
import { PokemonCard } from "./PokemonCard";
import { Team, SlotId, TurnAction } from "@/types";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { gen9 } from "@/lib/dex";

const P1_SLOTS: SlotId[] = ["p1a", "p1b"];
const P2_SLOTS: SlotId[] = ["p2a", "p2b"];
const ALL_SLOTS: SlotId[] = ["p1a", "p1b", "p2a", "p2b"];
const SLOT_LABELS: Record<SlotId, string> = { p1a: "P1-A", p1b: "P1-B", p2a: "P2-A", p2b: "P2-B" };

// ── Setup Screen ───────────────────────────────────────────────────────────────

function TeamPickPanel({ team, label, activeIndices, onToggle }: {
  team: Team; label: string; activeIndices: number[]; onToggle: (i: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="grid grid-cols-2 gap-1">
        {team.members.map((m, i) => {
          const active = activeIndices.includes(i);
          return (
            <button key={m.id} onClick={() => onToggle(i)}
              className={`p-1.5 rounded border text-left text-xs transition-colors ${active ? "border-primary bg-accent font-medium" : "border-border hover:bg-accent/30"}`}>
              {m.species}{active && " ✓"}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SetupScreen({ onStart }: { onStart: () => void }) {
  const { teams } = useTeamStore();
  const { initBattle } = useBattleStore();
  const [p1Id, setP1Id] = useState("");
  const [p2Id, setP2Id] = useState("");
  const [p1Active, setP1Active] = useState<number[]>([]);
  const [p2Active, setP2Active] = useState<number[]>([]);

  const p1Team = teams.find(t => t.id === p1Id);
  const p2Team = teams.find(t => t.id === p2Id);

  function toggle(side: "p1" | "p2", i: number) {
    const [curr, set] = side === "p1" ? [p1Active, setP1Active] : [p2Active, setP2Active];
    set(curr.includes(i) ? curr.filter(x => x !== i) : curr.length < 2 ? [...curr, i] : [curr[1], i]);
  }

  const canStart = p1Team && p2Team && p1Active.length === 2 && p2Active.length === 2;

  return (
    <div className="max-w-lg mx-auto p-4 space-y-4">
      <h2 className="font-semibold text-lg">Set Up Battle</h2>
      <div className="grid grid-cols-2 gap-4">
        {(["p1", "p2"] as const).map(side => {
          const teamId = side === "p1" ? p1Id : p2Id;
          const team = side === "p1" ? p1Team : p2Team;
          const active = side === "p1" ? p1Active : p2Active;
          return (
            <div key={side} className="space-y-2">
              <p className="text-sm font-medium">{side === "p1" ? "Your Team" : "Opponent Team"}</p>
              <Select value={teamId} onValueChange={v => { side === "p1" ? setP1Id(v ?? "") : setP2Id(v ?? ""); side === "p1" ? setP1Active([]) : setP2Active([]); }}>
                <SelectTrigger><SelectValue placeholder="Select team…" /></SelectTrigger>
                <SelectContent>{teams.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
              </Select>
              {team && <TeamPickPanel team={team} label="Pick 2 active" activeIndices={active} onToggle={i => toggle(side, i)} />}
            </div>
          );
        })}
      </div>
      <Button disabled={!canStart} className="w-full" onClick={() => {
        if (!p1Team || !p2Team || !canStart) return;
        initBattle(p1Team, p2Team, [p1Active[0], p1Active[1]] as [number, number], [p2Active[0], p2Active[1]] as [number, number]);
        onStart();
      }}>
        Start Battle
      </Button>
    </div>
  );
}

// ── Full team display (top section) ───────────────────────────────────────────

function TeamSection({ side, label }: { side: "p1" | "p2"; label: string }) {
  const { state } = useBattleStore();
  if (!state) return null;
  const slots = side === "p1" ? P1_SLOTS : P2_SLOTS;
  return (
    <div className="border rounded-xl p-2 flex flex-col gap-2 min-h-0 overflow-hidden">
      <p className="text-sm font-semibold shrink-0">{label}</p>
      <div className="grid grid-cols-2 gap-1.5 overflow-y-auto">
        {slots.map(slot => {
          const bp = state.active[slot];
          return bp ? <PokemonCard key={slot} bp={bp} isActive={!bp.fainted} /> : null;
        })}
        {state.sides[side].benched.map((bp, i) => (
          <PokemonCard key={`b${i}`} bp={bp} />
        ))}
      </div>
    </div>
  );
}

// ── Active slot card with move/switch composer ─────────────────────────────────

function ActiveSlotCard({ slot }: { slot: SlotId }) {
  const { state, pendingActions, setPendingAction } = useBattleStore();
  const bp = state?.active[slot];

  if (!bp || bp.fainted) {
    return (
      <div className="border-2 border-dashed rounded-lg p-2 flex items-center justify-center min-h-[72px]">
        <span className="text-xs text-muted-foreground">{bp?.fainted ? `${bp.set.species} fainted` : "Empty"}</span>
      </div>
    );
  }

  const pending = pendingActions[slot];
  const side = slot.startsWith("p1") ? "p1" : "p2";
  const oppSlots = (side === "p1" ? P2_SLOTS : P1_SLOTS).filter(s => {
    const t = state?.active[s];
    return t && !t.fainted;
  });
  const benched = state?.sides[side].benched ?? [];

  function selectMove(move: string) {
    setPendingAction(slot, { kind: "move", slot, move, targets: oppSlots });
  }

  function toggleTarget(t: SlotId) {
    if (pending?.kind !== "move") return;
    const mv = pending as Extract<TurnAction, { kind: "move" }>;
    const next = mv.targets.includes(t) ? mv.targets.filter(x => x !== t) : [...mv.targets, t];
    setPendingAction(slot, { ...mv, targets: next });
  }

  const selectedMove = pending?.kind === "move" ? (pending as Extract<TurnAction, { kind: "move" }>) : null;

  return (
    <div className="border rounded-lg p-2 space-y-1.5 bg-card">
      <PokemonCard bp={bp} />
      <div className="grid grid-cols-2 gap-1">
        {bp.set.moves.filter(Boolean).map(m => (
          <Button key={m} size="xs" variant={selectedMove?.move === m ? "default" : "outline"}
            className="h-6 text-xs truncate" onClick={() => selectMove(m!)}>
            {m}
          </Button>
        ))}
      </div>
      {selectedMove && oppSlots.length > 1 && (
        <div className="flex gap-1 flex-wrap">
          <span className="text-xs text-muted-foreground">Target:</span>
          {oppSlots.map(t => {
            const tsp = gen9.species.get(state?.active[t]?.set.species ?? "");
            return (
              <Button key={t} size="xs" variant={selectedMove.targets.includes(t) ? "secondary" : "ghost"}
                className="h-5 text-xs" onClick={() => toggleTarget(t)}>
                {tsp?.name ?? SLOT_LABELS[t]}
              </Button>
            );
          })}
        </div>
      )}
      {selectedMove && (
        <label className="flex items-center gap-1 text-xs cursor-pointer">
          <input type="checkbox" checked={selectedMove.mega ?? false}
            onChange={e => setPendingAction(slot, { ...selectedMove, mega: e.target.checked })} />
          Mega Evolve
        </label>
      )}
      {benched.length > 0 && (
        <div className="flex gap-1 flex-wrap items-center">
          <span className="text-xs text-muted-foreground">→</span>
          {benched.map((b, idx) => {
            const isSel = pending?.kind === "switch" && (pending as Extract<TurnAction, { kind: "switch" }>).toBenchIndex === idx;
            return (
              <Button key={idx} size="xs" variant={isSel ? "default" : "ghost"}
                className="h-6 text-xs"
                onClick={() => setPendingAction(slot, { kind: "switch", slot, toBenchIndex: idx })}>
                {gen9.species.get(b.set.species)?.name ?? b.set.species}
              </Button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Post-faint replacement picker ──────────────────────────────────────────────

function ReplacementPanel() {
  const { state, pendingReplacements, commitReplacement } = useBattleStore();
  if (!state || pendingReplacements.length === 0) return null;

  const slot = pendingReplacements[0];
  const side = slot.startsWith("p1") ? "p1" : "p2";
  const bench = state.sides[side].benched;
  const sideLabel = side === "p1" ? "Your" : "Opponent's";

  return (
    <div className="flex flex-col gap-3 p-1">
      <p className="text-sm font-semibold">
        {sideLabel} Pokémon in {SLOT_LABELS[slot]} fainted — choose a replacement
        {pendingReplacements.length > 1 && ` (${pendingReplacements.length} pending)`}
      </p>
      {bench.length > 0 ? (
        <div className="grid grid-cols-2 gap-2">
          {bench.map((bp, i) => (
            <button key={i} onClick={() => commitReplacement(slot, i)}
              className="rounded-lg border hover:border-primary hover:bg-accent/40 transition-colors text-left">
              <PokemonCard bp={bp} />
            </button>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">No Pokémon available on bench.</p>
      )}
    </div>
  );
}

// ── History log ────────────────────────────────────────────────────────────────

function HistoryLog() {
  const { log, rewindTo } = useBattleStore();
  if (log.length === 0) {
    return <p className="text-xs text-muted-foreground p-3">No turns yet.</p>;
  }
  return (
    <div className="space-y-2 p-2">
      {[...log].reverse().map((entry, i) => {
        const idx = log.length - 1 - i;
        return (
          <div key={idx} className="p-2 border rounded-lg bg-card text-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-medium">Turn {entry.turn}</span>
              <Button size="xs" variant="outline" onClick={() => rewindTo(idx)}>Rewind</Button>
            </div>
            {entry.lines.map((line, j) => <p key={j} className="text-muted-foreground">{line}</p>)}
          </div>
        );
      })}
    </div>
  );
}

// ── Main BattleBoard ───────────────────────────────────────────────────────────

export function BattleBoard() {
  const { state, pendingActions, pendingReplacements, resolveTurn, clearPendingActions, forcedOverrides, setForced } = useBattleStore();
  const { loaded } = useTeamStore();
  const [started, setStarted] = useState(false);

  if (!loaded) return <p className="text-sm text-muted-foreground p-4">Loading teams…</p>;
  if (!started || !state) return <SetupScreen onStart={() => setStarted(true)} />;

  const activeSlots = ALL_SLOTS.filter(s => { const bp = state.active[s]; return bp && !bp.fainted; });
  const allFilled = pendingReplacements.length === 0 && activeSlots.length > 0 && activeSlots.every(s => s in pendingActions);

  return (
    <div className="h-full grid grid-rows-[auto_1fr_1fr] gap-2 overflow-hidden px-2 pb-2">
      {/* Field status strip */}
      <div className="flex items-center gap-2 flex-wrap text-xs pt-1 shrink-0">
        {state.field.weather && <Badge variant="outline">{state.field.weather} {state.field.weatherTurns}t</Badge>}
        {state.field.terrain && <Badge variant="outline">{state.field.terrain} {state.field.terrainTurns}t</Badge>}
        {(state.field.trickRoom ?? 0) > 0 && <Badge variant="secondary">Trick Room {state.field.trickRoom}t</Badge>}
        {(state.sides.p1.tailwind ?? 0) > 0 && <Badge variant="outline">Your Tailwind {state.sides.p1.tailwind}t</Badge>}
        {(state.sides.p2.tailwind ?? 0) > 0 && <Badge variant="outline">Opp Tailwind {state.sides.p2.tailwind}t</Badge>}
        <span className="ml-auto font-medium">Turn {state.turn}</span>
        <Button size="xs" variant="ghost" onClick={() => setStarted(false)}>← Setup</Button>
      </div>

      {/* Row 1: Full team grids */}
      <div className="grid grid-cols-2 gap-2 min-h-0">
        <TeamSection side="p1" label="Your Team" />
        <TeamSection side="p2" label="Opponent Team" />
      </div>

      {/* Row 2: Active battle area + History log */}
      <div className="grid grid-cols-2 gap-2 min-h-0">
        {/* Battle area */}
        <div className="border rounded-xl flex flex-col gap-2 p-2 overflow-y-auto">
          {pendingReplacements.length > 0 ? (
            <ReplacementPanel />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                {P1_SLOTS.map(slot => <ActiveSlotCard key={slot} slot={slot} />)}
              </div>
              <p className="text-center text-xs text-muted-foreground select-none">— vs —</p>
              <div className="grid grid-cols-2 gap-2">
                {P2_SLOTS.map(slot => <ActiveSlotCard key={slot} slot={slot} />)}
              </div>
              <details className="text-xs">
                <summary className="cursor-pointer text-muted-foreground">RNG overrides</summary>
                <div className="mt-1 grid grid-cols-2 gap-1 pt-1">
                  {(["crit", "accuracy", "secondary", "damageRoll", "speedTie"] as const).map(key => (
                    <label key={key} className="flex items-center gap-1">
                      <span className="w-16 capitalize">{key}:</span>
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
              <div className="flex gap-2 mt-auto">
                <Button onClick={resolveTurn} disabled={!allFilled} className="flex-1">
                  Simulate Turn {state.turn}
                </Button>
                <Button variant="outline" size="sm" onClick={clearPendingActions}>Clear</Button>
              </div>
            </>
          )}
        </div>

        {/* History log */}
        <div className="border rounded-xl flex flex-col min-h-0 overflow-hidden">
          <p className="text-sm font-semibold px-3 pt-2 shrink-0">Simulation history log</p>
          <ScrollArea className="flex-1">
            <HistoryLog />
          </ScrollArea>
        </div>
      </div>
    </div>
  );
}
