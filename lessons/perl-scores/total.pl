use strict;
use warnings;

# 1 行目は見出し。名前ごとの合計と、全体の合計を出す
my $total = 0;
my $rows  = 0;
<>;
while (my $line = <>) {
    chomp $line;
    my ($name, @scores) = split /,/, $line;
    my $sum = 0;
    $sum += $_ for @scores;
    printf "%-6s %3d\n", $name, $sum;
    $total += $sum;
    $rows++;
}
printf "average: %.1f\n", $total / $rows;
print "total: $total\n";
