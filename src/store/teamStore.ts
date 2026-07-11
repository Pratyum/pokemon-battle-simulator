import { create } from "zustand";
import { v4 as uuidv4 } from "uuid";
import { Team } from "@/types";
import { db } from "@/lib/db";
import { Sets, Teams } from "@pkmn/sets";

interface TeamStore {
  teams: Team[];
  activeTeamId: string | null;
  loaded: boolean;

  load: () => Promise<void>;
  saveTeam: (team: Team) => Promise<void>;
  deleteTeam: (id: string) => Promise<void>;
  duplicateTeam: (id: string) => Promise<Team>;
  setActiveTeam: (id: string | null) => void;
  importFromPaste: (text: string) => Promise<Team | null>;
  exportToPaste: (team: Team) => string;
  exportToJson: (team: Team) => string;
  importFromJson: (json: string) => Promise<Team | null>;
}

export const useTeamStore = create<TeamStore>((set, get) => ({
  teams: [],
  activeTeamId: null,
  loaded: false,

  load: async () => {
    const teams = await db.teams.orderBy("updatedAt").reverse().toArray();
    set({ teams, loaded: true });
  },

  saveTeam: async (team) => {
    await db.teams.put(team);
    set(s => ({
      teams: s.teams.some(t => t.id === team.id)
        ? s.teams.map(t => t.id === team.id ? team : t)
        : [team, ...s.teams],
    }));
  },

  deleteTeam: async (id) => {
    await db.teams.delete(id);
    set(s => ({ teams: s.teams.filter(t => t.id !== id), activeTeamId: s.activeTeamId === id ? null : s.activeTeamId }));
  },

  duplicateTeam: async (id) => {
    const orig = get().teams.find(t => t.id === id);
    if (!orig) throw new Error("Team not found");
    const copy: Team = {
      ...orig,
      id: uuidv4(),
      name: `${orig.name} (copy)`,
      members: orig.members.map(m => ({ ...m, id: uuidv4() })),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    await get().saveTeam(copy);
    return copy;
  },

  setActiveTeam: (id) => set({ activeTeamId: id }),

  importFromPaste: async (text) => {
    try {
      const parsed = Teams.fromString(text);
      if (!parsed || parsed.length === 0) return null;
      const teamObj = parsed[0];
      const sets = teamObj?.team;
      if (!sets || sets.length === 0) return null;
      const members = sets.map((s: { species?: string; ability?: string; item?: string; nature?: string; evs?: Record<string, number>; ivs?: Record<string, number>; gender?: string; moves?: string[] }) => ({
        id: uuidv4(),
        species: s.species?.toLowerCase().replace(/[^a-z0-9]/g, "") ?? "",
        forme: s.species?.includes("-") ? s.species : undefined,
        ability: s.ability ?? "",
        item: s.item,
        nature: s.nature?.toLowerCase() ?? "hardy",
        evs: { hp: s.evs?.hp ?? 0, atk: s.evs?.atk ?? 0, def: s.evs?.def ?? 0, spa: s.evs?.spa ?? 0, spd: s.evs?.spd ?? 0, spe: s.evs?.spe ?? 0 },
        ivs: { hp: s.ivs?.hp ?? 31, atk: s.ivs?.atk ?? 31, def: s.ivs?.def ?? 31, spa: s.ivs?.spa ?? 31, spd: s.ivs?.spd ?? 31, spe: s.ivs?.spe ?? 31 },
        level: 50 as const,
        gender: (s.gender as "M" | "F" | "N" | undefined),
        moves: (s.moves ?? []).slice(0, 4) as [string?, string?, string?, string?],
      }));
      const team: Team = { id: uuidv4(), name: "Imported Team", members, createdAt: Date.now(), updatedAt: Date.now() };
      await get().saveTeam(team);
      return team;
    } catch { return null; }
  },

  exportToPaste: (team) => {
    return team.members.map(m => Sets.exportSet({
      species: m.species,
      ability: m.ability,
      item: m.item,
      nature: m.nature,
      evs: m.evs,
      ivs: m.ivs,
      level: 50,
      gender: m.gender,
      moves: (m.moves.filter(Boolean) as string[]),
    })).join("\n\n");
  },

  exportToJson: (team) => JSON.stringify(team, null, 2),

  importFromJson: async (json) => {
    try {
      const parsed = JSON.parse(json) as Team;
      if (!parsed.id || !Array.isArray(parsed.members)) return null;
      const team: Team = { ...parsed, id: uuidv4(), updatedAt: Date.now() };
      await get().saveTeam(team);
      return team;
    } catch { return null; }
  },
}));
