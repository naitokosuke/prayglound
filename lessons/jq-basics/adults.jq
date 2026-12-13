# 18 歳以上を選び、人数と名前を出す
map(select(.age >= 18))
| "adults: \(length)", (.[] | "- \(.name)")
