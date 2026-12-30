{
  hits[$3]++
  bytes += $4
}

$3 >= 400 {
  failed++
  print "失敗:", $1, $2, $3
}

END {
  print "ステータスごとの件数:"
  for (status in hits) {
    print "  " status, hits[status] | "sort"
  }
  close("sort")
  print "bytes: " bytes
  print "failed: " failed
}
