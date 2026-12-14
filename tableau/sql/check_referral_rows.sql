-- Same numbers as the chart "What the referral checks found".
SELECT
  check_result,
  CASE WHEN status IN ('Review', 'Held') THEN 'Needs a person' ELSE 'No one needed' END AS who_acts,
  COUNT(*) AS referral_rows
FROM fact_import_row
GROUP BY check_result, who_acts
ORDER BY referral_rows DESC, check_result;
