import { Check, CheckCheck, Clock, AlertCircle } from "lucide-react";

export type TickState = "sending" | "failed" | "sent" | "delivered" | "read";

/** ✓ sent, ✓✓ delivered, blue ✓✓ read: exactly WhatsApp's grammar. */
export function Ticks({ state }: { state: TickState }) {
  if (state === "sending") return <Clock size={12} aria-label="Sending" />;
  if (state === "failed") return <AlertCircle size={13} className="text-error" aria-label="Not sent" />;
  if (state === "sent") return <Check size={15} aria-label="Sent" />;
  return <CheckCheck size={15} aria-label={state === "read" ? "Read" : "Delivered"} className={state === "read" ? "text-sky-500" : ""} />;
}
