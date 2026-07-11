"use client";
import { TeamManager } from "@/components/team-builder/TeamManager";

export default function BuilderPage() {
  return (
    <main className="h-screen flex flex-col p-4 gap-4">
      <h1 className="text-xl font-bold shrink-0">Team Builder</h1>
      <div className="flex-1 overflow-hidden">
        <TeamManager />
      </div>
    </main>
  );
}
