// Workers の実行環境だけにある組み込み (https://developers.cloudflare.com/workers/runtime-apis/streams/transformstream/)
declare class FixedLengthStream extends TransformStream<Uint8Array, Uint8Array> {
  constructor(length: number | bigint);
}
