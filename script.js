'use strict';

const KEYS = {
  STUDENTS:   'attendx_students',
  ATTENDANCE: 'attendx_attendance',
};

function getStudents() {
  return JSON.parse(localStorage.getItem(KEYS.STUDENTS) || '[]');
}
function saveStudents(arr) {
  localStorage.setItem(KEYS.STUDENTS, JSON.stringify(arr));
}
function getAttendance() {
  return JSON.parse(localStorage.getItem(KEYS.ATTENDANCE) || '{}');
}
function saveAttendance(obj) {
  localStorage.setItem(KEYS.ATTENDANCE, JSON.stringify(obj));
}
function todayStr() {
  return new Date().toISOString().slice(0, 10);
}
function formatDate(str) {
  if (!str) return '—';
  const [y, m, d] = str.split('-');
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${d} ${months[parseInt(m, 10) - 1]} ${y}`;
}
function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

/* TOAST */
let toastTimer = null;
function showToast(msg, type = '') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = 'toast show' + (type ? ` ${type}` : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.className = 'toast'; }, 3000);
}

/* NAVIGATION */
function navigateTo(pageId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
  const pageEl = document.getElementById('page-' + pageId);
  if (pageEl) pageEl.classList.add('active');
  const link = document.querySelector(`.nav-link[data-page="${pageId}"]`);
  if (link) link.classList.add('active');
  if (pageId === 'dashboard')       renderDashboard();
  if (pageId === 'add-student')     renderRecentTable();
  if (pageId === 'mark-attendance') renderAttendanceGrid();
  if (pageId === 'reports')         renderReports();
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('overlay').classList.remove('show');
}

/* DASHBOARD */
function calcPercentage(roll) {
  const att = getAttendance();
  let total = 0, present = 0;
  for (const date in att) {
    if (att[date][roll] !== undefined) {
      total++;
      if (att[date][roll] === 'P') present++;
    }
  }
  if (total === 0) return null;
  return Math.round((present / total) * 100);
}

function getStatusForDate(roll, date) {
  return getAttendance()[date]?.[roll] || null;
}

function renderDashboard() {
  const students = getStudents();
  const today    = todayStr();
  const att      = getAttendance();
  const todayAtt = att[today] || {};

  let presentCount = 0, absentCount = 0;
  students.forEach(s => {
    if (todayAtt[s.roll] === 'P') presentCount++;
    else if (todayAtt[s.roll] === 'A') absentCount++;
  });

  let totalPct = 0, pctCount = 0;
  students.forEach(s => {
    const p = calcPercentage(s.roll);
    if (p !== null) { totalPct += p; pctCount++; }
  });
  const avgPct = pctCount > 0 ? Math.round(totalPct / pctCount) + '%' : '—';

  document.getElementById('stat-total').textContent   = students.length;
  document.getElementById('stat-present').textContent = presentCount;
  document.getElementById('stat-absent').textContent  = absentCount;
  document.getElementById('stat-avg').textContent     = avgPct;

  renderStudentTable(students, 'student-tbody', 'student-empty', true);
}

function renderStudentTable(students, tbodyId, emptyId, showStatus = false) {
  const tbody   = document.getElementById(tbodyId);
  const emptyEl = document.getElementById(emptyId);
  const today   = todayStr();
  tbody.innerHTML = '';

  if (students.length === 0) {
    if (emptyEl) emptyEl.style.display = 'block';
    return;
  }
  if (emptyEl) emptyEl.style.display = 'none';

  students.forEach(s => {
    const pct    = calcPercentage(s.roll);
    const status = showStatus ? getStatusForDate(s.roll, today) : null;
    const fillCls = pct === null ? '' : (pct >= 75 ? '' : pct >= 50 ? ' warn' : ' danger');

    const pctHTML = pct !== null
      ? `<div class="pct-bar-wrap">
           <div class="pct-bar"><div class="pct-fill${fillCls}" style="width:${pct}%"></div></div>
           <span class="pct-label">${pct}%</span>
         </div>`
      : '<span style="color:var(--text-muted);font-size:13px">No records</span>';

    let statusHTML = '';
    if (showStatus) {
      statusHTML = status === 'P'
        ? '<span class="badge badge-present">Present</span>'
        : status === 'A'
          ? '<span class="badge badge-absent">Absent</span>'
          : '<span class="badge badge-none">Not marked</span>';
    }

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${escHtml(s.roll)}</strong></td>
      <td>${escHtml(s.name)}</td>
      <td>${pctHTML}</td>
      ${showStatus ? `<td>${statusHTML}</td>` : ''}
      <td><button class="btn-icon" title="Delete student" onclick="deleteStudent('${escHtml(s.roll)}')">🗑</button></td>
    `;
    tbody.appendChild(tr);
  });
}

document.getElementById('dashboard-search').addEventListener('input', function () {
  const q = this.value.toLowerCase().trim();
  const students = getStudents().filter(s =>
    s.name.toLowerCase().includes(q) || s.roll.toLowerCase().includes(q)
  );
  renderStudentTable(students, 'student-tbody', 'student-empty', true);
});

/* ADD STUDENT */
function addStudent() {
  const nameInput = document.getElementById('student-name');
  const rollInput = document.getElementById('student-roll');
  const name = nameInput.value.trim();
  const roll = rollInput.value.trim().toUpperCase();

  if (!name) { showFeedback('Please enter the student name.', 'error'); nameInput.focus(); return; }
  if (!/^[a-zA-Z\s]+$/.test(name)) { showFeedback('Name must contain letters and spaces only.', 'error'); nameInput.focus(); return; }
  if (!roll) { showFeedback('Please enter a roll number.', 'error'); rollInput.focus(); return; }

  const students = getStudents();
  if (students.some(s => s.roll === roll)) {
    showFeedback(`Roll number "${roll}" already exists.`, 'error');
    rollInput.focus(); return;
  }

  students.push({ roll, name, addedOn: todayStr() });
  saveStudents(students);
  showFeedback(`✓ ${name} added successfully!`, 'success');
  showToast(`Student "${name}" added!`, 'success');
  nameInput.value = '';
  rollInput.value = '';
  nameInput.focus();
  renderRecentTable();
}

function showFeedback(msg, type) {
  const el = document.getElementById('form-feedback');
  el.textContent = msg;
  el.className = 'form-feedback ' + type;
  setTimeout(() => { el.textContent = ''; el.className = 'form-feedback'; }, 4000);
}

function deleteStudent(roll) {
  const students = getStudents();
  const s = students.find(x => x.roll === roll);
  if (!s) return;
  if (!confirm(`Delete student "${s.name}" (${s.roll})?\nAll their attendance data will be removed.`)) return;

  saveStudents(students.filter(x => x.roll !== roll));

  const att = getAttendance();
  for (const date in att) {
    delete att[date][roll];
    if (Object.keys(att[date]).length === 0) delete att[date];
  }
  saveAttendance(att);
  showToast(`Student "${s.name}" deleted.`);
  renderDashboard();
  renderRecentTable();
}

function renderRecentTable() {
  const students = getStudents().slice().reverse();
  const tbody    = document.getElementById('recent-tbody');
  const emptyEl  = document.getElementById('recent-empty');
  tbody.innerHTML = '';
  if (students.length === 0) { emptyEl.style.display = 'block'; return; }
  emptyEl.style.display = 'none';
  students.forEach(s => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${escHtml(s.roll)}</strong></td>
      <td>${escHtml(s.name)}</td>
      <td>${formatDate(s.addedOn)}</td>
      <td><button class="btn-icon" onclick="deleteStudent('${escHtml(s.roll)}')">🗑</button></td>
    `;
    tbody.appendChild(tr);
  });
}

document.getElementById('add-student-btn').addEventListener('click', addStudent);
document.getElementById('clear-form-btn').addEventListener('click', () => {
  document.getElementById('student-name').value = '';
  document.getElementById('student-roll').value = '';
  document.getElementById('form-feedback').textContent = '';
});
['student-name', 'student-roll'].forEach(id => {
  document.getElementById(id).addEventListener('keydown', e => { if (e.key === 'Enter') addStudent(); });
});

/* MARK ATTENDANCE */
let currentAttendance = {};

function renderAttendanceGrid() {
  const students = getStudents();
  const grid     = document.getElementById('attendance-grid');
  const emptyEl  = document.getElementById('attendance-empty');
  const date     = document.getElementById('attendance-date').value || todayStr();

  const att = getAttendance();
  currentAttendance = { ...(att[date] || {}) };
  grid.innerHTML = '';

  if (students.length === 0) { emptyEl.style.display = 'block'; return; }
  emptyEl.style.display = 'none';

  students.forEach(s => {
    const status = currentAttendance[s.roll] || null;
    const card   = document.createElement('div');
    card.className = 'att-card' + (status === 'P' ? ' is-present' : status === 'A' ? ' is-absent' : '');
    card.id = 'att-card-' + s.roll;
    card.innerHTML = `
      <div>
        <div class="att-roll">${escHtml(s.roll)}</div>
        <div class="att-name">${escHtml(s.name)}</div>
      </div>
      <div class="att-toggle">
        <button id="btn-P-${escHtml(s.roll)}" onclick="setAttendance('${escHtml(s.roll)}','P')"
          class="${status === 'P' ? 'selected-present' : ''}">✓ Present</button>
        <button id="btn-A-${escHtml(s.roll)}" onclick="setAttendance('${escHtml(s.roll)}','A')"
          class="${status === 'A' ? 'selected-absent' : ''}">✗ Absent</button>
      </div>
    `;
    grid.appendChild(card);
  });
}

function setAttendance(roll, status) {
  currentAttendance[roll] = status;
  const card = document.getElementById('att-card-' + roll);
  if (card) card.className = 'att-card' + (status === 'P' ? ' is-present' : ' is-absent');
  const btnP = document.getElementById('btn-P-' + roll);
  const btnA = document.getElementById('btn-A-' + roll);
  if (btnP) btnP.className = status === 'P' ? 'selected-present' : '';
  if (btnA) btnA.className = status === 'A' ? 'selected-absent' : '';
}

function saveCurrentAttendance() {
  const date = document.getElementById('attendance-date').value || todayStr();
  if (getStudents().length === 0) { showToast('No students to save.', 'error'); return; }
  const att = getAttendance();
  att[date] = { ...currentAttendance };
  saveAttendance(att);
  showToast(`Attendance saved for ${formatDate(date)}!`, 'success');
}

document.getElementById('mark-all-present').addEventListener('click', () => {
  getStudents().forEach(s => setAttendance(s.roll, 'P'));
});
document.getElementById('mark-all-absent').addEventListener('click', () => {
  getStudents().forEach(s => setAttendance(s.roll, 'A'));
});
document.getElementById('save-attendance').addEventListener('click', saveCurrentAttendance);
document.getElementById('attendance-date').addEventListener('change', renderAttendanceGrid);

/* REPORTS */
function renderReports() {
  const dateFilter  = document.getElementById('report-date-filter').value;
  const searchQuery = document.getElementById('report-search').value.toLowerCase().trim();
  renderSummaryTable(dateFilter, searchQuery);
  renderDateLog(dateFilter, searchQuery);
}

function renderSummaryTable(dateFilter, searchQuery) {
  let students = getStudents();
  const att    = getAttendance();
  const tbody  = document.getElementById('report-tbody');
  const empty  = document.getElementById('report-empty');

  if (searchQuery) {
    students = students.filter(s =>
      s.name.toLowerCase().includes(searchQuery) || s.roll.toLowerCase().includes(searchQuery)
    );
  }
  tbody.innerHTML = '';
  if (students.length === 0) { empty.style.display = 'block'; return; }
  empty.style.display = 'none';

  students.forEach(s => {
    const dates = dateFilter ? (att[dateFilter] ? [dateFilter] : []) : Object.keys(att);
    let total = 0, present = 0;
    dates.forEach(date => {
      if (att[date] && att[date][s.roll] !== undefined) {
        total++;
        if (att[date][s.roll] === 'P') present++;
      }
    });
    const absent = total - present;
    const pct    = total > 0 ? Math.round((present / total) * 100) : null;
    const fillCls = pct === null ? '' : (pct >= 75 ? '' : pct >= 50 ? ' warn' : ' danger');
    const pctHTML = pct !== null
      ? `<div class="pct-bar-wrap">
           <div class="pct-bar"><div class="pct-fill${fillCls}" style="width:${pct}%"></div></div>
           <span class="pct-label">${pct}%</span>
         </div>`
      : '<span style="color:var(--text-muted)">—</span>';

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${escHtml(s.roll)}</strong></td>
      <td>${escHtml(s.name)}</td>
      <td>${total}</td>
      <td style="color:var(--success);font-weight:600">${present}</td>
      <td style="color:var(--danger);font-weight:600">${absent}</td>
      <td>${pctHTML}</td>
    `;
    tbody.appendChild(tr);
  });
}

function renderDateLog(dateFilter, searchQuery) {
  const att      = getAttendance();
  const tbody    = document.getElementById('log-tbody');
  const empty    = document.getElementById('log-empty');
  let students   = getStudents();

  if (searchQuery) {
    students = students.filter(s =>
      s.name.toLowerCase().includes(searchQuery) || s.roll.toLowerCase().includes(searchQuery)
    );
  }
  const studentMap = {};
  students.forEach(s => { studentMap[s.roll] = s.name; });

  const dates = dateFilter ? [dateFilter] : Object.keys(att).sort().reverse();
  let records = [];
  dates.forEach(date => {
    if (!att[date]) return;
    Object.entries(att[date]).forEach(([roll, status]) => {
      if (searchQuery && !studentMap[roll]) return;
      records.push({ date, roll, name: studentMap[roll] || '(deleted)', status });
    });
  });

  tbody.innerHTML = '';
  if (records.length === 0) { empty.style.display = 'block'; return; }
  empty.style.display = 'none';

  records.forEach(r => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${formatDate(r.date)}</td>
      <td><strong>${escHtml(r.roll)}</strong></td>
      <td>${escHtml(r.name)}</td>
      <td><span class="badge ${r.status === 'P' ? 'badge-present' : 'badge-absent'}">${r.status === 'P' ? 'Present' : 'Absent'}</span></td>
    `;
    tbody.appendChild(tr);
  });
}

document.getElementById('report-date-filter').addEventListener('change', renderReports);
document.getElementById('report-search').addEventListener('input', renderReports);
document.getElementById('clear-date-filter').addEventListener('click', () => {
  document.getElementById('report-date-filter').value = '';
  renderReports();
});

/* EXPORT CSV */
document.getElementById('export-csv').addEventListener('click', () => {
  const students = getStudents();
  const att      = getAttendance();
  if (students.length === 0) { showToast('No data to export.', 'error'); return; }

  const allDates = Object.keys(att).sort();
  const rows = [['Roll No.', 'Name', ...allDates, 'Total', 'Present', 'Absent', 'Attendance %'].join(',')];

  students.forEach(s => {
    let total = 0, present = 0;
    const statuses = allDates.map(date => {
      const st = att[date]?.[s.roll];
      if (st !== undefined) { total++; if (st === 'P') present++; return st === 'P' ? 'Present' : 'Absent'; }
      return '';
    });
    const absent = total - present;
    const pct    = total > 0 ? Math.round((present / total) * 100) + '%' : '—';
    rows.push([s.roll, s.name, ...statuses, total, present, absent, pct].join(','));
  });

  const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = `attendance_${todayStr()}.csv`;
  a.click(); URL.revokeObjectURL(url);
  showToast('CSV exported!', 'success');
});

/* SIDEBAR NAV */
document.querySelectorAll('.nav-link').forEach(link => {
  link.addEventListener('click', e => { e.preventDefault(); navigateTo(link.dataset.page); });
});

const hamburger = document.getElementById('hamburger');
const sidebar   = document.getElementById('sidebar');
const overlay   = document.getElementById('overlay');
hamburger.addEventListener('click', () => { sidebar.classList.toggle('open'); overlay.classList.toggle('show'); });
overlay.addEventListener('click',   () => { sidebar.classList.remove('open'); overlay.classList.remove('show'); });

/* INIT */
function init() {
  document.getElementById('current-date-sidebar').textContent = formatDate(todayStr());
  const dateInput = document.getElementById('attendance-date');
  dateInput.value = todayStr();
  dateInput.max   = todayStr();
  navigateTo('dashboard');
}
document.addEventListener('DOMContentLoaded', init);