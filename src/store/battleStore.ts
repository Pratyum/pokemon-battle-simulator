import { create } from "zustand";
import { BattleState, TurnAction, TurnLogEntry, Team, SlotId, RngValue } from "@/types";
import { RngController, RngPolicy, DEFAULT_POLICY, ForcedOverrides } from "@/lib/rng";
import { resolveTurn, makeInitialBattleState, performForcedSwitch } from "@/lib/turnResolver";
import { db, SavedSession } from "@/lib/db";
import { v4 as uuidv4 } from "uuid";

interface BattleStore {
  state: BattleState | null;
  log: TurnLogEntry[];
  p1Team: Team | null;
  p2Team: Team | null;
  sessionId: string;

  pendingActions: Partial<Record<SlotId, TurnAction>>;
  pendingReplacements: SlotId[];
  forcedOverrides: ForcedOverrides;
  rngPolicy: RngPolicy;

  initBattle: (p1: Team, p2: Team, p1Active: [number, number], p2Active: [number, number]) => void;
  setPendingAction: (slot: SlotId, action: TurnAction) => void;
  clearPendingActions: () => void;
  setForced: (key: string, value: RngValue | undefined) => void;
  setRngPolicy: (policy: Partial<RngPolicy>) => void;
  resolveTurn: () => void;
  rewindTo: (turnIndex: number) => void;
  commitReplacement: (slot: SlotId, benchIdx: number) => void;
  saveSession: (name: string) => Promise<void>;
}

export const useBattleStore = create<BattleStore>((set, get) => ({
  state: null,
  log: [],
  p1Team: null,
  p2Team: null,
  sessionId: uuidv4(),
  pendingActions: {},
  pendingReplacements: [],
  forcedOverrides: {},
  rngPolicy: DEFAULT_POLICY,

  initBattle: (p1, p2, p1Active, p2Active) => {
    const state = makeInitialBattleState(
      p1.members,
      p2.members,
      p1Active as [0|1|2|3|4|5, 0|1|2|3|4|5],
      p2Active as [0|1|2|3|4|5, 0|1|2|3|4|5],
    );
    set({ state, log: [], p1Team: p1, p2Team: p2, sessionId: uuidv4(), pendingActions: {}, pendingReplacements: [], forcedOverrides: {} });
  },

  setPendingAction: (slot, action) => set(s => ({ pendingActions: { ...s.pendingActions, [slot]: action } })),
  clearPendingActions: () => set({ pendingActions: {} }),

  setForced: (key, value) => set(s => ({
    forcedOverrides: value === undefined
      ? Object.fromEntries(Object.entries(s.forcedOverrides).filter(([k]) => k !== key))
      : { ...s.forcedOverrides, [key]: value },
  })),

  setRngPolicy: (patch) => set(s => ({ rngPolicy: { ...s.rngPolicy, ...patch } })),

  resolveTurn: () => {
    const { state, pendingActions, forcedOverrides, rngPolicy, log } = get();
    if (!state) return;

    const actions = Object.values(pendingActions) as TurnAction[];
    const rng = new RngController(rngPolicy, forcedOverrides);
    const { state: next, entry } = resolveTurn(state, actions, rng);

    // Detect fainted active slots where the side still has bench members
    const pendingReplacements = (["p1a", "p1b", "p2a", "p2b"] as SlotId[]).filter(slot => {
      const bp = next.active[slot];
      const side = slot.startsWith("p1") ? "p1" : "p2";
      return bp?.fainted && next.sides[side].benched.length > 0;
    });

    set({ state: next, log: [...log, entry], pendingActions: {}, forcedOverrides: {}, pendingReplacements });
  },

  rewindTo: (turnIndex) => {
    const { log } = get();
    if (turnIndex < 0 || turnIndex >= log.length) return;
    const entry = log[turnIndex];
    set({ state: JSON.parse(JSON.stringify(entry.snapshot)), log: log.slice(0, turnIndex), pendingActions: {}, pendingReplacements: [] });
  },

  commitReplacement: (slot, benchIdx) => {
    const { state, pendingReplacements } = get();
    if (!state) return;
    const lines: string[] = [];
    const next = performForcedSwitch(state, slot, benchIdx, lines);
    set({ state: next, pendingReplacements: pendingReplacements.filter(s => s !== slot) });
  },

  saveSession: async (name) => {
    const { state, log, p1Team, p2Team, sessionId } = get();
    if (!state || !p1Team || !p2Team) return;
    const session: SavedSession = {
      id: sessionId,
      name,
      p1Team, p2Team,
      snapshots: log.map(e => e.snapshot),
      log,
      updatedAt: Date.now(),
    };
    await db.sessions.put(session);
  },
}));
