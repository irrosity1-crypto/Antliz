import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const globalForR2 = globalThis as unknown as {
  r2?: S3Client;
  r2ClockOffset?: Promise<number>;
};

// Presigned URLs embed a signed timestamp taken from this machine's clock. A
// skewed host clock makes every URL invalid on arrival (R2: RequestTimeTooSkewed),
// and unlike normal SDK calls a presigned URL has no round trip to self-correct.
// Measuring the offset against R2's own Date header once per process keeps
// uploads working no matter what the host clock says.
async function clockOffsetMs(): Promise<number> {
  if (!globalForR2.r2ClockOffset) {
    globalForR2.r2ClockOffset = (async () => {
      try {
        const res = await fetch(
          `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
          { method: "HEAD" },
        );
        const serverDate = res.headers.get("date");
        if (!serverDate) return 0;
        return new Date(serverDate).getTime() - Date.now();
      } catch {
        return 0;
      }
    })();
  }
  return globalForR2.r2ClockOffset;
}

function client(): S3Client {
  if (!globalForR2.r2) {
    globalForR2.r2 = new S3Client({
      region: "auto",
      endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID ?? "",
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? "",
      },
      // R2 rejects the flexible-checksum headers the AWS SDK adds by default;
      // signed URLs carry them in the signature but browsers never send them,
      // which fails the signature check with 403.
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
  }
  return globalForR2.r2;
}

// Fallback only — R2_BUCKET is set in every real environment. An existing
// deployment keeps whatever its bucket is already called: a bucket name is
// infrastructure, not branding, and renaming one means copying every object.
const bucket = () => process.env.R2_BUCKET ?? "antliz-media";

const UPLOAD_URL_TTL_S = 30 * 60;
const VIEW_URL_TTL_S = 60 * 60;

async function signingDate(): Promise<Date> {
  return new Date(Date.now() + (await clockOffsetMs()));
}

// The presigned PUT pins the Content-Type: a client cannot upload under one
// declared type and store another.
export async function presignUpload(
  storageKey: string,
  mime: string,
): Promise<string> {
  return getSignedUrl(
    client(),
    new PutObjectCommand({ Bucket: bucket(), Key: storageKey, ContentType: mime }),
    { expiresIn: UPLOAD_URL_TTL_S, signingDate: await signingDate() },
  );
}

export async function presignView(storageKey: string): Promise<string> {
  return getSignedUrl(
    client(),
    new GetObjectCommand({ Bucket: bucket(), Key: storageKey }),
    { expiresIn: VIEW_URL_TTL_S, signingDate: await signingDate() },
  );
}

export const VIEW_URL_TTL_MS = VIEW_URL_TTL_S * 1000;

export async function headObject(
  storageKey: string,
): Promise<{ sizeBytes: number } | null> {
  try {
    const head = await client().send(
      new HeadObjectCommand({ Bucket: bucket(), Key: storageKey }),
    );
    return { sizeBytes: head.ContentLength ?? 0 };
  } catch {
    return null;
  }
}

export async function readFirstBytes(
  storageKey: string,
  count = 16,
): Promise<Uint8Array | null> {
  try {
    const res = await client().send(
      new GetObjectCommand({
        Bucket: bucket(),
        Key: storageKey,
        Range: `bytes=0-${count - 1}`,
      }),
    );
    return res.Body ? await res.Body.transformToByteArray() : null;
  } catch {
    return null;
  }
}

export async function deleteObject(storageKey: string): Promise<void> {
  await client().send(
    new DeleteObjectCommand({ Bucket: bucket(), Key: storageKey }),
  );
}
