-- Feeds Tableau: one row per check-in, with the codes swapped for words.
-- asked_for_help is 1 or 0 for phone check-ins and empty for the desk, so its average is a rate.
SELECT
  c.checkin_key                                    AS checkin_id,
  d.date                                           AS checkin_date,
  d.period,
  c.arrival_hour,
  v.visit_type,
  c.channel,
  p.age_group,
  c.wording,
  CASE c.wording WHEN 'Medical terms' THEN 1 WHEN 'Simple words' THEN 0 END AS chose_medical_terms,
  c.finished_on_phone,
  CASE WHEN c.channel = 'Phone' THEN
    CASE WHEN EXISTS (SELECT 1 FROM fact_help_request h WHERE h.checkin_key = c.checkin_key) THEN 1 ELSE 0 END
  END                                              AS asked_for_help,
  c.minutes_to_checkin
FROM fact_checkin c
JOIN dim_date d       ON d.date_key = c.date_key
JOIN dim_patient p    ON p.patient_key = c.patient_key
JOIN dim_visit_type v ON v.visit_type_key = c.visit_type_key
-- Filled-in rows first: Tableau guesses a field's type from the top of the file, and blanks there turn the 1/0 fields into text.
ORDER BY c.wording IS NULL, c.channel DESC, c.checkin_key;
