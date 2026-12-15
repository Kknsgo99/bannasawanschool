'use strict';
/* ================= ค่าคงที่และตัวช่วย ================= */
const LEVELS = ['อ.1', 'อ.2', 'อ.3', 'ป.1', 'ป.2', 'ป.3', 'ป.4', 'ป.5', 'ป.6'];
const TH_M = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const TL = ['รักชาติ ศาสน์ กษัตริย์', 'ซื่อสัตย์สุจริต', 'มีวินัย', 'ใฝ่เรียนรู้', 'อยู่อย่างพอเพียง', 'มุ่งมั่นในการทำงาน', 'รักความเป็นไทย', 'มีจิตสาธารณะ'];
const TLV = ['ไม่ผ่าน', 'ผ่าน', 'ดี', 'ดีเยี่ยม'];
const ATT = [['มา', 'success'], ['ขาด', 'danger'], ['ลา', 'warning'], ['สาย', 'info']];
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let TOKEN = '', MD = null;
const S = { user: null, cfg: {}, students: [], sm: {}, subjects: [], subm: {}, staff: [], year: '', term: '1', page: 'dash', cls: '' };

const api = (a, p) => new Promise((ok, no) => google.script.run.withSuccessHandler(ok)
  .withFailureHandler(e => no(new Error(String((e && e.message) || e).replace(/^(Exception|Error):\s*/, '')))).api(TOKEN, a, p || {}));
const busy = on => $('#busy').style.display = on ? 'flex' : 'none';
function toast(msg, type = 'success') {
  const t = $('#toast'); t.className = 'toast align-items-center border-0 text-bg-' + type; $('#toastBody').textContent = msg;
  bootstrap.Toast.getOrCreateInstance(t, { delay: 3500 }).show();
}
// ครอบการเรียก API: สำเร็จ→คืนค่า, ผิดพลาด→แจ้งเตือนแล้วคืน null
async function run(fn, ok) {
  busy(1);
  try { const r = await fn(); if (ok) toast(ok); return r === undefined ? true : r; }
  catch (e) {
    if (/SESSION/.test(e.message)) { toast('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่', 'warning'); showLogin(); }
    else toast(e.message, 'danger');
    return null;
  } finally { busy(0); }
}
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const tdate = (iso, short) => { if (!iso) return ''; const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number); return short ? `${d}/${m}/${y + 543}` : `${d} ${TH_M[m - 1]} ${y + 543}`; };
const age = iso => { if (!iso) return ''; const b = new Date(iso), n = new Date(); let y = n.getFullYear() - b.getFullYear(), m = n.getMonth() - b.getMonth(); if (n.getDate() < b.getDate()) m--; if (m < 0) { y--; m += 12; } return `${y} ปี ${m} ด.`; };
const nm = s => s ? (s.prefix || '') + s.firstName + ' ' + s.lastName : '(ไม่พบข้อมูล)';
const stuLabel = id => { const s = S.sm[id]; return s ? `${s.studentNo} ${nm(s)} (${s.classRoom})` : ''; };
const lvI = l => { const i = LEVELS.indexOf(l); return i < 0 ? 99 : i; };
const cmpS = (a, b) => lvI(a.level) - lvI(b.level) || (+a.room || 0) - (+b.room || 0) || (a.gender === b.gender ? 0 : a.gender === 'ชาย' ? -1 : 1) ||
  String(a.firstName).localeCompare(String(b.firstName), 'th') || String(a.lastName).localeCompare(String(b.lastName), 'th');
const active = () => S.students.filter(s => s.status === 'กำลังศึกษา');
const classRooms = () => [...new Set(active().map(s => s.classRoom))].filter(Boolean).sort((a, b) => { const [la, ra] = a.split('/'), [lb, rb] = b.split('/'); return lvI(la) - lvI(lb) || (+ra || 0) - (+rb || 0); });
const inClass = c => active().filter(s => s.classRoom === c).sort(cmpS);
const gradeOf = t => t >= 80 ? 4 : t >= 75 ? 3.5 : t >= 70 ? 3 : t >= 65 ? 2.5 : t >= 60 ? 2 : t >= 55 ? 1.5 : t >= 50 ? 1 : 0;
const f2 = n => n == null || isNaN(n) ? '-' : Number(n).toFixed(2);
const sub = id => S.subm[id] || {};
const termRange = (y, t) => t == 1 ? [`${y - 543}-05-01`, `${y - 543}-10-31`] : [`${y - 543}-11-01`, `${y - 542}-04-30`];
function gpa(rows) { let c = 0, p = 0; rows.forEach(r => { if (r.grade === '' || r.grade == null) return; const cr = +sub(r.subjectId).credit || 0; c += cr; p += cr * +r.grade; }); return c ? p / c : null; }
function copy(text) {
  const fb = () => { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); toast('คัดลอกแล้ว'); };
  if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => toast('คัดลอกแล้ว'), fb); else fb();
}
const opts = (a, cur) => a.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(l)}</option>`; }).join('');
const clsSel = (id, all) => `<select id="${id}" class="form-select form-select-sm" style="max-width:130px">${all ? '<option value="">ทุกห้อง</option>' : ''}${opts(classRooms(), S.cls)}</select>`;
function ensureCls() { const cr = classRooms(); if (!S.cls || !cr.includes(S.cls)) S.cls = cr[0] || ''; }
const tabsHtml = (items, cur) => `<ul class="nav nav-pills mb-3 gap-1">${items.map(([k, l]) => `<li class="nav-item"><a href="#" class="nav-link py-1 ${k === cur ? 'active' : ''}" data-tab="${k}">${l}</a></li>`).join('')}</ul>`;
const bindTabs = cb => $$('[data-tab]').forEach(a => a.onclick = e => { e.preventDefault(); cb(a.dataset.tab); });
const badge = (t, c) => `<span class="badge text-bg-${c}">${esc(t)}</span>`;
const rebuild = () => { S.sm = Object.fromEntries(S.students.map(s => [s.id, s])); S.subm = Object.fromEntries(S.subjects.map(s => [s.id, s]));
  $('#stuList').innerHTML = S.students.map(s => `<option value="${esc(stuLabel(s.id))}">`).join(''); };
async function reloadStudents() { const r = await run(() => api('list', { table: 'Students' })); if (r) { S.students = r; rebuild(); } }

/* ---------- modal / ยืนยัน ---------- */
function modal(title, body, o = {}) {
  $('#mTitle').textContent = title; $('#mBody').innerHTML = body;
  $('#mFoot').innerHTML = o.foot ?? '<button class="btn btn-light" data-bs-dismiss="modal">ปิด</button>';
  $('#mDlg').className = 'modal-dialog modal-dialog-scrollable ' + (o.size || 'modal-lg');
  MD = MD || new bootstrap.Modal('#m'); MD.show();
}
const ask = msg => new Promise(res => {
  let yes = false;
  modal('ยืนยัน', `<p class="m-0">${msg}</p>`, { size: 'modal-sm', foot: '<button class="btn btn-light" data-bs-dismiss="modal">ยกเลิก</button><button class="btn btn-danger" id="yes">ยืนยัน</button>' });
  $('#yes').onclick = () => { yes = true; MD.hide(); };
  $('#m').addEventListener('hidden.bs.modal', () => res(yes), { once: true });
});

/* ---------- ฟอร์มอัตโนมัติ ---------- */
const fld = (f, v) => {
  v = v ?? ''; const id = 'f_' + f.k; let c;
  if (f.t === 'select') { const o = f.o.slice(); if (v !== '' && !o.some(x => String(Array.isArray(x) ? x[0] : x) === String(v))) o.push(v); c = `<select class="form-select form-select-sm" id="${id}">${opts(o, v)}</select>`; }
  else if (f.t === 'area') c = `<textarea class="form-control form-control-sm" id="${id}" rows="2">${esc(v)}</textarea>`;
  else if (f.t === 'stu') c = `<input class="form-control form-control-sm" id="${id}" list="stuList" value="${esc(stuLabel(v))}" placeholder="พิมพ์รหัสหรือชื่อแล้วเลือกจากรายการ">`;
  else c = `<input class="form-control form-control-sm" id="${id}" type="${f.t || 'text'}" value="${esc(v)}">`;
  return `<div class="col-md-${f.w || 6}"><label class="form-label small mb-1">${f.l}</label>${c}</div>`;
};
const readF = fields => { const o = {}; fields.forEach(f => { let v = $('#f_' + f.k).value; if (f.t === 'stu') { const m = S.students.find(s => stuLabel(s.id) === v); v = m ? m.id : ''; } o[f.k] = v.trim ? v.trim() : v; }); return o; };

/* ---------- ตาราง CRUD ทั่วไป ---------- */
async function crud(c) {
  const v = $(c.root || '#view');
  v.innerHTML = `<div class="d-flex flex-wrap gap-2 mb-3 align-items-center">
    <input id="q" class="form-control form-control-sm" style="max-width:220px" placeholder="ค้นหา...">
    ${c.byClass ? `<select id="qc" class="form-select form-select-sm" style="max-width:130px"><option value="">ทุกห้อง</option>${opts(classRooms(), '')}</select>` : ''}
    ${c.noAdd ? '' : '<button class="btn btn-primary btn-sm" id="add"><i class="bi bi-plus-lg"></i> เพิ่ม</button>'}${c.extra || ''}</div>
    <div id="sum"></div><div class="card"><div class="table-responsive" id="tbl"></div></div>`;
  let rows = [];
  const draw = () => {
    const q = $('#q').value.trim(), qc = c.byClass ? $('#qc').value : '';
    let r = rows.filter(x => (!c.filter || c.filter(x)) && (!qc || (S.sm[x.studentId] || {}).classRoom === qc) &&
      (!q || (Object.values(x).join(' ') + ' ' + (x.studentId ? stuLabel(x.studentId) : '')).includes(q)));
    r = r.sort(c.sort || ((a, b) => String(b.date || '').localeCompare(String(a.date || ''))));
    if (c.summary) $('#sum').innerHTML = c.summary(r);
    $('#tbl').innerHTML = `<table class="table table-hover align-middle m-0"><thead class="table-light"><tr>${c.cols.map(x => `<th>${x[0]}</th>`).join('')}<th></th></tr></thead><tbody>${
      r.map(x => `<tr>${c.cols.map(k => `<td>${k[1](x)}</td>`).join('')}<td class="text-end text-nowrap">${(c.acts || []).filter(a => !a.show || a.show(x)).map(a => `<button class="btn btn-sm btn-outline-${a.c || 'secondary'}" title="${a.t}" data-a="${a.id}" data-id="${x.id}"><i class="bi ${a.i}"></i></button>`).join(' ')}
        ${c.noEdit ? '' : `<button class="btn btn-sm btn-outline-secondary" data-a="edit" data-id="${x.id}"><i class="bi bi-pencil"></i></button>`}
        <button class="btn btn-sm btn-outline-danger" data-a="del" data-id="${x.id}"><i class="bi bi-trash"></i></button></td></tr>`).join('') ||
      `<tr><td colspan="${c.cols.length + 1}" class="text-center text-muted p-4">ไม่มีข้อมูล</td></tr>`}</tbody></table>`;
    $$('[data-a]', $('#tbl')).forEach(b => b.onclick = () => act(b.dataset.a, rows.find(x => x.id === b.dataset.id)));
  };
  const load = async () => { const r = await run(() => api('list', { table: c.table, f: c.f ? c.f() : {} })); if (r) { rows = r; draw(); } };
  const edit = r => {
    const o = r || (c.defaults ? c.defaults() : {});
    modal(r ? 'แก้ไข' : 'เพิ่ม', `<div class="row g-2">${c.fields.map(f => fld(f, o[f.k])).join('')}</div>`,
      { foot: '<button class="btn btn-light" data-bs-dismiss="modal">ยกเลิก</button><button class="btn btn-primary" id="ok">บันทึก</button>' });
    $('#ok').onclick = async () => {
      const n = Object.assign({}, o, readF(c.fields));
      const bad = c.validate && c.validate(n); if (bad) return toast(bad, 'warning');
      const x = await run(() => c.save ? c.save(n) : api('save', { table: c.table, obj: n }), 'บันทึกแล้ว');
      if (x == null) return; MD.hide(); load();
    };
  };
  const act = async (a, r) => {
    if (a === 'edit') return edit(r);
    if (a === 'del') { if (!await ask('ยืนยันการลบรายการนี้?')) return; const x = await run(() => c.del ? c.del(r) : api('del', { table: c.table, id: r.id }), 'ลบแล้ว'); if (x != null) load(); return; }
    const A = c.acts.find(z => z.id === a); await A.fn(r, load);
  };
  $('#q').oninput = draw; if (c.byClass) $('#qc').onchange = draw;
  if (!c.noAdd) $('#add').onclick = () => edit(null);
  if (c.bind) c.bind(load, () => rows);
  load();
}

/* ================= เข้าสู่ระบบ / เมนู ================= */
const PAGES = [
  ['dash', 'ภาพรวม', 'bi-speedometer2', () => pDash()], ['stu', 'ทะเบียนนักเรียน', 'bi-people', () => pStu()],
  ['imp', 'นำเข้าจาก Excel', 'bi-file-earmark-excel', () => pImp()], ['adm', 'รับสมัครเข้าเรียน', 'bi-person-plus', () => pAdm()],
  ['mov', 'ย้ายเข้า-ออก / สถานะ', 'bi-arrow-left-right', () => pMov()], ['acad', 'วิชาการ / ตารางเรียน', 'bi-journal-bookmark', () => pAcad()],
  ['att', 'เช็คชื่อมาเรียน', 'bi-calendar-check', () => pAtt()], ['grd', 'บันทึกผลการเรียน', 'bi-card-checklist', () => pGrd()],
  ['trt', 'คุณลักษณะอันพึงประสงค์', 'bi-stars', () => pTrt()], ['beh', 'พฤติกรรม / คำปรึกษา', 'bi-chat-heart', () => pBeh()],
  ['care', 'ดูแลช่วยเหลือนักเรียน', 'bi-heart-pulse', () => pCare()], ['fin', 'การเงิน / ทุนการศึกษา', 'bi-cash-coin', () => pFin()],
  ['com', 'ข่าวสาร / แจ้งผู้ปกครอง', 'bi-megaphone', () => pCom()], ['doc', 'เอกสาร / ปพ. / รายงาน', 'bi-printer', () => pDoc()],
  ['set', 'ตั้งค่า / ผู้ใช้', 'bi-gear', () => pSet()]
];
const HIDE = { teacher: ['imp', 'adm', 'mov', 'fin', 'set'], finance: ['imp', 'adm', 'mov', 'acad', 'att', 'grd', 'trt', 'beh', 'care', 'com', 'set'],
  registrar: ['att', 'trt', 'beh', 'care', 'fin', 'set'], executive: ['imp', 'adm', 'mov', 'set'] };
const showLogin = () => { TOKEN = ''; $('#login').style.display = 'flex'; };
async function doLogin() {
  $('#le').textContent = ''; busy(1);
  google.script.run.withSuccessHandler(async r => { TOKEN = r.token; $('#lp').value = ''; await boot(r.mustChange); })
    .withFailureHandler(e => { busy(0); $('#le').textContent = String(e.message || e).replace(/^(Exception|Error):\s*/, ''); }).login($('#lu').value, $('#lp').value);
}
async function boot(mustChange) {
  const b = await run(() => api('boot')); if (!b) return;
  Object.assign(S, { user: b.user, cfg: b.cfg, subjects: b.subjects, students: b.students, staff: b.staff });
  rebuild(); if (!S.year) { S.year = b.cfg.year; S.term = b.cfg.term; }
  const y = +b.cfg.year; $('#yearSel').innerHTML = opts([y - 2, y - 1, y, y + 1], S.year); $('#termSel').value = S.term;
  $('#schoolName').textContent = b.cfg.schoolName; $('#me').innerHTML = `<i class="bi bi-person-circle"></i> ${esc(b.user.name)}<br><span class="opacity-75">${esc(b.user.role)}</span>`;
  const hide = HIDE[b.user.role] || [];
  $('#nav').innerHTML = PAGES.filter(p => !hide.includes(p[0])).map(p => `<a href="#" class="nav-link" data-p="${p[0]}"><i class="bi ${p[2]}"></i>${p[1]}</a>`).join('');
  $$('#nav a').forEach(a => a.onclick = e => { e.preventDefault(); $('#side').classList.remove('open'); go(a.dataset.p); });
  $('#login').style.display = 'none';
  $('#notice').innerHTML = mustChange ? '<div class="alert alert-warning">คุณยังใช้รหัสผ่านเริ่มต้น กรุณาเปลี่ยนที่เมนู ตั้งค่า / ผู้ใช้ → ความปลอดภัย</div>' : '';
  go(S.page === 'set' || !PAGES.find(p => p[0] === S.page) ? 'dash' : S.page);
}
function go(k) {
  S.page = k; const p = PAGES.find(x => x[0] === k);
  $$('#nav a').forEach(a => a.classList.toggle('active', a.dataset.p === k)); $('#title').textContent = p[1]; p[3]();
}
window.addEventListener('DOMContentLoaded', () => {
  $('#lb').onclick = doLogin; $('#lp').onkeydown = e => { if (e.key === 'Enter') doLogin(); };
  $('#logout').onclick = showLogin; $('#burger').onclick = () => $('#side').classList.toggle('open');
  $('#yearSel').onchange = e => { S.year = e.target.value; go(S.page); }; $('#termSel').onchange = e => { S.term = e.target.value; go(S.page); };
});

/* ================= ภาพรวม ================= */
async function pDash() {
  const mon = today().slice(0, 8) + '01';
  const att = await run(() => api('list', { table: 'Attendance', f: { from: mon, to: today() } })); if (!att) return;
  let care = []; try { care = await api('list', { table: 'Care', f: {} }); } catch (e) { }
  const act = active(), td = att.filter(a => a.date === today());
  const come = td.filter(a => a.status === 'มา' || a.status === 'สาย').length;
  const abs = {}; att.filter(a => a.status === 'ขาด').forEach(a => abs[a.studentId] = (abs[a.studentId] || 0) + 1);
  const long = Object.entries(abs).filter(e => e[1] >= 3 && S.sm[e[0]] && S.sm[e[0]].status === 'กำลังศึกษา');
  const stat = (n, l, ic, cl = 'primary') => `<div class="col-6 col-lg-3"><div class="card stat p-3"><div class="d-flex justify-content-between align-items-center"><div><div class="text-muted small">${l}</div><div class="n">${n}</div></div><i class="bi ${ic} fs-2 text-${cl}"></i></div></div></div>`;
  const dis = act.filter(s => s.disadvantage).length, dsb = act.filter(s => s.disability).length;
  $('#view').innerHTML = `<div class="row g-3 mb-3">
    ${stat(act.length, 'นักเรียนทั้งหมด (กำลังศึกษา)', 'bi-people')}${stat(act.filter(s => s.gender === 'ชาย').length + ' / ' + act.filter(s => s.gender === 'หญิง').length, 'ชาย / หญิง', 'bi-gender-ambiguous', 'info')}
    ${stat(dis, 'นักเรียนด้อยโอกาส', 'bi-house-heart', 'warning')}${stat(dsb, 'นักเรียนพิการ/บกพร่อง', 'bi-universal-access', 'secondary')}
    ${stat(td.length ? Math.round(come / td.length * 100) + '%' : '-', 'เข้าเรียนวันนี้' + (td.length ? '' : ' (ยังไม่เช็คชื่อ)'), 'bi-calendar-check', 'success')}
    ${stat(long.length, 'ขาดเรียน ≥ 3 วัน (เดือนนี้)', 'bi-exclamation-triangle', 'danger')}
    ${stat(care.filter(c => c.caseStatus !== 'ปิดเคส').length, 'เคสดูแลช่วยเหลือที่เปิดอยู่', 'bi-heart-pulse', 'danger')}
    ${stat(S.students.filter(s => s.status !== 'กำลังศึกษา').length, 'ย้ายออก/จบ/ลาออก (สะสม)', 'bi-box-arrow-right', 'secondary')}</div>
    <div class="row g-3"><div class="col-lg-7"><div class="card p-3"><h6>จำนวนนักเรียนแยกห้อง</h6><div class="table-responsive"><table class="table table-sm m-0"><thead><tr><th>ห้อง</th><th class="text-end">ชาย</th><th class="text-end">หญิง</th><th class="text-end">รวม</th><th class="text-end">เช็คชื่อวันนี้</th></tr></thead><tbody>${
      classRooms().map(c => { const l = inClass(c); const t = td.filter(a => (S.sm[a.studentId] || {}).classRoom === c); return `<tr><td>${c}</td><td class="text-end">${l.filter(s => s.gender === 'ชาย').length}</td><td class="text-end">${l.filter(s => s.gender === 'หญิง').length}</td><td class="text-end fw-semibold">${l.length}</td><td class="text-end">${t.length ? t.filter(a => a.status === 'มา' || a.status === 'สาย').length + '/' + t.length : '-'}</td></tr>`; }).join('')}</tbody></table></div></div></div>
    <div class="col-lg-5"><div class="card p-3 mb-3"><h6>ขาดเรียนวันนี้</h6>${td.filter(a => a.status === 'ขาด').map(a => `<div>${esc(nm(S.sm[a.studentId]))} <span class="text-muted">${(S.sm[a.studentId] || {}).classRoom}</span></div>`).join('') || '<span class="text-muted">ไม่มี</span>'}</div>
    <div class="card p-3"><h6>ขาดเรียนตั้งแต่ 3 วันขึ้นไป (เดือนนี้)</h6>${long.map(e => `<div>${esc(nm(S.sm[e[0]]))} <span class="text-muted">${S.sm[e[0]].classRoom}</span> ${badge(e[1] + ' วัน', 'danger')}</div>`).join('') || '<span class="text-muted">ไม่มี</span>'}</div></div></div>`;
}

/* ================= ทะเบียนนักเรียน ================= */
const SFG = {
  'ส่วนตัว': [{ k: 'studentNo', l: 'รหัสนักเรียน' }, { k: 'status', l: 'สถานะ', t: 'select', o: ['กำลังศึกษา', 'ย้ายออก', 'จบการศึกษา', 'ลาออก', 'พักการเรียน'] },
    { k: 'level', l: 'ชั้น', t: 'select', o: LEVELS }, { k: 'room', l: 'ห้อง', t: 'number' }, { k: 'gender', l: 'เพศ', t: 'select', o: ['ชาย', 'หญิง'] },
    { k: 'prefix', l: 'คำนำหน้า', t: 'select', o: ['เด็กชาย', 'เด็กหญิง', 'นาย', 'นางสาว'] }, { k: 'firstName', l: 'ชื่อ' }, { k: 'lastName', l: 'นามสกุล' },
    { k: 'firstNameEn', l: 'ชื่อ (อังกฤษ)' }, { k: 'lastNameEn', l: 'นามสกุล (อังกฤษ)' }, { k: 'birthDate', l: 'วันเกิด', t: 'date' },
    { k: 'bloodType', l: 'หมู่เลือด', t: 'select', o: ['', 'A', 'B', 'AB', 'O'] }, { k: 'nationality', l: 'สัญชาติ' }, { k: 'ethnicity', l: 'เชื้อชาติ' },
    { k: 'religion', l: 'ศาสนา' }, { k: 'birthProvince', l: 'จังหวัดที่เกิด' }, { k: 'studentType', l: 'ประเภทนักเรียน' }, { k: 'enrollDate', l: 'วันเข้าเรียน', t: 'date' },
    { k: 'prevSchool', l: 'โรงเรียนเดิม' }, { k: 'citizenId', l: 'เลขประจำตัวประชาชน (ไม่บังคับ)' }],
  'ครอบครัว': [{ k: 'parentStatus', l: 'สถานภาพสมรสของบิดามารดา' }, { k: 'siblingOrder', l: 'เป็นบุตรคนที่', t: 'number' },
    { k: 'fatherName', l: 'ชื่อบิดา' }, { k: 'fatherOcc', l: 'อาชีพบิดา' }, { k: 'fatherPhone', l: 'โทรบิดา' }, { k: 'fatherIncome', l: 'รายได้บิดา/เดือน' },
    { k: 'motherName', l: 'ชื่อมารดา' }, { k: 'motherOcc', l: 'อาชีพมารดา' }, { k: 'motherPhone', l: 'โทรมารดา' }, { k: 'motherIncome', l: 'รายได้มารดา/เดือน' },
    { k: 'guardianRel', l: 'ผู้ปกครองเกี่ยวข้องเป็น' }, { k: 'guardianName', l: 'ชื่อผู้ปกครอง' }, { k: 'guardianOcc', l: 'อาชีพผู้ปกครอง' },
    { k: 'guardianPhone', l: 'โทรผู้ปกครอง' }, { k: 'guardianIncome', l: 'รายได้ผู้ปกครอง/เดือน' }],
  'ที่อยู่': [{ k: 'addrHome', l: 'ที่อยู่ตามทะเบียนบ้าน', t: 'area', w: 12 }, { k: 'addrCurrent', l: 'ที่อยู่ปัจจุบัน', t: 'area', w: 12 },
    { k: 'phone', l: 'โทรศัพท์ติดต่อ' }, { k: 'travelMode', l: 'การเดินทางมาโรงเรียน' }, { k: 'travelTime', l: 'ใช้เวลาเดินทาง (นาที)', t: 'number' }],
  'สุขภาพ/อื่นๆ': [{ k: 'weight', l: 'น้ำหนัก (กก.)' }, { k: 'height', l: 'ส่วนสูง (ซม.)' }, { k: 'disadvantage', l: 'ความด้อยโอกาส' },
    { k: 'disability', l: 'ความพิการ/บกพร่อง' }, { k: 'shortage', l: 'ขาดแคลน', w: 12 }, { k: 'note', l: 'หมายเหตุ', t: 'area', w: 12 }]
};
const SF = Object.values(SFG).flat();
const stBadge = s => badge(s, s === 'กำลังศึกษา' ? 'success' : s === 'จบการศึกษา' ? 'primary' : 'secondary');
const avatar = s => s.photo ? `<img class="thumb" src="${s.photo}">` : `<div class="thumb d-flex align-items-center justify-content-center text-muted"><i class="bi bi-person"></i></div>`;

async function pStu() {
  $('#view').innerHTML = `<div class="d-flex flex-wrap gap-2 mb-3 align-items-center">
    <input id="q" class="form-control form-control-sm" style="max-width:220px" placeholder="ค้นหา ชื่อ/รหัส/ผู้ปกครอง">
    <select id="qc" class="form-select form-select-sm" style="max-width:130px"><option value="">ทุกห้อง</option>${opts(classRooms(), '')}</select>
    <select id="qs" class="form-select form-select-sm" style="max-width:150px"><option value="">ทุกสถานะ</option>${opts(['กำลังศึกษา', 'ย้ายออก', 'จบการศึกษา', 'ลาออก', 'พักการเรียน'], 'กำลังศึกษา')}</select>
    <button class="btn btn-primary btn-sm" id="add"><i class="bi bi-plus-lg"></i> เพิ่มนักเรียน</button>
    <button class="btn btn-outline-success btn-sm" id="xl"><i class="bi bi-download"></i> ส่งออก Excel</button><span class="small text-muted ms-auto" id="cnt"></span></div>
    <div class="card"><div class="table-responsive"><table class="table table-hover align-middle m-0"><thead class="table-light"><tr><th></th><th>รหัส</th><th>ชื่อ-สกุล</th><th>ชั้น</th><th>เพศ</th><th>อายุ</th><th>สถานะ</th><th></th></tr></thead><tbody id="tb"></tbody></table></div></div>`;
  const list = () => { const q = $('#q').value.trim(), c = $('#qc').value, st = $('#qs').value;
    return S.students.filter(s => (!c || s.classRoom === c) && (!st || s.status === st) && (!q || [s.studentNo, nm(s), s.guardianName, s.fatherName, s.motherName, s.phone].join(' ').includes(q))).sort(cmpS); };
  const draw = () => { const l = list(); $('#cnt').textContent = l.length + ' คน';
    $('#tb').innerHTML = l.map(s => `<tr><td>${avatar(s)}</td><td>${esc(s.studentNo)}</td><td><a href="#" data-v="${s.id}">${esc(nm(s))}</a></td><td>${esc(s.classRoom)}</td><td>${esc(s.gender)}</td><td>${age(s.birthDate)}</td><td>${stBadge(s.status)}</td>
      <td class="text-end text-nowrap"><button class="btn btn-sm btn-outline-primary" data-v="${s.id}"><i class="bi bi-eye"></i></button> <button class="btn btn-sm btn-outline-secondary" data-e="${s.id}"><i class="bi bi-pencil"></i></button> <button class="btn btn-sm btn-outline-danger" data-d="${s.id}"><i class="bi bi-trash"></i></button></td></tr>`).join('') || '<tr><td colspan="8" class="text-center text-muted p-4">ไม่พบข้อมูล</td></tr>';
    $$('[data-v]', $('#tb')).forEach(b => b.onclick = e => { e.preventDefault(); profile(b.dataset.v); });
    $$('[data-e]', $('#tb')).forEach(b => b.onclick = () => editStu(b.dataset.e, draw));
    $$('[data-d]', $('#tb')).forEach(b => b.onclick = async () => { const s = S.sm[b.dataset.d];
      if (!await ask(`ลบ <b>${esc(nm(s))}</b> และข้อมูลเกรด เวลาเรียน พฤติกรรม การเงินทั้งหมดของนักเรียนคนนี้ถาวร?<br><small class="text-muted">ถ้าเพียงย้ายออก/จบ ให้เปลี่ยนสถานะแทนการลบ</small>`)) return;
      if (await run(() => api('del', { table: 'Students', id: s.id }), 'ลบแล้ว') != null) { S.students = S.students.filter(x => x.id !== s.id); rebuild(); draw(); } }); };
  ['q', 'qc', 'qs'].forEach(i => $('#' + i).oninput = draw); $('#add').onclick = () => editStu(null, draw);
  $('#xl').onclick = () => { const l = list(); const rows = l.map((s, i) => ({ 'ที่': i + 1, 'รหัสนักเรียน': s.studentNo, 'ชื่อ-สกุล': nm(s), 'ชั้น': s.classRoom, 'เพศ': s.gender, 'วันเกิด': tdate(s.birthDate, 1), 'ผู้ปกครอง': s.guardianName, 'โทร': s.phone || s.guardianPhone, 'สถานะ': s.status }));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'นักเรียน'); XLSX.writeFile(wb, 'รายชื่อนักเรียน.xlsx'); };
  draw();
}
function editStu(id, after) {
  const o = id ? S.sm[id] : { status: 'กำลังศึกษา', nationality: 'ไทย', ethnicity: 'ไทย', religion: 'พุทธ', level: 'ป.1', room: '1', gender: 'ชาย', prefix: 'เด็กชาย', enrollDate: today() };
  let photo = o.photo || ''; const keys = Object.keys(SFG);
  modal(id ? 'แก้ไขข้อมูลนักเรียน' : 'เพิ่มนักเรียน', `<div class="d-flex gap-3 align-items-center mb-3"><div id="ph">${photo ? `<img class="thumb" style="width:64px;height:64px" src="${photo}">` : '<div class="thumb" style="width:64px;height:64px"></div>'}</div>
    <div><label class="form-label small mb-1">รูปนักเรียน (ย่อเหลือ 120 px เก็บในชีต)</label><input type="file" id="phf" accept="image/*" class="form-control form-control-sm"></div></div>
    <ul class="nav nav-tabs mb-3">${keys.map((k, i) => `<li class="nav-item"><button class="nav-link ${i ? '' : 'active'}" data-bs-toggle="tab" data-bs-target="#sg${i}">${k}</button></li>`).join('')}</ul>
    <div class="tab-content">${keys.map((k, i) => `<div class="tab-pane fade ${i ? '' : 'show active'}" id="sg${i}"><div class="row g-2">${SFG[k].map(f => fld(f, o[f.k])).join('')}</div></div>`).join('')}</div>`,
  { size: 'modal-xl', foot: '<button class="btn btn-light" data-bs-dismiss="modal">ยกเลิก</button><button class="btn btn-primary" id="ok">บันทึก</button>' });
  $('#phf').onchange = e => { const f = e.target.files[0]; if (!f) return; const im = new Image();
    im.onload = () => { const c = document.createElement('canvas'), z = 120, m = Math.min(im.width, im.height); c.width = c.height = z;
      c.getContext('2d').drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, 0, 0, z, z); photo = c.toDataURL('image/jpeg', .7); $('#ph').innerHTML = `<img class="thumb" style="width:64px;height:64px" src="${photo}">`; };
    im.src = URL.createObjectURL(f); };
  $('#ok').onclick = async () => {
    const n = Object.assign({}, o, readF(SF), { photo });
    if (!n.studentNo || !n.firstName || !n.lastName) return toast('กรุณากรอกรหัส ชื่อ และนามสกุล', 'warning');
    if (S.students.some(s => s.studentNo === n.studentNo && s.id !== n.id)) return toast('รหัสนักเรียนนี้มีอยู่แล้ว', 'warning');
    if (await run(() => api('save', { table: 'Students', obj: n }), 'บันทึกแล้ว') == null) return;
    MD.hide(); await reloadStudents(); if (after) after();
  };
}
async function profile(id) {
  const s = S.sm[id], ld = t => api('list', { table: t, f: { studentId: id } }).catch(() => []);
  busy(1); const [gr, at, bh, ca, fi, mv] = await Promise.all(['Grades', 'Attendance', 'Behavior', 'Care', 'Finance', 'Movements'].map(ld)); busy(0);
  const kv = (a) => `<table class="table table-sm"><tbody>${a.filter(x => x[1]).map(x => `<tr><th class="w-25 text-muted fw-normal">${x[0]}</th><td>${esc(x[1])}</td></tr>`).join('')}</tbody></table>`;
  const cnt = k => at.filter(a => a.status === k).length;
  const gt = Object.entries(gr.reduce((g, r) => ((g[r.year + '/' + r.term] = g[r.year + '/' + r.term] || []).push(r), g), {})).sort();
  const tabs = {
    'ข้อมูลส่วนตัว': kv([['รหัส', s.studentNo], ['ชั้น', s.classRoom], ['เพศ', s.gender], ['วันเกิด', tdate(s.birthDate) + ' (' + age(s.birthDate) + ')'], ['หมู่เลือด', s.bloodType], ['สัญชาติ/เชื้อชาติ/ศาสนา', [s.nationality, s.ethnicity, s.religion].join(' / ')], ['จังหวัดที่เกิด', s.birthProvince], ['วันเข้าเรียน', tdate(s.enrollDate)], ['โรงเรียนเดิม', s.prevSchool], ['สถานะ', s.status], ['น้ำหนัก/ส่วนสูง', s.weight ? s.weight + ' กก. / ' + s.height + ' ซม.' : ''], ['ความด้อยโอกาส', s.disadvantage], ['ความพิการ/บกพร่อง', s.disability], ['ขาดแคลน', s.shortage], ['หมายเหตุ', s.note]]),
    'ครอบครัว/ที่อยู่': kv([['สถานภาพบิดามารดา', s.parentStatus], ['บิดา', [s.fatherName, s.fatherOcc, s.fatherPhone].filter(Boolean).join(' • ')], ['มารดา', [s.motherName, s.motherOcc, s.motherPhone].filter(Boolean).join(' • ')], ['ผู้ปกครอง', [s.guardianName && s.guardianName + ' (' + s.guardianRel + ')', s.guardianOcc, s.guardianPhone].filter(Boolean).join(' • ')], ['ที่อยู่ตามทะเบียนบ้าน', s.addrHome], ['ที่อยู่ปัจจุบัน', s.addrCurrent], ['การเดินทาง', [s.travelMode, s.travelTime && s.travelTime + ' นาที'].filter(Boolean).join(' • ')]]) +
      (mv.length ? '<h6>ประวัติการย้าย/เปลี่ยนสถานะ</h6>' + mv.map(m => `<div>${tdate(m.date, 1)} ${esc(m.type)} ${esc(m.place)} ${esc(m.reason)}</div>`).join('') : ''),
    'ผลการเรียน': gt.map(([k, r]) => `<h6 class="mt-2">ปี ${k.replace('/', ' ภาคเรียนที่ ')} <small class="text-muted">GPA ${f2(gpa(r))}</small></h6><table class="table table-sm"><tbody>${r.map(x => `<tr><td>${esc(sub(x.subjectId).code)}</td><td>${esc(sub(x.subjectId).name)}</td><td class="text-end">${esc(x.total)}</td><td class="text-end">${esc(x.grade)}</td></tr>`).join('')}</tbody></table>`).join('') + (gr.length ? `<b>GPAX ${f2(gpa(gr))}</b>` : '<span class="text-muted">ยังไม่มีผลการเรียน</span>'),
    'เวลาเรียน': `<div>บันทึกทั้งหมด ${at.length} วัน: ${badge('มา ' + cnt('มา'), 'success')} ${badge('ขาด ' + cnt('ขาด'), 'danger')} ${badge('ลา ' + cnt('ลา'), 'warning')} ${badge('สาย ' + cnt('สาย'), 'info')}</div>`,
    'พฤติกรรม': `<b>คะแนนจิตพิสัยสะสม ${100 + bh.reduce((a, b) => a + (+b.points || 0), 0)}</b>` + bh.sort((a, b) => b.date.localeCompare(a.date)).map(b => `<div class="border-bottom py-1">${tdate(b.date, 1)} ${badge(b.type, b.type === 'ความดี' ? 'success' : b.type === 'ความผิด' ? 'danger' : 'info')} ${esc(b.detail)} <span class="text-muted">(${b.points || 0})</span></div>`).join(''),
    'ดูแลช่วยเหลือ': ca.map(c => `<div class="border-bottom py-2">${tdate(c.date, 1)} ${badge(c.caseStatus, c.caseStatus === 'ปิดเคส' ? 'secondary' : 'warning')}<br>สุขภาพ: ${c.health} • อารมณ์-จิตใจ: ${c.mental} • ครอบครัว: ${c.family} • เศรษฐกิจ: ${c.economic} • การเรียน: ${c.learning} • การเดินทาง: ${c.travel}<br>${esc(c.note)}</div>`).join('') || '<span class="text-muted">ไม่มีข้อมูล</span>',
    'การเงิน': fi.map(f => `<div class="border-bottom py-1">${esc(f.item)} (${f.year}/${f.term}) ${(+f.amount || 0) - (+f.scholarship || 0)} บาท ${f.paid === '1' ? badge('ชำระแล้ว ' + f.receiptNo, 'success') : badge('ค้างชำระ', 'danger')}</div>`).join('') || '<span class="text-muted">ไม่มีข้อมูล</span>'
  };
  const ks = Object.keys(tabs);
  modal(nm(s), `<div class="d-flex gap-3 align-items-center mb-3">${s.photo ? `<img class="thumb" style="width:72px;height:72px" src="${s.photo}">` : ''}<div><div class="fs-5">${esc(nm(s))}</div><div class="text-muted">${esc(s.classRoom)} • รหัส ${esc(s.studentNo)} ${stBadge(s.status)}</div></div></div>
    <ul class="nav nav-tabs mb-3">${ks.map((k, i) => `<li class="nav-item"><button class="nav-link ${i ? '' : 'active'}" data-bs-toggle="tab" data-bs-target="#pf${i}">${k}</button></li>`).join('')}</ul>
    <div class="tab-content">${ks.map((k, i) => `<div class="tab-pane fade ${i ? '' : 'show active'}" id="pf${i}">${tabs[k]}</div>`).join('')}</div>`,
  { size: 'modal-xl', foot: '<button class="btn btn-light" data-bs-dismiss="modal">ปิด</button><button class="btn btn-primary" id="pe">แก้ไข</button>' });
  $('#pe').onclick = () => editStu(id, () => pStu());
}

/* ================= นำเข้า Excel ================= */
const cl = v => { v = String(v ?? '').trim(); return v === '-' || v === 'nan' || v === 'null' ? '' : v; };
const jn = (...a) => a.map(cl).filter(Boolean).join(' ');
function pdate(v) {
  if (v == null || v === '') return '';
  if (typeof v === 'number') return new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10);
  v = String(v).trim(); let m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) { let y = +m[3]; if (y > 2400) y -= 543; return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
  m = v.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) { let y = +m[1]; if (y > 2400) y -= 543; return `${y}-${m[2]}-${m[3]}`; }
  return '';
}
function mapRow(r) {
  const g = k => cl(r[k]);
  const adr = x => [g('เลขที่บ้าน' + x) && 'เลขที่ ' + g('เลขที่บ้าน' + x), g('หมู่' + x) && 'หมู่ ' + g('หมู่' + x), g('ถนน' + x) && 'ถนน ' + g('ถนน' + x), g('ตำบล' + x) && 'ต.' + g('ตำบล' + x), g('อำเภอ' + x) && 'อ.' + g('อำเภอ' + x), g('จังหวัด' + x) && 'จ.' + g('จังหวัด' + x), g('รหัสไปรษณีย์' + x)].filter(Boolean).join(' ');
  const sh = ['เครื่องแบบ', 'เครื่องเขียน', 'แบบเรียน', 'อาหารกลางวัน'].filter(k => g('ขาดแคลน' + k) && g('ขาดแคลน' + k) !== '0').map(k => 'ขาด' + k).join(', ');
  const sx = g('เพศ');
  return { studentNo: g('รหัสนักเรียน'), citizenId: g('เลขประจำตัวประชาชน'), level: g('ชั้น'), room: g('ห้อง'), gender: sx === 'ช' ? 'ชาย' : sx === 'ญ' ? 'หญิง' : sx,
    prefix: g('คำนำหน้าชื่อ'), firstName: g('ชื่อ'), lastName: g('นามสกุล'), firstNameEn: g('ชื่อ (อังกฤษ)'), lastNameEn: g('นามสกุล (อังกฤษ)'), birthDate: pdate(r['วันเกิด']),
    bloodType: g('หมู่โลหิต'), nationality: g('สัญชาติ'), ethnicity: g('เชื้อชาติ'), religion: g('ศาสนา'), birthProvince: g('จังหวัดที่เกิด'), siblingOrder: g('เป็นบุตรคนที่'),
    parentStatus: g('สถานภาพสมรสของบิดามารดา'), fatherName: jn(r['คำนำหน้าชื่อบิดา'], r['ชื่อบิดา'], r['นามสกุลบิดา']), fatherOcc: g('อาชีพบิดา'), fatherPhone: g('หมายเลขโทรศัพท์ของบิดา'), fatherIncome: g('รายได้ต่อเดือนของบิดา'),
    motherName: jn(r['คำนำหน้าชื่อมารดา'], r['ชื่อมารดา'], r['นามสกุลมารดา']), motherOcc: g('อาชีพมารดา'), motherPhone: g('หมายเลขโทรศัพท์ของมารดา'), motherIncome: g('รายได้ต่อเดือนของมารดา'),
    guardianRel: g('ความเกี่ยวข้องของผู้ปกครองกับนักเรียน'), guardianName: jn(r['คำนำหน้าชื่อผู้ปกครอง'], r['ชื่อผู้ปกครอง'], r['นามสกุลผู้ปกครอง']), guardianOcc: g('อาชีพผู้ปกครอง'), guardianPhone: g('หมายเลขโทรศัพท์ของผู้ปกครอง'), guardianIncome: g('รายได้ต่อเดือนของผู้ปกครอง'),
    addrHome: adr(' (ทะเบียนบ้าน)'), addrCurrent: adr(' (ที่อยู่ปัจจุบัน)'), phone: g('หมายเลขโทรศัพท์ของผู้ปกครอง') || g('หมายเลขโทรศัพท์ (ที่อยู่ปัจจุบัน)'),
    weight: g('น้ำหนัก'), height: g('ส่วนสูง'), disadvantage: g('ความด้อยโอกาส').replace(/\|/g, ', '), disability: g('ความพิการ'), shortage: sh,
    travelMode: g('ลักษณะการเดินทางมาโรงเรียน'), travelTime: g('ระยะเวลาจากบ้านถึงโรงเรียน'), studentType: g('ประเภทนักเรียน'), status: 'กำลังศึกษา' };
}
function pImp() {
  $('#view').innerHTML = `<div class="card p-3 mb-3"><h6>นำเข้าข้อมูลนักเรียนจากไฟล์ Excel (.xlsx / .xls / .csv)</h6>
    <p class="text-muted small mb-2">รองรับรูปแบบรายงาน "รายชื่อนักเรียนในโรงเรียน" (ระบบ DMC/สพฐ.) หัวคอลัมน์ภาษาไทย วันเกิดแบบ พ.ศ. ระบบจะตรวจซ้ำด้วยรหัสนักเรียนและแสดงตัวอย่างก่อนนำเข้า</p>
    <input type="file" id="xf" accept=".xlsx,.xls,.csv" class="form-control mb-2" style="max-width:420px">
    <div class="form-check"><input class="form-check-input" type="checkbox" id="xu"><label class="form-check-label" for="xu">อัปเดตข้อมูลของคนที่มีรหัสนักเรียนอยู่แล้ว (เฉพาะช่องที่ไฟล์มีข้อมูล)</label></div>
    <div class="form-check"><input class="form-check-input" type="checkbox" id="xk"><label class="form-check-label" for="xk">นำเข้าเลขประจำตัวประชาชนด้วย <span class="text-danger small">(ข้อมูลส่วนบุคคลสำคัญ — ค่าเริ่มต้นไม่นำเข้า ควรเปิดเฉพาะเมื่อจำเป็นต่อการพิมพ์ ปพ.)</span></label></div></div><div id="xp"></div>`;
  let rows = [];
  $('#xf').onchange = async e => {
    const f = e.target.files[0]; if (!f) return; busy(1);
    try {
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' }); const ws = wb.Sheets[wb.SheetNames[0]];
      rows = XLSX.utils.sheet_to_json(ws, { defval: '', raw: false }).map(mapRow);
    } catch (err) { busy(0); return toast('อ่านไฟล์ไม่สำเร็จ: ' + err.message, 'danger'); } busy(0);
    const ex = new Set(S.students.map(s => s.studentNo)), seen = new Set();
    const st = rows.map(r => { const bad = !r.studentNo || !r.firstName || !r.level; const dup = seen.has(r.studentNo); seen.add(r.studentNo); return bad ? 'ข้อมูลไม่ครบ' : dup ? 'ซ้ำในไฟล์' : ex.has(r.studentNo) ? 'มีอยู่แล้ว' : 'ใหม่'; });
    const c = k => st.filter(x => x === k).length;
    $('#xp').innerHTML = `<div class="card p-3"><div class="mb-2">พบ ${rows.length} แถว: ${badge('ใหม่ ' + c('ใหม่'), 'success')} ${badge('มีอยู่แล้ว ' + c('มีอยู่แล้ว'), 'secondary')} ${badge('ซ้ำในไฟล์ ' + c('ซ้ำในไฟล์'), 'warning')} ${badge('ข้อมูลไม่ครบ ' + c('ข้อมูลไม่ครบ'), 'danger')}</div>
      <div class="table-responsive" style="max-height:300px"><table class="table table-sm"><thead><tr><th>รหัส</th><th>ชื่อ-สกุล</th><th>ชั้น</th><th>เพศ</th><th>วันเกิด</th><th>ผู้ปกครอง</th><th>สถานะ</th></tr></thead><tbody>${rows.slice(0, 15).map((r, i) => `<tr><td>${esc(r.studentNo)}</td><td>${esc(r.prefix + r.firstName + ' ' + r.lastName)}</td><td>${esc(r.level + '/' + r.room)}</td><td>${r.gender}</td><td>${tdate(r.birthDate, 1)}</td><td>${esc(r.guardianName)}</td><td>${st[i]}</td></tr>`).join('')}</tbody></table></div>
      <div class="small text-muted mb-2">แสดง 15 แถวแรก</div><div class="progress mb-2" style="height:8px;display:none" id="xbar"><div class="progress-bar" style="width:0"></div></div>
      <button class="btn btn-primary" id="xgo">นำเข้า ${c('ใหม่') + ($('#xu').checked ? c('มีอยู่แล้ว') : 0)} รายการ</button></div>`;
    $('#xgo').onclick = async () => {
      const ok = rows.filter((r, i) => st[i] === 'ใหม่' || (st[i] === 'มีอยู่แล้ว' && $('#xu').checked)); if (!ok.length) return toast('ไม่มีรายการที่จะนำเข้า', 'warning');
      $('#xgo').disabled = true; $('#xbar').style.display = 'flex'; const tot = { added: 0, updated: 0, skipped: 0 };
      for (let i = 0; i < ok.length; i += 40) {
        const r = await run(() => api('importStudents', { rows: ok.slice(i, i + 40), update: $('#xu').checked, keepId: $('#xk').checked }));
        if (!r) { $('#xgo').disabled = false; return; } Object.keys(tot).forEach(k => tot[k] += r[k]);
        $('#xbar > div').style.width = Math.min(100, (i + 40) / ok.length * 100) + '%';
      }
      await reloadStudents(); toast(`นำเข้าเสร็จ: เพิ่ม ${tot.added} อัปเดต ${tot.updated} ข้าม ${tot.skipped}`);
      $('#xp').innerHTML = `<div class="alert alert-success">นำเข้าเสร็จ: เพิ่มใหม่ ${tot.added} • อัปเดต ${tot.updated} • ข้าม ${tot.skipped}</div>`;
    };
  };
}

/* ================= รับสมัคร / ย้ายเข้า-ออก ================= */
function pAdm() {
  crud({ table: 'Admissions', byClass: false, sort: (a, b) => String(b.applyDate).localeCompare(a.applyDate),
    defaults: () => ({ applyDate: today(), status: 'รอสอบ/พิจารณา', level: 'อ.1', gender: 'ชาย', prefix: 'เด็กชาย' }),
    fields: [{ k: 'applyDate', l: 'วันที่สมัคร', t: 'date' }, { k: 'level', l: 'ชั้นที่สมัคร', t: 'select', o: LEVELS }, { k: 'prefix', l: 'คำนำหน้า', t: 'select', o: ['เด็กชาย', 'เด็กหญิง'] },
      { k: 'gender', l: 'เพศ', t: 'select', o: ['ชาย', 'หญิง'] }, { k: 'firstName', l: 'ชื่อ' }, { k: 'lastName', l: 'นามสกุล' }, { k: 'birthDate', l: 'วันเกิด', t: 'date' },
      { k: 'guardianName', l: 'ผู้ปกครอง' }, { k: 'phone', l: 'โทรศัพท์' }, { k: 'prevSchool', l: 'โรงเรียน/สถานศึกษาเดิม' }, { k: 'address', l: 'ที่อยู่', t: 'area', w: 12 },
      { k: 'status', l: 'สถานะ', t: 'select', o: ['รอสอบ/พิจารณา', 'รับเข้าแล้ว', 'ไม่ผ่าน', 'ยกเลิก'] }, { k: 'note', l: 'หมายเหตุ' }],
    validate: o => (!o.firstName || !o.lastName) ? 'กรุณากรอกชื่อและนามสกุล' : '',
    cols: [['วันที่สมัคร', r => tdate(r.applyDate, 1)], ['ชื่อ-สกุล', r => esc(r.prefix + r.firstName + ' ' + r.lastName)], ['ชั้น', r => r.level], ['ผู้ปกครอง', r => esc(r.guardianName)], ['โทร', r => esc(r.phone)],
      ['สถานะ', r => badge(r.status, r.status === 'รับเข้าแล้ว' ? 'success' : r.status === 'รอสอบ/พิจารณา' ? 'warning' : 'secondary')]],
    acts: [{ id: 'admit', i: 'bi-person-check', t: 'รับเข้าเป็นนักเรียน', c: 'success', show: r => r.status !== 'รับเข้าแล้ว',
      fn: (r, load) => { modal('รับเข้าเป็นนักเรียน: ' + r.firstName, `<div class="row g-2">${fld({ k: 'no', l: 'รหัสนักเรียนใหม่' }, '')}${fld({ k: 'rm', l: 'ห้อง', t: 'number' }, '1')}</div>`,
        { size: 'modal-md', foot: '<button class="btn btn-primary" id="ok">ยืนยันรับเข้า</button>' });
        $('#ok').onclick = async () => { const no = $('#f_no').value.trim(); if (!no) return toast('กรุณากรอกรหัสนักเรียน', 'warning'); if (S.students.some(s => s.studentNo === no)) return toast('รหัสซ้ำ', 'warning');
          const s = { studentNo: no, level: r.level, room: $('#f_rm').value, prefix: r.prefix, firstName: r.firstName, lastName: r.lastName, gender: r.gender, birthDate: r.birthDate, guardianName: r.guardianName, phone: r.phone, addrHome: r.address, addrCurrent: r.address, prevSchool: r.prevSchool, nationality: 'ไทย', status: 'กำลังศึกษา', enrollDate: today() };
          if (await run(() => api('save', { table: 'Students', obj: s })) == null) return; await run(() => api('save', { table: 'Admissions', obj: Object.assign({}, r, { status: 'รับเข้าแล้ว' }) }), 'รับเข้าเรียบร้อย');
          MD.hide(); await reloadStudents(); load(); }; } }] });
}
function pMov() {
  crud({ table: 'Movements', defaults: () => ({ date: today(), type: 'ย้ายออก' }), save: o => api('saveMovement', { obj: o }),
    fields: [{ k: 'studentId', l: 'นักเรียน', t: 'stu', w: 12 }, { k: 'type', l: 'ประเภท', t: 'select', o: ['ย้ายเข้า', 'ย้ายออก', 'ลาออก', 'พักการเรียน', 'กลับเข้าเรียน', 'จบการศึกษา'] }, { k: 'date', l: 'วันที่', t: 'date' },
      { k: 'place', l: 'สถานศึกษา (ต้นทาง/ปลายทาง)' }, { k: 'docNo', l: 'เลขที่หนังสือ/ใบ' }, { k: 'reason', l: 'เหตุผล', w: 12 }],
    validate: o => !o.studentId ? 'กรุณาเลือกนักเรียน' : '', byClass: true,
    extra: '<span class="small text-muted">เมื่อบันทึก ระบบจะเปลี่ยนสถานะนักเรียนให้อัตโนมัติ</span>',
    cols: [['วันที่', r => tdate(r.date, 1)], ['นักเรียน', r => esc(nm(S.sm[r.studentId]))], ['ห้อง', r => (S.sm[r.studentId] || {}).classRoom || ''], ['ประเภท', r => badge(r.type, 'primary')], ['สถานศึกษา', r => esc(r.place)], ['เหตุผล', r => esc(r.reason)], ['เลขที่', r => esc(r.docNo)],
      ['สถานะปัจจุบัน', r => S.sm[r.studentId] ? stBadge(S.sm[r.studentId].status) : '']] });
}

/* ================= วิชาการ ================= */
function pAcad(tab = 'sub') {
  $('#view').innerHTML = tabsHtml([['sub', 'รายวิชา'], ['tt', 'ตารางเรียน / ตารางสอน'], ['enr', 'ลงทะเบียนเรียน']], tab) + '<div id="sub"></div>'; bindTabs(pAcad);
  if (tab === 'sub') crud({ root: '#sub', table: 'Subjects', sort: (a, b) => lvI(a.level) - lvI(b.level) || a.code.localeCompare(b.code), defaults: () => ({ level: 'ป.1', credit: '1', hours: '40' }),
    fields: [{ k: 'code', l: 'รหัสวิชา' }, { k: 'name', l: 'ชื่อวิชา' }, { k: 'level', l: 'ชั้น', t: 'select', o: LEVELS.slice(3) }, { k: 'group', l: 'กลุ่มสาระ (ท/ค/ว/ส/พ/ศ/ง/อ)' }, { k: 'credit', l: 'หน่วยกิต', t: 'number' }, { k: 'hours', l: 'ชั่วโมง/ปี', t: 'number' }],
    validate: o => (!o.code || !o.name) ? 'กรุณากรอกรหัสและชื่อวิชา' : '', extra: '<span class="small text-muted">ค่าตั้งต้นเป็นโครงสร้างหลักสูตรโดยประมาณ ควรตรวจกับหลักสูตรสถานศึกษา</span>',
    cols: [['รหัส', r => esc(r.code)], ['ชื่อวิชา', r => esc(r.name)], ['ชั้น', r => r.level], ['กลุ่ม', r => esc(r.group)], ['หน่วยกิต', r => r.credit], ['ชม./ปี', r => r.hours]],
    save: async o => { await api('save', { table: 'Subjects', obj: o }); S.subjects = await api('list', { table: 'Subjects' }); rebuild(); } });
  if (tab === 'tt') pTT(); if (tab === 'enr') pEnr();
}
async function pTT() {
  ensureCls(); const tt = await run(() => api('list', { table: 'Timetable', f: { year: S.year, term: S.term } })); if (!tt) return;
  const P = +S.cfg.periods || 8, D = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์'], tch = S.staff.filter(u => u.role === 'teacher' || u.role === 'admin');
  const draw = mode => {
    const head = `<tr><th></th>${Array.from({ length: P }, (_, i) => `<th class="text-center">คาบ ${i + 1}</th>`).join('')}</tr>`;
    let body = '', ctl;
    if (mode === 'class') {
      const lv = S.cls.split('/')[0], subs = S.subjects.filter(s => s.level === lv);
      body = D.map((d, di) => `<tr><th>${d}</th>${Array.from({ length: P }, (_, pi) => { const r = tt.find(x => x.classRoom === S.cls && +x.day === di + 1 && +x.period === pi + 1) || {};
        return `<td><select class="form-select form-select-sm mb-1" data-d="${di + 1}" data-p="${pi + 1}" data-f="s"><option value="">-</option>${opts(subs.map(s => [s.id, s.name]), r.subjectId)}</select><select class="form-select form-select-sm" data-d="${di + 1}" data-p="${pi + 1}" data-f="t"><option value="">ครู</option>${opts(tch.map(u => [u.id, u.name]), r.teacherId)}</select></td>`; }).join('')}</tr>`).join('');
      ctl = `${clsSel('tc')} <button class="btn btn-primary btn-sm" id="tsave">บันทึกตาราง</button>`;
    } else {
      const t = S.tsel || (tch[0] || {}).id;
      body = D.map((d, di) => `<tr><th>${d}</th>${Array.from({ length: P }, (_, pi) => { const r = tt.find(x => x.teacherId === t && +x.day === di + 1 && +x.period === pi + 1);
        return `<td class="small">${r && r.subjectId ? esc(r.classRoom) + '<br>' + esc(sub(r.subjectId).name) : ''}</td>`; }).join('')}</tr>`).join('');
      ctl = `<select id="tt" class="form-select form-select-sm" style="max-width:220px">${opts(tch.map(u => [u.id, u.name]), t)}</select> <span class="small text-muted">กำหนดครูผู้สอนในตารางเรียนของแต่ละห้อง ตารางสอนจะสร้างอัตโนมัติ</span>`;
    }
    $('#sub').innerHTML = `<div class="d-flex gap-2 mb-3 align-items-center"><div class="btn-group btn-group-sm"><button class="btn btn-${mode === 'class' ? 'primary' : 'outline-primary'}" id="m1">ตารางเรียนรายห้อง</button><button class="btn btn-${mode === 'teacher' ? 'primary' : 'outline-primary'}" id="m2">ตารางสอนรายครู</button></div>${ctl}</div>
      <div class="card"><div class="table-responsive"><table class="table table-bordered m-0 tt"><thead>${head}</thead><tbody>${body}</tbody></table></div></div>`;
    $('#m1').onclick = () => draw('class'); $('#m2').onclick = () => draw('teacher');
    if (mode === 'class') { $('#tc').onchange = e => { S.cls = e.target.value; draw('class'); };
      $('#tsave').onclick = async () => { const list = [];
        for (let d = 1; d <= 5; d++) for (let p = 1; p <= P; p++) { const s = $(`[data-d="${d}"][data-p="${p}"][data-f="s"]`).value, t = $(`[data-d="${d}"][data-p="${p}"][data-f="t"]`).value;
          const had = tt.some(x => x.classRoom === S.cls && +x.day === d && +x.period === p); if (s || t || had) list.push({ year: S.year, term: S.term, classRoom: S.cls, day: d, period: p, subjectId: s, teacherId: t }); }
        if (await run(() => api('saveMany', { table: 'Timetable', list, keys: ['year', 'term', 'classRoom', 'day', 'period'] }), 'บันทึกตารางแล้ว') != null) pAcad('tt'); }; }
    else $('#tt').onchange = e => { S.tsel = e.target.value; draw('teacher'); };
  };
  draw('class');
}
async function pEnr() {
  ensureCls(); const gr = await run(() => api('list', { table: 'Grades', f: { year: S.year, term: S.term } })); if (!gr) return;
  const l = inClass(S.cls), n = S.subjects.filter(s => s.level === S.cls.split('/')[0]).length;
  $('#sub').innerHTML = `<div class="d-flex gap-2 mb-3 align-items-center">${clsSel('ec')}<button class="btn btn-primary btn-sm" id="eg">ลงทะเบียนทั้งห้อง (ทุกวิชาของชั้น)</button><span class="small text-muted">ปี ${S.year} ภาคเรียน ${S.term} • ชั้นนี้มี ${n} วิชา</span></div>
    <div class="card"><table class="table table-sm m-0"><thead><tr><th>ที่</th><th>ชื่อ-สกุล</th><th>วิชาที่ลงทะเบียน</th></tr></thead><tbody>${l.map((s, i) => { const c = gr.filter(g => g.studentId === s.id).length; return `<tr><td>${i + 1}</td><td>${esc(nm(s))}</td><td>${c ? badge(c + ' วิชา', c >= n ? 'success' : 'warning') : badge('ยังไม่ลงทะเบียน', 'secondary')}</td></tr>`; }).join('')}</tbody></table></div>`;
  $('#ec').onchange = e => { S.cls = e.target.value; pEnr(); };
  $('#eg').onclick = async () => { const r = await run(() => api('enrollClass', { classRoom: S.cls, year: S.year, term: S.term })); if (r) { toast(`สร้างรายการลงทะเบียนใหม่ ${r.created} รายการ`); pEnr(); } };
}

/* ================= เช็คชื่อ ================= */
async function pAtt() {
  ensureCls(); S.attDate = S.attDate || today();
  $('#view').innerHTML = `<div class="d-flex flex-wrap gap-2 mb-3 align-items-center">${clsSel('ac')}<input type="date" id="ad" class="form-control form-control-sm" style="max-width:160px" value="${S.attDate}">
    <button class="btn btn-outline-success btn-sm" id="aall">มาทั้งหมด</button><button class="btn btn-primary btn-sm" id="asave"><i class="bi bi-check2"></i> บันทึกทั้งห้อง</button><span id="acnt" class="small"></span></div><div class="card"><div id="ab"></div></div>`;
  const l = inClass(S.cls); const ex = await run(() => api('list', { table: 'Attendance', f: { classRoom: S.cls, date: S.attDate } })); if (!ex) return;
  const cur = Object.fromEntries(ex.map(a => [a.studentId, a.status]));
  const wd = new Date(S.attDate).getDay(); if (wd === 0 || wd === 6) toast('วันที่เลือกเป็นวันหยุดสุดสัปดาห์', 'warning');
  $('#ab').innerHTML = `<table class="table table-sm align-middle m-0"><thead><tr><th>ที่</th><th>ชื่อ-สกุล</th><th>สถานะ</th></tr></thead><tbody>${l.map((s, i) => `<tr><td>${i + 1}</td><td>${esc(nm(s))}</td><td class="att-btn">${ATT.map(([a, c]) => `<input type="radio" class="btn-check" name="a_${s.id}" id="a_${s.id}_${a}" value="${a}" ${cur[s.id] === a ? 'checked' : ''}><label class="btn btn-outline-${c}" for="a_${s.id}_${a}">${a}</label>`).join(' ')}</td></tr>`).join('')}</tbody></table>`;
  const count = () => { const v = $$('input:checked', $('#ab')).map(x => x.value); $('#acnt').innerHTML = ATT.map(([a, c]) => badge(a + ' ' + v.filter(x => x === a).length, c)).join(' ') + ` <span class="text-muted">ยังไม่เช็ค ${l.length - v.length}</span>`; };
  $('#ab').onchange = count; count();
  $('#ac').onchange = e => { S.cls = e.target.value; pAtt(); }; $('#ad').onchange = e => { S.attDate = e.target.value; pAtt(); };
  $('#aall').onclick = () => { l.forEach(s => { $(`#a_${s.id}_มา`).checked = true; }); count(); };
  $('#asave').onclick = async () => { const list = l.map(s => { const c = $(`input[name="a_${s.id}"]:checked`); return c ? { studentId: s.id, classRoom: S.cls, date: S.attDate, status: c.value } : null; }).filter(Boolean);
    if (!list.length) return toast('ยังไม่ได้เช็คชื่อ', 'warning'); await run(() => api('saveMany', { table: 'Attendance', list, keys: ['studentId', 'date'] }), `บันทึก ${list.length} คนแล้ว`); };
}

/* ================= ผลการเรียน ================= */
async function pGrd() {
  ensureCls(); const lv = S.cls.split('/')[0], subs = S.subjects.filter(s => s.level === lv).sort((a, b) => a.code.localeCompare(b.code));
  if (!subs.some(s => s.id === S.subj)) S.subj = (subs[0] || {}).id;
  const w1 = +S.cfg.w1 || 70, w2 = +S.cfg.w2 || 30;
  $('#view').innerHTML = `<div class="d-flex flex-wrap gap-2 mb-3 align-items-center">${clsSel('gc')}<select id="gs" class="form-select form-select-sm" style="max-width:300px">${opts(subs.map(s => [s.id, s.code + ' ' + s.name]), S.subj)}</select>
    <button class="btn btn-primary btn-sm" id="gsave"><i class="bi bi-check2"></i> บันทึกคะแนน</button><span class="small text-muted">ปี ${S.year} ภาคเรียน ${S.term} • ระหว่างภาค ${w1} + ปลายภาค ${w2} = 100</span></div><div class="card"><div id="gb"></div></div>`;
  $('#gc').onchange = e => { S.cls = e.target.value; pGrd(); };
  if (!subs.length) return $('#gb').innerHTML = '<div class="p-4 text-muted">ระดับนี้ไม่มีรายวิชาที่ให้เกรด (ระดับอนุบาลใช้เมนู "คุณลักษณะอันพึงประสงค์")</div>';
  $('#gs').onchange = e => { S.subj = e.target.value; pGrd(); };
  const gr = await run(() => api('list', { table: 'Grades', f: { year: S.year, term: S.term, subjectId: S.subj } })); if (!gr) return;
  const m = Object.fromEntries(gr.map(g => [g.studentId, g])), l = inClass(S.cls);
  $('#gb').innerHTML = `<table class="table table-sm align-middle m-0"><thead><tr><th>ที่</th><th>ชื่อ-สกุล</th><th style="width:130px">ระหว่างภาค (${w1})</th><th style="width:130px">ปลายภาค (${w2})</th><th>รวม</th><th>เกรด</th></tr></thead><tbody>${l.map((s, i) => { const g = m[s.id] || {};
    return `<tr data-s="${s.id}"><td>${i + 1}</td><td>${esc(nm(s))}</td><td><input type="number" min="0" max="${w1}" step="0.5" class="form-control form-control-sm" data-k="1" value="${esc(g.s1 ?? '')}"></td><td><input type="number" min="0" max="${w2}" step="0.5" class="form-control form-control-sm" data-k="2" value="${esc(g.s2 ?? '')}"></td><td class="tot">${esc(g.total ?? '')}</td><td class="gd fw-semibold">${esc(g.grade ?? '')}</td></tr>`; }).join('')}</tbody></table>`;
  $('#gb').oninput = e => { const tr = e.target.closest('tr'); const a = $('[data-k="1"]', tr).value, b = $('[data-k="2"]', tr).value; const ok = a !== '' && b !== ''; const t = ok ? +a + +b : '';
    $('.tot', tr).textContent = ok ? t : ''; $('.gd', tr).textContent = ok ? gradeOf(t) : ''; };
  $('#gsave').onclick = async () => { const list = []; let bad = '';
    $$('tr[data-s]', $('#gb')).forEach(tr => { const a = $('[data-k="1"]', tr).value, b = $('[data-k="2"]', tr).value; if (a === '' && b === '') return;
      if (+a > w1 || +b > w2 || +a < 0 || +b < 0) bad = 'พบคะแนนเกินช่วงที่กำหนด'; list.push({ studentId: tr.dataset.s, subjectId: S.subj, year: S.year, term: S.term, s1: a, s2: b }); });
    if (bad) return toast(bad, 'warning'); if (!list.length) return toast('ยังไม่ได้กรอกคะแนน', 'warning');
    if (await run(() => api('saveMany', { table: 'Grades', list, keys: ['studentId', 'subjectId', 'year', 'term'] }), `บันทึก ${list.length} คนแล้ว`) != null) pGrd(); };
}

/* ================= คุณลักษณะอันพึงประสงค์ ================= */
async function pTrt() {
  ensureCls();
  $('#view').innerHTML = `<div class="d-flex flex-wrap gap-2 mb-3 align-items-center">${clsSel('tc')}<button class="btn btn-outline-secondary btn-sm" id="tdef">ตั้งช่องว่างเป็น "ดี" ทั้งห้อง</button><button class="btn btn-primary btn-sm" id="tsave"><i class="bi bi-check2"></i> บันทึก</button><span class="small text-muted">ปี ${S.year} ภาคเรียน ${S.term}</span></div><div class="card"><div class="table-responsive" id="tb"></div></div>`;
  $('#tc').onchange = e => { S.cls = e.target.value; pTrt(); };
  const tr = await run(() => api('list', { table: 'Traits', f: { year: S.year, term: S.term } })); if (!tr) return;
  const m = Object.fromEntries(tr.map(t => [t.studentId, t])), l = inClass(S.cls), lv = [['', '—'], ...TLV.map((t, i) => [String(i), t])];
  $('#tb').innerHTML = `<table class="table table-sm align-middle m-0"><thead><tr><th>ที่</th><th>ชื่อ-สกุล</th>${TL.map((t, i) => `<th style="min-width:92px;font-size:12px">${i + 1}. ${t}</th>`).join('')}<th style="min-width:92px;font-size:12px">อ่าน คิดวิเคราะห์ เขียน</th><th style="min-width:92px;font-size:12px">กิจกรรมพัฒนาผู้เรียน</th></tr></thead><tbody>${l.map((s, i) => { const t = m[s.id] || {};
    return `<tr data-s="${s.id}"><td>${i + 1}</td><td class="text-nowrap">${esc(nm(s))}</td>${[1, 2, 3, 4, 5, 6, 7, 8].map(k => `<td><select class="form-select form-select-sm" data-k="t${k}">${opts(lv, t['t' + k] ?? '')}</select></td>`).join('')}
      <td><select class="form-select form-select-sm" data-k="rw">${opts(lv, t.rw ?? '')}</select></td><td><select class="form-select form-select-sm" data-k="act">${opts([['', '—'], 'ผ่าน', 'ไม่ผ่าน'], t.act ?? '')}</select></td></tr>`; }).join('')}</tbody></table>`;
  $('#tdef').onclick = () => $$('select', $('#tb')).forEach(s => { if (s.value === '') s.value = s.dataset.k === 'act' ? 'ผ่าน' : '2'; });
  $('#tsave').onclick = async () => { const list = [];
    $$('tr[data-s]', $('#tb')).forEach(r => { const o = { studentId: r.dataset.s, year: S.year, term: S.term }; let any = false; $$('select', r).forEach(s => { o[s.dataset.k] = s.value; if (s.value !== '') any = true; }); if (any) list.push(o); });
    if (!list.length) return toast('ยังไม่ได้ประเมิน', 'warning'); await run(() => api('saveMany', { table: 'Traits', list, keys: ['studentId', 'year', 'term'] }), `บันทึก ${list.length} คนแล้ว`); };
}

/* ================= พฤติกรรม / ดูแลช่วยเหลือ / การเงิน ================= */
function pBeh() {
  crud({ table: 'Behavior', byClass: true, defaults: () => ({ date: today(), type: 'ความดี', points: '5', by: S.user.name }),
    fields: [{ k: 'studentId', l: 'นักเรียน', t: 'stu', w: 12 }, { k: 'date', l: 'วันที่', t: 'date' }, { k: 'type', l: 'ประเภท', t: 'select', o: ['ความดี', 'ความผิด', 'ให้คำปรึกษา'] },
      { k: 'detail', l: 'รายละเอียด', t: 'area', w: 12 }, { k: 'points', l: 'คะแนนจิตพิสัย (+ เพิ่ม / − หัก)', t: 'number' }, { k: 'by', l: 'ผู้บันทึก/ผู้ให้คำปรึกษา' }],
    validate: o => !o.studentId ? 'กรุณาเลือกนักเรียน' : '',
    extra: '<button class="btn btn-outline-secondary btn-sm" id="bsum">สรุปคะแนนจิตพิสัยรายคน</button>',
    bind: (load, rows) => $('#bsum').onclick = () => { const sc = {}; rows().forEach(r => sc[r.studentId] = (sc[r.studentId] || 0) + (+r.points || 0)); const c = $('#qc').value;
      const l = (c ? inClass(c) : active().sort(cmpS)); modal('คะแนนจิตพิสัยสะสม (เริ่มต้น 100)', `<table class="table table-sm"><thead><tr><th>ชื่อ</th><th>ห้อง</th><th class="text-end">คะแนน</th></tr></thead><tbody>${l.map(s => { const v = 100 + (sc[s.id] || 0); return `<tr><td>${esc(nm(s))}</td><td>${s.classRoom}</td><td class="text-end ${v < 80 ? 'text-danger fw-semibold' : ''}">${v}</td></tr>`; }).join('')}</tbody></table>`); },
    cols: [['วันที่', r => tdate(r.date, 1)], ['นักเรียน', r => esc(nm(S.sm[r.studentId]))], ['ห้อง', r => (S.sm[r.studentId] || {}).classRoom || ''], ['ประเภท', r => badge(r.type, r.type === 'ความดี' ? 'success' : r.type === 'ความผิด' ? 'danger' : 'info')], ['รายละเอียด', r => esc(r.detail)], ['คะแนน', r => r.points], ['ผู้บันทึก', r => esc(r.by)]] });
}
function pCare() {
  const L = ['ปกติ', 'เสี่ยง', 'มีปัญหา'], lb = v => badge(v || '-', v === 'มีปัญหา' ? 'danger' : v === 'เสี่ยง' ? 'warning' : 'success');
  crud({ table: 'Care', byClass: true, defaults: () => ({ date: today(), health: 'ปกติ', mental: 'ปกติ', family: 'ปกติ', economic: 'ปกติ', learning: 'ปกติ', travel: 'ปกติ', caseStatus: 'เปิดเคส', by: S.user.name }),
    fields: [{ k: 'studentId', l: 'นักเรียน', t: 'stu', w: 12 }, { k: 'date', l: 'วันที่คัดกรอง', t: 'date' }, { k: 'by', l: 'ผู้คัดกรอง' },
      ...[['health', 'สุขภาพ/ร่างกาย'], ['mental', 'อารมณ์-จิตใจ'], ['family', 'ครอบครัว'], ['economic', 'ฐานะ/เศรษฐกิจ'], ['learning', 'การเรียน'], ['travel', 'การเดินทาง']].map(([k, l]) => ({ k, l, t: 'select', o: L, w: 4 })),
      { k: 'note', l: 'รายละเอียด / การช่วยเหลือ', t: 'area', w: 12 }, { k: 'followDate', l: 'วันนัดติดตาม', t: 'date' }, { k: 'caseStatus', l: 'สถานะเคส', t: 'select', o: ['เปิดเคส', 'กำลังติดตาม', 'ปิดเคส'] }],
    validate: o => !o.studentId ? 'กรุณาเลือกนักเรียน' : '', extra: '<span class="small text-muted">ข้อมูลอ่อนไหว ควรให้เฉพาะครูประจำชั้น/ผู้เกี่ยวข้องเข้าถึง</span>',
    cols: [['วันที่', r => tdate(r.date, 1)], ['นักเรียน', r => esc(nm(S.sm[r.studentId]))], ['ห้อง', r => (S.sm[r.studentId] || {}).classRoom || ''], ['กาย', r => lb(r.health)], ['ใจ', r => lb(r.mental)], ['ครอบครัว', r => lb(r.family)], ['เศรษฐกิจ', r => lb(r.economic)], ['เรียน', r => lb(r.learning)], ['เดินทาง', r => lb(r.travel)],
      ['นัดติดตาม', r => r.followDate ? (r.followDate < today() && r.caseStatus !== 'ปิดเคส' ? `<span class="text-danger">${tdate(r.followDate, 1)} (เลยกำหนด)</span>` : tdate(r.followDate, 1)) : ''], ['เคส', r => badge(r.caseStatus, r.caseStatus === 'ปิดเคส' ? 'secondary' : 'warning')]] });
}
function pFin() {
  const net = r => (+r.amount || 0) - (+r.scholarship || 0);
  crud({ table: 'Finance', byClass: true, f: () => ({ year: S.year, term: S.term }), sort: (a, b) => (S.sm[a.studentId] ? cmpS(S.sm[a.studentId], S.sm[b.studentId] || {}) : 0),
    defaults: () => ({ year: S.year, term: S.term, amount: '0', scholarship: '0' }),
    fields: [{ k: 'studentId', l: 'นักเรียน', t: 'stu', w: 12 }, { k: 'item', l: 'รายการ (เช่น ค่าบำรุงการศึกษา)' }, { k: 'amount', l: 'จำนวนเงิน (บาท)', t: 'number' }, { k: 'scholarship', l: 'ทุนการศึกษา/ส่วนลด (บาท)', t: 'number' }],
    validate: o => !o.studentId ? 'กรุณาเลือกนักเรียน' : !o.item ? 'กรุณากรอกรายการ' : '',
    extra: '<button class="btn btn-outline-primary btn-sm" id="fbulk">เพิ่มรายการทั้งห้อง</button>',
    summary: rs => { const t = rs.reduce((a, r) => a + net(r), 0), p = rs.filter(r => r.paid === '1').reduce((a, r) => a + net(r), 0); return `<div class="mb-2">${badge('ยอดรวม ' + t.toLocaleString() + ' บาท', 'primary')} ${badge('รับแล้ว ' + p.toLocaleString(), 'success')} ${badge('ค้างชำระ ' + (t - p).toLocaleString(), 'danger')} <span class="small text-muted">ปี ${S.year} ภาคเรียน ${S.term}</span></div>`; },
    bind: load => $('#fbulk').onclick = () => { ensureCls(); modal('เพิ่มรายการเก็บเงินทั้งห้อง', `<div class="row g-2"><div class="col-md-4"><label class="form-label small mb-1">ห้อง</label>${clsSel('bc')}</div>${fld({ k: 'bi', l: 'รายการ', w: 5 }, 'ค่าบำรุงการศึกษา')}${fld({ k: 'ba', l: 'จำนวนเงิน', t: 'number', w: 3 }, '')}</div>`, { size: 'modal-md', foot: '<button class="btn btn-primary" id="ok">สร้างรายการ</button>' });
      $('#ok').onclick = async () => { const a = $('#f_ba').value, it = $('#f_bi').value.trim(); if (!a || !it) return toast('กรอกรายการและจำนวนเงิน', 'warning');
        const list = inClass($('#bc').value).map(s => ({ studentId: s.id, year: S.year, term: S.term, item: it, amount: a, scholarship: '0', paid: '' })); if (await run(() => api('saveMany', { table: 'Finance', list }), `สร้าง ${list.length} รายการ`) != null) { MD.hide(); load(); } }; },
    cols: [['นักเรียน', r => esc(nm(S.sm[r.studentId]))], ['ห้อง', r => (S.sm[r.studentId] || {}).classRoom || ''], ['รายการ', r => esc(r.item)], ['จำนวนเงิน', r => (+r.amount || 0).toLocaleString()], ['ทุน/ส่วนลด', r => (+r.scholarship || 0).toLocaleString()], ['สุทธิ', r => `<b>${net(r).toLocaleString()}</b>`],
      ['สถานะ', r => r.paid === '1' ? badge('ชำระแล้ว ' + r.receiptNo, 'success') : badge('ค้างชำระ', 'danger')]],
    acts: [{ id: 'pay', i: 'bi-cash', t: 'รับเงิน/ออกใบเสร็จ', c: 'success', show: r => r.paid !== '1', fn: async (r, load) => { if (!await ask(`รับเงิน ${net(r).toLocaleString()} บาท จาก ${esc(nm(S.sm[r.studentId]))}?`)) return; const no = await run(() => api('pay', { id: r.id }), 'ออกใบเสร็จแล้ว'); if (no) { load(); } } },
      { id: 'rc', i: 'bi-receipt', t: 'พิมพ์ใบเสร็จ', show: r => r.paid === '1', fn: async r => { const l = await api('list', { table: 'Finance', f: { year: r.year, term: r.term, studentId: r.studentId } }); printDoc(receiptHtml(l.find(x => x.id === r.id) || r), 'ใบเสร็จรับเงิน'); } }] });
}

/* ================= ข่าวสาร / แจ้งผู้ปกครอง ================= */
function pCom(tab = 'news') {
  $('#view').innerHTML = tabsHtml([['news', 'ประกาศ/ข่าวสาร'], ['msg', 'แจ้งผลถึงผู้ปกครอง']], tab) + '<div id="sub"></div>'; bindTabs(pCom);
  if (tab === 'news') return crud({ root: '#sub', table: 'News', defaults: () => ({ date: today(), target: 'ทั้งโรงเรียน', by: S.user.name }),
    fields: [{ k: 'date', l: 'วันที่', t: 'date' }, { k: 'target', l: 'ถึง', t: 'select', o: ['ทั้งโรงเรียน', ...classRooms()] }, { k: 'title', l: 'หัวข้อ', w: 12 }, { k: 'body', l: 'เนื้อหา', t: 'area', w: 12 }, { k: 'by', l: 'ผู้ประกาศ' }],
    validate: o => !o.title ? 'กรุณากรอกหัวข้อ' : '',
    cols: [['วันที่', r => tdate(r.date, 1)], ['ถึง', r => r.target], ['หัวข้อ', r => `<b>${esc(r.title)}</b><br><span class="small text-muted">${esc(r.body)}</span>`], ['โดย', r => esc(r.by)]],
    acts: [{ id: 'cp', i: 'bi-clipboard', t: 'คัดลอกเพื่อส่ง LINE', fn: r => copy(`📢 ${S.cfg.schoolName}\n${r.title}\n${r.body}\n(${tdate(r.date)})`) }] });
  ensureCls(); const mon = S.mon || today().slice(0, 7);
  $('#sub').innerHTML = `<div class="d-flex flex-wrap gap-2 mb-3 align-items-center">${clsSel('mc')}<input type="month" id="mm" class="form-control form-control-sm" style="max-width:170px" value="${mon}"><button class="btn btn-outline-primary btn-sm" id="mall">คัดลอกทั้งห้อง</button><span class="small text-muted">ระบบสร้างข้อความ คัดลอกไปวางใน LINE/ช่องทางที่โรงเรียนใช้ (ไม่ได้ส่งออกอัตโนมัติ)</span></div><div class="card"><div id="mb"></div></div>`;
  $('#mc').onchange = e => { S.cls = e.target.value; pCom('msg'); }; $('#mm').onchange = e => { S.mon = e.target.value; pCom('msg'); };
  (async () => {
    const [att, gr] = await Promise.all([run(() => api('list', { table: 'Attendance', f: { classRoom: S.cls, from: mon + '-01', to: mon + '-31' } })), run(() => api('list', { table: 'Grades', f: { year: S.year, term: S.term } }))]); if (!att || !gr) return;
    const [y, mo] = mon.split('-').map(Number), txt = {};
    inClass(S.cls).forEach(s => { const a = att.filter(x => x.studentId === s.id), c = k => a.filter(x => x.status === k).length, g = gpa(gr.filter(x => x.studentId === s.id));
      txt[s.id] = `เรียน ผู้ปกครองของ ${nm(s)} (${s.classRoom})\nสรุปเดือน${TH_M[mo - 1]} ${y + 543}: มาเรียน ${c('มา')} วัน สาย ${c('สาย')} วัน ลา ${c('ลา')} วัน ขาด ${c('ขาด')} วัน` + (g != null ? `\nผลการเรียนเฉลี่ย (GPA) ภาคเรียนที่ ${S.term}/${S.year}: ${f2(g)}` : '') + `\n${S.cfg.schoolName}`; });
    $('#mb').innerHTML = `<table class="table table-sm align-middle m-0"><tbody>${inClass(S.cls).map(s => `<tr><td class="small" style="white-space:pre-line">${esc(txt[s.id])}</td><td><button class="btn btn-sm btn-outline-primary" data-c="${s.id}"><i class="bi bi-clipboard"></i></button></td></tr>`).join('')}</tbody></table>`;
    $$('[data-c]').forEach(b => b.onclick = () => copy(txt[b.dataset.c])); $('#mall').onclick = () => copy(Object.values(txt).join('\n\n------\n\n'));
  })();
}

/* ================= ตั้งค่า / ผู้ใช้ ================= */
function pSet(tab = 'cfg') {
  $('#view').innerHTML = tabsHtml([['cfg', 'ข้อมูลโรงเรียน'], ['usr', 'ผู้ใช้งาน'], ['sec', 'ความปลอดภัย / สำรองข้อมูล']], tab) + '<div id="sub"></div>'; bindTabs(pSet);
  if (tab === 'cfg') {
    const F = [['schoolName', 'ชื่อโรงเรียน'], ['schoolCode', 'รหัสโรงเรียน 8 หลัก'], ['area', 'สังกัดเขตพื้นที่การศึกษา'], ['address', 'ที่อยู่โรงเรียน'], ['district', 'อำเภอ/เขต (ใช้ในใบรับรอง)'], ['province', 'จังหวัด (ใช้ในใบรับรอง)'], ['director', 'ผู้อำนวยการ'], ['registrar', 'นายทะเบียน'],
      ['year', 'ปีการศึกษาปัจจุบัน'], ['term', 'ภาคเรียนปัจจุบัน'], ['w1', 'คะแนนเต็มระหว่างภาค'], ['w2', 'คะแนนเต็มปลายภาค'], ['periods', 'จำนวนคาบเรียน/วัน']];
    $('#sub').innerHTML = `<div class="card p-3"><div class="row g-2">${F.map(([k, l]) => fld({ k, l }, S.cfg[k])).join('')}</div><button class="btn btn-primary mt-3" id="cs" style="max-width:160px">บันทึก</button></div>`;
    $('#cs').onclick = async () => { const c = readF(F.map(([k, l]) => ({ k, l }))); if (+c.w1 + +c.w2 !== 100) return toast('คะแนนระหว่างภาค + ปลายภาค ต้องรวมเป็น 100', 'warning');
      if (await run(() => api('cfgSave', { cfg: c }), 'บันทึกแล้ว') != null) { Object.assign(S.cfg, c); $('#schoolName').textContent = c.schoolName; } };
  }
  if (tab === 'usr') crud({ root: '#sub', table: 'Users', sort: (a, b) => a.username.localeCompare(b.username), defaults: () => ({ role: 'teacher' }),
    fields: [{ k: 'username', l: 'ชื่อผู้ใช้' }, { k: 'name', l: 'ชื่อ-สกุล' }, { k: 'role', l: 'บทบาท', t: 'select', o: [['admin', 'ผู้ดูแลระบบ'], ['registrar', 'งานทะเบียน'], ['teacher', 'ครู'], ['finance', 'การเงิน'], ['executive', 'ผู้บริหาร (ดูอย่างเดียว)']] },
      { k: 'classRoom', l: 'ห้องที่รับผิดชอบ', t: 'select', o: ['', ...classRooms()] }, { k: 'password', l: 'รหัสผ่าน (เว้นว่าง = ไม่เปลี่ยน)', t: 'password' }],
    validate: o => (!o.username || !o.name) ? 'กรุณากรอกชื่อผู้ใช้และชื่อ' : o.password && o.password.length < 8 ? 'รหัสผ่านอย่างน้อย 8 ตัวอักษร' : '',
    save: async o => { await api('userSave', { obj: o }); S.staff = await api('list', { table: 'Users' }); }, del: r => api('userDel', { id: r.id }),
    cols: [['ชื่อผู้ใช้', r => esc(r.username)], ['ชื่อ-สกุล', r => esc(r.name)], ['บทบาท', r => badge(r.role, 'primary')], ['ห้อง', r => esc(r.classRoom)]] });
  if (tab === 'sec') {
    $('#sub').innerHTML = `<div class="row g-3"><div class="col-md-5"><div class="card p-3"><h6>เปลี่ยนรหัสผ่านของฉัน</h6><input type="password" id="op" class="form-control mb-2" placeholder="รหัสผ่านเดิม"><input type="password" id="np" class="form-control mb-2" placeholder="รหัสผ่านใหม่ (อย่างน้อย 8 ตัว)"><button class="btn btn-primary" id="cp">เปลี่ยนรหัสผ่าน</button></div></div>
      <div class="col-md-7"><div class="card p-3"><h6>สำรองข้อมูลไป Google Drive</h6><p class="small text-muted">สร้างสำเนาของ Google Sheets ทั้งไฟล์ในโฟลเดอร์ "ระบบนักเรียน_สำรองข้อมูล" ควรทำก่อนสิ้นภาคเรียนและก่อนนำเข้าข้อมูลก้อนใหญ่</p><button class="btn btn-outline-primary" id="bk" style="max-width:200px">สำรองข้อมูลตอนนี้</button><div id="bl" class="mt-2 small"></div></div></div></div>`;
    $('#cp').onclick = async () => { if (await run(() => api('changePw', { oldPw: $('#op').value, newPw: $('#np').value }), 'เปลี่ยนรหัสผ่านแล้ว') != null) { $('#op').value = $('#np').value = ''; $('#notice').innerHTML = ''; } };
    $('#bk').onclick = async () => { const u = await run(() => api('backup')); if (u) $('#bl').innerHTML = `สำรองแล้ว: <a href="${u}" target="_blank">เปิดไฟล์สำรอง</a>`; };
  }
}
