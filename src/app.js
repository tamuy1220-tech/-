import { generateSchedule, parseDateLines, scheduleToCsv, WEEKDAYS_JA } from './scheduler.js';

const elements = {
  monthInput: document.querySelector('#monthInput'),
  femaleWeekday: document.querySelector('#femaleWeekday'),
  companyHolidays: document.querySelector('#companyHolidays'),
  femaleList: document.querySelector('#femaleList'),
  maleList: document.querySelector('#maleList'),
  femaleStart: document.querySelector('#femaleStart'),
  maleStart: document.querySelector('#maleStart'),
  generateButton: document.querySelector('#generateButton'),
  loadSample: document.querySelector('#loadSample'),
  scheduleBody: document.querySelector('#scheduleBody'),
  summary: document.querySelector('#summary'),
  downloadCsv: document.querySelector('#downloadCsv'),
  staffTemplate: document.querySelector('#staffTemplate'),
  addFemale: document.querySelector('#addFemale'),
  addMale: document.querySelector('#addMale'),
};

let latestRows = [];

function setDefaultMonth() {
  const today = new Date();
  const month = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  elements.monthInput.value = month;
}

function fillWeekdays() {
  WEEKDAYS_JA.forEach((label, index) => {
    const option = document.createElement('option');
    option.value = String(index);
    option.textContent = `${label}曜日`;
    if (index === 1) option.selected = true;
    elements.femaleWeekday.append(option);
  });
}

function createStaffCard(gender, initialData = {}) {
  const fragment = elements.staffTemplate.content.cloneNode(true);
  const card = fragment.querySelector('.staff-card');
  const roleLabel = fragment.querySelector('.staff-role-label');
  const nameInput = fragment.querySelector('.staff-name');
  const daysOffInput = fragment.querySelector('.staff-days-off');
  const removeButton = fragment.querySelector('.remove-button');

  roleLabel.textContent = `${gender}スタッフ`;
  card.dataset.gender = gender;
  nameInput.value = initialData.name || '';
  daysOffInput.value = initialData.daysOff || '';

  const refresh = () => refreshStartSelectors();
  nameInput.addEventListener('input', refresh);
  removeButton.addEventListener('click', () => {
    card.remove();
    refreshStartSelectors();
  });

  return fragment;
}

function addStaff(gender, initialData) {
  const list = gender === '女性' ? elements.femaleList : elements.maleList;
  list.append(createStaffCard(gender, initialData));
  refreshStartSelectors();
}

function collectStaff(gender) {
  const list = gender === '女性' ? elements.femaleList : elements.maleList;
  return [...list.querySelectorAll('.staff-card')].map((card) => ({
    name: card.querySelector('.staff-name').value.trim(),
    daysOff: parseDateLines(card.querySelector('.staff-days-off').value),
  }));
}

function refreshStartSelectors() {
  const refill = (select, names) => {
    const current = select.value;
    select.innerHTML = '<option value="">先頭を自動選択</option>';
    names.filter(Boolean).forEach((name) => {
      const option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      if (name === current) option.selected = true;
      select.append(option);
    });
  };

  refill(elements.femaleStart, collectStaff('女性').map((member) => member.name));
  refill(elements.maleStart, collectStaff('男性').map((member) => member.name));
}

function renderSummary(summary) {
  elements.summary.innerHTML = [
    `総日数: <strong>${summary.totalDays}</strong>日`,
    `割当済み: <strong>${summary.assignedCount}</strong>日`,
    `未割当: <strong>${summary.unassignedCount}</strong>日`,
    `休業日: <strong>${summary.holidayCount}</strong>日`,
  ].join('<span class="summary-separator">|</span>');
}

function renderRows(rows) {
  elements.scheduleBody.innerHTML = '';
  rows.forEach((row) => {
    const tr = document.createElement('tr');
    if (row.category === '休業日') tr.classList.add('holiday-row');
    if (row.assignee === '-' && row.category !== '休業日') tr.classList.add('warning-row');
    tr.innerHTML = `
      <td>${row.date}</td>
      <td>${row.weekdayJa}</td>
      <td>${row.category}</td>
      <td>${row.assignee}</td>
      <td>${row.note}</td>
    `;
    elements.scheduleBody.append(tr);
  });
}

function readForm() {
  return {
    month: elements.monthInput.value,
    femaleWeekday: elements.femaleWeekday.value,
    companyHolidays: parseDateLines(elements.companyHolidays.value),
    femaleStaff: collectStaff('女性'),
    maleStaff: collectStaff('男性'),
    femaleStartName: elements.femaleStart.value,
    maleStartName: elements.maleStart.value,
  };
}

function generate() {
  try {
    const result = generateSchedule(readForm());
    latestRows = result.rows;
    renderSummary(result.summary);
    renderRows(result.rows);
  } catch (error) {
    window.alert(error.message);
  }
}

function downloadCsv() {
  if (!latestRows.length) {
    window.alert('先に当番表を生成してください。');
    return;
  }
  const blob = new Blob([scheduleToCsv(latestRows)], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `toilet_schedule_${elements.monthInput.value || 'schedule'}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

function loadSample() {
  elements.companyHolidays.value = '2026-03-10\n2026-03-20';
  elements.femaleWeekday.value = '2';
  elements.femaleList.innerHTML = '';
  elements.maleList.innerHTML = '';

  [
    { name: '佐藤 花子', daysOff: '2026-03-03\n2026-03-17' },
    { name: '高橋 真奈', daysOff: '2026-03-24' },
    { name: '伊藤 美咲', daysOff: '2026-03-31' },
  ].forEach((staff) => addStaff('女性', staff));

  [
    { name: '田中 太郎', daysOff: '2026-03-01\n2026-03-14' },
    { name: '鈴木 一郎', daysOff: '2026-03-02\n2026-03-15' },
    { name: '山本 健', daysOff: '2026-03-04\n2026-03-16' },
  ].forEach((staff) => addStaff('男性', staff));

  elements.femaleStart.value = '高橋 真奈';
  elements.maleStart.value = '鈴木 一郎';
  generate();
}

function init() {
  setDefaultMonth();
  fillWeekdays();
  addStaff('女性', { name: '女性スタッフ1' });
  addStaff('男性', { name: '男性スタッフ1' });
  elements.addFemale.addEventListener('click', () => addStaff('女性'));
  elements.addMale.addEventListener('click', () => addStaff('男性'));
  elements.generateButton.addEventListener('click', generate);
  elements.downloadCsv.addEventListener('click', downloadCsv);
  elements.loadSample.addEventListener('click', loadSample);
  generate();
}

init();
