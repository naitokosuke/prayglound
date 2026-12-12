import { describe, expect, it } from "vite-plus/test";
import { parseRange, partCount, partName, slicesFor } from "./large-files.ts";

describe("parseRange", () => {
  it("ヘッダがなければ全体を返す", () => {
    expect(parseRange(null, 100)).toBeNull();
  });

  it("始まりと終わりを読む", () => {
    expect(parseRange("bytes=0-9", 100)).toStrictEqual({ start: 0, end: 9 });
  });

  it("終わりを省くと末尾まで", () => {
    expect(parseRange("bytes=90-", 100)).toStrictEqual({ start: 90, end: 99 });
  });

  it("末尾からの長さを読む", () => {
    expect(parseRange("bytes=-10", 100)).toStrictEqual({ start: 90, end: 99 });
  });

  it("サイズを超える終わりは末尾に詰める", () => {
    expect(parseRange("bytes=95-200", 100)).toStrictEqual({ start: 95, end: 99 });
  });

  it("サイズを超える始まりは満たせない", () => {
    expect(parseRange("bytes=100-", 100)).toBe("unsatisfiable");
  });

  it("複数の範囲は全体を返す", () => {
    expect(parseRange("bytes=0-1,5-6", 100)).toBeNull();
  });
});

describe("slicesFor", () => {
  it("1 つの分割ファイルに収まる範囲", () => {
    expect(slicesFor({ start: 12, end: 15 }, 10)).toStrictEqual([{ index: 1, start: 2, end: 5 }]);
  });

  it("境界をまたぐ範囲", () => {
    expect(slicesFor({ start: 8, end: 31 }, 10)).toStrictEqual([
      { index: 0, start: 8, end: 9 },
      { index: 1, start: 0, end: 9 },
      { index: 2, start: 0, end: 9 },
      { index: 3, start: 0, end: 1 },
    ]);
  });

  it("ちょうど境界で終わる範囲", () => {
    expect(slicesFor({ start: 0, end: 9 }, 10)).toStrictEqual([{ index: 0, start: 0, end: 9 }]);
  });
});

describe("partName と partCount", () => {
  it("番号を 3 桁にする", () => {
    expect(partName("/distros/debian.erofs", 2)).toBe("/distros/debian.erofs.part002");
  });

  it("端数も 1 つに数える", () => {
    expect(partCount(21, 10)).toBe(3);
  });
});
