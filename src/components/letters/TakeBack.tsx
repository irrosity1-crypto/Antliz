"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";

export function TakeBack({ id }: { id: string }) {
  const router = useRouter();
  const [armed, setArmed] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        if (!armed) return setArmed(true);
        await api(`/letters/${id}`, { method: "DELETE" }).catch(() => {});
        router.push("/letters");
        router.refresh();
      }}
      className={"rounded-full px-5 py-3 text-label-lg " + (armed ? "bg-error text-white" : "bg-surface text-error shadow-sm")}
    >
      {armed ? "Tap again to take it back" : "Take this letter back"}
    </button>
  );
}
