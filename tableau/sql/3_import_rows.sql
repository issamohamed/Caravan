-- Feeds Tableau: one row per referral row, with what the checks found.
SELECT
  i.import_row_key AS import_row_id,
  d.date           AS import_date,
  i.file_name,
  i.row_no,
  i.status,
  i.check_result,
  CASE WHEN i.status IN ('Review', 'Held') THEN 'Needs a person' ELSE 'No one needed' END AS who_acts,
  1                AS referral_rows
FROM fact_import_row i
JOIN dim_date d ON d.date_key = i.date_key
ORDER BY i.import_row_key;
