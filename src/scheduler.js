const WEEKDAYS_JA = ['日', '月', '火', '水', '木', '金', '土'];

export { WEEKDAYS_JA };

export function parseDateLines(text) {
  return new Set(
    (text || '')
      .split(/[\n,]/)
      .map((value) => value.trim())
      .filter(Boolean),
  );
}

function normalizeStaff(staff, gender) {
  return staff
    .map((member) => ({
      name: (member.name || '').trim(),
      gender,
      daysOff: member.daysOff instanceof Set ? member.daysOff : parseDateLines(member.daysOff),
    }))
    .filter((member) => member.name);
}

function createMonthDates(targetMonth) {
  const [yearText, monthText] = targetMonth.split('-');
  const year = Number(yearText);
  const monthIndex = Number(monthText) - 1;

  if (!yearText || !monthText || Number.isNaN(year) || Number.isNaN(monthIndex)) {
    throw new Error('対象月は YYYY-MM 形式で指定してください。');
  }

  const firstDay = new Date(Date.UTC(year, monthIndex, 1));
  const lastDate = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return Array.from({ length: lastDate }, (_, offset) => new Date(Date.UTC(year, monthIndex, offset + 1)));
}

function getStartIndex(staffList, preferredName) {
  if (!staffList.length) return 0;
  const index = staffList.findIndex((member) => member.name === preferredName);
  return index >= 0 ? index : 0;
}

function assignForDay(staffList, cursor, dateText) {
  if (!staffList.length) {
    return { assignment: null, nextCursor: cursor, note: '対象メンバー未登録' };
  }

  for (let checked = 0; checked < staffList.length; checked += 1) {
    const index = (cursor + checked) % staffList.length;
    const candidate = staffList[index];
    if (!candidate.daysOff.has(dateText)) {
      return {
        assignment: candidate.name,
        nextCursor: (index + 1) % staffList.length,
        note: checked === 0 ? '' : `${candidate.name}に繰り上げ`,
      };
    }
  }

  return { assignment: null, nextCursor: cursor, note: '全員休みのため未割当' };
}

export function generateSchedule(config) {
  const {
    month,
    femaleWeekday,
    companyHolidays = new Set(),
    femaleStaff = [],
    maleStaff = [],
    femaleStartName = '',
    maleStartName = '',
  } = config;

  const normalizedFemale = normalizeStaff(femaleStaff, '女性');
  const normalizedMale = normalizeStaff(maleStaff, '男性');
  const holidaySet = companyHolidays instanceof Set ? companyHolidays : parseDateLines(companyHolidays);
  const dates = createMonthDates(month);

  let femaleCursor = getStartIndex(normalizedFemale, femaleStartName);
  let maleCursor = getStartIndex(normalizedMale, maleStartName);

  const rows = dates.map((date) => {
    const dateText = date.toISOString().slice(0, 10);
    const weekday = date.getUTCDay();

    if (holidaySet.has(dateText)) {
      return {
        date: dateText,
        weekdayJa: WEEKDAYS_JA[weekday],
        category: '休業日',
        assignee: '-',
        note: '会社休業日のため当番なし',
      };
    }

    const femaleDay = weekday === Number(femaleWeekday);
    const pool = femaleDay ? normalizedFemale : normalizedMale;
    const result = assignForDay(pool, femaleDay ? femaleCursor : maleCursor, dateText);

    if (femaleDay) {
      femaleCursor = result.nextCursor;
    } else {
      maleCursor = result.nextCursor;
    }

    return {
      date: dateText,
      weekdayJa: WEEKDAYS_JA[weekday],
      category: femaleDay ? '女性担当日' : '男性担当日',
      assignee: result.assignment ?? '-',
      note: result.note || '',
    };
  });

  const assignedCount = rows.filter((row) => row.assignee !== '-').length;
  const unassignedCount = rows.filter((row) => row.assignee === '-' && row.category !== '休業日').length;
  const holidayCount = rows.filter((row) => row.category === '休業日').length;

  return {
    rows,
    summary: {
      totalDays: rows.length,
      assignedCount,
      unassignedCount,
      holidayCount,
    },
  };
}

export function scheduleToCsv(rows) {
  const header = ['日付', '曜日', '区分', '担当', '備考'];
  const lines = [header, ...rows.map((row) => [row.date, row.weekdayJa, row.category, row.assignee, row.note])];
  return lines
    .map((cols) => cols.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(','))
    .join('\n');
}
