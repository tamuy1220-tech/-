import test from 'node:test';
import assert from 'node:assert/strict';
import { generateSchedule, parseDateLines, scheduleToCsv } from '../src/scheduler.js';

test('女性は指定曜日、男性はそれ以外で割り当てられる', () => {
  const result = generateSchedule({
    month: '2026-03',
    femaleWeekday: 2,
    companyHolidays: new Set(['2026-03-20']),
    femaleStaff: [
      { name: 'F1', daysOff: parseDateLines('2026-03-03') },
      { name: 'F2', daysOff: parseDateLines('') },
    ],
    maleStaff: [
      { name: 'M1', daysOff: parseDateLines('2026-03-01') },
      { name: 'M2', daysOff: parseDateLines('') },
    ],
    femaleStartName: 'F1',
    maleStartName: 'M1',
  });

  const march3 = result.rows.find((row) => row.date === '2026-03-03');
  const march4 = result.rows.find((row) => row.date === '2026-03-04');
  const march20 = result.rows.find((row) => row.date === '2026-03-20');

  assert.equal(march3.category, '女性担当日');
  assert.equal(march3.assignee, 'F2');
  assert.equal(march4.category, '男性担当日');
  assert.equal(march4.assignee, 'M2');
  assert.equal(march20.category, '休業日');
  assert.equal(march20.assignee, '-');
});

test('末尾まで来たら先頭に戻る', () => {
  const result = generateSchedule({
    month: '2026-03',
    femaleWeekday: 1,
    femaleStaff: [
      { name: 'F1', daysOff: new Set() },
      { name: 'F2', daysOff: new Set() },
    ],
    maleStaff: [
      { name: 'M1', daysOff: new Set() },
      { name: 'M2', daysOff: new Set() },
      { name: 'M3', daysOff: new Set() },
    ],
    femaleStartName: 'F2',
    maleStartName: 'M3',
  });

  const femaleAssignments = result.rows.filter((row) => row.category === '女性担当日').slice(0, 4).map((row) => row.assignee);
  const maleAssignments = result.rows.filter((row) => row.category === '男性担当日').slice(0, 5).map((row) => row.assignee);

  assert.deepEqual(femaleAssignments, ['F2', 'F1', 'F2', 'F1']);
  assert.deepEqual(maleAssignments, ['M3', 'M1', 'M2', 'M3', 'M1']);
});

test('全員休みの日は未割当になりカーソルを維持する', () => {
  const result = generateSchedule({
    month: '2026-02',
    femaleWeekday: 0,
    femaleStaff: [{ name: 'F1', daysOff: parseDateLines('2026-02-01\n2026-02-08') }],
    maleStaff: [{ name: 'M1', daysOff: new Set() }],
    femaleStartName: 'F1',
    maleStartName: 'M1',
  });

  const first = result.rows.find((row) => row.date === '2026-02-01');
  const second = result.rows.find((row) => row.date === '2026-02-08');
  const third = result.rows.find((row) => row.date === '2026-02-15');

  assert.equal(first.assignee, '-');
  assert.equal(second.assignee, '-');
  assert.equal(third.assignee, 'F1');
});

test('CSV出力が可能', () => {
  const csv = scheduleToCsv([
    { date: '2026-03-01', weekdayJa: '日', category: '男性担当日', assignee: '山田', note: 'ok' },
  ]);

  assert.match(csv, /"2026-03-01"/);
  assert.match(csv, /"山田"/);
});
