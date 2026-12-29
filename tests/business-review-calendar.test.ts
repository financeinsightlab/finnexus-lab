import {describe,it,expect} from 'vitest';
import {reviewCalendar} from '@/lib/business-review-calendar';
describe('Recurring review calendar',()=>{
 it('creates a standard recurring all-day event with no sensitive report metadata',()=>{const output=reviewCalendar('2027-01-15','monthly','test-calendar-123',new Date('2026-12-29T12:00:00Z'));expect(output).toContain('DTSTART;VALUE=DATE:20270115\r\nDTEND;VALUE=DATE:20270116');expect(output).toContain('RRULE:FREQ=MONTHLY');expect(output).toContain('DTSTAMP:20261229T120000Z');expect(output.endsWith('END:VCALENDAR\r\n')).toBe(true);});
 it('uses valid weekly cadence and rejects invalid first date or skipped-month monthly day',()=>{expect(reviewCalendar('2027-01-31','weekly','test-calendar-123')).toContain('RRULE:FREQ=WEEKLY');expect(()=>reviewCalendar('2027-01-31','monthly','test-calendar-123')).toThrow('1–28');expect(()=>reviewCalendar('2027-02-30','monthly','test-calendar-123')).toThrow('valid first review date');});
});
