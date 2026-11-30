/** A person's profile picture, or their initial on the brand gradient. */
export function UserAvatar({ name, avatarId, size = 40, ring = false }: { name: string; avatarId?: string | null; size?: number; ring?: boolean }) {
  return (
    <span
      className={"grid shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-tr from-nebula-400 to-flame-300 font-display text-white " + (ring ? "ring-2 ring-[var(--ll-bg)]" : "")}
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {avatarId ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={`/api/v1/media/${avatarId}`} alt={name} className="size-full object-cover" />
      ) : (
        name.slice(0, 1).toUpperCase()
      )}
    </span>
  );
}
