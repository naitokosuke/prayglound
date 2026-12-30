import { describe, expect, it } from "vite-plus/test";
import { decodeShare, encodeShare, formatRoute, parseRoute } from "./share.ts";

describe("parseRoute", () => {
  it("環境と例と中身を取り出す", () => {
    expect(parseRoute("#/python/python-orders/abc_-9")).toEqual({
      envId: "python",
      lessonId: "python-orders",
      payload: "abc_-9",
    });
  });

  it("空や形の違うものは捨てる", () => {
    expect(parseRoute("")).toEqual({});
    expect(parseRoute("#/Py thon/../!")).toEqual({});
  });

  it("formatRoute の結果を読み戻せる", () => {
    const route = { envId: "jq", lessonId: "jq-basics" };
    expect(parseRoute(formatRoute(route))).toEqual(route);
    expect(formatRoute({ envId: "jq" })).toBe("#/jq");
  });
});

describe("encodeShare", () => {
  it("書き換えた中身を URL に載せて読み戻せる", async () => {
    const draft = { files: { "a.py": 'print("こんにちは")\n', "b.txt": "" }, run: "python3 a.py" };
    const payload = await encodeShare(draft);
    expect(payload).toMatch(/^[A-Za-z0-9_-]+$/u);
    expect(await decodeShare(payload)).toEqual(draft);
  });

  it("壊れた中身は undefined にする", async () => {
    expect(await decodeShare("AAAA")).toBeUndefined();
    expect(await decodeShare(await encodeShare({ files: {}, run: "" }))).toEqual({
      files: {},
      run: "",
    });
  });
});
