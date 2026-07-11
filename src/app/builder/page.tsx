"use client";
import { useState } from "react";
import { TeamBuilder, blankTeam } from "@/components/team-builder/TeamBuilder";
import { Team } from "@/types";

export default function BuilderPage() {
  const [team, setTeam] = useState<Team>(blankTeam);
  return (
    <main className="h-screen flex flex-col p-4 gap-4">
      <h1 className="text-xl font-bold shrink-0">Team Builder</h1>
      <div className="flex-1 overflow-hidden">
        <TeamBuilder team={team} onChange={setTeam} />
      </div>
    </main>
  );
}
