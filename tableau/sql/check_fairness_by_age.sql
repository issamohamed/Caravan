-- Same numbers as the chart "Fairness check".
-- AVG ignores empty values, so people who left before question 2, or take no medicines, don't count toward the wording.
SELECT
  p.age_group,
  COUNT(*)                                                                        AS phone_checkins,
  ROUND(100.0 * AVG(CASE c.wording WHEN 'Medical terms' THEN 1.0 WHEN 'Simple words' THEN 0.0 END), 1) AS pct_medical_terms,
  ROUND(100.0 * AVG(c.finished_on_phone), 1)                                      AS pct_finished,
  ROUND(100.0 * AVG(CASE WHEN h.checkin_key IS NULL THEN 0.0 ELSE 1.0 END), 1)    AS pct_asked_for_help
FROM fact_checkin c
JOIN dim_patient p ON p.patient_key = c.patient_key
LEFT JOIN (SELECT DISTINCT checkin_key FROM fact_help_request) h ON h.checkin_key = c.checkin_key
WHERE c.channel = 'Phone'
GROUP BY p.age_group
ORDER BY p.age_group;
