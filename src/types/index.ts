export type StatKey = "hp" | "atk" | "def" | "spa" | "spd" | "spe";
export type StatTable = Record<StatKey, number>;

export interface PokemonSet {
  id: string;
  species: string;
  forme?: string;
  ability: string;
  item?: string;
  nature: string;
  evs: StatTable;
  ivs: StatTable;
  level: 50;
  gender?: "M" | "F" | "N";
  moves: [string?, string?, string?, string?];
}

export interface Team {
  id: string;
  name: string;
  members: PokemonSet[];
  createdAt: number;
  updatedAt: number;
}

export interface BattlePokemon {
  set: PokemonSet;
  currentHp: number;
  maxHp: number;
  status?: "brn" | "par" | "psn" | "tox" | "slp" | "frz";
  boosts: Partial<Record<StatKey | "acc" | "eva", number>>;
  volatiles: string[];
  fainted: boolean;
  megaEvolved?: boolean;
}

export type SlotId = "p1a" | "p1b" | "p2a" | "p2b";

export interface SideState {
  benched: BattlePokemon[];
  screens: { reflect?: number; lightscreen?: number; auroraveil?: number };
  hasUsedMega: boolean;
  tailwind?: number;
}

export interface FieldState {
  weather?: "sun" | "rain" | "sand" | "snow";
  weatherTurns?: number;
  terrain?: "electric" | "grassy" | "misty" | "psychic";
  terrainTurns?: number;
  trickRoom?: number;
  gravity?: number;
}

export interface BattleState {
  active: Record<SlotId, BattlePokemon | null>;
  sides: { p1: SideState; p2: SideState };
  field: FieldState;
  turn: number;
}

export type TurnActionKind = "move" | "switch" | "pass";

export type TurnAction =
  | { kind: "move"; slot: SlotId; move: string; targets: SlotId[]; mega?: boolean }
  | { kind: "switch"; slot: SlotId; toBenchIndex: number }
  | { kind: "pass"; slot: SlotId };

export type RngNodeKind =
  | "accuracy"
  | "crit"
  | "damageRoll"
  | "secondary"
  | "statusProc"
  | "paraImmobilize"
  | "confusionHit"
  | "speedTie"
  | "multiHit"
  | "flinch";

export interface RngNodeRequest {
  kind: RngNodeKind;
  context: Record<string, unknown>;
}
export type RngValue = number | boolean;
export interface RngResolution {
  request: RngNodeRequest;
  value: RngValue;
  mode: "forced" | "policy" | "seeded";
}

export interface TurnLogEntry {
  turn: number;
  lines: string[];
  rngLog: RngResolution[];
  snapshot: BattleState;
}

export interface LegalityError {
  field: string;
  message: string;
}

export const DEFAULT_IVS: StatTable = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 };
export const DEFAULT_EVS: StatTable = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
export const STAT_KEYS: StatKey[] = ["hp", "atk", "def", "spa", "spd", "spe"];
export const STAT_LABELS: Record<StatKey, string> = {
  hp: "HP", atk: "Atk", def: "Def", spa: "SpA", spd: "SpD", spe: "Spe",
};
