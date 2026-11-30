"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { api } from "@/lib/api";

/** Two taps, so a stray thumb can't erase a memory. */
export function DeleteMemory({ id }: { id: string }) {
  const router = useRouter();
  const [armed, setArmed] = useState(false);
  return (
    <button
      type="button"
      aria-label={armed ? "Tap again to remove" : "Remove memory"}
      onClick={async () => {
        if (!armed) {
          setArmed(true);
          window.setTimeout(() => setArmed(false), 3000);
          return;
        }
        await api(`/memories/${id}`, { method: "DELETE" }).catch(() => {});
        router.refresh();
      }}
      className={"grid h-8 shrink-0 place-items-center rounded-full px-2 text-label-md transition-colors " + (armed ? "bg-error text-white" : "text-ink-muted")}
    >
      {armed ? "Remove?" : <Trash2 size={16} />}
    </button>
  );
}
