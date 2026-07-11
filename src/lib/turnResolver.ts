import {
  BattleState, BattlePokemon, TurnAction, TurnLogEntry,
  SlotId, SideState, FieldState, PokemonSet, StatTable,
} from "@/types";
import { RngController } from "./rng";
import { calcDamage } from "./calcAdapter";
import { gen9 } from "./dex";
import { calcStat } from "./stats";
import { CHAMPIONS_RATES } from "@/config/championsRates";
import { MEGA_STONES } from "@smogon/calc";

// ── Helpers ──────────────────────────────────────────────────────────────────

function sideOf(slot: SlotId): "p1" | "p2" { return slot.startsWith("p1") ? "p1" : "p2"; }
function oppSide(side: "p1" | "p2"): "p1" | "p2" { return side === "p1" ? "p2" : "p1"; }

function effectiveSpe(bp: BattlePokemon): number {
  const { set } = bp;
  const sp = gen9.species.get(set.species);
  const base = sp?.baseStats.spe ?? 50;
  let spe = calcStat(base, set.ivs.spe, set.evs.spe, 50, set.nature, "spe");
  // Boost stages
  const stage = bp.boosts.spe ?? 0;
  spe = stage >= 0 ? Math.floor(spe * (2 + stage) / 2) : Math.floor(spe * 2 / (2 - stage));
  // Paralysis halves speed (Champions)
  if (bp.status === "par") spe = Math.floor(spe / 2);
  // Tailwind doubles
  // (applied by caller)
  return spe;
}

function getMoveData(name: string) {
  return gen9.moves.get(name.toLowerCase().replace(/[\s-]/g, ""));
}

function canAct(bp: BattlePokemon, volatiles: string[]): boolean {
  if (bp.fainted) return false;
  if (volatiles.includes("protect")) return false;
  return true;
}

function applyDamage(bp: BattlePokemon, dmg: number): BattlePokemon {
  return { ...bp, currentHp: Math.max(0, bp.currentHp - dmg), fainted: bp.currentHp - dmg <= 0 };
}

function applyBoost(bp: BattlePokemon, stat: keyof BattlePokemon["boosts"], stages: number): BattlePokemon {
  const cur = bp.boosts[stat] ?? 0;
  return { ...bp, boosts: { ...bp.boosts, [stat]: Math.max(-6, Math.min(6, cur + stages)) } };
}

// ── Mega evolution ────────────────────────────────────────────────────────────

function applyMega(bp: BattlePokemon): BattlePokemon {
  if (!bp.set.item || !(bp.set.item in MEGA_STONES)) return bp;
  const megas = (MEGA_STONES as Record<string, Record<string, string>>)[bp.set.item];
  const speciesName = bp.set.species.charAt(0).toUpperCase() + bp.set.species.slice(1);
  const megaForme = megas?.[speciesName];
  if (!megaForme) return bp;
  const sp = gen9.species.get(megaForme.toLowerCase().replace(/[\s-]/g, ""));
  if (!sp) return bp;
  return {
    ...bp,
    megaEvolved: true,
    set: { ...bp.set, forme: sp.id, ability: Object.values(sp.abilities)[0] as string },
  };
}

// ── Entry ability / item triggers ─────────────────────────────────────────────

function fireEntryAbility(bp: BattlePokemon, state: BattleState, lines: string[]): BattleState {
  const ability = bp.set.ability.toLowerCase().replace(/\s/g, "");
  let field = state.field;
  switch (ability) {
    case "drizzle": field = { ...field, weather: "rain", weatherTurns: 5 }; lines.push(`${bp.set.species}'s Drizzle summoned rain!`); break;
    case "drought": field = { ...field, weather: "sun", weatherTurns: 5 }; lines.push(`${bp.set.species}'s Drought intensified the sun!`); break;
    case "sandstream": field = { ...field, weather: "sand", weatherTurns: 5 }; lines.push(`${bp.set.species}'s Sand Stream whipped up a sandstorm!`); break;
    case "snowwarning": field = { ...field, weather: "snow", weatherTurns: 5 }; lines.push(`${bp.set.species}'s Snow Warning began hailing!`); break;
    case "electricsurge": field = { ...field, terrain: "electric", terrainTurns: 5 }; lines.push(`${bp.set.species}'s Electric Surge electrified the terrain!`); break;
    case "grassysurge": field = { ...field, terrain: "grassy", terrainTurns: 5 }; lines.push(`${bp.set.species}'s Grassy Surge grew grass!`); break;
    case "mistysurge": field = { ...field, terrain: "misty", terrainTurns: 5 }; lines.push(`${bp.set.species}'s Misty Surge created mist!`); break;
    case "psychicsurge": field = { ...field, terrain: "psychic", terrainTurns: 5 }; lines.push(`${bp.set.species}'s Psychic Surge set up psychic terrain!`); break;
    case "intimidate": {
      for (const slot of (["p1a", "p1b", "p2a", "p2b"] as SlotId[])) {
        const target = state.active[slot];
        if (target && sideOf(slot) !== sideOf(bp.set.id as SlotId) && !target.fainted) {
          state = { ...state, active: { ...state.active, [slot]: applyBoost(target, "atk", -1) } };
          lines.push(`${bp.set.species}'s Intimidate lowered ${target.set.species}'s Attack!`);
        }
      }
    }
  }
  return { ...state, field };
}

// ── Turn ordering ─────────────────────────────────────────────────────────────

function actionPriority(action: TurnAction, state: BattleState): number {
  if (action.kind === "switch") return 6;
  if (action.kind === "pass") return -Infinity;
  const mv = getMoveData(action.move);
  return mv?.priority ?? 0;
}

function actionSpeed(action: TurnAction, state: BattleState, side: "p1" | "p2"): number {
  if (action.kind !== "move") return 0;
  const bp = state.active[action.slot];
  if (!bp) return 0;
  let spe = effectiveSpe(bp);
  if ((state.sides[side].tailwind ?? 0) > 0) spe *= 2;
  return spe;
}

function sortActions(
  actions: TurnAction[],
  state: BattleState,
  rng: RngController,
): TurnAction[] {
  return [...actions].sort((a, b) => {
    const pa = actionPriority(a, state), pb = actionPriority(b, state);
    if (pa !== pb) return pb - pa;
    const sa = actionSpeed(a, state, sideOf(a.slot)), sb = actionSpeed(b, state, sideOf(b.slot));
    if (sa !== sb) {
      return (state.field.trickRoom ?? 0) > 0 ? sa - sb : sb - sa;
    }
    // Speed tie
    const p1First = rng.resolve({ kind: "speedTie", context: { slotA: a.slot, slotB: b.slot } }) as boolean;
    return p1First ? -1 : 1;
  });
}

// ── Redirect check ────────────────────────────────────────────────────────────

function resolveTargets(targets: SlotId[], attacker: SlotId, state: BattleState): SlotId[] {
  const atkSide = sideOf(attacker);
  // Check for Follow Me / Rage Powder on defender's side
  for (const slot of (["p1a", "p1b", "p2a", "p2b"] as SlotId[])) {
    const bp = state.active[slot];
    if (!bp || bp.fainted) continue;
    if (sideOf(slot) !== sideOf(attacker) && bp.volatiles.includes("followme")) {
      return [slot];
    }
  }
  // Filter out protected / fainted
  return targets.filter(t => {
    const bp = state.active[t];
    return bp && !bp.fainted && !bp.volatiles.includes("protect");
  });
}

// ── Status / secondary effects ─────────────────────────────────────────────────

type StatusId = BattlePokemon["status"];

function applyStatus(bp: BattlePokemon, status: StatusId, lines: string[]): BattlePokemon {
  if (bp.status) return bp; // already statused
  lines.push(`${bp.set.species} was ${status === "brn" ? "burned" : status === "par" ? "paralyzed" : status === "psn" ? "poisoned" : status === "tox" ? "badly poisoned" : status === "slp" ? "put to sleep" : "frozen"}!`);
  return { ...bp, status };
}

// ── Move resolution ────────────────────────────────────────────────────────────

function resolveMove(
  action: Extract<TurnAction, { kind: "move" }>,
  state: BattleState,
  rng: RngController,
  lines: string[],
): BattleState {
  const attacker = state.active[action.slot];
  if (!attacker || !canAct(attacker, attacker.volatiles)) return state;

  // Sleep / paralysis checks
  if (attacker.status === "slp") {
    lines.push(`${attacker.set.species} is fast asleep!`);
    return state;
  }
  if (attacker.status === "par") {
    const immob = rng.resolve({ kind: "paraImmobilize", context: { rate: CHAMPIONS_RATES.paraImmobilize } }) as boolean;
    if (immob) { lines.push(`${attacker.set.species} is fully paralyzed!`); return state; }
  }
  if (attacker.status === "frz") {
    const thawed = rng.resolve({ kind: "statusProc", context: { chance: CHAMPIONS_RATES.freezeThaw } }) as boolean;
    if (!thawed) { lines.push(`${attacker.set.species} is frozen solid!`); return state; }
    state = { ...state, active: { ...state.active, [action.slot]: { ...attacker, status: undefined } } };
    lines.push(`${attacker.set.species} thawed out!`);
  }

  const mv = getMoveData(action.move);
  if (!mv) { lines.push(`${attacker.set.species} used ${action.move} (unknown move).`); return state; }

  // Accuracy check
  const accuracy = mv.accuracy === true ? 100 : (mv.accuracy || 100);
  const hit = rng.resolve({ kind: "accuracy", context: { accuracy } }) as boolean;
  if (!hit) { lines.push(`${attacker.set.species} used ${action.move} but it missed!`); return state; }

  lines.push(`${attacker.set.species} used ${action.move}!`);

  // Protect
  if (action.move.toLowerCase() === "protect" || action.move.toLowerCase() === "wide guard" || action.move.toLowerCase() === "king's shield") {
    const atkSlot = action.slot;
    const bp = state.active[atkSlot]!;
    state = { ...state, active: { ...state.active, [atkSlot]: { ...bp, volatiles: [...bp.volatiles, "protect"] } } };
    lines.push(`${bp.set.species} protected itself!`);
    return state;
  }

  // Self-targeting moves (Swords Dance, Dragon Dance, etc.) always target the user
  const effectiveTargets = mv.target === "self" ? [action.slot] : action.targets;
  const resolvedTargets = resolveTargets(effectiveTargets, action.slot, state);
  if (resolvedTargets.length === 0) { lines.push("But there was no target!"); return state; }

  const isSpread = resolvedTargets.length > 1;
  const atkSide = sideOf(action.slot);

  for (const targetSlot of resolvedTargets) {
    const defender = state.active[targetSlot];
    if (!defender || defender.fainted) continue;

    const defSide = sideOf(targetSlot);

    // Damage moves
    if (mv.category === "Physical" || mv.category === "Special") {
      const isCrit = rng.resolve({ kind: "crit", context: { move: action.move } }) as boolean;

      const { damage, desc } = calcDamage(
        attacker, defender, action.move,
        state.field,
        state.sides[atkSide], state.sides[defSide],
        rng, isSpread,
      );

      const actualDmg = isCrit ? Math.floor(damage * 1.5) : damage;
      const updated = applyDamage(defender, actualDmg);
      lines.push(`${desc}${isCrit ? " — Critical hit!" : ""} (${actualDmg} damage)`);
      state = { ...state, active: { ...state.active, [targetSlot]: updated } };

      if (updated.fainted) {
        lines.push(`${defender.set.species} fainted!`);
        continue;
      }

      // Secondary effects
      if (mv.secondary) {
        const chance = (mv.secondary.chance ?? 100) / 100;
        const proc = rng.resolve({ kind: "secondary", context: { chance } }) as boolean;
        if (proc) {
          if (mv.secondary.status) {
            const newTarget = applyStatus(state.active[targetSlot]!, mv.secondary.status as StatusId, lines);
            state = { ...state, active: { ...state.active, [targetSlot]: newTarget } };
          }
          if (mv.secondary.boosts) {
            let tgt = state.active[targetSlot]!;
            for (const [stat, val] of Object.entries(mv.secondary.boosts)) {
              tgt = applyBoost(tgt, stat as keyof BattlePokemon["boosts"], val as number);
              lines.push(`${tgt.set.species}'s ${stat} ${(val as number) > 0 ? "rose" : "fell"}!`);
            }
            state = { ...state, active: { ...state.active, [targetSlot]: tgt } };
          }
          // Self-boosts from secondary (e.g. Charge Beam +SpA, Flame Charge +Spe)
          if (mv.secondary.self?.boosts) {
            let atk = state.active[action.slot];
            if (atk && !atk.fainted) {
              for (const [stat, val] of Object.entries(mv.secondary.self.boosts)) {
                atk = applyBoost(atk, stat as keyof BattlePokemon["boosts"], val as number);
                lines.push(`${atk.set.species}'s ${stat} ${(val as number) > 0 ? "rose" : "fell"}!`);
              }
              state = { ...state, active: { ...state.active, [action.slot]: atk } };
            }
          }
        }
      }
    } else {
      // Status moves — handle common ones
      if (mv.status) {
        const target = state.active[targetSlot]!;
        const newTarget = applyStatus(target, mv.status as StatusId, lines);
        state = { ...state, active: { ...state.active, [targetSlot]: newTarget } };
      }
      if (mv.boosts) {
        const isTargetSelf = targetSlot === action.slot;
        let target = state.active[targetSlot]!;
        for (const [stat, val] of Object.entries(mv.boosts)) {
          target = applyBoost(target, stat as keyof BattlePokemon["boosts"], val as number);
          lines.push(`${target.set.species}'s ${stat} ${(val as number) > 0 ? "rose" : "fell"}!`);
        }
        state = { ...state, active: { ...state.active, [targetSlot]: target } };
      }
      // Field effects
      const mname = action.move.toLowerCase();
      if (mname === "trick room") {
        const tr = (state.field.trickRoom ?? 0) > 0;
        state = { ...state, field: { ...state.field, trickRoom: tr ? 0 : 5 } };
        lines.push(tr ? "Trick Room wore off!" : "Trick Room was set up!");
      }
      if (mname === "tailwind") {
        const side = atkSide;
        state = { ...state, sides: { ...state.sides, [side]: { ...state.sides[side], tailwind: 4 } } };
        lines.push(`A tailwind blew behind ${atkSide === "p1" ? "your" : "the opponent's"} team!`);
      }
      if (mname === "reflect") {
        state = { ...state, sides: { ...state.sides, [atkSide]: { ...state.sides[atkSide], screens: { ...state.sides[atkSide].screens, reflect: 5 } } } };
        lines.push("Reflect was set up!");
      }
      if (mname === "light screen") {
        state = { ...state, sides: { ...state.sides, [atkSide]: { ...state.sides[atkSide], screens: { ...state.sides[atkSide].screens, lightscreen: 5 } } } };
        lines.push("Light Screen was set up!");
      }
    }
  }

  // Self-effects on the attacker (e.g. Close Combat -Def/-SpD, Draco Meteor -SpA)
  if (mv.self?.boosts) {
    let atk = state.active[action.slot];
    if (atk && !atk.fainted) {
      for (const [stat, val] of Object.entries(mv.self.boosts)) {
        atk = applyBoost(atk, stat as keyof BattlePokemon["boosts"], val as number);
        lines.push(`${atk.set.species}'s ${stat} ${(val as number) > 0 ? "rose" : "fell"}!`);
      }
      state = { ...state, active: { ...state.active, [action.slot]: atk } };
    }
  }

  return state;
}

// ── End of turn residuals ──────────────────────────────────────────────────────

function endOfTurn(state: BattleState, lines: string[]): BattleState {
  let { field, sides } = state;
  let active = { ...state.active };

  // Weather chip
  for (const slot of ["p1a", "p1b", "p2a", "p2b"] as SlotId[]) {
    const bp = active[slot];
    if (!bp || bp.fainted) continue;
    const ability = bp.set.ability.toLowerCase().replace(/\s/g, "");
    const immune = ["sandforce", "sandrush", "sandveil", "sandspit", "magicguard", "overcoat"].includes(ability);
    if (field.weather === "sand" && !immune) {
      const dmg = Math.floor(bp.maxHp / 16);
      active[slot] = applyDamage(bp, dmg);
      lines.push(`${bp.set.species} was buffeted by the sandstorm! (${dmg} damage)`);
    }
    // Status damage
    const updated = active[slot]!;
    if (updated.status === "brn") {
      const d = Math.floor(updated.maxHp / 16);
      active[slot] = applyDamage(updated, d);
      lines.push(`${updated.set.species} was hurt by its burn! (${d} damage)`);
    } else if (updated.status === "psn") {
      const d = Math.floor(updated.maxHp / 8);
      active[slot] = applyDamage(updated, d);
      lines.push(`${updated.set.species} was hurt by poison! (${d} damage)`);
    }
    // Leftovers / Black Sludge
    const bp2 = active[slot]!;
    if (bp2.set.item === "Leftovers" && !bp2.fainted) {
      const heal = Math.floor(bp2.maxHp / 16);
      active[slot] = { ...bp2, currentHp: Math.min(bp2.maxHp, bp2.currentHp + heal) };
      lines.push(`${bp2.set.species} restored HP with Leftovers! (+${heal})`);
    }
  }

  // Decrement counters
  if ((field.weatherTurns ?? 0) > 0) {
    field = { ...field, weatherTurns: field.weatherTurns! - 1 };
    if (field.weatherTurns === 0) { lines.push("The weather cleared up!"); field = { ...field, weather: undefined }; }
  }
  if ((field.terrainTurns ?? 0) > 0) {
    field = { ...field, terrainTurns: field.terrainTurns! - 1 };
    if (field.terrainTurns === 0) { lines.push("The terrain returned to normal!"); field = { ...field, terrain: undefined }; }
  }
  if ((field.trickRoom ?? 0) > 0) {
    field = { ...field, trickRoom: field.trickRoom! - 1 };
    if (field.trickRoom === 0) lines.push("Trick Room wore off!");
  }
  for (const side of ["p1", "p2"] as const) {
    const s = sides[side];
    const sc = { ...s.screens };
    if ((sc.reflect ?? 0) > 0) { sc.reflect = sc.reflect! - 1; if (sc.reflect === 0) lines.push(`${side === "p1" ? "Your" : "Opponent's"} Reflect wore off!`); }
    if ((sc.lightscreen ?? 0) > 0) { sc.lightscreen = sc.lightscreen! - 1; if (sc.lightscreen === 0) lines.push(`${side === "p1" ? "Your" : "Opponent's"} Light Screen wore off!`); }
    if ((s.tailwind ?? 0) > 0) {
      const tw = s.tailwind! - 1;
      sides = { ...sides, [side]: { ...s, screens: sc, tailwind: tw } };
      if (tw === 0) lines.push(`${side === "p1" ? "Your" : "Opponent's"} Tailwind petered out!`);
    } else {
      sides = { ...sides, [side]: { ...s, screens: sc } };
    }
  }

  // Clear protect volatile
  for (const slot of ["p1a", "p1b", "p2a", "p2b"] as SlotId[]) {
    const bp = active[slot];
    if (bp) active[slot] = { ...bp, volatiles: bp.volatiles.filter(v => v !== "protect") };
  }

  return { ...state, active, field, sides };
}

// ── Public API ─────────────────────────────────────────────────────────────────

export function resolveTurn(
  state: BattleState,
  actions: TurnAction[],
  rng: RngController,
): { state: BattleState; entry: TurnLogEntry } {
  const snapshot = JSON.parse(JSON.stringify(state)) as BattleState;
  const lines: string[] = [];
  let cur = { ...state, active: { ...state.active } };

  // 1. Mega evolutions (declared in move actions with mega: true)
  for (const action of actions) {
    if (action.kind === "move" && action.mega) {
      const side = sideOf(action.slot);
      if (!cur.sides[side].hasUsedMega) {
        const bp = cur.active[action.slot];
        if (bp) {
          const evolved = applyMega(bp);
          cur = {
            ...cur,
            active: { ...cur.active, [action.slot]: evolved },
            sides: { ...cur.sides, [side]: { ...cur.sides[side], hasUsedMega: true } },
          };
          lines.push(`${bp.set.species} Mega Evolved into ${evolved.set.forme ?? bp.set.species}!`);
        }
      }
    }
  }

  // 2. Switches first
  for (const action of actions) {
    if (action.kind === "switch") {
      const side = sideOf(action.slot);
      const sideState = cur.sides[side];
      const incoming = sideState.benched[action.toBenchIndex];
      if (!incoming) continue;
      const outgoing = cur.active[action.slot];
      const newBenched = [...sideState.benched];
      if (outgoing) newBenched[action.toBenchIndex] = { ...outgoing, volatiles: [] };
      else newBenched.splice(action.toBenchIndex, 1);
      lines.push(`${outgoing?.set.species ?? "?"} was swapped out for ${incoming.set.species}!`);
      cur = {
        ...cur,
        active: { ...cur.active, [action.slot]: { ...incoming, volatiles: [] } },
        sides: { ...cur.sides, [side]: { ...sideState, benched: newBenched } },
      };
      cur = fireEntryAbility(cur.active[action.slot]!, cur, lines);
    }
  }

  // 3. Order move actions
  const moveActions = sortActions(actions.filter(a => a.kind === "move"), cur, rng);

  // 4. Execute moves in order
  for (const action of moveActions) {
    if (action.kind !== "move") continue;
    cur = resolveMove(action, cur, rng, lines);
  }

  // 5. End of turn
  cur = endOfTurn(cur, lines);
  cur = { ...cur, turn: cur.turn + 1 };

  const entry: TurnLogEntry = {
    turn: state.turn,
    lines,
    rngLog: rng.flushLog(),
    snapshot,
  };

  return { state: cur, entry };
}

export function performForcedSwitch(
  state: BattleState,
  slot: SlotId,
  benchIdx: number,
  lines: string[],
): BattleState {
  const side = sideOf(slot);
  const sideState = state.sides[side];
  const incoming = sideState.benched[benchIdx];
  if (!incoming) return state;
  const newBenched = sideState.benched.filter((_, i) => i !== benchIdx);
  lines.push(`${incoming.set.species} was sent in!`);
  let next: BattleState = {
    ...state,
    active: { ...state.active, [slot]: { ...incoming, volatiles: [] } },
    sides: { ...state.sides, [side]: { ...sideState, benched: newBenched } },
  };
  next = fireEntryAbility(next.active[slot]!, next, lines);
  return next;
}

export function makeInitialBattleState(
  p1Sets: PokemonSet[],
  p2Sets: PokemonSet[],
  p1Active: [0 | 1 | 2 | 3 | 4 | 5, 0 | 1 | 2 | 3 | 4 | 5],
  p2Active: [0 | 1 | 2 | 3 | 4 | 5, 0 | 1 | 2 | 3 | 4 | 5],
): BattleState {
  function toBattlePokemon(set: PokemonSet): BattlePokemon {
    const sp = gen9.species.get(set.species);
    const bs = sp?.baseStats as Record<string, number> ?? { hp: 45, atk: 45, def: 45, spa: 45, spd: 45, spe: 45 };
    const maxHp = Math.floor((2 * bs.hp + set.ivs.hp + Math.floor(set.evs.hp / 4)) * 50 / 100 + 50 + 10);
    return { set, currentHp: maxHp, maxHp, boosts: {}, volatiles: [], fainted: false };
  }

  const allP1 = p1Sets.map(toBattlePokemon);
  const allP2 = p2Sets.map(toBattlePokemon);

  const emptyBenched = (all: BattlePokemon[], active: number[]): BattlePokemon[] =>
    all.filter((_, i) => !active.includes(i));

  return {
    active: {
      p1a: allP1[p1Active[0]] ?? null,
      p1b: allP1[p1Active[1]] ?? null,
      p2a: allP2[p2Active[0]] ?? null,
      p2b: allP2[p2Active[1]] ?? null,
    },
    sides: {
      p1: { benched: emptyBenched(allP1, [...p1Active]), screens: {}, hasUsedMega: false },
      p2: { benched: emptyBenched(allP2, [...p2Active]), screens: {}, hasUsedMega: false },
    },
    field: {},
    turn: 1,
  };
}
