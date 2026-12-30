CREATE TABLE staff (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  boss INTEGER REFERENCES staff (id)
);

INSERT INTO staff VALUES
  (1, '社長', NULL),
  (2, '開発部長', 1),
  (3, '営業部長', 1),
  (4, '基盤チーム', 2),
  (5, 'アプリチーム', 2),
  (6, '新人', 5),
  (7, '関西営業', 3);

CREATE VIEW chain AS
WITH RECURSIVE walk (id, name, depth, path) AS (
  SELECT id, name, 0, name FROM staff WHERE boss IS NULL
  UNION ALL
  SELECT staff.id, staff.name, walk.depth + 1, walk.path || ' > ' || staff.name
  FROM staff
  JOIN walk ON staff.boss = walk.id
)
SELECT * FROM walk;

SELECT substr('        ', 1, depth * 2) || name FROM chain ORDER BY path;

SELECT '';
SELECT path FROM chain ORDER BY depth DESC LIMIT 1;
SELECT 'depth: ' || max(depth) FROM chain;
