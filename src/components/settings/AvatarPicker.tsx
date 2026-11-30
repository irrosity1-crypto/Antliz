"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { ApiError, api } from "@/lib/api";
import { uploadMedia } from "@/lib/upload";

/** Square-crop a photo to 512px on the phone, so profile pictures load instantly. */
async function squareCrop(file: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(file);
    const side = Math.min(bmp.width, bmp.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    canvas.getContext("2d")!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 512, 512);
    bmp.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.88));
    return blob ? new File([blob], "avatar.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

export function AvatarPicker({ name, avatarId }: { name: string; avatarId: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [current, setCurrent] = useState(avatarId);
  const [status, setStatus] = useState<string | null>(null);

  async function pick(file: File) {
    setStatus("Uploading...");
    try {
      const ref = await uploadMedia(await squareCrop(file));
      await api("/settings", { method: "PATCH", json: { avatarId: ref.id } });
      setCurrent(ref.id);
      setStatus("Looking good 😍");
      router.refresh();
    } catch (e) {
      setStatus(e instanceof ApiError ? e.message : "That didn't upload. Try again.");
    }
  }

  return (
    <section className="flex items-center gap-5 rounded-3xl bg-surface p-5 shadow-sm">
      <button type="button" onClick={() => input.current?.click()} className="relative" aria-label="Change profile picture">
        <UserAvatar name={name} avatarId={current} size={84} />
        <span className="absolute -bottom-1 -right-1 grid size-8 place-items-center rounded-full bg-accent text-on-accent shadow-md ring-2 ring-[var(--ll-surface)]">
          <Camera size={16} />
        </span>
      </button>
      <div className="flex flex-col gap-1">
        <h2 className="text-title-md text-ink">Profile picture</h2>
        <p className="text-body-sm text-ink-secondary">{status ?? "Tap your photo to change it. It shows in chat, calls and on the home screen."}</p>
        {current && (
          <button type="button" onClick={async () => { await api("/settings", { method: "PATCH", json: { avatarId: null } }); setCurrent(null); router.refresh(); }} className="w-fit text-label-lg text-error">
            Remove
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void pick(f); }} />
    </section>
  );
}
