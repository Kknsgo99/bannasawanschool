/* ตัวเชื่อม: ทำให้โค้ดเดิมที่เรียก google.script.run ทำงานบน GitHub Pages ได้
   โดยส่งคำสั่งไปยัง Google Apps Script Web App ผ่าน fetch (doPost) */
(function () {
  const saved = () => { try { return localStorage.getItem('GAS_URL') || ''; } catch (e) { return ''; } };
  const base = () => String(window.GAS_URL || saved() || '').trim();
  const call = (fn, args, ok, no) => {
    const u = base();
    if (!u) { no && no({ message: 'ยังไม่ได้ตั้งค่าที่อยู่เซิร์ฟเวอร์ (GAS_URL)' }); return; }
    fetch(u, { method: 'POST', redirect: 'follow', body: JSON.stringify({ fn, args }) })   // ไม่ใส่ header เพื่อให้เป็น simple request
      .then(r => r.json())
      .then(j => j.ok ? ok && ok(j.data) : no && no({ message: j.error }))
      .catch(e => no && no({ message: 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจว่า deploy เป็น "ทุกคน (Anyone)" และ URL ลงท้าย /exec (' + e.message + ')' }));
  };
  const mk = (ok, no) => new Proxy({}, { get: (_, k) => {
    if (k === 'withSuccessHandler') return f => mk(f, no);
    if (k === 'withFailureHandler') return f => mk(ok, f);
    return (...a) => call(k === 'login' ? 'login' : 'api', a, ok, no);
  } });
  window.google = { script: { run: mk(null, null) } };

  // หน้าตั้งค่า URL ครั้งแรก
  window.addEventListener('DOMContentLoaded', () => {
    const box = document.getElementById('gasSetup'), inp = document.getElementById('gasUrl'), msg = document.getElementById('gasMsg');
    const open = () => { inp.value = base(); box.style.display = 'flex'; };
    document.getElementById('gasSave').onclick = async () => {
      const u = inp.value.trim(); msg.style.color = '#14231b'; msg.textContent = 'กำลังทดสอบการเชื่อมต่อ...';
      if (!/^https:\/\/script\.google\.com\/(a\/[^/]+\/)?macros\/s\/[^/]+\/exec$/.test(u)) { msg.style.color = '#b91c1c'; msg.textContent = 'รูปแบบ URL ไม่ถูกต้อง ต้องเป็น https://script.google.com/macros/s/.../exec'; return; }
      try {
        const r = await (await fetch(u + '?ping=1', { redirect: 'follow' })).json();
        if (!r.ok) throw new Error('ตอบกลับไม่ถูกต้อง');
        try { localStorage.setItem('GAS_URL', u); } catch (e) { }
        window.GAS_URL = u; box.style.display = 'none';
      } catch (e) { msg.style.color = '#b91c1c'; msg.textContent = 'ต่อไม่สำเร็จ: ตรวจว่า deploy แล้วและเลือก "ทุกคน" และใช้โค้ด Code.gs เวอร์ชันล่าสุด'; }
    };
    const lk = document.createElement('a'); lk.href = '#'; lk.className = 'small d-block mt-3'; lk.textContent = 'ตั้งค่าที่อยู่เซิร์ฟเวอร์ (Apps Script)';
    lk.onclick = e => { e.preventDefault(); open(); }; document.querySelector('#login .card').appendChild(lk);
    if (!base()) open();
  });
})();
