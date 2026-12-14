-- Same numbers as the four big ones across the top.
WITH ranked AS (
  SELECT
    d.period,
    c.minutes_to_checkin,
    ROW_NUMBER() OVER (PARTITION BY d.period ORDER BY c.minutes_to_checkin) AS place,
    COUNT(*)     OVER (PARTITION BY d.period)                               AS checkins
  FROM fact_checkin c
  JOIN dim_date d ON d.date_key = c.date_key
),
medians AS (
  SELECT period, AVG(minutes_to_checkin) AS minutes
  FROM ranked
  WHERE place IN ((checkins + 1) / 2, (checkins + 2) / 2)
  GROUP BY period
)
SELECT
  (SELECT COUNT(*) FROM fact_checkin WHERE channel = 'Phone')                                           AS phone_checkins,
  (SELECT ROUND(100.0 * AVG(finished_on_phone), 1) FROM fact_checkin)                                   AS pct_finished,
  (SELECT ROUND(100.0 * COUNT(DISTINCT checkin_key) / (SELECT COUNT(*) FROM fact_checkin WHERE channel = 'Phone'), 1) FROM fact_help_request) AS pct_asked_for_help,
  (SELECT ROUND(minutes, 2) FROM medians WHERE period = 'Before')                                       AS median_minutes_before,
  (SELECT ROUND(minutes, 2) FROM medians WHERE period = 'With Caravan')                                 AS median_minutes_with;
