import type { ExistingRecord } from '../checks/row'
import type { CheckId, FlagAction, Severity } from '../checks/types'
import { toCsv } from '../shared/util'

// Expected flags are written by hand, not computed by the checks.
// Phones use 555-01xx (reserved for fiction); the SSN uses 000, which is never issued.
// Run `npm run fixtures` after editing.

type ExpectedFlag = { check: CheckId; severity: Severity; action?: FlagAction }
type Row = { pt_name: string; dob: string; phone: string; address: string; ins_member_id: string; referral_note: string; expect?: ExpectedFlag[] }

export const TODAY = '2026-10-28'

export const RECORDS: ExistingRecord[] = [
  { id: 'S-204118', name: 'Aamina Warsame', dob: '03/14/1988', phone: '(555) 555-0142', memberId: 'XJH-448-210' },
  { id: 'S-310077', name: 'Lan Thi Nguyen', dob: '11/02/1975', phone: '(555) 555-0171', memberId: 'KLM-220-114' },
  // same name as row 2, different person
  { id: 'S-118230', name: 'Grace Holm', dob: '04/12/1990', phone: '(555) 555-0190', memberId: 'TUV-300-118' },
]

const ROWS: Row[] = [
  { pt_name: 'Daniel Lee', dob: '02/11/1983', phone: '(555) 555-0101', address: '12 Elm St', ins_member_id: 'PQR-100-201', referral_note: 'Annual visit.' },
  { pt_name: 'Grace Holm', dob: '1955-07-30', phone: '555.555.0102', address: '88 Oak Ave', ins_member_id: 'PQR-100-202', referral_note: 'Blood pressure follow-up.' },
  {
    // spelling variant of S-204118 plus an added family name
    pt_name: 'Amina Warsame Abdi',
    dob: '03/14/1988',
    phone: '555-555-0142',
    address: '1200 Elm St, Apt 4B',
    ins_member_id: 'xjh448210',
    referral_note: 'New to the clinic. Prefers mornings.',
    expect: [{ check: 'duplicate', severity: 'review', action: 'compare' }],
  },
  { pt_name: 'Peter Lindqvist', dob: '11/23/1949', phone: '+1 555 555 0104', address: '301 Pine Ct', ins_member_id: 'LMN-220-104', referral_note: 'Referred for a hearing check.' },
  { pt_name: 'Santos, Maria', dob: '01/05/1980', phone: '(555) 555-0105', address: '45 Maple Dr', ins_member_id: 'LMN-220-105', referral_note: 'Knee pain for two weeks.' },
  { pt_name: 'Ahmed Farah', dob: '09/09/1972', phone: '(555) 555-0106', address: '9 Birch Rd', ins_member_id: 'LMN-220-106', referral_note: 'Call his daughter at (555) 555-0161 to schedule.' },
  {
    // missing DOB
    pt_name: 'J. Okafor',
    dob: '',
    phone: '(555) 555-0133',
    address: '640 Cedar Ln',
    ins_member_id: 'LMN-220-107',
    referral_note: 'Diabetes check.',
    expect: [{ check: 'dob-missing', severity: 'held', action: 'request' }],
  },
  { pt_name: 'Kelly Brooks', dob: '3/7/1991', phone: '(555) 555-0108', address: '17 Spruce St', ins_member_id: 'LMN-220-108', referral_note: 'Allergy follow-up.' },
  { pt_name: 'Joan Albrecht', dob: '12/24/1940', phone: '(555) 555-0109', address: '230 Willow Way', ins_member_id: 'LMN-220-109', referral_note: 'Seen at urgent care on 10/20/2026, needs a follow-up.' },
  { pt_name: 'Luis Ortega', dob: '06/30/1985', phone: '(555) 555-0110', address: '5 Aspen Pl', ins_member_id: 'LMN-220-110', referral_note: 'Asthma review.' },
  {
    // SSN-shaped number in the note
    pt_name: 'Rosa Delgado',
    dob: '07/09/1961',
    phone: '(555) 555-0120',
    address: '72 Poplar St',
    ins_member_id: 'LMN-220-111',
    referral_note: 'Prior chart lists SSN 000-12-3456. Please update.',
    expect: [{ check: 'id-masked', severity: 'review', action: 'mask' }],
  },
  { pt_name: 'Hannah Steiner', dob: '10/02/1999', phone: '(555) 555-0112', address: '400 Linden Ave', ins_member_id: 'LMN-220-112', referral_note: 'Sports physical.' },
  { pt_name: 'Omar Haji', dob: '04/18/1966', phone: '(555) 555-0113', address: '18 Hickory Ct', ins_member_id: 'LMN-220-113', referral_note: 'Diabetes check, bring meter.' },
  {
    // family name first; DOB differs from S-310077, so only a note
    pt_name: 'Nguyen Thi Lan',
    dob: '05/05/1990',
    phone: '(555) 555-0199',
    address: '903 Walnut St',
    ins_member_id: 'LMN-220-114',
    referral_note: 'Prenatal referral.',
    expect: [{ check: 'name-order', severity: 'note' }],
  },
  { pt_name: 'Beth Larkin', dob: '08/08/1958', phone: '(555) 555-0115', address: '61 Chestnut Rd', ins_member_id: 'LMN-220-115', referral_note: 'Skin check.' },
  {
    // 9-digit phone
    pt_name: 'Hamza Yusuf',
    dob: '01/20/1992',
    phone: '555-555-014',
    address: '27 Sycamore Ave',
    ins_member_id: 'LMN-220-116',
    referral_note: 'Back pain.',
    expect: [{ check: 'phone-length', severity: 'review', action: 'request' }],
  },
  { pt_name: 'Chen Wei', dob: '02/14/1977', phone: '(555) 555-0117', address: '350 Magnolia Ln', ins_member_id: 'LMN-220-117', referral_note: 'Thyroid labs.' },
  { pt_name: 'Ruth Becker', dob: '05/31/1938', phone: '(555) 555-0118', address: '14 Juniper Ct', ins_member_id: 'LMN-220-118', referral_note: 'Medicine review.' },
  {
    // single legal name
    pt_name: 'Sukarni',
    dob: '08/17/1958',
    phone: '(555) 555-0188',
    address: '88 Laurel St',
    ins_member_id: 'LMN-220-119',
    referral_note: 'Eye exam follow-up.',
    expect: [{ check: 'single-name', severity: 'note' }],
  },
  { pt_name: 'Isaac Moore', dob: '11/11/2003', phone: '(555) 555-0125', address: '210 Alder Rd', ins_member_id: 'LMN-220-120', referral_note: 'Wrist injury.' },
  {
    // DOB in the future
    pt_name: 'Marcus Webb',
    dob: '04/02/2062',
    phone: '(555) 555-0164',
    address: '39 Cypress Ave',
    ins_member_id: 'LMN-220-121',
    referral_note: 'New patient visit.',
    expect: [{ check: 'dob-future', severity: 'held', action: 'fixdate' }],
  },
  { pt_name: 'Noor Ali', dob: '09/27/1994', phone: '(555) 555-0122', address: '6 Redwood Pl', ins_member_id: 'LMN-220-122', referral_note: 'Migraine follow-up.' },
  // the demo flags this address; there's no address check yet
  { pt_name: 'Evelyn Park', dob: '12/03/1969', phone: '(555) 555-0123', address: '77 Birchwod Ln', ins_member_id: 'LMN-220-123', referral_note: 'Hip pain.' },
  { pt_name: 'Tom Vang', dob: '03/19/1982', phone: '(555) 555-0124', address: '112 Hawthorn St', ins_member_id: 'LMN-220-124', referral_note: 'Cholesterol recheck.' },
]

const WORST_FIRST: Severity[] = ['held', 'review', 'note']

export function referralCsv() {
  return `${toCsv(ROWS.map(({ expect: _expect, ...columns }) => columns))}\n`
}

export function expectedResults() {
  return {
    file: 'referrals_week43.csv',
    records: 'records.json',
    today: TODAY,
    rows: ROWS.map((r, i) => {
      const flags = r.expect ?? []
      return { row: i + 1, name: r.pt_name, status: WORST_FIRST.find((s) => flags.some((f) => f.severity === s)) ?? 'ready', flags }
    }),
  }
}
