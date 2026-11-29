import type { ReferralRow } from '../checks/row'
import { readCsv } from './csv'

// address isn't checked yet
export function referralRowsFromCsv(text: string): ReferralRow[] {
  return readCsv(text).map((r, i) => ({
    row: i + 1,
    name: r.pt_name ?? '',
    dob: r.dob || null,
    phone: r.phone || null,
    memberId: r.ins_member_id || null,
    note: r.referral_note || null,
  }))
}
