"use client";
import { useEffect } from "react";
import { BattleBoard } from "@/components/battle/BattleBoard";
import { useTeamStore } from "@/store/teamStore";

export default function BattlePage() {
  const { load, loaded } = useTeamStore();
  useEffect(() => { if (!loaded) load(); }, [load, loaded]);

  return (
    <main className="h-screen flex flex-col p-4 gap-2">
      <h1 className="text-xl font-bold shrink-0">Battle Sandbox</h1>
      <div className="flex-1 overflow-hidden">
        <BattleBoard />
      </div>
    </main>
  );
}
