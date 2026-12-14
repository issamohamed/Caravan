-- Feeds Tableau: one row per step a phone check-in reached.
-- got_through counts a skipped question, because skipping isn't giving up.
-- was_shown leaves skipped questions out, because nobody can need help with a question they never saw.
SELECT
  s.step_event_key                                 AS step_event_id,
  s.checkin_key                                    AS checkin_id,
  s.step_no,
  s.step,
  'Version ' || q.version                          AS question_version,
  p.age_group,
  CASE WHEN s.outcome = 'stopped' THEN 0 ELSE 1 END AS got_through,
  CASE WHEN s.outcome = 'skipped' THEN 0 ELSE 1 END AS was_shown,
  CASE WHEN h.help_key IS NULL THEN 0 ELSE 1 END   AS help_requests
FROM fact_step_event s
JOIN fact_checkin c              ON c.checkin_key = s.checkin_key
JOIN dim_patient p               ON p.patient_key = c.patient_key
LEFT JOIN dim_question_version q ON q.question_version_key = s.question_version_key
LEFT JOIN fact_help_request h    ON h.checkin_key = s.checkin_key
                                AND h.question_version_key = s.question_version_key
ORDER BY s.step_event_key;
