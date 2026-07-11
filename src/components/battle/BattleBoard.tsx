"use client";
import { useState } from "react";
import { useBattleStore } from "@/store/battleStore";
import { useTeamStore } from "@/store/teamStore";
import { PokemonCard } from "./PokemonCard";
import { TurnComposer } from "./TurnComposer";
import { Team, SlotId } from "@/types";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const P1_SLOTS: SlotId[] = ["p1a", "p1b"];
const P2_SLOTS: SlotId[] = ["p2a", "p2b"];

function TeamPanel({ team, label, activeIndices, onToggleActive }: {
  team: Team;
  label: string;
  activeIndices: number[];
  onToggleActive: (i: number) => void;
}) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold">{label}</h3>
      <div className="grid grid-cols-2 gap-1.5">
        {team.members.map((m, i) => {
          const isActive = activeIndices.includes(i);
          return (
            <button key={m.id} onClick={() => onToggleActive(i)}
              className={`p-1.5 rounded border text-left transition-colors text-xs ${isActive ? "border-primary bg-accent" : "border-border hover:bg-accent/30"}`}>
              <span className="font-medium">{m.species}</span>
              {isActive && <Badge className="ml-1 text-xs py-0">Active</Badge>}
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
  const [p1TeamId, setP1TeamId] = useState<string>("");
  const [p2TeamId, setP2TeamId] = useState<string>("");
  const [p1Active, setP1Active] = useState<number[]>([]);
  const [p2Active, setP2Active] = useState<number[]>([]);

  const p1Team = teams.find(t => t.id === p1TeamId);
  const p2Team = teams.find(t => t.id === p2TeamId);

  function toggleActive(side: "p1" | "p2", i: number) {
    const setter = side === "p1" ? setP1Active : setP2Active;
    const curr = side === "p1" ? p1Active : p2Active;
    setter(curr.includes(i) ? curr.filter(x => x !== i) : curr.length < 2 ? [...curr, i] : [curr[1], i]);
  }

  const canStart = p1Team && p2Team && p1Active.length === 2 && p2Active.length === 2;

  function handleStart() {
    if (!p1Team || !p2Team || !canStart) return;
    initBattle(p1Team, p2Team, [p1Active[0], p1Active[1]] as [number, number], [p2Active[0], p2Active[1]] as [number, number]);
    onStart();
  }

  return (
    <div className="space-y-4 max-w-lg mx-auto">
      <h2 className="font-semibold text-lg">Set Up Battle</h2>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <p className="text-sm font-medium">Your Team</p>
          <Select value={p1TeamId} onValueChange={v => { setP1TeamId(v ?? ""); setP1Active([]); }}>
            <SelectTrigger><SelectValue placeholder="Select team…" /></SelectTrigger>
            <SelectContent>{teams.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
          </Select>
          {p1Team && <TeamPanel team={p1Team} label="Pick 2 active" activeIndices={p1Active} onToggleActive={i => toggleActive("p1", i)} />}
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">Opponent Team</p>
          <Select value={p2TeamId} onValueChange={v => { setP2TeamId(v ?? ""); setP2Active([]); }}>
            <SelectTrigger><SelectValue placeholder="Select team…" /></SelectTrigger>
            <SelectContent>{teams.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
          </Select>
          {p2Team && <TeamPanel team={p2Team} label="Pick 2 active" activeIndices={p2Active} onToggleActive={i => toggleActive("p2", i)} />}
        </div>
      </div>
      <Button onClick={handleStart} disabled={!canStart} className="w-full">Start Battle Sandbox</Button>
    </div>
  );
}

function HistoryLog() {
  const { log, rewindTo } = useBattleStore();
  if (log.length === 0) return <p className="text-xs text-muted-foreground">No turns yet.</p>;

  return (
    <ScrollArea className="flex-1">
      <div className="space-y-2">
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
    </ScrollArea>
  );
}

export function BattleBoard() {
  const { state } = useBattleStore();
  const { loaded, teams } = useTeamStore();
  const [started, setStarted] = useState(false);

  if (!loaded) return <p className="text-muted-foreground text-sm">Loading teams…</p>;
  if (!started || !state) return <SetupScreen onStart={() => setStarted(true)} />;

  return (
    <div className="h-full flex flex-col gap-3">
      {/* Field status */}
      <div className="flex gap-2 flex-wrap text-xs shrink-0">
        {state.field.weather && <Badge variant="outline">{state.field.weather} {state.field.weatherTurns}t</Badge>}
        {state.field.terrain && <Badge variant="outline">{state.field.terrain} {state.field.terrainTurns}t</Badge>}
        {(state.field.trickRoom ?? 0) > 0 && <Badge variant="secondary">Trick Room {state.field.trickRoom}t</Badge>}
        {(state.sides.p1.tailwind ?? 0) > 0 && <Badge variant="outline">P1 Tailwind {state.sides.p1.tailwind}t</Badge>}
        {(state.sides.p2.tailwind ?? 0) > 0 && <Badge variant="outline">P2 Tailwind {state.sides.p2.tailwind}t</Badge>}
        <span className="text-muted-foreground ml-auto">Turn {state.turn}</span>
      </div>

      <div className="flex-1 overflow-hidden grid grid-cols-[1fr_auto_1fr] gap-3 min-h-0">
        {/* Active 2v2 area */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground">Your Active</p>
          {P1_SLOTS.map(slot => {
            const bp = state.active[slot];
            return bp ? <PokemonCard key={slot} bp={bp} /> : <div key={slot} className="h-16 border border-dashed rounded-lg" />;
          })}
          <p className="text-xs text-muted-foreground mt-2">Bench</p>
          {state.sides.p1.benched.map((bp, i) => <PokemonCard key={i} bp={bp} />)}
        </div>

        {/* Center: Composer + History */}
        <div className="w-72 flex flex-col gap-3 min-h-0">
          <TurnComposer />
          <div className="flex-1 min-h-0 flex flex-col">
            <p className="text-xs font-semibold mb-1 shrink-0">History</p>
            <HistoryLog />
          </div>
        </div>

        {/* Opponent */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground">Opponent Active</p>
          {P2_SLOTS.map(slot => {
            const bp = state.active[slot];
            return bp ? <PokemonCard key={slot} bp={bp} /> : <div key={slot} className="h-16 border border-dashed rounded-lg" />;
          })}
          <p className="text-xs text-muted-foreground mt-2">Bench</p>
          {state.sides.p2.benched.map((bp, i) => <PokemonCard key={i} bp={bp} />)}
        </div>
      </div>

      <Button size="sm" variant="outline" className="shrink-0 self-start" onClick={() => setStarted(false)}>
        ← Back to Setup
      </Button>
    </div>
  );
}
