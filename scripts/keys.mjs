// Prints fresh VAPID keys (for push) and a random SETUP_CODE. Paste into .env / Vercel.
import { randomBytes } from "node:crypto";
import webpush from "web-push";

const { publicKey, privateKey } = webpush.generateVAPIDKeys();
console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY="${publicKey}"`);
console.log(`VAPID_PRIVATE_KEY="${privateKey}"`);
console.log(`SETUP_CODE="${randomBytes(18).toString("base64url")}"`);
