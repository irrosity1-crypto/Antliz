export type MediaKind = "image" | "video" | "audio" | "document";

// Magic-byte verification: the stored file's real type must match the family
// of the declared MIME (doc 01 §7 — never trust extension or header alone).

function startsWith(bytes: Uint8Array, sig: number[], offset = 0): boolean {
  return sig.every((b, i) => bytes[offset + i] === b);
}

function hasAscii(bytes: Uint8Array, text: string, offset: number): boolean {
  return [...text].every((ch, i) => bytes[offset + i] === ch.charCodeAt(0));
}

export function sniffKind(bytes: Uint8Array): MediaKind | null {
  if (bytes.length < 12) return null;

  // images
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image"; // jpeg
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47])) return "image"; // png
  if (hasAscii(bytes, "GIF8", 0)) return "image";
  if (hasAscii(bytes, "RIFF", 0) && hasAscii(bytes, "WEBP", 8)) return "image";
  if (hasAscii(bytes, "ftyp", 4)) {
    // ISO-BMFF: could be HEIC (image) or MP4/MOV (video) — brand decides.
    const brand = String.fromCharCode(...bytes.slice(8, 12));
    if (["heic", "heix", "mif1", "msf1", "heif"].includes(brand)) return "image";
    return "video";
  }

  // video
  if (startsWith(bytes, [0x1a, 0x45, 0xdf, 0xa3])) return "video"; // webm/mkv

  // audio
  if (hasAscii(bytes, "ID3", 0)) return "audio"; // mp3 with tags
  if (bytes[0] === 0xff && ((bytes[1] ?? 0) & 0xe0) === 0xe0) return "audio"; // raw mpeg
  if (hasAscii(bytes, "RIFF", 0) && hasAscii(bytes, "WAVE", 8)) return "audio";
  if (hasAscii(bytes, "OggS", 0)) return "audio";

  // document
  if (hasAscii(bytes, "%PDF", 0)) return "document";

  return null;
}
