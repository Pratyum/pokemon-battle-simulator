"use client";
import { useState } from "react";
import { PokemonSet, StatKey, STAT_KEYS, STAT_LABELS } from "@/types";
import { gen9 } from "@/lib/dex";
import { calcAllStats, NATURES } from "@/lib/stats";
import { validateSet } from "@/lib/legality";
import { artUrl } from "@/lib/artResolver";
import { SpeciesSearch } from "./SpeciesSearch";
import { MoveSearch } from "./MoveSearch";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { buttonVariants } from "@/components/ui/button";
import { MEGA_STONES } from "@smogon/calc";
import { cn } from "@/lib/utils";

interface Props {
  set: PokemonSet;
  onChange: (patch: Partial<PokemonSet>) => void;
}

function ItemSearch({ value, onChange }: { value?: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const items = [...gen9.items].map(i => i.name).sort();
  const filtered = query.length < 2
    ? items.slice(0, 50)
    : items.filter(i => i.toLowerCase().includes(query.toLowerCase())).slice(0, 50);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={cn(buttonVariants({ variant: "outline", size: "sm" }), "w-full justify-start text-sm truncate")}>
        {value || "Select item…"}
      </PopoverTrigger>
      <PopoverContent className="p-0 w-64" align="start">
        <Command>
          <CommandInput placeholder="Search items…" value={query} onValueChange={setQuery} />
          <CommandList>
            <CommandEmpty>No items found.</CommandEmpty>
            <CommandGroup>
              {filtered.map(item => (
                <CommandItem key={item} value={item} onSelect={() => { onChange(item); setOpen(false); setQuery(""); }}>
                  {item}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export function SetEditor({ set, onChange }: Props) {
  const evSum = Object.values(set.evs).reduce((a, b) => a + b, 0);
  const remaining = 510 - evSum;
  const finalStats = set.species ? calcAllStats(set.species, set.ivs, set.evs, set.nature) : null;
  const errors = validateSet(set);
  const sp = set.species ? gen9.species.get(set.species) : null;
  const abilities = sp ? [...new Set(Object.values(sp.abilities) as string[])].filter(Boolean) : [];
  const isMega = set.item ? (set.item in MEGA_STONES) : false;

  function patchEv(stat: StatKey, raw: number) {
    const capped = Math.min(raw, set.evs[stat] + Math.max(0, remaining), 252);
    onChange({ evs: { ...set.evs, [stat]: Math.max(0, capped) } });
  }

  function patchMove(idx: number, move: string) {
    const moves = [...set.moves] as [string?, string?, string?, string?];
    moves[idx] = move;
    onChange({ moves });
  }

  return (
    <div className="space-y-3 p-4 rounded-lg border bg-card text-card-foreground">
      <div className="flex items-center gap-3">
        {sp && <img src={artUrl(sp.num)} alt={sp.name} className="w-16 h-16 object-contain shrink-0" />}
        <div className="flex-1 min-w-0 space-y-1">
          <SpeciesSearch value={set.species} onChange={s => onChange({ species: s, ability: "", moves: [undefined, undefined, undefined, undefined] })} />
          {isMega && <Badge variant="secondary">Mega</Badge>}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div>
          <p className="text-xs text-muted-foreground mb-1">Ability</p>
          <Select value={set.ability} onValueChange={v => onChange({ ability: v ?? "" })}>
            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Ability" /></SelectTrigger>
            <SelectContent>{abilities.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <p className="text-xs text-muted-foreground mb-1">Nature</p>
          <Select value={set.nature} onValueChange={v => onChange({ nature: v ?? "hardy" })}>
            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Nature" /></SelectTrigger>
            <SelectContent>{NATURES.map(n => <SelectItem key={n} value={n}>{n.charAt(0).toUpperCase() + n.slice(1)}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <p className="text-xs text-muted-foreground mb-1">Gender</p>
          <Select value={set.gender ?? ""} onValueChange={v => onChange({ gender: (v as "M" | "F" | "N") || undefined })}>
            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="M">Male</SelectItem>
              <SelectItem value="F">Female</SelectItem>
              <SelectItem value="N">Genderless</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div>
        <p className="text-xs text-muted-foreground mb-1">Item</p>
        <ItemSearch value={set.item} onChange={v => onChange({ item: v })} />
      </div>

      <div>
        <p className="text-xs text-muted-foreground mb-1">Moves</p>
        <div className="grid grid-cols-2 gap-1">
          {([0, 1, 2, 3] as const).map(i => (
            <MoveSearch key={i} species={set.species} value={set.moves[i]} onChange={m => patchMove(i, m)} placeholder={`Move ${i + 1}`} />
          ))}
        </div>
      </div>

      <div>
        <div className="flex justify-between items-center mb-1">
          <p className="text-xs text-muted-foreground">EVs</p>
          <Badge variant={remaining < 0 ? "destructive" : "outline"} className="text-xs">{remaining} remaining</Badge>
        </div>
        {STAT_KEYS.map(stat => (
          <div key={stat} className="flex items-center gap-2 py-0.5">
            <span className="text-xs w-8 text-muted-foreground shrink-0">{STAT_LABELS[stat]}</span>
            <Slider
              min={0} max={252} step={4}
              value={[set.evs[stat]]}
              onValueChange={(v) => patchEv(stat, Array.isArray(v) ? v[0] : v)}
              className="flex-1"
            />
            <span className="text-xs w-7 text-right tabular-nums">{set.evs[stat]}</span>
            {finalStats && <span className="text-xs w-9 text-right text-muted-foreground tabular-nums">{finalStats[stat]}</span>}
          </div>
        ))}
      </div>

      {errors.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {errors.map((e, i) => <Badge key={i} variant="destructive" className="text-xs">{e.message}</Badge>)}
        </div>
      )}
    </div>
  );
}
