CREATE TABLE sales (day TEXT, shop TEXT, amount INTEGER);

INSERT INTO sales VALUES
  ('2026-04-01', '東店', 1200),
  ('2026-04-01', '西店', 900),
  ('2026-04-01', '南店', 2000),
  ('2026-04-02', '東店', 800),
  ('2026-04-02', '西店', 1600),
  ('2026-04-02', '南店', 400),
  ('2026-04-03', '東店', 1500),
  ('2026-04-03', '西店', 700),
  ('2026-04-03', '南店', 1300);

.mode box

SELECT
  day,
  shop,
  amount,
  sum(amount) OVER (PARTITION BY shop ORDER BY day) AS running,
  rank() OVER (PARTITION BY day ORDER BY amount DESC) AS rank_of_day
FROM sales
ORDER BY day, rank_of_day;

.mode list

SELECT 'top: ' || shop
FROM sales
GROUP BY shop
ORDER BY sum(amount) DESC
LIMIT 1;
