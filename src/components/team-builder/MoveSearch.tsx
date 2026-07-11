"use client";
import { useState } from "react";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { buttonVariants } from "@/components/ui/button";
import { gen9 } from "@/lib/dex";
import { cn } from "@/lib/utils";

interface Props {
  species: string;
  value?: string;
  onChange: (move: string) => void;
  placeholder?: string;
}

let _allMoves: string[] | null = null;
function getAllMoves(): string[] {
  if (_allMoves) return _allMoves;
  _allMoves = [...gen9.moves].map(m => m.name).sort();
  return _allMoves;
}

export function MoveSearch({ value, onChange, placeholder = "Select move…" }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const moves = getAllMoves();
  const filtered = query.length < 2
    ? moves.slice(0, 50)
    : moves.filter(m => m.toLowerCase().includes(query.toLowerCase())).slice(0, 50);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={cn(buttonVariants({ variant: "outline", size: "sm" }), "w-full justify-start text-sm truncate")}>
        {value || placeholder}
      </PopoverTrigger>
      <PopoverContent className="p-0 w-64" align="start">
        <Command>
          <CommandInput placeholder="Search moves…" value={query} onValueChange={setQuery} />
          <CommandList>
            <CommandEmpty>No moves found.</CommandEmpty>
            <CommandGroup>
              {filtered.map(m => (
                <CommandItem key={m} value={m} onSelect={() => { onChange(m); setOpen(false); setQuery(""); }}>
                  {m}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
