// 静的アセットに無いパスだけがここに来る
// 25 MiB を超えて分割したファイルを、Range 要求に合わせて分割ファイルからつなぎ直して返す
import {
  MANIFEST_PATH,
  parseRange,
  partCount,
  slicesFor,
  type ByteRange,
  type LargeFile,
  type PartSlice,
} from "./large-files.ts";

interface Assets {
  fetch: (input: Request | string) => Promise<Response>;
}

interface Env {
  ASSETS: Assets;
}

interface Context {
  waitUntil: (promise: Promise<unknown>) => void;
}

// _headers は Worker の応答には付かないので、同じヘッダをここで付ける
const ISOLATION = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
  "Cross-Origin-Resource-Policy": "same-origin",
};

const isLargeFile = (value: unknown): value is LargeFile => {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const size: unknown = Reflect.get(value, "size");
  const partSize: unknown = Reflect.get(value, "partSize");
  const parts: unknown = Reflect.get(value, "parts");
  return (
    typeof size === "number" &&
    typeof partSize === "number" &&
    typeof Reflect.get(value, "sha256") === "string" &&
    typeof Reflect.get(value, "contentType") === "string" &&
    Array.isArray(parts) &&
    parts.every((part) => typeof part === "string") &&
    parts.length === partCount(size, partSize)
  );
};

const loadManifest = async (env: Env, base: string): Promise<Map<string, LargeFile>> => {
  const response = await env.ASSETS.fetch(new URL(MANIFEST_PATH, base).href);
  if (!response.ok) {
    return new Map();
  }
  const parsed: unknown = await response.json();
  if (typeof parsed !== "object" || parsed === null) {
    return new Map();
  }
  const entries = Object.entries(parsed).filter((entry): entry is [string, LargeFile] =>
    isLargeFile(entry[1]),
  );
  return new Map(entries);
};

// 目録は Worker のインスタンスごとに 1 度だけ読む
const manifests = new Map<string, Promise<Map<string, LargeFile>>>();

const largeFiles = (env: Env, base: string) => {
  const cached = manifests.get(MANIFEST_PATH);
  if (cached !== undefined) {
    return cached;
  }
  const loading = loadManifest(env, base);
  manifests.set(MANIFEST_PATH, loading);
  return loading;
};

const headersFor = (file: LargeFile, length: number) =>
  new Headers({
    ...ISOLATION,
    "Content-Type": file.contentType,
    "Content-Length": String(length),
    "Accept-Ranges": "bytes",
    ETag: `"${file.sha256}"`,
    "Cache-Control": "public, max-age=3600",
  });

/** 分割ファイルの一部を取る。アセットが 206 を返さなくても、自分で切り出す */
const readSlice = async (env: Env, base: string, file: LargeFile, slice: PartSlice) => {
  const path = file.parts.at(slice.index);
  if (path === undefined) {
    throw new Error(`分割ファイル ${String(slice.index)} がない`);
  }
  const request = new Request(new URL(path, base), {
    headers: { Range: `bytes=${String(slice.start)}-${String(slice.end)}` },
  });
  const response = await env.ASSETS.fetch(request);
  if (response.status === 206 && response.body !== null) {
    return response.body;
  }
  if (response.status !== 200) {
    throw new Error(`${path}: HTTP ${String(response.status)}`);
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  return new Blob([bytes.subarray(slice.start, slice.end + 1)]).stream();
};

// Workers では FixedLengthStream で Content-Length を確定させる (workerd 以外の実行環境には無い)
const fixedLength = (length: number): TransformStream<Uint8Array, Uint8Array> =>
  typeof FixedLengthStream === "function" ? new FixedLengthStream(length) : new TransformStream();

const pump = async (
  env: Env,
  base: string,
  file: LargeFile,
  slices: PartSlice[],
  writable: WritableStream<Uint8Array>,
) => {
  try {
    for (const slice of slices) {
      // 順に書き込むので、1 つずつ待つ
      // oxlint-disable-next-line no-await-in-loop
      const body = await readSlice(env, base, file, slice);
      // oxlint-disable-next-line no-await-in-loop
      await body.pipeTo(writable, { preventClose: true });
    }
    await writable.close();
  } catch (error) {
    await writable.abort(error);
  }
};

const serve = (request: Request, env: Env, context: Context, file: LargeFile) => {
  const range = parseRange(request.headers.get("Range"), file.size);
  if (range === "unsatisfiable") {
    return new Response(null, {
      status: 416,
      headers: { ...ISOLATION, "Content-Range": `bytes */${String(file.size)}` },
    });
  }
  const whole: ByteRange = { start: 0, end: file.size - 1 };
  const chosen = range ?? whole;
  const length = chosen.end - chosen.start + 1;
  const headers = headersFor(file, length);
  if (range !== null) {
    headers.set(
      "Content-Range",
      `bytes ${String(range.start)}-${String(range.end)}/${String(file.size)}`,
    );
  }
  const status = range === null ? 200 : 206;
  if (request.method === "HEAD") {
    return new Response(null, { status, headers });
  }
  const { readable, writable } = fixedLength(length);
  context.waitUntil(pump(env, request.url, file, slicesFor(chosen, file.partSize), writable));
  return new Response(readable, { status, headers });
};

const handler = {
  async fetch(request: Request, env: Env, context: Context): Promise<Response> {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405, headers: ISOLATION });
    }
    const files = await largeFiles(env, request.url);
    const file = files.get(new URL(request.url).pathname);
    if (file === undefined) {
      return new Response("Not Found", { status: 404, headers: ISOLATION });
    }
    return serve(request, env, context, file);
  },
};

export default handler;
