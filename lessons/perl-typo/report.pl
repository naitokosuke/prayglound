use strict;
use warnings;

# 打ち間違いを 1 つ入れてある。use strict は宣言していない変数を許さない
# エディタの波線は Perl Navigator が perl -c で見つけたもの。$totl を $total にすると通る
my @scores = (72, 85, 90);
my $total = 0;
$total += $_ for @scores;
print "合計: $totl\n";
