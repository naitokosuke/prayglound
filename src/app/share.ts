export interface SharedDraft {
  readonly files: Readonly<Record<string, string>>;
  readonly run: string;
}

export interface Route {
  readonly envId?: string;
  readonly lessonId?: string;
  readonly payload?: string;
}

const SEGMENT = /^[a-z0-9][a-z0-9-]*$/u;
const PAYLOAD = /^[A-Za-z0-9_-]+$/u;

const pick = (value: string | undefined, pattern: RegExp): string | undefined =>
  value !== undefined && pattern.test(value) ? value : undefined;

export const parseRoute = (hash: string): Route => {
  const [envId, lessonId, payload] = hash.replace(/^#\/?/u, "").split("/");
  return {
    envId: pick(envId, SEGMENT),
    lessonId: pick(lessonId, SEGMENT),
    payload: pick(payload, PAYLOAD),
  };
};

export const formatRoute = ({ envId, lessonId, payload }: Route): string =>
  `#/${[envId, lessonId, payload].filter((part) => part !== undefined && part !== "").join("/")}`;

const toBase64Url = (bytes: Uint8Array): string => {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCodePoint(byte);
  }
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
};

const fromBase64Url = (text: string): Uint8Array<ArrayBuffer> => {
  const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  return Uint8Array.from(binary, (char) => char.codePointAt(0) ?? 0);
};

const pipe = async (
  bytes: Uint8Array<ArrayBuffer>,
  transform: CompressionStream | DecompressionStream,
): Promise<Uint8Array> =>
  new Uint8Array(
    await new Response(new Blob([bytes]).stream().pipeThrough(transform)).arrayBuffer(),
  );

export const encodeShare = async (draft: SharedDraft): Promise<string> =>
  toBase64Url(
    await pipe(
      new TextEncoder().encode(JSON.stringify(draft)),
      new CompressionStream("deflate-raw"),
    ),
  );

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isSharedDraft = (value: unknown): value is SharedDraft =>
  isRecord(value) &&
  typeof value["run"] === "string" &&
  isRecord(value["files"]) &&
  Object.values(value["files"]).every((content) => typeof content === "string");

export const decodeShare = async (payload: string): Promise<SharedDraft | undefined> => {
  try {
    const bytes = await pipe(fromBase64Url(payload), new DecompressionStream("deflate-raw"));
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return isSharedDraft(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
};
