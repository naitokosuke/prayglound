BEGIN { FS = "\t" }

{
  bar = ""
  for (i = 0; i < $2 / 10; i++) {
    bar = bar "#"
  }
  printf "%s\t%4d %s\n", $1, $2, bar
  total += $2
}

$2 > max {
  max = $2
  wettest = $1
}

END {
  printf "total: %d mm\n", total
  print "wettest: " wettest
}
