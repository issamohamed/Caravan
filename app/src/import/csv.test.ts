import { describe, expect, it } from 'vitest'
import { toCsv } from '../shared/util'
import { parseCsv, readCsv } from './csv'

describe('parseCsv()', () => {
  it('splits rows and fields', () => {
    expect(parseCsv('a,b\n1,2\n')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ])
  })

  it('keeps commas, quotes and line breaks inside quoted fields', () => {
    expect(parseCsv('note\n"Diabetes check, bring meter"\n"She said ""soon"""\n"two\nlines"')).toEqual([['note'], ['Diabetes check, bring meter'], ['She said "soon"'], ['two\nlines']])
  })

  it('handles Windows line endings and a missing final line break', () => {
    expect(parseCsv('a,b\r\n1,2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ])
  })

  it('keeps empty fields', () => {
    expect(parseCsv('a,,c\n,,\n')).toEqual([
      ['a', '', 'c'],
      ['', '', ''],
    ])
  })

  it('treats a quote in the middle of a field as a character', () => {
    expect(parseCsv('5\'10" tall,x\n')).toEqual([['5\'10" tall', 'x']])
  })

  it('returns nothing for empty text', () => {
    expect(parseCsv('')).toEqual([])
  })
})

describe('readCsv()', () => {
  it('keys each row by the header, trimming header names', () => {
    expect(readCsv(' pt_name ,dob\nDaniel Lee,02/11/1983\n')).toEqual([{ pt_name: 'Daniel Lee', dob: '02/11/1983' }])
  })

  it('skips blank lines and a byte-order mark, and fills short rows with blanks', () => {
    expect(readCsv('\uFEFFa,b\n\n1\n , \n')).toEqual([{ a: '1', b: '' }])
  })

  it('returns no rows for an empty file', () => {
    expect(readCsv('')).toEqual([])
  })

  it('reads back what toCsv() writes', () => {
    const rows = [{ name: 'Santos, Maria', note: 'She said "soon"' }]
    expect(readCsv(toCsv(rows))).toEqual(rows)
  })
})
