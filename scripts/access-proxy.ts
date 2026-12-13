// Cloudflare Access で守った配信先へ、service token を付けて取りにいく手元だけの中継
// unkernel はイメージを worker_threads の中から fetch() で取るので、ヘッダを直接は足せない
// そこで 127.0.0.1 に中継を立て、unkernel にはその URL を渡す
import { once } from "node:events";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

export interface ServiceToken {
  clientId: string;
  clientSecret: string;
}

export interface AccessProxy {
  url: URL;
  close: () => Promise<void>;
}

/** CF_ACCESS_CLIENT_ID と CF_ACCESS_CLIENT_SECRET がそろっていれば service token を返す */
export const serviceTokenFromEnv = (
  env: Record<string, string | undefined>,
): ServiceToken | undefined => {
  const clientId = env["CF_ACCESS_CLIENT_ID"] ?? "";
  const clientSecret = env["CF_ACCESS_CLIENT_SECRET"] ?? "";
  if (clientId === "" || clientSecret === "") {
    return undefined;
  }
  return { clientId, clientSecret };
};

// 配信先に渡す要求ヘッダ。Range を落とすと分割ファイルの読み出しが壊れる
const FORWARDED = ["range", "if-range", "if-none-match", "if-modified-since"];
// fetch() は圧縮を解くので、長さが変わらないよう圧縮させない
const DROPPED = new Set(["content-encoding", "transfer-encoding", "connection", "keep-alive"]);

const plain = (res: ServerResponse, status: number, message: string) => {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(`${message}\n`);
};

// service token と、配信先に渡してよい要求ヘッダだけを組む
const upstreamHeaders = (req: IncomingMessage, token: ServiceToken): Headers => {
  const headers = new Headers({
    "CF-Access-Client-Id": token.clientId,
    "CF-Access-Client-Secret": token.clientSecret,
    "Accept-Encoding": "identity",
  });
  for (const name of FORWARDED) {
    const value = req.headers[name];
    if (typeof value === "string") {
      headers.set(name, value);
    }
  }
  return headers;
};

// 配信先の応答を、圧縮まわりのヘッダを除いてそのまま返す。受け手が詰まったら待つ
const relay = async (response: Response, req: IncomingMessage, res: ServerResponse) => {
  const passed: Record<string, string> = {};
  response.headers.forEach((value, name) => {
    if (!DROPPED.has(name)) {
      passed[name] = value;
    }
  });
  res.writeHead(response.status, passed);
  if (response.body === null || req.method === "HEAD") {
    res.end();
    return;
  }
  const sink = new WritableStream<Uint8Array>({
    write: async (chunk) => {
      if (!res.write(chunk)) {
        await once(res, "drain");
      }
    },
    close: () => {
      res.end();
    },
  });
  await response.body.pipeTo(sink);
};

const forward = async (
  req: IncomingMessage,
  res: ServerResponse,
  origin: URL,
  token: ServiceToken,
) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    plain(res, 405, "GET と HEAD だけを中継する");
    return;
  }
  // 絶対 URL を渡されても配信先の外には出さない
  const target = new URL(req.url ?? "/", origin);
  if (target.origin !== origin.origin) {
    plain(res, 400, "配信先の外には中継しない");
    return;
  }
  // リダイレクトは追わない。追うと service token を別のホストへ送ってしまう
  const response = await fetch(target, {
    method: req.method,
    headers: upstreamHeaders(req, token),
    redirect: "manual",
  });
  if (response.status >= 300 && response.status < 400) {
    await response.body?.cancel();
    plain(res, 502, `${target.pathname}: Access が service token を通さず、サインインへ回した`);
    return;
  }
  await relay(response, req, res);
};

/** origin へ service token を付けて中継するサーバを 127.0.0.1 に立てる */
export const startAccessProxy = async (origin: URL, token: ServiceToken): Promise<AccessProxy> => {
  const server = createServer((req, res) => {
    forward(req, res, origin, token).catch((error: unknown) => {
      if (res.headersSent) {
        res.destroy();
        return;
      }
      plain(res, 502, `中継に失敗した: ${String(error)}`);
    });
  });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("中継の待ち受けポートを得られなかった");
  }
  const { port } = address;
  return {
    url: new URL(`http://127.0.0.1:${String(port)}/`),
    close: async () => {
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error === undefined) {
            resolve();
          } else {
            reject(error);
          }
        });
      });
    },
  };
};
