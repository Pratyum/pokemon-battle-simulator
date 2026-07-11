"use client";
import { useState } from "react";
import { v4 as uuidv4 } from "uuid";
import { PokemonSet, Team, DEFAULT_EVS, DEFAULT_IVS } from "@/types";
import { SetEditor } from "./SetEditor";
import { validateTeam } from "@/lib/legality";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { artUrl } from "@/lib/artResolver";
import { gen9 } from "@/lib/dex";

function blankSet(): PokemonSet {
  return {
    id: uuidv4(),
    species: "",
    ability: "",
    nature: "hardy",
    evs: { ...DEFAULT_EVS },
    ivs: { ...DEFAULT_IVS },
    level: 50,
    moves: [undefined, undefined, undefined, undefined],
  };
}

function blankTeam(): Team {
  return {
    id: uuidv4(),
    name: "New Team",
    members: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

interface Props {
  team: Team;
  onChange: (team: Team) => void;
}

export function TeamBuilder({ team, onChange }: Props) {
  const [activeIdx, setActiveIdx] = useState(0);
  const errors = validateTeam(team.members);

  function update(patch: Partial<Team>) {
    onChange({ ...team, ...patch, updatedAt: Date.now() });
  }

  function addMember() {
    if (team.members.length >= 6) return;
    const members = [...team.members, blankSet()];
    setActiveIdx(members.length - 1);
    update({ members });
  }

  function removeMember(idx: number) {
    const members = team.members.filter((_, i) => i !== idx);
    setActiveIdx(Math.min(activeIdx, members.length - 1));
    update({ members });
  }

  function patchMember(idx: number, patch: Partial<PokemonSet>) {
    const members = team.members.map((m, i) => i === idx ? { ...m, ...patch } : m);
    update({ members });
  }

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Team summary bar */}
      <div className="flex items-center gap-2 flex-wrap">
        <input
          className="font-semibold text-lg bg-transparent border-b border-transparent hover:border-border focus:border-border focus:outline-none px-1"
          value={team.name}
          onChange={e => update({ name: e.target.value })}
        />
        <div className="flex gap-1 ml-2">
          {team.members.map((m, i) => {
            const sp = m.species ? gen9.species.get(m.species) : null;
            return (
              <button key={m.id} onClick={() => setActiveIdx(i)} className={`rounded-full border-2 ${i === activeIdx ? "border-primary" : "border-transparent"}`}>
                {sp
                  ? <img src={artUrl(sp.num)} alt={sp.name} className="w-8 h-8 object-contain" title={sp.name} />
                  : <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-xs">{i + 1}</div>
                }
              </button>
            );
          })}
        </div>
        <Button size="sm" variant="outline" onClick={addMember} disabled={team.members.length >= 6} className="ml-auto">
          + Add
        </Button>
        {errors.filter(e => !e.field.startsWith("members[")).map((e, i) => (
          <Badge key={i} variant="destructive" className="text-xs">{e.message}</Badge>
        ))}
      </div>

      {/* Member editor */}
      {team.members.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">
          Add up to 6 Pokémon to build your team.
        </div>
      ) : (
        <div className="flex-1 overflow-hidden flex gap-4">
          <ScrollArea className="flex-1">
            <SetEditor
              set={team.members[activeIdx]}
              onChange={patch => patchMember(activeIdx, patch)}
            />
          </ScrollArea>
          <div className="flex flex-col gap-1 w-32 shrink-0">
            {team.members.map((m, i) => {
              const sp = m.species ? gen9.species.get(m.species) : null;
              return (
                <div key={m.id} className={`flex items-center gap-1 p-1 rounded cursor-pointer border text-xs ${i === activeIdx ? "border-primary bg-accent" : "border-transparent hover:bg-accent/50"}`} onClick={() => setActiveIdx(i)}>
                  {sp ? <img src={artUrl(sp.num)} alt="" className="w-6 h-6 object-contain" /> : <div className="w-6 h-6" />}
                  <span className="truncate">{sp?.name ?? `Slot ${i + 1}`}</span>
                  <button onClick={e => { e.stopPropagation(); removeMember(i); }} className="ml-auto text-muted-foreground hover:text-destructive">×</button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export { blankTeam };
