// bun --check は型を確かめてから動かす。型エラーがあれば表示して終了コード 1 で止まる
const sieve = (limit: number): number[] => {
  const composite: boolean[] = Array.from({ length: limit + 1 }, () => false);
  const primes: number[] = [];
  for (let n = 2; n <= limit; n++) {
    if (composite[n]) {
      continue;
    }
    primes.push(n);
    for (let m = n * n; m <= limit; m += n) {
      composite[m] = true;
    }
  }
  return primes;
};

const limit = 100;
const primes = sieve(limit);
console.log(`${String(limit)} 以下の素数: ${primes.join(" ")}`);
console.log(`primes: ${String(primes.length)}`);
