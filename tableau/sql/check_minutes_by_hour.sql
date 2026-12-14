-- Same numbers as the chart "Check-in time by hour".
-- The median is the middle check-in, so a few very long ones can't drag it up.
WITH ranked AS (
  SELECT
    d.period,
    c.arrival_hour,
    c.minutes_to_checkin,
    ROW_NUMBER() OVER (PARTITION BY d.period, c.arrival_hour ORDER BY c.minutes_to_checkin) AS place,
    COUNT(*)     OVER (PARTITION BY d.period, c.arrival_hour)                               AS checkins
  FROM fact_checkin c
  JOIN dim_date d ON d.date_key = c.date_key
)
SELECT
  arrival_hour,
  period,
  MAX(checkins)                     AS checkins,
  ROUND(AVG(minutes_to_checkin), 2) AS median_minutes
FROM ranked
WHERE place IN ((checkins + 1) / 2, (checkins + 2) / 2)
GROUP BY arrival_hour, period
ORDER BY arrival_hour, period;
