"use client";
import { useEffect, useState } from "react";
import { useTeamStore } from "@/store/teamStore";
import { Team } from "@/types";
import { TeamBuilder, blankTeam } from "./TeamBuilder";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { gen9 } from "@/lib/dex";
import { artUrl } from "@/lib/artResolver";
import { validateTeam } from "@/lib/legality";

function TeamCard({ team, onEdit, onDelete, onDuplicate, onExportPaste, onExportJson }: {
  team: Team;
  onEdit: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onExportPaste: () => void;
  onExportJson: () => void;
}) {
  const errors = validateTeam(team.members);
  return (
    <Card className="p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium text-sm truncate">{team.name}</span>
        {errors.length > 0 && <Badge variant="destructive" className="text-xs shrink-0">{errors.length} error{errors.length > 1 ? "s" : ""}</Badge>}
      </div>
      <div className="flex gap-1 flex-wrap">
        {team.members.map(m => {
          const sp = m.species ? gen9.species.get(m.species) : null;
          return sp
            ? <img key={m.id} src={artUrl(sp.num)} alt={sp.name} className="w-8 h-8 object-contain" title={sp.name} />
            : <div key={m.id} className="w-8 h-8 rounded bg-muted" />;
        })}
        {Array.from({ length: 6 - team.members.length }).map((_, i) => (
          <div key={i} className="w-8 h-8 rounded border border-dashed border-muted-foreground/30" />
        ))}
      </div>
      <div className="flex gap-1 flex-wrap">
        <Button size="xs" onClick={onEdit}>Edit</Button>
        <Button size="xs" variant="outline" onClick={onDuplicate}>Duplicate</Button>
        <Button size="xs" variant="outline" onClick={onExportPaste}>Export Paste</Button>
        <Button size="xs" variant="outline" onClick={onExportJson}>Export JSON</Button>
        <Button size="xs" variant="destructive" onClick={onDelete}>Delete</Button>
      </div>
    </Card>
  );
}

export function TeamManager() {
  const { teams, loaded, load, saveTeam, deleteTeam, duplicateTeam, importFromPaste, importFromJson, exportToPaste, exportToJson } = useTeamStore();
  const [editing, setEditing] = useState<Team | null>(null);
  const [importText, setImportText] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [importError, setImportError] = useState("");
  const [copied, setCopied] = useState("");

  useEffect(() => { load(); }, [load]);

  async function handleImport() {
    setImportError("");
    const result = importText.trim().startsWith("{")
      ? await importFromJson(importText)
      : await importFromPaste(importText);
    if (result) { setImportOpen(false); setImportText(""); }
    else setImportError("Could not parse team. Check format and try again.");
  }

  function copyToClipboard(text: string, label: string) {
    navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(""), 2000);
  }

  if (editing) {
    return (
      <div className="h-full flex flex-col gap-3">
        <div className="flex items-center gap-2 shrink-0">
          <Button size="sm" variant="outline" onClick={async () => { await saveTeam(editing); setEditing(null); }}>← Save & Back</Button>
          <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>Discard</Button>
        </div>
        <div className="flex-1 overflow-hidden">
          <TeamBuilder team={editing} onChange={setEditing} />
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col gap-4">
      <div className="flex items-center gap-2 shrink-0">
        <h2 className="font-semibold text-lg">Teams</h2>
        <Button size="sm" onClick={() => setEditing(blankTeam())} className="ml-auto">+ New Team</Button>
        <Dialog open={importOpen} onOpenChange={setImportOpen}>
          <DialogTrigger render={<Button size="sm" variant="outline" />}>
            Import
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Import Team</DialogTitle></DialogHeader>
            <Textarea placeholder="Paste Showdown format or JSON…" value={importText} onChange={e => setImportText(e.target.value)} className="min-h-40 font-mono text-xs" />
            {importError && <p className="text-destructive text-sm">{importError}</p>}
            <Button onClick={handleImport}>Import</Button>
          </DialogContent>
        </Dialog>
      </div>

      {!loaded ? (
        <p className="text-muted-foreground text-sm">Loading…</p>
      ) : teams.length === 0 ? (
        <p className="text-muted-foreground text-sm">No teams yet. Create one or import from Showdown paste.</p>
      ) : (
        <ScrollArea className="flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {teams.map(t => (
              <TeamCard
                key={t.id}
                team={t}
                onEdit={() => setEditing({ ...t })}
                onDelete={() => deleteTeam(t.id)}
                onDuplicate={() => duplicateTeam(t.id)}
                onExportPaste={() => copyToClipboard(exportToPaste(t), `paste-${t.id}`)}
                onExportJson={() => copyToClipboard(exportToJson(t), `json-${t.id}`)}
              />
            ))}
          </div>
        </ScrollArea>
      )}

      {copied && <p className="text-xs text-muted-foreground fixed bottom-4 right-4 bg-background border px-2 py-1 rounded">Copied!</p>}
    </div>
  );
}
