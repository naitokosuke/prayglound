const text = "hello deno";

const bytes = new TextEncoder().encode(text);
const digest = await crypto.subtle.digest("SHA-256", bytes);
const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join(
  "",
);

console.log(`text: ${text}`);
console.log(`sha256: ${hex}`);
console.log(`runtime: ${navigator.userAgent}`);
