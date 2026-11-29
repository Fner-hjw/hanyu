"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ItemSession } from "@/components/ItemSession";
import { PageHeader } from "@/components/ui";
import { dueItems, getState, useHydrated } from "@/lib/store";

export default function PracticeReview() {
  return useHydrated() ? <Inner /> : null;
}

function Inner() {
  const router = useRouter();
  const [keys] = useState(() => dueItems(getState()));
  return (
    <div>
      <PageHeader title="Practice review" subtitle="Sentences you misheard, lines you stumbled over, grammar drills, characters and corrections you got wrong, back on an FSRS schedule." />
      {keys.length === 0
        ? <p className="text-muted">Nothing due right now. Anything you miss in Listen, Speak, Write, Grammar, Read, Dialogues, Talk or Compose lands here when it&apos;s time to look again. <Link href="/" className="text-accent">Back to Today</Link></p>
        : <ItemSession keys={keys} title="Due practice cards" onExit={() => router.push("/")} exitLabel="Today" />}
    </div>
  );
}
