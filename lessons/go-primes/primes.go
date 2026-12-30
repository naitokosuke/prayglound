package main

import (
	"fmt"
	"sync"
)

func isPrime(n int) bool {
	if n < 2 {
		return false
	}
	for d := 2; d*d <= n; d++ {
		if n%d == 0 {
			return false
		}
	}
	return true
}

func countPrimes(from, to int) int {
	count := 0
	for n := from; n < to; n++ {
		if isPrime(n) {
			count++
		}
	}
	return count
}

func main() {
	const limit, workers = 10000, 4
	step := limit / workers
	counts := make(chan int, workers)

	var wg sync.WaitGroup
	for w := range workers {
		wg.Go(func() {
			from := w * step
			found := countPrimes(from, from+step)
			fmt.Printf("%5d から %5d まで: %d 個\n", from, from+step, found)
			counts <- found
		})
	}
	wg.Wait()
	close(counts)

	total := 0
	for found := range counts {
		total += found
	}
	fmt.Printf("primes: %d\n", total)
}
