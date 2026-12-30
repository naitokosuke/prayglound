package main

import "fmt"

func total(prices []int) int {
	sum := 0
	for _, price := range prices {
		sum += price
	}
	return sum
}

func main() {
	prices := []int{120, 80, 300}
	var label string = total(prices)
	fmt.Println("合計: " + label)
}
