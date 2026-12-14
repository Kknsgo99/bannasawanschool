'use strict';
/* ================= เอกสาร / รายงาน / ปพ. ================= */
const Lq = (t, f) => api('list', { table: t, f: f || {} });
const H = (t, s) => `<h2>${esc(S.cfg.schoolName)}</h2><h3>${t}</h3><div class="sub">${s || ''}</div>`;
const tchOf = c => (S.staff.find(u => u.classRoom === c && u.role === 'teacher') || {}).name || '';
const SIGN = (c, label = 'ครูประจำชั้น') => `<div class="sig"><div>ลงชื่อ ..............................<br>(${esc(c ? tchOf(c) || '..............................' : '..............................')})<br>${label}</div><div>ลงชื่อ ..............................<br>(${esc(S.cfg.director || '..............................')})<br>ผู้อำนวยการโรงเรียน</div></div>`;
const FOOT = '<div style="font-size:11px;margin-top:10px;color:#555">หมายเหตุ: เอกสารนี้ระบบจัดทำเพื่อใช้ประกอบการทำงาน ฉบับที่ใช้เป็นหลักฐานทางการต้องคัดลงแบบพิมพ์ที่ สพฐ. กำหนดและตรวจสอบกับระเบียบการวัดและประเมินผลฉบับล่าสุด</div>';
const pages = a => a.map(h => `<div class="pg">${h}</div>`).join('');
const trOverall = t => { if (!t) return ''; const v = [1, 2, 3, 4, 5, 6, 7, 8].map(k => t['t' + k]).filter(x => x !== '' && x != null).map(Number); if (!v.length) return ''; const a = v.reduce((x, y) => x + y, 0) / v.length; return TLV[a >= 2.5 ? 3 : a >= 1.5 ? 2 : a >= 1 ? 1 : 0]; };
const gTable = rows => `<table class="pt"><thead><tr><th style="width:80px">รหัสวิชา</th><th>รายวิชา</th><th style="width:60px">หน่วยกิต</th><th style="width:60px">คะแนน</th><th style="width:50px">เกรด</th></tr></thead><tbody>${
  rows.slice().sort((a, b) => String(sub(a.subjectId).code).localeCompare(String(sub(b.subjectId).code))).map(r => `<tr><td class="c">${esc(sub(r.subjectId).code)}</td><td>${esc(sub(r.subjectId).name)}</td><td class="c">${sub(r.subjectId).credit || ''}</td><td class="c">${esc(r.total)}</td><td class="c">${esc(r.grade)}</td></tr>`).join('')}
  <tr><th colspan="2" class="r">รวมหน่วยกิต / ผลการเรียนเฉลี่ย</th><th>${rows.reduce((a, r) => a + (+sub(r.subjectId).credit || 0), 0)}</th><th></th><th>${f2(gpa(rows))}</th></tr></tbody></table>`;
const byTerm = rows => Object.entries(rows.reduce((g, r) => ((g[r.year + '/' + r.term] = g[r.year + '/' + r.term] || []).push(r), g), {})).sort();
const info = s => `<table class="pt"><tbody>
  <tr><td style="width:18%">ชื่อ-สกุล</td><td colspan="3"><b>${esc(nm(s))}</b></td></tr>
  <tr><td>เลขประจำตัวนักเรียน</td><td>${esc(s.studentNo)}</td><td style="width:18%">เลขประจำตัวประชาชน</td><td>${esc(s.citizenId) || '&nbsp;'}</td></tr>
  <tr><td>เกิดวันที่</td><td>${tdate(s.birthDate)}</td><td>เพศ</td><td>${esc(s.gender)}</td></tr>
  <tr><td>สัญชาติ / ศาสนา</td><td>${esc(s.nationality)} / ${esc(s.religion)}</td><td>ชั้น</td><td>${esc(s.classRoom)}</td></tr>
  <tr><td>บิดา</td><td>${esc(s.fatherName)}</td><td>มารดา</td><td>${esc(s.motherName)}</td></tr>
  <tr><td>วันเข้าเรียน</td><td>${tdate(s.enrollDate)}</td><td>โรงเรียนเดิม</td><td>${esc(s.prevSchool)}</td></tr></tbody></table>`;

function printDoc(html, title, land) {
  modal(title, `<div style="background:#e9ecf1;padding:10px;overflow:auto"><div class="paper ${land ? 'land' : ''}">${html}</div></div>`,
    { size: 'modal-xl', foot: '<button class="btn btn-light" data-bs-dismiss="modal">ปิด</button><button class="btn btn-primary" id="pr"><i class="bi bi-printer"></i> พิมพ์ / บันทึกเป็น PDF</button>' });
  $('#pr').onclick = () => {
    $('#printArea').innerHTML = `<div class="paper">${html}</div>`;
    let st = $('#pgs'); if (!st) { st = document.createElement('style'); st.id = 'pgs'; document.head.appendChild(st); }
    st.textContent = `@page{size:A4 ${land ? 'landscape' : 'portrait'};margin:10mm}.pg:last-child{page-break-after:auto}`;
    window.print();
  };
}
function receiptHtml(f) {
  const s = S.sm[f.studentId] || {}, net = (+f.amount || 0) - (+f.scholarship || 0);
  return `<div style="padding:10px;border:1px solid #000">${H('ใบเสร็จรับเงิน', 'เลขที่ ' + esc(f.receiptNo))}<p>วันที่ ${tdate(f.paidDate)}</p><p>ได้รับเงินจาก <b>${esc(nm(s))}</b> ชั้น ${esc(s.classRoom)} เลขประจำตัว ${esc(s.studentNo)}</p>
    <table class="pt"><thead><tr><th>รายการ</th><th style="width:100px">จำนวนเงิน</th></tr></thead><tbody><tr><td>${esc(f.item)} (ปี ${f.year} ภาคเรียนที่ ${f.term})</td><td class="r">${(+f.amount || 0).toLocaleString()}</td></tr>
    ${+f.scholarship ? `<tr><td>หัก ทุนการศึกษา/ส่วนลด</td><td class="r">-${(+f.scholarship).toLocaleString()}</td></tr>` : ''}<tr><th class="r">รวมสุทธิ</th><th class="r">${net.toLocaleString()}</th></tr></tbody></table>
    <div class="sig"><div>ลงชื่อ ..............................<br>ผู้รับเงิน</div><div>ลงชื่อ ..............................<br>(${esc(S.cfg.director || '')})<br>ผู้อำนวยการ</div></div></div>`;
}

/* ---------- ตัวสร้างเอกสารแต่ละฉบับ ---------- */
const dRoster = c => { const l = inClass(c), cols = 16;
  return H('ใบรายชื่อนักเรียน ชั้น ' + c, `ปีการศึกษา ${S.year} ภาคเรียนที่ ${S.term} • ครูประจำชั้น ${esc(tchOf(c))}`) +
    `<table class="pt"><thead><tr><th style="width:28px">ที่</th><th style="width:60px">รหัส</th><th>ชื่อ-สกุล</th>${'<th style="width:22px"></th>'.repeat(cols)}</tr></thead><tbody>${l.map((s, i) => `<tr><td class="c">${i + 1}</td><td class="c">${esc(s.studentNo)}</td><td>${esc(nm(s))}</td>${'<td></td>'.repeat(cols)}</tr>`).join('')}</tbody></table>
    <div>รวม ชาย ${l.filter(s => s.gender === 'ชาย').length} คน หญิง ${l.filter(s => s.gender === 'หญิง').length} คน รวมทั้งสิ้น ${l.length} คน</div>` + SIGN(c); };
const dCert = s => `<div style="padding-top:16px">${H('ใบรับรองการเป็นนักเรียน', '')}<p class="r">วันที่ ${tdate(today())}</p>
  <p style="text-indent:40px;line-height:2.1">ใบรับรองฉบับนี้ให้ไว้เพื่อรับรองว่า <b>${esc(nm(s))}</b> เลขประจำตัวนักเรียน ${esc(s.studentNo)} เกิดวันที่ ${tdate(s.birthDate)}
  ${s.status === 'กำลังศึกษา' ? `เป็นนักเรียนของ${esc(S.cfg.schoolName)} สังกัด${esc(S.cfg.area)} ปัจจุบันกำลังศึกษาอยู่ในชั้น ${esc(s.classRoom)} ปีการศึกษา ${S.year}` : `เคยเป็นนักเรียนของ${esc(S.cfg.schoolName)} สถานะปัจจุบัน: ${esc(s.status)}`}</p>
  <p style="text-indent:40px">ให้ไว้ ณ วันที่ ${tdate(today())}</p><div class="sig"><div></div><div>ลงชื่อ ..............................<br>(${esc(S.cfg.director || '..............................')})<br>ผู้อำนวยการโรงเรียน</div></div></div>`;
const dPP1 = (s, G, T) => { const g = G.filter(x => x.studentId === s.id), tr = T.filter(x => x.studentId === s.id);
  return H('ระเบียนแสดงผลการเรียน (ปพ.1)', `ที่ตั้ง ${esc(S.cfg.address)} • รหัสโรงเรียน ${esc(S.cfg.schoolCode)}`) + info(s) +
    (byTerm(g).map(([k, r]) => { const t = tr.find(x => x.year + '/' + x.term === k); return `<b>ปีการศึกษา ${k.split('/')[0]} ภาคเรียนที่ ${k.split('/')[1]}</b> <span class="small">คุณลักษณะอันพึงประสงค์: ${trOverall(t) || '-'} • อ่าน คิดวิเคราะห์ เขียน: ${t && t.rw !== '' ? TLV[+t.rw] : '-'} • กิจกรรมพัฒนาผู้เรียน: ${(t && t.act) || '-'}</span>${gTable(r)}`; }).join('') || '<p>ยังไม่มีผลการเรียน</p>') +
    `<p><b>ผลการเรียนเฉลี่ยสะสม (GPAX) = ${f2(gpa(g))}</b></p>` + SIGN('', 'นายทะเบียน') + FOOT; };
const dPP2 = s => `<div style="border:6px double #1e3a5f;padding:30px;margin-top:10px;text-align:center;line-height:2.1">${H('ประกาศนียบัตร (ปพ.2)', '')}<p>ประกาศนียบัตรนี้ให้ไว้เพื่อแสดงว่า</p><p style="font-size:22px"><b>${esc(nm(s))}</b></p>
  <p>เลขประจำตัวนักเรียน ${esc(s.studentNo)} เกิดวันที่ ${tdate(s.birthDate)}<br>ได้ศึกษาจนสำเร็จหลักสูตรการศึกษาชั้น ${esc(s.level)}<br>ของ${esc(S.cfg.schoolName)} ${esc(S.cfg.area)}</p><p>ให้ไว้ ณ วันที่ ........................................</p>
  <div class="sig"><div></div><div>ลงชื่อ ..............................<br>(${esc(S.cfg.director || '..............................')})<br>ผู้อำนวยการโรงเรียน</div></div></div>` + FOOT;
const dPP3 = (c, G, T) => { const l = inClass(c);
  return H('แบบรายงานผู้สำเร็จการศึกษา (ปพ.3) ชั้น ' + c, `ปีการศึกษา ${S.year} • ${esc(S.cfg.area)}`) + `<table class="pt"><thead><tr><th>ที่</th><th>รหัส</th><th>ชื่อ-สกุล</th><th>เกิดวันที่</th><th>GPAX</th><th>คุณลักษณะ</th><th>อ่าน/คิด/เขียน</th><th>ผลการพิจารณา*</th></tr></thead><tbody>${l.map((s, i) => {
    const g = G.filter(x => x.studentId === s.id && x.grade !== ''), t = T.filter(x => x.studentId === s.id).sort((a, b) => (a.year + a.term).localeCompare(b.year + b.term)), lt = t[t.length - 1];
    const ok = g.length && g.every(x => +x.grade >= 1) && t.every(x => ![1, 2, 3, 4, 5, 6, 7, 8].some(k => x['t' + k] === '0') && x.rw !== '0');
    return `<tr><td class="c">${i + 1}</td><td class="c">${esc(s.studentNo)}</td><td>${esc(nm(s))}</td><td class="c">${tdate(s.birthDate, 1)}</td><td class="c">${f2(gpa(g))}</td><td class="c">${trOverall(lt) || '-'}</td><td class="c">${lt && lt.rw !== '' ? TLV[+lt.rw] : '-'}</td><td class="c">${g.length ? (ok ? 'ผ่าน' : 'ตรวจสอบ') : 'ไม่มีข้อมูล'}</td></tr>`; }).join('')}</tbody></table>
    <div class="small">* คำนวณเบื้องต้น: ทุกรายวิชาได้เกรด ≥ 1 และคุณลักษณะ/อ่านคิดเขียนไม่มีระดับ "ไม่ผ่าน" — ผลทางการต้องผ่านการพิจารณาของคณะกรรมการตามเกณฑ์สถานศึกษา</div>` + SIGN(c) + FOOT; };
const dPP4 = (c, mon, att) => { const [y, m] = mon.split('-').map(Number), n = new Date(y, m, 0).getDate(), l = inClass(c), sym = { 'มา': '/', 'ขาด': 'ข', 'ลา': 'ล', 'สาย': 'ส' };
  const days = Array.from({ length: n }, (_, i) => i + 1);
  return H('แบบบันทึกเวลาเรียน (ปพ.4) ชั้น ' + c, `เดือน${TH_M[m - 1]} พ.ศ. ${y + 543} • ครูประจำชั้น ${esc(tchOf(c))}`) + `<table class="pt"><thead><tr><th>ที่</th><th style="min-width:130px">ชื่อ-สกุล</th>${days.map(d => `<th style="width:18px;padding:0">${d}</th>`).join('')}<th>มา</th><th>ขาด</th><th>ลา</th><th>สาย</th></tr></thead><tbody>${l.map((s, i) => {
    const a = att.filter(x => x.studentId === s.id), mp = Object.fromEntries(a.map(x => [+x.date.slice(8, 10), x.status])), c1 = k => a.filter(x => x.status === k).length;
    return `<tr><td class="c">${i + 1}</td><td>${esc(nm(s))}</td>${days.map(d => `<td class="c" style="padding:0">${sym[mp[d]] || ''}</td>`).join('')}<td class="c">${c1('มา')}</td><td class="c">${c1('ขาด')}</td><td class="c">${c1('ลา')}</td><td class="c">${c1('สาย')}</td></tr>`; }).join('')}</tbody></table>
    <div class="small">สัญลักษณ์: / มาเรียน • ข ขาด • ล ลา • ส สาย</div>` + SIGN(c); };
const dPP5 = (c, sj, gr) => { const l = inClass(c), m = Object.fromEntries(gr.map(g => [g.studentId, g])), d = {};
  l.forEach(s => { const g = (m[s.id] || {}).grade; if (g !== undefined && g !== '') d[g] = (d[g] || 0) + 1; });
  return H('แบบบันทึกผลการเรียนประจำรายวิชา (ปพ.5)', `วิชา ${esc(sub(sj).code)} ${esc(sub(sj).name)} • ชั้น ${c} • ปีการศึกษา ${S.year} ภาคเรียนที่ ${S.term} • หน่วยกิต ${sub(sj).credit || ''}`) +
    `<table class="pt"><thead><tr><th>ที่</th><th>รหัส</th><th>ชื่อ-สกุล</th><th>ระหว่างภาค (${S.cfg.w1})</th><th>ปลายภาค (${S.cfg.w2})</th><th>รวม (100)</th><th>เกรด</th></tr></thead><tbody>${l.map((s, i) => { const g = m[s.id] || {};
      return `<tr><td class="c">${i + 1}</td><td class="c">${esc(s.studentNo)}</td><td>${esc(nm(s))}</td><td class="c">${esc(g.s1)}</td><td class="c">${esc(g.s2)}</td><td class="c">${esc(g.total)}</td><td class="c">${esc(g.grade)}</td></tr>`; }).join('')}</tbody></table>
    <div>สรุปจำนวนผู้ได้เกรด: ${['4', '3.5', '3', '2.5', '2', '1.5', '1', '0'].map(k => `${k} = ${d[k] || 0} คน`).join(' • ')}</div>` + SIGN(c, 'ครูผู้สอน'); };
const dPP6 = (s, G, T, at, bh) => { const gt = G.filter(x => x.studentId === s.id && x.year === S.year && x.term === S.term), t = T.find(x => x.studentId === s.id && x.year === S.year && x.term === S.term), c1 = k => at.filter(a => a.status === k).length;
  return H('แบบรายงานประจำตัวนักเรียน (ปพ.6)', `ปีการศึกษา ${S.year} ภาคเรียนที่ ${S.term}`) + info(s) + '<b>ผลการเรียน</b>' + gTable(gt) +
    `<p><b>GPAX สะสม = ${f2(gpa(G.filter(x => x.studentId === s.id)))}</b></p><b>เวลาเรียน</b> มา ${c1('มา')} • สาย ${c1('สาย')} • ลา ${c1('ลา')} • ขาด ${c1('ขาด')} วัน<br>
    <b>คะแนนจิตพิสัย</b> ${100 + bh.reduce((a, b) => a + (+b.points || 0), 0)} คะแนน
    <table class="pt mt-2"><thead><tr><th>คุณลักษณะอันพึงประสงค์</th><th style="width:100px">ผลประเมิน</th></tr></thead><tbody>${TL.map((x, i) => `<tr><td>${i + 1}. ${x}</td><td class="c">${t && t['t' + (i + 1)] !== '' && t ? TLV[+t['t' + (i + 1)]] : ''}</td></tr>`).join('')}<tr><td>อ่าน คิดวิเคราะห์ และเขียน</td><td class="c">${t && t.rw !== '' ? TLV[+t.rw] : ''}</td></tr><tr><td>กิจกรรมพัฒนาผู้เรียน</td><td class="c">${(t && t.act) || ''}</td></tr></tbody></table>
    <div style="margin-top:10px">ความเห็นผู้ปกครอง ......................................................................................................<br>ลงชื่อผู้ปกครอง ..............................</div>` + SIGN(s.classRoom); };
const dPP7 = (s, G) => { const g = G.filter(x => x.studentId === s.id);
  return H('ใบรับรองผลการศึกษา (ปพ.7)', '') + `<p class="r">วันที่ ${tdate(today())}</p><p style="text-indent:40px;line-height:2">ขอรับรองว่า <b>${esc(nm(s))}</b> เลขประจำตัวนักเรียน ${esc(s.studentNo)} เกิดวันที่ ${tdate(s.birthDate)} กำลังศึกษา/ศึกษาอยู่ที่${esc(S.cfg.schoolName)} ชั้น ${esc(s.classRoom)} มีผลการเรียนดังนี้</p>` +
    (byTerm(g).map(([k, r]) => `<b>ปีการศึกษา ${k.split('/')[0]} ภาคเรียนที่ ${k.split('/')[1]}</b>${gTable(r)}`).join('') || '<p>ยังไม่มีผลการเรียน</p>') + `<p><b>ผลการเรียนเฉลี่ยสะสม ${f2(gpa(g))}</b></p>` + SIGN('', 'นายทะเบียน') + FOOT; };
const dGradeRep = (c, gr) => { const lv = c.split('/')[0], subs = S.subjects.filter(x => x.level === lv).sort((a, b) => a.code.localeCompare(b.code)), l = inClass(c);
  return H('รายงานผลการเรียน ชั้น ' + c, `ปีการศึกษา ${S.year} ภาคเรียนที่ ${S.term}`) + `<table class="pt"><thead><tr><th>ที่</th><th style="min-width:130px">ชื่อ-สกุล</th>${subs.map(x => `<th style="font-size:11px">${esc(x.name)}</th>`).join('')}<th>GPA</th></tr></thead><tbody>${l.map((s, i) => { const g = gr.filter(x => x.studentId === s.id);
    return `<tr><td class="c">${i + 1}</td><td>${esc(nm(s))}</td>${subs.map(x => { const r = g.find(y => y.subjectId === x.id); return `<td class="c">${r && r.total !== '' ? r.total + ' (' + r.grade + ')' : ''}</td>`; }).join('')}<td class="c">${f2(gpa(g))}</td></tr>`; }).join('')}</tbody></table>` + SIGN(c); };
async function dExec() {
  const mon = today().slice(0, 8) + '01';
  const [att, gr, care, fin] = await Promise.all([Lq('Attendance', { from: mon, to: today() }), Lq('Grades', { year: S.year, term: S.term }), Lq('Care').catch(() => []), Lq('Finance', { year: S.year, term: S.term }).catch(() => [])]);
  const act = active(), net = r => (+r.amount || 0) - (+r.scholarship || 0);
  return H('รายงานสรุปสถิติสำหรับผู้บริหาร', `ปีการศึกษา ${S.year} ภาคเรียนที่ ${S.term} • ข้อมูล ณ ${tdate(today())}`) +
    `<table class="pt"><thead><tr><th>ห้อง</th><th>ชาย</th><th>หญิง</th><th>รวม</th><th>ด้อยโอกาส</th><th>พิการ/บกพร่อง</th><th>เข้าเรียนเดือนนี้ (%)</th><th>GPA เฉลี่ย</th></tr></thead><tbody>${classRooms().map(c => { const l = inClass(c), ids = new Set(l.map(s => s.id)), a = att.filter(x => ids.has(x.studentId)), g = gr.filter(x => ids.has(x.studentId));
      return `<tr><td class="c">${c}</td><td class="c">${l.filter(s => s.gender === 'ชาย').length}</td><td class="c">${l.filter(s => s.gender === 'หญิง').length}</td><td class="c">${l.length}</td><td class="c">${l.filter(s => s.disadvantage).length}</td><td class="c">${l.filter(s => s.disability).length}</td><td class="c">${a.length ? Math.round(a.filter(x => x.status === 'มา' || x.status === 'สาย').length / a.length * 100) : '-'}</td><td class="c">${f2(gpa(g))}</td></tr>`; }).join('')}
    <tr><th>รวม</th><th>${act.filter(s => s.gender === 'ชาย').length}</th><th>${act.filter(s => s.gender === 'หญิง').length}</th><th>${act.length}</th><th>${act.filter(s => s.disadvantage).length}</th><th>${act.filter(s => s.disability).length}</th><th>${att.length ? Math.round(att.filter(x => x.status === 'มา' || x.status === 'สาย').length / att.length * 100) : '-'}</th><th>${f2(gpa(gr))}</th></tr></tbody></table>
    <p>เคสดูแลช่วยเหลือที่ยังเปิดอยู่ ${care.filter(c => c.caseStatus !== 'ปิดเคส').length} เคส • ยอดเก็บเงินภาคเรียนนี้ ${fin.reduce((a, r) => a + net(r), 0).toLocaleString()} บาท รับแล้ว ${fin.filter(r => r.paid === '1').reduce((a, r) => a + net(r), 0).toLocaleString()} บาท • ย้ายออก/ลาออกสะสม ${S.students.filter(s => s.status === 'ย้ายออก' || s.status === 'ลาออก').length} คน</p>` + SIGN('', 'ผู้จัดทำรายงาน') ;
}

/* ---------- หน้าเลือกเอกสาร ---------- */
const DOCS = [
  ['roster', 'ใบรายชื่อนักเรียนประจำชั้น', 'เลือกห้อง'], ['cert', 'ใบรับรองการเป็นนักเรียน', 'เลือกนักเรียน'],
  ['pp1', 'ปพ.1 ระเบียนแสดงผลการเรียน', 'นักเรียน / ทั้งห้อง'], ['pp2', 'ปพ.2 ประกาศนียบัตร', 'นักเรียน / ทั้งห้อง'], ['pp3', 'ปพ.3 แบบรายงานผู้สำเร็จการศึกษา', 'เลือกห้อง'],
  ['pp4', 'ปพ.4 แบบบันทึกเวลาเรียน', 'ห้อง + เดือน'], ['pp5', 'ปพ.5 บันทึกผลการเรียนประจำรายวิชา', 'ห้อง + วิชา'], ['pp6', 'ปพ.6 แบบรายงานประจำตัวนักเรียน', 'นักเรียน / ทั้งห้อง'],
  ['pp7', 'ปพ.7 ใบรับรองผลการศึกษา', 'นักเรียน / ทั้งห้อง'], ['grade', 'รายงานผลการเรียนรายห้อง', 'เลือกห้อง (ภาคเรียนที่เลือก)'], ['exec', 'รายงานสรุปสถิติสำหรับผู้บริหาร', 'ทั้งโรงเรียน']];
function pDoc() {
  ensureCls();
  $('#view').innerHTML = `<div class="card p-3 mb-3"><div class="row g-2 align-items-end">
    <div class="col-auto"><label class="small">ห้อง</label>${clsSel('dc')}</div><div class="col-auto"><label class="small">นักเรียน</label><select id="ds" class="form-select form-select-sm" style="min-width:220px"></select></div>
    <div class="col-auto"><label class="small">เดือน (ปพ.4)</label><input type="month" id="dm" class="form-control form-control-sm" value="${today().slice(0, 7)}"></div>
    <div class="col-auto"><label class="small">วิชา (ปพ.5)</label><select id="dj" class="form-select form-select-sm" style="min-width:200px"></select></div>
    <div class="col-auto form-check ms-2"><input class="form-check-input" type="checkbox" id="dall"><label class="form-check-label small" for="dall">พิมพ์ทั้งห้อง (ปพ.1/2/6/7)</label></div></div>
    <div class="small text-muted mt-2">ปีการศึกษา ${S.year} ภาคเรียนที่ ${S.term} (เปลี่ยนที่มุมขวาบน) • ชื่อและรายละเอียดแบบ ปพ. อ้างอิงตามระเบียบ สพฐ. แต่การจัดหน้าเป็นแบบภายใน ใช้ตรวจทานก่อนคัดลงแบบพิมพ์ทางการ</div></div>
    <div class="row g-2">${DOCS.map(d => `<div class="col-md-6 col-lg-4"><div class="card p-3 h-100"><div class="fw-semibold">${d[1]}</div><div class="small text-muted mb-2">${d[2]}</div><button class="btn btn-outline-primary btn-sm mt-auto" data-doc="${d[0]}"><i class="bi bi-printer"></i> สร้างเอกสาร</button></div></div>`).join('')}</div>`;
  const dep = () => { const l = inClass(S.cls), lv = S.cls.split('/')[0];
    $('#ds').innerHTML = opts(l.map((s, i) => [s.id, `${i + 1}. ${nm(s)}`]), ''); $('#dj').innerHTML = opts(S.subjects.filter(x => x.level === lv).map(x => [x.id, x.code + ' ' + x.name]), ''); };
  dep(); $('#dc').onchange = e => { S.cls = e.target.value; dep(); };
  $$('[data-doc]').forEach(b => b.onclick = () => gen(b.dataset.doc));
}
async function gen(k) {
  const c = S.cls, s = S.sm[$('#ds').value], all = $('#dall').checked, mon = $('#dm').value || today().slice(0, 7), sj = $('#dj').value;
  const list = all ? inClass(c) : (s ? [s] : []); const [t0, t1] = termRange(+S.year, +S.term);
  if (!['exec'].includes(k) && !c) return toast('ยังไม่มีข้อมูลห้องเรียน', 'warning');
  if (['cert', 'pp1', 'pp2', 'pp6', 'pp7'].includes(k) && !list.length) return toast('กรุณาเลือกนักเรียน', 'warning');
  if (k === 'pp5' && !sj) return toast('กรุณาเลือกวิชา', 'warning');
  const r = await run(async () => {
    switch (k) {
      case 'roster': return [dRoster(c), 'ใบรายชื่อ ' + c];
      case 'cert': return [pages(list.map(dCert)), 'ใบรับรองการเป็นนักเรียน'];
      case 'pp1': { const [G, T] = await Promise.all([Lq('Grades'), Lq('Traits')]); return [pages(list.map(x => dPP1(x, G, T))), 'ปพ.1']; }
      case 'pp2': return [pages(list.map(dPP2)), 'ปพ.2'];
      case 'pp3': { const [G, T] = await Promise.all([Lq('Grades'), Lq('Traits')]); return [dPP3(c, G, T), 'ปพ.3']; }
      case 'pp4': { const att = await Lq('Attendance', { classRoom: c, from: mon + '-01', to: mon + '-31' }); return [dPP4(c, mon, att), 'ปพ.4', true]; }
      case 'pp5': return [dPP5(c, sj, await Lq('Grades', { year: S.year, term: S.term, subjectId: sj })), 'ปพ.5'];
      case 'pp6': { const [G, T] = await Promise.all([Lq('Grades'), Lq('Traits')]); const out = [];
        for (const x of list) { const [at, bh] = await Promise.all([Lq('Attendance', { studentId: x.id, from: t0, to: t1 }), Lq('Behavior', { studentId: x.id })]); out.push(dPP6(x, G, T, at, bh)); } return [pages(out), 'ปพ.6']; }
      case 'pp7': { const G = await Lq('Grades'); return [pages(list.map(x => dPP7(x, G))), 'ปพ.7']; }
      case 'grade': return [dGradeRep(c, await Lq('Grades', { year: S.year, term: S.term })), 'รายงานผลการเรียน', true];
      case 'exec': return [await dExec(), 'รายงานสรุปสถิติ'];
    }
  });
  if (r) printDoc(r[0], r[1], r[2]);
}
