// Workers の静的アセットは 1 ファイル 25 MiB まで
// それを超えるファイル (Debian のイメージなど) は分けて置き、Worker が Range 要求に合わせてつなぎ直す
// ここは計算だけを置き、Node でも Workers でも動く

export const ASSET_LIMIT = 25 * 1024 * 1024;
export const PART_SIZE = 20 * 1024 * 1024;
export const MANIFEST_PATH = "/_large-files.json";

export interface LargeFile {
  size: number;
  sha256: string;
  partSize: number;
  parts: string[];
  contentType: string;
}

export type Manifest = Record<string, LargeFile>;

/** 両端を含むバイトの範囲 */
export interface ByteRange {
  start: number;
  end: number;
}

/** 1 つの分割ファイルの中の、両端を含む範囲 */
export interface PartSlice {
  index: number;
  start: number;
  end: number;
}

export const partName = (path: string, index: number) =>
  `${path}.part${String(index).padStart(3, "0")}`;

export const partCount = (size: number, partSize: number) => Math.ceil(size / partSize);

const RANGE = /^bytes=(\d*)-(\d*)$/u;

/**
 * Range ヘッダを読む
 * ヘッダがない、または複数の範囲なら null (全体を返す)、満たせなければ "unsatisfiable"
 */
export const parseRange = (
  header: string | null,
  size: number,
): ByteRange | "unsatisfiable" | null => {
  if (header === null) {
    return null;
  }
  const match = RANGE.exec(header.trim());
  if (match === null) {
    return null;
  }
  const [, first = "", last = ""] = match;
  if (first === "" && last === "") {
    return "unsatisfiable";
  }
  if (first === "") {
    const length = Number(last);
    if (length === 0 || size === 0) {
      return "unsatisfiable";
    }
    return { start: Math.max(0, size - length), end: size - 1 };
  }
  const start = Number(first);
  if (start >= size) {
    return "unsatisfiable";
  }
  const end = last === "" ? size - 1 : Math.min(Number(last), size - 1);
  if (end < start) {
    return "unsatisfiable";
  }
  return { start, end };
};

/** 範囲を、それを含む分割ファイルごとの範囲に分ける */
export const slicesFor = (range: ByteRange, partSize: number): PartSlice[] => {
  const slices: PartSlice[] = [];
  for (let index = Math.floor(range.start / partSize); index * partSize <= range.end; index += 1) {
    const base = index * partSize;
    slices.push({
      index,
      start: Math.max(range.start, base) - base,
      end: Math.min(range.end, base + partSize - 1) - base,
    });
  }
  return slices;
};
