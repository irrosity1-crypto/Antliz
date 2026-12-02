// Shapes that cross the wire between route handlers and the browser.

export type Person = { id: string; displayName: string };

export type MediaRef = {
  id: string;
  mime: string;
  /** Same-origin and permanent: the route checks the session, then redirects to
   *  a freshly signed storage URL, so an <img> never holds an expired link. */
  url: string;
  width: number | null;
  height: number | null;
};

export type ChatMessage = {
  id: string;
  seq: number;
  authorId: string;
  body: string | null;
  /** The quoted message; mediaId is its first photo, shown as a thumbnail. */
  replyTo: { id: string; authorId: string; excerpt: string; mediaId: string | null } | null;
  /** Where it came from when not typed in the chat ("🎲 Love Dice"), else null. */
  via: string | null;
  media: MediaRef[];
  reactions: { userId: string; emoji: string }[];
  createdAt: string;
  editedAt: string | null;
  deleted: boolean;
};

export type PartnerState = {
  typing: boolean;
  deliveredSeq: number;
  readSeq: number;
  lastActiveAt: string | null;
};

export type ChatPage = {
  messages: ChatMessage[];
  /** Pass back as `since` on the next poll. */
  cursor: string;
  partner: PartnerState;
  hasMore?: boolean;
};

export type VaultMediaRef = {
  id: string;
  iv: string;
  metaCipher: string;
  metaIv: string;
  sizeBytes: number;
};

export type VaultMessage = {
  id: string;
  seq: number;
  authorId: string;
  cipher: string | null;
  iv: string | null;
  viewOnce: boolean;
  consumed: boolean;
  media: VaultMediaRef[];
  createdAt: string;
  deleted: boolean;
  /** You chose "Delete for me" on it. */
  hidden: boolean;
  replyToId: string | null;
};

export type VaultPage = {
  messages: VaultMessage[];
  cursor: string;
  partner: PartnerState;
};

export type GalleryEntry = {
  id: string;
  media: MediaRef;
  favorite: boolean;
  album: string | null;
  caption: string | null;
  addedById: string;
  createdAt: string;
};
