"use client";
import { BattlePokemon, StatKey } from "@/types";
import { artUrl } from "@/lib/artResolver";
import { gen9 } from "@/lib/dex";
import { Badge } from "@/components/ui/badge";

const STATUS_COLORS: Record<string, string> = {
  brn: "bg-orange-500", par: "bg-yellow-400", psn: "bg-purple-500",
  tox: "bg-purple-700", slp: "bg-blue-400", frz: "bg-cyan-400",
};

const BOOST_LABELS: Partial<Record<StatKey | "acc" | "eva", string>> = {
  atk: "Atk", def: "Def", spa: "SpA", spd: "SpD", spe: "Spe", acc: "Acc", eva: "Eva",
};

interface Props {
  bp: BattlePokemon;
  isActive?: boolean;
  onClick?: () => void;
}

export function PokemonCard({ bp, isActive, onClick }: Props) {
  const sp = gen9.species.get(bp.set.species);
  const hpPct = bp.maxHp > 0 ? (bp.currentHp / bp.maxHp) * 100 : 0;
  const hpColor = hpPct > 50 ? "bg-green-500" : hpPct > 20 ? "bg-yellow-400" : "bg-red-500";

  return (
    <div
      onClick={onClick}
      className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition-colors ${isActive ? "border-primary bg-accent" : "border-border hover:bg-accent/50"} ${bp.fainted ? "opacity-40" : ""}`}
    >
      {sp && (
        <img src={artUrl(sp.num)} alt={sp.name} className="w-10 h-10 object-contain shrink-0" />
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1 flex-wrap">
          <span className="text-xs font-medium truncate">{sp?.name ?? bp.set.species}</span>
          {bp.set.item && <span className="text-xs text-muted-foreground">@ {bp.set.item}</span>}
          {bp.status && (
            <span className={`text-xs text-white px-1 rounded ${STATUS_COLORS[bp.status] ?? "bg-gray-500"}`}>
              {bp.status.toUpperCase()}
            </span>
          )}
          {bp.megaEvolved && <Badge variant="secondary" className="text-xs py-0">Mega</Badge>}
        </div>
        <div className="mt-1">
          <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
            <div className={`h-full rounded-full transition-all ${hpColor}`} style={{ width: `${hpPct}%` }} />
          </div>
          <span className="text-xs text-muted-foreground">{bp.currentHp}/{bp.maxHp}</span>
        </div>
        {Object.entries(bp.boosts).filter(([, v]) => v !== 0).length > 0 && (
          <div className="flex gap-1 flex-wrap mt-0.5">
            {Object.entries(bp.boosts).filter(([, v]) => v !== 0).map(([stat, val]) => (
              <span key={stat} className={`text-xs ${(val as number) > 0 ? "text-green-500" : "text-red-400"}`}>
                {BOOST_LABELS[stat as StatKey]}:{(val as number) > 0 ? "+" : ""}{val}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
