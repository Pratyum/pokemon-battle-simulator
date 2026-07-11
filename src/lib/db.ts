import Dexie, { type EntityTable } from "dexie";
import { Team, TurnLogEntry, BattleState } from "@/types";

export interface SavedSession {
  id: string;
  name: string;
  p1Team: Team;
  p2Team: Team;
  snapshots: BattleState[];
  log: TurnLogEntry[];
  updatedAt: number;
}

export interface AppSetting {
  key: string;
  value: unknown;
}

class PokemonSimDb extends Dexie {
  teams!: EntityTable<Team, "id">;
  sessions!: EntityTable<SavedSession, "id">;
  settings!: EntityTable<AppSetting, "key">;

  constructor() {
    super("pokemon-sim");
    this.version(1).stores({
      teams: "id, name, updatedAt",
      sessions: "id, name, updatedAt",
      settings: "key",
    });
  }
}

export const db = new PokemonSimDb();
