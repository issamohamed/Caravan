-- Same numbers as the chart "Help requests by question".
-- A rate, not a count: version 3 was live for 12 clinic days and version 4 for 6.
SELECT
  q.question,
  'Version ' || q.version                          AS question_version,
  COUNT(*)                                         AS times_shown,
  COUNT(h.help_key)                                AS help_requests,
  ROUND(100.0 * COUNT(h.help_key) / COUNT(*), 1)   AS help_per_100
FROM fact_step_event s
JOIN dim_question_version q   ON q.question_version_key = s.question_version_key
LEFT JOIN fact_help_request h ON h.checkin_key = s.checkin_key
                             AND h.question_version_key = s.question_version_key
WHERE s.outcome <> 'skipped'
  AND q.version IN (3, 4)
GROUP BY q.question, q.version
ORDER BY q.question, q.version;
