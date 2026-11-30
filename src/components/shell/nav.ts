import { Gamepad2, CalendarHeart, Home, Images, Lock, Mail, MessageCircle, Settings, Sparkles, BookHeart, type LucideIcon } from "lucide-react";

export type NavArea = { href: string; label: string; Icon: LucideIcon; hint?: string };

export const TABS: NavArea[] = [
  { href: "/home", label: "Us", Icon: Home },
  { href: "/chat", label: "Chat", Icon: MessageCircle },
  { href: "/gallery", label: "Gallery", Icon: Images },
  { href: "/plans", label: "Plans", Icon: CalendarHeart },
];

export const MORE: NavArea[] = [
  { href: "/games", label: "Games", Icon: Gamepad2, hint: "8 games to play together" },
  { href: "/memories", label: "Memories", Icon: BookHeart, hint: "Our story, moment by moment" },
  { href: "/letters", label: "Open-when letters", Icon: Mail, hint: "Sealed until the day you choose" },
  { href: "/bucket", label: "Bucket list", Icon: Sparkles, hint: "Things we'll do together" },
  { href: "/vault", label: "Vault", Icon: Lock, hint: "Private. Password every time." },
  { href: "/settings", label: "Settings", Icon: Settings, hint: "Names, passwords, notifications" },
];

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
