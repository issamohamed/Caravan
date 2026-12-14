-- Same numbers as the chart "Where patients stop".
WITH steps AS (
  SELECT step_no, step, SUM(CASE WHEN outcome = 'stopped' THEN 0 ELSE 1 END) AS got_through
  FROM fact_step_event
  GROUP BY step_no, step
)
SELECT
  step,
  got_through,
  LAG(got_through) OVER (ORDER BY step_no) - got_through AS stopped_here
FROM steps
ORDER BY step_no;
