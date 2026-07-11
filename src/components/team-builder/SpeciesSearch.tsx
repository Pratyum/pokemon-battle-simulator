"use client";
import { useState } from "react";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { buttonVariants } from "@/components/ui/button";
import { gen9 } from "@/lib/dex";
import { artUrl } from "@/lib/artResolver";
import { cn } from "@/lib/utils";

interface Props {
  value: string;
  onChange: (species: string) => void;
}

interface SpeciesEntry { id: string; name: string; num: number }

let _cache: SpeciesEntry[] | null = null;
function getSpeciesList(): SpeciesEntry[] {
  if (_cache) return _cache;
  const out: SpeciesEntry[] = [];
  for (const sp of gen9.species) {
    if (sp.num > 0 && !sp.id.includes("-")) out.push({ id: sp.id, name: sp.name, num: sp.num });
  }
  _cache = out.sort((a, b) => a.num - b.num);
  return _cache;
}

export function SpeciesSearch({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const list = getSpeciesList();
  const filtered = query.length < 2
    ? list.slice(0, 50)
    : list.filter(s => s.name.toLowerCase().includes(query.toLowerCase())).slice(0, 50);
  const selected = value ? list.find(s => s.id === value) : null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={cn(buttonVariants({ variant: "outline" }), "w-full justify-start gap-2")}>
        {selected ? (
          <>
            <img src={artUrl(selected.num)} alt={selected.name} className="w-6 h-6 object-contain" />
            {selected.name}
          </>
        ) : "Select species…"}
      </PopoverTrigger>
      <PopoverContent className="p-0 w-72" align="start">
        <Command>
          <CommandInput placeholder="Search species…" value={query} onValueChange={setQuery} />
          <CommandList>
            <CommandEmpty>No species found.</CommandEmpty>
            <CommandGroup>
              {filtered.map(sp => (
                <CommandItem key={sp.id} value={sp.id}
                  onSelect={() => { onChange(sp.id); setOpen(false); setQuery(""); }}
                  className="flex items-center gap-2"
                >
                  <img src={artUrl(sp.num)} alt={sp.name} className="w-8 h-8 object-contain" />
                  <span className="text-sm">{sp.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
