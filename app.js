// Main application: tabs, patients, appointments, prescriptions and lab results.
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const todayStr = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const badge = (text, cls) => `<span class="badge ${cls}">${esc(text)}</span>`;
const flagCls = { Normal: 'b-ok', High: 'b-danger', Low: 'b-warn', Pending: 'b-info' };
const statusCls = { Scheduled: 'b-info', Completed: 'b-ok', Cancelled: 'b-danger', 'No-show': 'b-warn', Active: 'b-ok', Discontinued: 'b-danger' };

// Runs an action and shows any error as an alert
async function guard(fn) {
  try {
    await fn();
  } catch (err) {
    if (err.status === 401) {
      alert('Your session has expired. Please sign in again.');
      location.reload();
      return;
    }
    alert(err.message);
  }
}

// ---------- Navigation ----------
function switchTab(t) {
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('active', b.dataset.tab === t));
  document.querySelectorAll('.tab').forEach(s => s.classList.toggle('active', s.id === t));
  render(t);
}
function render(t) {
  const views = { dashboard: renderDash, patients: renderPatients, appointments: renderAppts, meds: renderMeds, labs: renderLabs, admin: renderAdmin };
  guard(() => views[t]());
}
document.querySelectorAll('nav button').forEach(b => b.onclick = () => switchTab(b.dataset.tab));
function toggleEl(id) { const e = $(id); e.style.display = e.style.display === 'none' ? 'block' : 'none'; }

// Fills the patient dropdowns on the appointment, prescription and lab forms
async function loadPatientOptions() {
  const { patients } = await api.get('/api/patients');
  const opts = patients.map(p => `<option value="${p.id}">${esc(p.fullName)}</option>`).join('');
  ['aPatient', 'mPatient', 'lPatient'].forEach(i => $(i).innerHTML = opts);
}

// ---------- Dashboard ----------
async function renderDash() {
  const { stats, todayAppointments } = await api.get('/api/dashboard');
  $('stats').innerHTML = [
    ['Total patients', stats.patients],
    ["Today's appointments", stats.todayAppointments],
    ['Active prescriptions', stats.activePrescriptions],
    ['Pending labs', stats.pendingLabs]
  ].map(([label, value]) => `<div class="card stat"><h2>${value}</h2><p>${label}</p></div>`).join('');
  $('todayList').innerHTML = todayAppointments.length ? apptTable(todayAppointments) : '<div class="empty">No appointments today</div>';
}

// ---------- Patients ----------
async function renderPatients() {
  const q = $('pSearch').value.trim();
  const { patients } = await api.get(`/api/patients?q=${encodeURIComponent(q)}`);
  $('pTable').innerHTML = patients.length ? `
    <table><tr><th>Name</th><th>DOB</th><th>Gender</th><th>Phone</th><th>Blood</th><th>Allergies</th><th></th></tr>
    ${patients.map(p => `<tr>
      <td><strong>${esc(p.fullName)}</strong></td><td>${esc(p.dob)}</td><td>${esc(p.gender)}</td>
      <td>${esc(p.phone)}</td><td>${esc(p.bloodType)}</td><td>${esc(p.allergies) || 'None'}</td>
      <td><button class="btn small" onclick="openPatient(${p.id})">View</button>${currentUser && currentUser.isAdmin ? ` <button class="btn small danger" onclick="deletePatient(${p.id}, '${esc(p.fullName)}')">Delete</button>` : ''}</td></tr>`).join('')}
    </table>` : '<div class="empty">No patients found</div>';
}

function savePatient() {
  guard(async () => {
    const fullName = $('pName').value.trim();
    if (!fullName) throw new Error('Patient name is required');
    await api.post('/api/patients', {
      fullName,
      dob: $('pDob').value,
      gender: $('pGender').value,
      phone: $('pPhone').value,
      bloodType: $('pBlood').value,
      allergies: $('pAllergies').value,
      conditions: $('pConditions').value
    });
    ['pName', 'pDob', 'pPhone', 'pAllergies', 'pConditions'].forEach(i => $(i).value = '');
    toggleEl('addPatientCard');
    await loadPatientOptions();
    await renderPatients();
  });
}

function openPatient(id) {
  guard(async () => {
    const { patient: p, notes, prescriptions, labs, appointments } = await api.get(`/api/patients/${id}`);
    const vitals = [
      ['Blood pressure', p.bp], ['Heart rate', p.heartRate], ['Temp (°F)', p.temperature],
      ['SpO₂ %', p.spo2], ['Weight', p.weight]
    ];
    $('modalBody').innerHTML = `
      <h2 style="margin:0">${esc(p.fullName)}</h2>
      <p style="color:var(--muted);margin:4px 0 12px">DOB ${esc(p.dob)} · ${esc(p.gender)} · Blood ${esc(p.bloodType)} · ${esc(p.phone)}</p>
      <p><strong>Allergies:</strong> ${esc(p.allergies) || 'None'}<br><strong>Conditions:</strong> ${esc(p.conditions) || 'None'}</p>

      <h3>Vitals</h3>
      <div class="vitals">
        ${vitals.map(([label, x]) => `<div>${label}<strong>${esc(x ?? '—')}</strong></div>`).join('')}
      </div>
      <div class="form-grid">
        <input id="vBp" placeholder="BP e.g. 120/80"><input id="vHr" type="number" placeholder="Heart rate">
        <input id="vTemp" type="number" step="0.1" placeholder="Temp °F"><input id="vSpo2" type="number" placeholder="SpO₂ %">
        <input id="vWeight" placeholder="Weight e.g. 70 kg">
      </div>
      <div class="actions" style="margin-top:0"><button class="btn small" onclick="saveVitals(${id})">Record vitals</button></div>

      <h3>Active medications</h3>
      ${prescriptions.length ? `<ul style="margin:0;padding-left:18px">${prescriptions.map(m => `<li>${esc(m.med)} ${esc(m.dose)} – ${esc(m.freq)} ${badge(m.status, statusCls[m.status])}</li>`).join('')}</ul>` : '<p class="empty" style="padding:6px">None</p>'}

      <h3>Lab results</h3>
      ${labs.length ? `<ul style="margin:0;padding-left:18px">${labs.map(l => `<li>${esc(l.test)}: ${esc(l.result) || '—'} ${esc(l.unit)} ${badge(l.flag, flagCls[l.flag])}</li>`).join('')}</ul>` : '<p class="empty" style="padding:6px">None</p>'}

      <h3>Appointments</h3>
      ${appointments.length ? `<ul style="margin:0;padding-left:18px">${appointments.map(a => `<li>${esc(a.date)} ${esc(a.time)} – ${esc(a.doctor)} (${esc(a.reason)})</li>`).join('')}</ul>` : '<p class="empty" style="padding:6px">None</p>'}

      <h3>Clinical notes</h3>
      ${notes.length ? notes.map(n => `<div class="note"><small style="color:var(--muted)">${esc(n.date)} · ${esc(n.author)}</small><p style="margin:4px 0 0">${esc(n.text)}</p></div>`).join('') : '<p class="empty" style="padding:6px">No notes yet</p>'}
      <textarea id="noteText" rows="3" placeholder="Add a clinical note..."></textarea>
      <div class="actions">
        <button class="btn small" onclick="closeModal()">Close</button>
        <button class="btn" onclick="addNote(${id})">Save note</button>
      </div>`;
    $('modal').classList.add('show');
  });
}

function closeModal() { $('modal').classList.remove('show'); }

function saveVitals(id) {
  guard(async () => {
    await api.put(`/api/patients/${id}/vitals`, {
      bp: $('vBp').value,
      heartRate: $('vHr').value,
      temperature: $('vTemp').value,
      spo2: $('vSpo2').value,
      weight: $('vWeight').value
    });
    openPatient(id);
  });
}

function addNote(id) {
  const text = $('noteText').value.trim();
  if (!text) return;
  guard(async () => {
    await api.post(`/api/patients/${id}/notes`, { text });
    openPatient(id);
  });
}

// ---------- Appointments ----------
function apptTable(list) {
  return `<table><tr><th>Date</th><th>Time</th><th>Patient</th><th>Doctor</th><th>Reason</th><th>Status</th></tr>
    ${list.map(a => `<tr>
      <td>${esc(a.date)}</td><td>${esc(a.time)}</td><td>${esc(a.patientName)}</td>
      <td>${esc(a.doctor)}</td><td>${esc(a.reason)}</td>
      <td><select style="margin:0;width:auto" onchange="setApptStatus(${a.id}, this.value)">
        ${['Scheduled', 'Completed', 'Cancelled', 'No-show'].map(s => `<option ${s === a.status ? 'selected' : ''}>${s}</option>`).join('')}
      </select></td></tr>`).join('')}
  </table>`;
}

async function renderAppts() {
  const { appointments } = await api.get('/api/appointments');
  $('apptTable').innerHTML = appointments.length ? apptTable(appointments) : '<div class="empty">No appointments</div>';
}

function setApptStatus(id, status) {
  guard(async () => {
    await api.patch(`/api/appointments/${id}`, { status });
    renderDash();
  });
}

function addAppt() {
  guard(async () => {
    const date = $('aDate').value;
    const time = $('aTime').value;
    if (!date || !time) throw new Error('Please choose a date and time');
    if (!$('aDoctor').value) throw new Error('No doctors yet. Ask an administrator to add one in the Staff Admin tab.');
    await api.post('/api/appointments', {
      patientId: Number($('aPatient').value),
      doctor: $('aDoctor').value,
      date,
      time,
      reason: $('aReason').value
    });
    $('aReason').value = '';
    toggleEl('addApptCard');
    renderAppts();
  });
}

// ---------- Prescriptions ----------
async function renderMeds() {
  const { prescriptions } = await api.get('/api/prescriptions');
  $('medTable').innerHTML = prescriptions.length ? `
    <table><tr><th>Patient</th><th>Medication</th><th>Dose</th><th>Frequency</th><th>Started</th><th>Status</th></tr>
    ${prescriptions.map(r => `<tr>
      <td>${esc(r.patientName)}</td><td><strong>${esc(r.med)}</strong></td><td>${esc(r.dose)}</td>
      <td>${esc(r.freq)}</td><td>${esc(r.date)}</td>
      <td><button class="small btn" style="background:none;color:inherit;padding:0" onclick="toggleMed(${r.id},'${r.status}')">${badge(r.status, statusCls[r.status])}</button></td>
    </tr>`).join('')}</table>` : '<div class="empty">No prescriptions</div>';
}

function toggleMed(id, currentStatus) {
  guard(async () => {
    const status = currentStatus === 'Active' ? 'Discontinued' : 'Active';
    await api.patch(`/api/prescriptions/${id}`, { status });
    renderMeds();
  });
}

function addMed() {
  guard(async () => {
    const med = $('mName').value.trim();
    if (!med) throw new Error('Medication name is required');
    await api.post('/api/prescriptions', {
      patientId: Number($('mPatient').value),
      med,
      dose: $('mDose').value,
      freq: $('mFreq').value
    });
    ['mName', 'mDose'].forEach(i => $(i).value = '');
    toggleEl('addMedCard');
    renderMeds();
  });
}

// ---------- Labs ----------
async function renderLabs() {
  const { labs } = await api.get('/api/labs');
  $('labTable').innerHTML = labs.length ? `
    <table><tr><th>Date</th><th>Patient</th><th>Test</th><th>Result</th><th>Reference</th><th>Flag</th></tr>
    ${labs.map(l => `<tr>
      <td>${esc(l.date)}</td><td>${esc(l.patientName)}</td><td>${esc(l.test)}</td>
      <td>${esc(l.result) || '—'} ${esc(l.unit)}</td><td>${esc(l.range) || '—'}</td>
      <td>${badge(l.flag, flagCls[l.flag])}</td></tr>`).join('')}
    </table>` : '<div class="empty">No lab results</div>';
}

function addLab() {
  guard(async () => {
    const test = $('lTest').value.trim();
    if (!test) throw new Error('Test name is required');
    await api.post('/api/labs', {
      patientId: Number($('lPatient').value),
      test,
      result: $('lResult').value,
      unit: $('lUnit').value,
      range: $('lRange').value,
      flag: $('lFlag').value
    });
    ['lTest', 'lResult', 'lUnit', 'lRange'].forEach(i => $(i).value = '');
    toggleEl('addLabCard');
    renderLabs();
  });
}

// ---------- Init ----------
function tickClock() { $('clock').textContent = new Date().toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }); }
setInterval(tickClock, 30000);
tickClock();
$('aDate').value = todayStr();

// ---------- Doctors and staff ----------
// Fills the doctor dropdown on the appointment form from real doctor accounts
async function loadDoctorOptions() {
  const { doctors } = await api.get('/api/users/doctors');
  $('aDoctor').innerHTML = doctors.length
    ? doctors.map(d => `<option value="${esc(d.fullName)}">${esc(d.fullName)}${d.ward ? ' · ' + esc(d.ward) : ''}</option>`).join('')
    : '<option value="">No doctors yet</option>';
}

// Staff Admin tab (administrators only)
async function renderAdmin() {
  const { users } = await api.get('/api/users');
  $('staffTable').innerHTML = users.length ? `
    <table><tr><th>Name</th><th>Username</th><th>Role</th><th>Ward</th><th>Administrator</th><th></th></tr>
    ${users.map(u => {
      const self = currentUser && currentUser.id === u.id;
      return `<tr>
        <td><strong>${esc(u.fullName)}</strong>${self ? ' (you)' : ''}</td><td>${esc(u.username)}</td>
        <td>${esc(u.role)}</td><td>${esc(u.ward) || '—'}</td><td>${u.isAdmin ? 'Yes' : 'No'}</td>
        <td>${self ? '' : `<button class="btn small" onclick="signOutUser(${u.id}, '${esc(u.username)}')">Sign out</button>
          <button class="btn small danger" onclick="deleteUser(${u.id}, '${esc(u.username)}')">Delete</button>`}</td>
      </tr>`;
    }).join('')}
    </table>` : '<div class="empty">No staff accounts yet</div>';
}

function addStaff() {
  guard(async () => {
    await api.post('/api/users', {
      fullName: $('sName').value,
      username: $('sUser').value,
      password: $('sPass').value,
      role: $('sRole').value,
      ward: $('sWard').value
    });
    ['sName', 'sUser', 'sPass'].forEach(i => $(i).value = '');
    toggleEl('addStaffCard');
    renderAdmin();
    loadDoctorOptions();
  });
}

// ---------- Admin: delete and sign-out ----------
function deletePatient(id, name) {
  if (!confirm(`Delete the patient record for ${name}? Their notes, appointments, prescriptions and labs will be removed too. This cannot be undone.`)) return;
  guard(async () => {
    await api.del(`/api/patients/${id}`);
    await loadPatientOptions();
    renderPatients();
  });
}

function signOutUser(id, name) {
  if (!confirm(`Sign ${name} out everywhere?`)) return;
  guard(async () => {
    await api.post(`/api/users/${id}/signout`);
    alert(`${name} has been signed out.`);
  });
}

function deleteUser(id, name) {
  if (!confirm(`Delete the account for ${name}? They will no longer be able to sign in. This cannot be undone.`)) return;
  guard(async () => {
    await api.del(`/api/users/${id}`);
    renderAdmin();
    loadDoctorOptions();
  });
}
