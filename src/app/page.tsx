import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function Home() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-6 p-8">
      <h1 className="text-3xl font-bold">Pokémon Champions Simulator</h1>
      <p className="text-muted-foreground text-center max-w-md">
        VGC Line Builder & Deterministic Turn Simulator — Reg M-A/M-B doubles, Mega Evolution, Gen 9 mechanics.
      </p>
      <div className="flex gap-4">
        <Link href="/builder" className={buttonVariants({ variant: "default" })}>Team Builder</Link>
        <Link href="/battle" className={buttonVariants({ variant: "outline" })}>Battle Sandbox</Link>
      </div>
    </main>
  );
}
