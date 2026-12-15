/**
 * ระบบบริหารข้อมูลนักเรียน – โรงเรียนบ้านนาสวรรค์ (สังกัด สพฐ.)
 * Google Apps Script แบบ container-bound กับ Google Sheets
 * ฐานข้อมูล = ชีต | ไฟล์สำรอง = Drive | หน้าเว็บ = Bootstrap 5
 */

// ---------- โครงสร้างตาราง (คอลัมน์แรกของทุกชีตคือ id) ----------
const SCHEMA = {
  Config: ['id', 'value'],
  Users: ['id', 'username', 'passHash', 'name', 'role', 'classRoom'],
  Students: ['id', 'studentNo', 'citizenId', 'level', 'room', 'classRoom', 'gender', 'prefix', 'firstName', 'lastName',
    'firstNameEn', 'lastNameEn', 'birthDate', 'bloodType', 'nationality', 'ethnicity', 'religion', 'birthProvince',
    'siblingOrder', 'parentStatus', 'fatherName', 'fatherOcc', 'fatherPhone', 'fatherIncome', 'motherName', 'motherOcc',
    'motherPhone', 'motherIncome', 'guardianRel', 'guardianName', 'guardianOcc', 'guardianPhone', 'guardianIncome',
    'addrHome', 'addrCurrent', 'phone', 'weight', 'height', 'disadvantage', 'disability', 'shortage', 'travelMode',
    'travelTime', 'studentType', 'status', 'enrollDate', 'prevSchool', 'photo', 'note'],
  Admissions: ['id', 'applyDate', 'prefix', 'firstName', 'lastName', 'gender', 'birthDate', 'level', 'guardianName',
    'phone', 'address', 'prevSchool', 'status', 'note'],
  Movements: ['id', 'studentId', 'type', 'date', 'place', 'reason', 'docNo'],
  Subjects: ['id', 'code', 'name', 'level', 'group', 'credit', 'hours'],
  Timetable: ['id', 'year', 'term', 'classRoom', 'day', 'period', 'subjectId', 'teacherId'],
  Grades: ['id', 'studentId', 'subjectId', 'year', 'term', 's1', 's2', 'total', 'grade'],
  Attendance: ['id', 'studentId', 'classRoom', 'date', 'status'],
  Traits: ['id', 'studentId', 'year', 'term', 't1', 't2', 't3', 't4', 't5', 't6', 't7', 't8', 'rw', 'act'],
  Behavior: ['id', 'studentId', 'date', 'type', 'detail', 'points', 'by'],
  Care: ['id', 'studentId', 'date', 'health', 'mental', 'family', 'economic', 'learning', 'travel', 'note', 'followDate', 'caseStatus', 'by'],
  Finance: ['id', 'studentId', 'year', 'term', 'item', 'amount', 'scholarship', 'paid', 'paidDate', 'receiptNo'],
  News: ['id', 'date', 'title', 'body', 'target', 'by']
};
// สิทธิ์เขียน / ห้ามอ่าน แยกตามบทบาท: admin, registrar(งานทะเบียน), teacher, finance, executive(ผู้บริหาร)
const W = {
  Students: 'admin,registrar', Admissions: 'admin,registrar', Movements: 'admin,registrar', Subjects: 'admin,registrar',
  Timetable: 'admin,registrar', Grades: 'admin,registrar,teacher', Attendance: 'admin,teacher', Traits: 'admin,teacher',
  Behavior: 'admin,teacher', Care: 'admin,teacher', Finance: 'admin,finance', News: 'admin,registrar,teacher',
  Config: 'admin', Users: 'admin'
};
const NO_READ = { Users: 'registrar,teacher,finance,executive', Finance: 'teacher', Care: 'finance' };

// ---------- หน้าเว็บ + API สำหรับหน้าเว็บที่โฮสต์บน GitHub Pages ----------
function doGet(e) {
  if (e && e.parameter && e.parameter.ping) return json_({ ok: true, data: 'pong' });   // ใช้ทดสอบการเชื่อมต่อ
  ensureSetup_();
  return HtmlService.createTemplateFromFile('Index').evaluate()
    .setTitle('ระบบบริหารข้อมูลนักเรียน')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
// รับคำสั่งจากหน้าเว็บภายนอก (fetch POST แบบ text/plain เพื่อเลี่ยง preflight ของ CORS)
function doPost(e) {
  let out;
  try {
    const b = JSON.parse(e.postData.contents);
    ensureSetup_();
    if (b.fn === 'login') out = { ok: true, data: login(b.args[0], b.args[1]) };
    else if (b.fn === 'api') out = { ok: true, data: api(b.args[0], b.args[1], b.args[2]) };
    else throw new Error('คำขอไม่ถูกต้อง');
  } catch (err) { out = { ok: false, error: String(err && err.message || err) }; }
  return json_(out);
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function include(f) { return HtmlService.createHtmlOutputFromFile(f).getContent(); }

// ---------- ชีต ----------
function db_(t) { return SpreadsheetApp.getActive().getSheetByName(t); }
function readAll_(t) {
  const sh = db_(t), n = sh.getLastRow(), H = SCHEMA[t];
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, H.length).getValues()
    .map(r => { const o = {}; H.forEach((k, i) => o[k] = r[i] === null ? '' : String(r[i])); return o; })
    .filter(o => o.id !== '');
}
function fit_(sh, rows, cols) {
  if (sh.getMaxRows() < rows) sh.insertRowsAfter(sh.getMaxRows(), rows - sh.getMaxRows());
  if (sh.getMaxColumns() < cols) sh.insertColumnsAfter(sh.getMaxColumns(), cols - sh.getMaxColumns());
}
function put_(sh, row, arr, cols) {
  fit_(sh, row + arr.length - 1, cols);
  const r = sh.getRange(row, 1, arr.length, cols);
  r.setNumberFormat('@'); r.setValues(arr);
}
function upsert_(t, list, keys) {
  keys = keys || [];
  const H = SCHEMA[t], sh = db_(t), rows = readAll_(t), byId = {}, byKey = {};
  const kf = o => keys.map(k => o[k]).join('|');
  rows.forEach((o, i) => { byId[o.id] = i; if (keys.length) byKey[kf(o)] = i; });
  const n0 = rows.length, upd = {}, add = [];
  list.forEach(o => {
    o = norm_(t, o);
    let i = -1;
    if (o.id && byId[o.id] !== undefined) i = byId[o.id];
    else if (keys.length && byKey[kf(o)] !== undefined) i = byKey[kf(o)];
    if (i >= 0) { rows[i] = Object.assign(rows[i], o, { id: rows[i].id }); upd[i] = 1; }
    else {
      o.id = o.id || Utilities.getUuid();
      const full = {}; H.forEach(k => full[k] = o[k] === undefined ? '' : String(o[k]));
      rows.push(full); const j = rows.length - 1; byId[full.id] = j; if (keys.length) byKey[kf(full)] = j; add.push(full);
    }
  });
  const arr = o => H.map(k => String(o[k] === undefined || o[k] === null ? '' : o[k]));
  const ui = Object.keys(upd).map(Number).filter(i => i < n0);
  if (ui.length > 40) {
    sh.getRange(2, 1, Math.max(sh.getMaxRows() - 1, 1), H.length).clearContent();
    put_(sh, 2, rows.map(arr), H.length);
  } else {
    ui.forEach(i => put_(sh, i + 2, [arr(rows[i])], H.length));
    if (add.length) put_(sh, n0 + 2, rows.slice(n0).map(arr), H.length);
  }
  return rows.length;
}
function removeWhere_(t, fn) {
  const H = SCHEMA[t], sh = db_(t), rows = readAll_(t), keep = rows.filter(o => !fn(o));
  if (keep.length === rows.length) return 0;
  sh.getRange(2, 1, Math.max(sh.getMaxRows() - 1, 1), H.length).clearContent();
  if (keep.length) put_(sh, 2, keep.map(o => H.map(k => o[k])), H.length);
  return rows.length - keep.length;
}
function gradeOf_(t) {
  t = Number(t);
  return t >= 80 ? '4' : t >= 75 ? '3.5' : t >= 70 ? '3' : t >= 65 ? '2.5' : t >= 60 ? '2' : t >= 55 ? '1.5' : t >= 50 ? '1' : '0';
}
function norm_(t, o) {
  o = Object.assign({}, o);
  if (t === 'Students' && (o.level !== undefined || o.room !== undefined)) o.classRoom = (o.level || '') + (o.room ? '/' + o.room : '');
  if (t === 'Grades') {
    const ok = o.s1 !== '' && o.s2 !== '' && o.s1 != null && o.s2 != null;
    o.total = ok ? String(Math.round((Number(o.s1) + Number(o.s2)) * 100) / 100) : '';
    o.grade = ok ? gradeOf_(o.total) : '';
  }
  return o;
}

// ---------- ติดตั้งครั้งแรก ----------
function ensureSetup_() {
  const cache = CacheService.getScriptCache();
  if (cache.get('setup_ok')) return;
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const ss = SpreadsheetApp.getActive();
    Object.keys(SCHEMA).forEach(t => {
      if (ss.getSheetByName(t)) return;
      const H = SCHEMA[t], sh = ss.insertSheet(t);
      fit_(sh, 1000, H.length);
      sh.getRange(1, 1, sh.getMaxRows(), H.length).setNumberFormat('@');
      sh.getRange(1, 1, 1, H.length).setValues([H]).setFontWeight('bold').setBackground('#dbe7f5');
      sh.setFrozenRows(1);
    });
    ['Sheet1', 'ชีต1'].forEach(n => { const d = ss.getSheetByName(n); if (d && ss.getSheets().length > 1 && d.getLastRow() <= 1) ss.deleteSheet(d); });
    seed_();
    cache.put('setup_ok', '1', 3600);
  } finally { lock.releaseLock(); }
}
function seed_() {
  if (!readAll_('Config').length) {
    const c = { schoolName: 'โรงเรียนบ้านนาสวรรค์', schoolCode: '43030022', address: 'ตำบลนาสวรรค์ อำเภอเมืองบึงกาฬ จังหวัดบึงกาฬ',
      area: 'สำนักงานเขตพื้นที่การศึกษาประถมศึกษาบึงกาฬ', director: '', registrar: '', year: '2569', term: '2', w1: '70', w2: '30', periods: '8' };
    upsert_('Config', Object.keys(c).map(k => ({ id: k, value: c[k] })));
  }
  if (!readAll_('Users').length) {
    const id = Utilities.getUuid();
    upsert_('Users', [{ id: id, username: 'admin', passHash: hash_('admin1234', id), name: 'ผู้ดูแลระบบ', role: 'admin', classRoom: '' }]);
  }
  if (!readAll_('Subjects').length) {
    // [กลุ่ม, ชื่อวิชา, ชม./ปี ป.1-3, ชม./ปี ป.4-6, ท้ายรหัส] — ค่าเริ่มต้นโดยประมาณ ปรับได้ในเมนู "วิชาการ"
    const base = [['ท', 'ภาษาไทย', 200, 160, '101'], ['ค', 'คณิตศาสตร์', 200, 160, '101'], ['ว', 'วิทยาศาสตร์และเทคโนโลยี', 80, 80, '101'],
      ['ส', 'สังคมศึกษา ศาสนา และวัฒนธรรม', 80, 80, '101'], ['ส', 'ประวัติศาสตร์', 40, 40, '102'], ['พ', 'สุขศึกษาและพลศึกษา', 80, 80, '101'],
      ['ศ', 'ศิลปะ', 80, 80, '101'], ['ง', 'การงานอาชีพ', 40, 80, '101'], ['อ', 'ภาษาอังกฤษ', 80, 80, '101']];
    const list = [];
    for (let n = 1; n <= 6; n++) base.forEach(b => {
      const h = n <= 3 ? b[2] : b[3];
      list.push({ code: b[0] + '1' + n + b[4], name: b[1], level: 'ป.' + n, group: b[0], credit: String(h / 40), hours: String(h) });
    });
    upsert_('Subjects', list);
  }
}

// ---------- ผู้ใช้ / เซสชัน ----------
function hash_(pw, salt) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + pw));
}
function pub_(u) { return { id: u.id, username: u.username, name: u.name, role: u.role, classRoom: u.classRoom }; }
function login(username, pw) {
  const c = CacheService.getScriptCache(), k = 'f_' + username;
  if (Number(c.get(k)) >= 5) throw new Error('กรอกผิดหลายครั้ง กรุณารอ 10 นาทีแล้วลองใหม่');
  const u = readAll_('Users').find(x => x.username === String(username).trim());
  if (!u || u.passHash !== hash_(pw, u.id)) {
    c.put(k, String((Number(c.get(k)) || 0) + 1), 600);
    throw new Error('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
  }
  const tok = Utilities.getUuid(); c.put('t_' + tok, u.id, 21600); c.remove(k);
  return { token: tok, mustChange: u.passHash === hash_('admin1234', u.id) };
}
function session_(tok) {
  const c = CacheService.getScriptCache(), id = c.get('t_' + tok);
  const u = id && readAll_('Users').find(x => x.id === id);
  if (!u) throw new Error('SESSION');
  c.put('t_' + tok, id, 21600);
  return u;
}
function chk_(u, t, mode) {
  if (!SCHEMA[t]) throw new Error('ไม่พบตาราง');
  const list = mode === 'w' ? W[t] : NO_READ[t];
  const has = (list || '').split(',').indexOf(u.role) >= 0;
  if (mode === 'w' ? !has : has) throw new Error('ไม่มีสิทธิ์ในการดำเนินการนี้');
}
function cfg_() { const o = {}; readAll_('Config').forEach(r => o[r.id] = r.value); return o; }
function folder_() {
  const P = PropertiesService.getScriptProperties(); const id = P.getProperty('FOLDER');
  try { if (id) return DriveApp.getFolderById(id); } catch (e) { }
  const f = DriveApp.createFolder('ระบบนักเรียน_สำรองข้อมูล'); P.setProperty('FOLDER', f.getId()); return f;
}

// ---------- API เดียวสำหรับหน้าเว็บ ----------
function api(token, action, p) {
  const u = session_(token), fn = ACTIONS[action];
  if (!fn) throw new Error('ไม่รู้จักคำสั่ง ' + action);
  return fn(u, p || {});
}
const ACTIONS = {
  boot: u => ({
    user: pub_(u), cfg: cfg_(), subjects: readAll_('Subjects'),
    students: readAll_('Students'), staff: readAll_('Users').map(pub_)
  }),
  list: (u, p) => {
    chk_(u, p.table, 'r');
    let rows = readAll_(p.table); const f = p.f || {};
    Object.keys(f).forEach(k => {
      if (k === 'from') rows = rows.filter(r => r.date >= f.from);
      else if (k === 'to') rows = rows.filter(r => r.date <= f.to);
      else rows = rows.filter(r => String(r[k]) === String(f[k]));
    });
    return p.table === 'Users' ? rows.map(pub_) : rows;
  },
  save: (u, p) => { chk_(u, p.table, 'w'); upsert_(p.table, [p.obj], p.keys); return true; },
  saveMany: (u, p) => {
    chk_(u, p.table, 'w');
    const lock = LockService.getScriptLock(); lock.waitLock(30000);
    try { upsert_(p.table, p.list, p.keys); } finally { lock.releaseLock(); }
    return p.list.length;
  },
  del: (u, p) => {
    chk_(u, p.table, 'w');
    const lock = LockService.getScriptLock(); lock.waitLock(30000);
    try {
      if (p.table === 'Students') ['Grades', 'Attendance', 'Traits', 'Behavior', 'Care', 'Finance', 'Movements'].forEach(t => removeWhere_(t, o => o.studentId === p.id));
      removeWhere_(p.table, o => o.id === p.id);
    } finally { lock.releaseLock(); }
    return true;
  },
  importStudents: (u, p) => {
    chk_(u, 'Students', 'w');
    const lock = LockService.getScriptLock(); lock.waitLock(30000);
    try {
      const ex = {}; readAll_('Students').forEach(s => ex[s.studentNo] = s.id);
      let add = 0, upd = 0, skip = 0; const list = [];
      p.rows.forEach(o => {
        if (!o.studentNo || !o.firstName) { skip++; return; }
        if (!p.keepId) delete o.citizenId;               // ไม่เก็บเลขบัตรประชาชน เว้นแต่เลือกเอง
        if (ex[o.studentNo]) {
          if (!p.update) { skip++; return; }
          Object.keys(o).forEach(k => { if (o[k] === '') delete o[k]; });
          o.id = ex[o.studentNo]; upd++;
        } else { o.status = o.status || 'กำลังศึกษา'; add++; }
        list.push(o);
      });
      if (list.length) upsert_('Students', list, ['studentNo']);
      return { added: add, updated: upd, skipped: skip };
    } finally { lock.releaseLock(); }
  },
  saveMovement: (u, p) => {
    chk_(u, 'Movements', 'w');
    const o = p.obj, map = { 'ย้ายเข้า': 'กำลังศึกษา', 'กลับเข้าเรียน': 'กำลังศึกษา', 'ย้ายออก': 'ย้ายออก', 'ลาออก': 'ลาออก', 'จบการศึกษา': 'จบการศึกษา', 'พักการเรียน': 'พักการเรียน' };
    upsert_('Movements', [o]);
    const s = { id: o.studentId, status: map[o.type] || 'กำลังศึกษา' };
    if (o.type === 'ย้ายเข้า') { s.enrollDate = o.date; s.prevSchool = o.place; }
    upsert_('Students', [s]);
    return true;
  },
  enrollClass: (u, p) => {
    chk_(u, 'Grades', 'w');
    const level = p.classRoom.split('/')[0];
    const stu = readAll_('Students').filter(s => s.classRoom === p.classRoom && s.status === 'กำลังศึกษา');
    const sub = readAll_('Subjects').filter(s => s.level === level);
    const have = {}; readAll_('Grades').filter(g => g.year === p.year && g.term === p.term).forEach(g => have[g.studentId + '|' + g.subjectId] = 1);
    const list = [];
    stu.forEach(s => sub.forEach(b => { if (!have[s.id + '|' + b.id]) list.push({ studentId: s.id, subjectId: b.id, year: p.year, term: p.term, s1: '', s2: '' }); }));
    if (list.length) upsert_('Grades', list);
    return { students: stu.length, subjects: sub.length, created: list.length };
  },
  pay: (u, p) => {
    chk_(u, 'Finance', 'w');
    const lock = LockService.getScriptLock(); lock.waitLock(30000);
    try {
      const f = readAll_('Finance').find(x => x.id === p.id);
      if (!f) throw new Error('ไม่พบรายการ');
      if (f.paid === '1') return f.receiptNo;
      const yr = String(Number(new Date().getFullYear()) + 543), key = 'receiptSeq' + yr;
      const c = readAll_('Config').find(x => x.id === key);
      const n = (c ? Number(c.value) : 0) + 1;
      upsert_('Config', [{ id: key, value: String(n) }]);
      const no = yr + '-' + String(n).padStart(5, '0');
      upsert_('Finance', [{ id: f.id, paid: '1', paidDate: Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd'), receiptNo: no }]);
      return no;
    } finally { lock.releaseLock(); }
  },
  cfgSave: (u, p) => { chk_(u, 'Config', 'w'); upsert_('Config', Object.keys(p.cfg).map(k => ({ id: k, value: p.cfg[k] }))); return true; },
  userSave: (u, p) => {
    chk_(u, 'Users', 'w');
    const o = Object.assign({}, p.obj), all = readAll_('Users');
    if (all.some(x => x.username === o.username && x.id !== o.id)) throw new Error('ชื่อผู้ใช้นี้มีอยู่แล้ว');
    o.id = o.id || Utilities.getUuid();
    const isNew = !all.some(x => x.id === o.id);
    if (o.password) o.passHash = hash_(o.password, o.id); else if (isNew) throw new Error('กรุณาตั้งรหัสผ่าน');
    delete o.password; upsert_('Users', [o]); return true;
  },
  userDel: (u, p) => {
    chk_(u, 'Users', 'w');
    if (p.id === u.id) throw new Error('ลบบัญชีตัวเองไม่ได้');
    removeWhere_('Users', o => o.id === p.id); return true;
  },
  changePw: (u, p) => {
    if (u.passHash !== hash_(p.oldPw, u.id)) throw new Error('รหัสผ่านเดิมไม่ถูกต้อง');
    if (String(p.newPw).length < 8) throw new Error('รหัสผ่านใหม่ต้องยาวอย่างน้อย 8 ตัวอักษร');
    upsert_('Users', [{ id: u.id, passHash: hash_(p.newPw, u.id) }]); return true;
  },
  backup: u => {
    if (u.role !== 'admin') throw new Error('เฉพาะผู้ดูแลระบบ');
    const name = 'สำรองข้อมูล_' + Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyyMMdd_HHmm');
    return DriveApp.getFileById(SpreadsheetApp.getActive().getId()).makeCopy(name, folder_()).getUrl();
  }
};
