import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = 'http://127.0.0.1:4000';
const results = [];

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function req(method, url, token = null, body = undefined) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${BASE_URL}${url}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = {};
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, json, text };
}

async function runTest(name, fn) {
  const start = Date.now();
  try {
    const detail = await fn();
    const ms = Date.now() - start;
    results.push({ name, passed: true, ms, detail: detail || 'OK' });
    console.log(`✅ [PASS] ${name} (${ms}ms) ${detail ? '-> ' + detail : ''}`);
  } catch (err) {
    const ms = Date.now() - start;
    results.push({ name, passed: false, ms, detail: err.message });
    console.error(`❌ [FAIL] ${name} (${ms}ms) -> ${err.message}`);
  }
}

async function waitForServer(maxWaitMs = 25000) {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    try {
      const r = await fetch(`${BASE_URL}/api/health`);
      if (r.ok) return true;
    } catch {}
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

async function main() {
  console.log('🔍 Bắt đầu Kiểm toán Sâu (Deep Validation) toàn bộ CRUD, Edge-Cases & System Logs...');
  const backendDir = path.resolve(import.meta.dirname, '..', 'backend');
  const dllPath = path.join(backendDir, 'bin', 'Debug', 'net9.0', 'Qlqs.Api.dll');

  const proc = spawn('dotnet', [dllPath], {
    cwd: backendDir,
    env: { ...process.env, ResetDatabaseOnStartup: 'true' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let stderrOut = '';
  proc.stderr.on('data', (d) => (stderrOut += d.toString()));

  try {
    assert(await waitForServer(), 'Không bật được C# Backend');

    const loginAdmin = await req('POST', '/api/auth/login', null, { username: 'admin', password: '123456' });
    const loginCh = await req('POST', '/api/auth/login', null, { username: 'chihuy_viet', password: '123456' });
    const loginTb = await req('POST', '/api/auth/login', null, { username: 'trucban_hai', password: '123456' });
    const tokAdmin = loginAdmin.json.data.token;
    const tokCh = loginCh.json.data.token;
    const tokTb = loginTb.json.data.token;

    await runTest('DV01. GET /api/auth/me trả đúng UserContext từ JWT', async () => {
      const r = await req('GET', '/api/auth/me', tokCh);
      assert(r.status === 200 && r.json.data.username === 'chihuy_viet', `Got ${r.status}`);
      return `${r.json.data.username} (${r.json.data.vaiTro})`;
    });

    await runTest('DV02. CRUD Đơn vị (POST / Auto-gen madv / PUT / CHECK constraint 400)', async () => {
      const c = await req('POST', '/api/don-vi', tokCh, { madv: 'DV06', tendv: 'CNTT 4', loaidv: 'Lớp' });
      assert(c.status === 200, c.text);
      const autoCreate = await req('POST', '/api/don-vi', tokCh, { tendv: 'CNTT 5', loaidv: 'Lớp' });
      assert(autoCreate.status === 200 && autoCreate.json.data.madv?.startsWith('DV'), `Auto madv failed: ${autoCreate.text}`);
      const u = await req('PUT', '/api/don-vi/DV06', tokCh, { madv: 'DV06', tendv: 'CNTT 4 (Cập nhật)', loaidv: 'Lớp' });
      assert(u.status === 200, u.text);
      const badCheck = await req('POST', '/api/don-vi', tokCh, { madv: 'DV08', tendv: 'Sai loại', loaidv: 'Tiểu đoàn' });
      assert(badCheck.status === 400, `Expected 400 on CHECK constraint, got ${badCheck.status}`);
      return `Thêm DV06, Tự sinh ${autoCreate.json.data.madv}, Sửa DV06 & Chặn CHECK 400`;
    });

    await runTest('DV03. CRUD Thẻ ra ngoài (POST / PUT / Chặn đổi thẻ đang cấp sang Sẵn sàng)', async () => {
      const c = await req('POST', '/api/the-ra-ngoai', tokTb, { sothe: 'T06', tinhtrang: 'Sẵn sàng' });
      assert(c.status === 200, c.text);
      const u = await req('PUT', '/api/the-ra-ngoai/T06', tokTb, { sothe: 'T06', tinhtrang: 'Hỏng' });
      assert(u.status === 200, u.text);
      const blockBusy = await req('PUT', '/api/the-ra-ngoai/T04', tokTb, { sothe: 'T04', tinhtrang: 'Sẵn sàng' });
      assert(blockBusy.status === 409, `Expected 409 on active card T04, got ${blockBusy.status}`);
      return 'Thêm T06, Đổi trạng thái T06 & Chặn T04 đang giữ';
    });

    await runTest('DV04. CRUD Quân nhân + Tìm kiếm SĐT qua Blind Index HMAC-SHA256 + Kiểm tra tràn chuỗi 400', async () => {
      const c = await req('POST', '/api/quan-nhan', tokCh, {
        madv: 'DV01',
        hoten: 'Nguyễn Minh Khôi',
        capbac: 'Trung sĩ',
        doituong: 'HV',
        chucvu: 'Học viên',
        ngaysinh: '2005-06-15',
        quequan: 'Hà Nội',
        sdt: '0977888999',
      });
      assert(c.status === 200, c.text);
      const maqn = c.json.data.maqn;

      // Tìm bằng đúng SĐT vừa mã hóa nhờ Blind Index!
      const searchRes = await req('GET', '/api/quan-nhan?search=0977888999', tokTb);
      assert(searchRes.status === 200 && searchRes.json.data.some((x) => x.maqn === maqn), 'Blind Index search failed!');

      const u = await req('PUT', `/api/quan-nhan/${maqn}`, tokCh, {
        madv: 'DV01',
        hoten: 'Nguyễn Minh Khôi',
        capbac: 'Thượng sĩ',
        doituong: 'HV',
        chucvu: 'Lớp phó',
        ngaysinh: '2005-06-15',
        quequan: 'Hà Nội',
        sdt: '0977***999', // Không ghi đè nếu gửi chuỗi che mờ!
      });
      assert(u.status === 200, u.text);

      // Kiểm tra SĐT gốc vẫn giải mã đúng 0977888999 sau khi update với chuỗi che mờ!
      const verifyCh = await req('GET', `/api/quan-nhan?search=${maqn}`, tokCh);
      assert(verifyCh.json.data[0].sdt === '0977888999', `SĐT gốc bị mất sau update: ${verifyCh.json.data[0].sdt}`);

      // Kiểm tra chuỗi quá dài trả 400 (SQL 2628) thay vì 500
      const tooLong = await req('POST', '/api/quan-nhan', tokCh, {
        madv: 'DV01',
        hoten: 'Tên quá dài vượt quá ba mươi ký tự của từ điển dữ liệu BT3 quy định',
        capbac: 'Hạ sĩ',
        doituong: 'HV',
        chucvu: 'Học viên',
      });
      assert(tooLong.status === 400, `Expected 400 on string overflow, got ${tooLong.status}`);
      return `Tạo ${maqn}, Blind-Index OK, Bảo toàn SĐT gốc & Chặn tràn cột 400`;
    });

    await runTest('DV05. [Verify Fix BUG-BE-02] Tạo liên tiếp 2 Tài khoản mới không bị trùng mã TK_ADMIN', async () => {
      const r1 = await req('POST', '/api/tai-khoan', tokAdmin, {
        username: 'test_user_1',
        password: '123456',
        hotenHienthi: 'Cán bộ kiểm thử 1',
        vaitro: 'BP1_TRUCBAN',
      });
      const r2 = await req('POST', '/api/tai-khoan', tokAdmin, {
        username: 'test_user_2',
        password: '123456',
        hotenHienthi: 'Cán bộ kiểm thử 2',
        vaitro: 'BP2_LOPTRUONG',
        madvPhamvi: 'DV02',
      });
      assert(r1.status === 200 && r2.status === 200, `R1=${r1.status} (${r1.text}), R2=${r2.status} (${r2.text})`);
      assert(r1.json.data.matk !== r2.json.data.matk, 'Trùng mã tài khoản!');
      return `Sinh mã tuần tự sạch: ${r1.json.data.matk}, ${r2.json.data.matk}`;
    });

    await runTest('DV06. Chống Brute-Force: Sai mật khẩu 5 lần tự động khóa tài khoản 403', async () => {
      for (let i = 1; i <= 5; i++) {
        const w = await req('POST', '/api/auth/login', null, { username: 'test_user_1', password: 'wrong_password' });
        assert(w.status === 401, `Attempt ${i} expected 401, got ${w.status}`);
      }
      const locked = await req('POST', '/api/auth/login', null, { username: 'test_user_1', password: '123456' });
      assert(locked.status === 403, `Expected 403 after 5 failed logins, got ${locked.status}`);
      return 'Khóa bảo vệ thành công ở lần thứ 6 kể cả khi nhập đúng mật khẩu';
    });

    await runTest('DV07. Phê duyệt theo lô (Batch Approval - Mục 4.10)', async () => {
      const r1 = await req('POST', '/api/ra-ngoai', tokTb, { maqn: 'QN06', lydo: 'Lô 1', tghenve: '2026-12-10T17:00:00' });
      const r2 = await req('POST', '/api/ra-ngoai', tokTb, { maqn: 'QN08', lydo: 'Lô 2', tghenve: '2026-12-10T17:00:00' });
      assert(r1.status === 200 && r2.status === 200, `R1=${r1.text}, R2=${r2.text}`);
      const batch = await req('POST', '/api/ra-ngoai/duyet-lo', tokCh, {
        ids: [r1.json.data.madkrn, r2.json.data.madkrn],
        dongY: true,
        ghichu: 'Duyệt theo lô',
      });
      assert(batch.status === 200 && batch.json.data.processed === 2, batch.text);
      return `Duyệt lô 2 lượt (${r1.json.data.madkrn}, ${r2.json.data.madkrn})`;
    });

    await runTest('DV08. Biến động MB08: Điều chuyển đến quân nhân mới + Biến động chờ ngày hiệu lực & Áp dụng', async () => {
      const incoming = await req('POST', '/api/bien-dong', tokCh, {
        loaibd: 'Điều chuyển đến',
        soqd: 'QĐ 888/QĐ-HV',
        ngayhieuluc: '2026-12-05',
        madvmoi: 'DV02',
        chucvumoi: 'Học viên',
        hotenMoi: 'Lê Hoàng Nam',
        capbacMoi: 'Hạ sĩ',
        doituongMoi: 'HV',
      });
      assert(incoming.status === 200 && incoming.json.data.applied === true, incoming.text);
      const newMaqn = incoming.json.data.maqn;

      const future = await req('POST', '/api/bien-dong', tokCh, {
        maqn: newMaqn,
        loaibd: 'Chuyển lớp',
        soqd: 'QĐ 889/QĐ-d1',
        ngayhieuluc: '2026-12-20',
        madvmoi: 'DV03',
        apDungNgay: false,
      });
      assert(future.status === 200 && future.json.data.applied === false, future.text);

      const applyNow = await req('POST', `/api/bien-dong/${future.json.data.mabd}/ap-dung`, tokCh);
      assert(applyNow.status === 200, applyNow.text);
      return `Tạo mới ${newMaqn} qua MB08 & Áp dụng quyết định ${future.json.data.mabd}`;
    });

    await runTest('DV09. ISR Điểm danh lệch quân số tự sinh Cảnh báo + Xác nhận xử lý + Auto-C2 ghi CSDL thật', async () => {
      const ts = await req('POST', '/api/isr/trinh-sat', tokTb, {
        loaiTrinhsat: 'DIEM_DANH_DOT_XUAT',
        madv: 'DV01',
        viTri: 'Sân tập điều lệnh',
        qsThucte: 0, // Cố tình lệch để kiểm tra tự sinh cảnh báo RECON
      });
      assert(ts.status === 200 && ts.json.data.soChenhlech !== 0, ts.text);

      const ov = await req('GET', '/api/isr/overview', tokCh);
      const reconAlert = ov.json.data.canhBao.find((x) => x.phan_loai_isr === 'RECON' && x.da_xuly === false);
      assert(reconAlert, 'Không thấy sinh cảnh báo RECON khi lệch quân số!');

      const ack = await req('POST', `/api/isr/canh-bao/${reconAlert.macb}/xu-ly`, tokCh);
      assert(ack.status === 200, ack.text);

      const autoReal = await req('POST', '/api/tu-dong-hoa/chay-kich-ban', tokCh, {
        maKichBan: 'BAO_DONG_A1',
        thucThiThucTe: true,
      });
      assert(autoReal.status === 200 && autoReal.json.data.autoSophieu, autoReal.text);
      return `Sinh & xử lý cảnh báo ${reconAlert.macb} + Auto-C2 tạo phiếu ${autoReal.json.data.autoSophieu}`;
    });

    await runTest('DV10. Upsert Kế hoạch DSS, Xử lý Việc tồn giao ca & Xuất dữ liệu Giả danh hóa', async () => {
      const kh = await req('POST', '/api/ke-hoach-dss/ke-hoach', tokCh, {
        ngayKh: '2026-12-06',
        madv: 'DV01',
        cheDoTruc: 'CAO_DIEM',
        noiDungKehoach: 'Trực SSCĐ 100%',
        tyleComatMin: 95,
        hanmucRangoaiMax: 0,
      });
      assert(kh.status === 200, kh.text);

      const vt = await req('PATCH', '/api/giao-ca/viec-ton/1', tokTb, { ketQuaXuLy: 'Đã liên lạc xác minh' });
      assert(vt.status === 200, vt.text);

      const pseudo = await req('GET', '/api/kiem-soat/export-pseudonymized', tokCh);
      assert(pseudo.status === 200 && pseudo.json.data[0].maGiaDanh.startsWith('QN_PSEUDO_'), pseudo.text);
      return `Kế hoạch ${kh.json.data.makh}, Việc tồn #1 OK, Pseudonym=${pseudo.json.data[0].maGiaDanh}`;
    });

    await runTest('DV11. Kiểm tra Search + Paging tất cả endpoint list & file Log vật lý', async () => {
      const pagingChecks = await Promise.all([
        req('GET', '/api/don-vi?search=CNTT', tokCh),
        req('GET', '/api/the-ra-ngoai?search=T01', tokCh),
        req('GET', '/api/giao-ca?search=nội', tokCh),
        req('GET', '/api/bien-dong?search=Chuyển', tokCh),
        req('GET', '/api/bao-cao-thang?search=2026', tokCh),
        req('GET', '/api/isr/trinh-sat?search=CNTT', tokCh),
        req('GET', '/api/isr/canh-bao?page=1', tokCh),
        req('GET', '/api/isr/ky-luat-gio?page=1', tokCh),
        req('GET', '/api/kiem-soat/audit-logs?search=01', tokCh),
        req('GET', '/api/sync/logs?page=1', tokCh),
      ]);
      assert(pagingChecks.every((r) => r.status === 200), `Search/Paging SQL error: ${pagingChecks.map((r) => r.status).join(',')}`);

      const sysLogs = await req('GET', '/api/kiem-soat/system-logs?pageSize=200', tokCh);
      const errs500 = sysLogs.json.data.filter((l) => l.statusCode >= 500 || l.level === 'CRITICAL');
      assert(errs500.length === 0, `Có lỗi 500 trong log: ${JSON.stringify(errs500)}`);

      const logDir = path.join(backendDir, 'logs');
      const files = fs.readdirSync(logDir).filter((f) => f.endsWith('.log'));
      assert(files.length > 0, 'Không tìm thấy file log');
      const rawBuf = fs.readFileSync(path.join(logDir, files[files.length - 1]));
      // Chỉ được phép có tối đa 1 BOM ở đúng byte 0..2, tuyệt đối không có EF BB BF ở giữa file!
      let midBomCount = 0;
      for (let i = 3; i < rawBuf.length - 2; i++) {
        if (rawBuf[i] === 0xef && rawBuf[i + 1] === 0xbb && rawBuf[i + 2] === 0xbf) midBomCount++;
      }
      assert(midBomCount === 0, `Phát hiện ${midBomCount} ký tự BOM thừa giữa file log!`);
      assert(stderrOut.trim() === '', `Stderr có cảnh báo/lỗi: ${stderrOut}`);
      return `0 lỗi 500, 0 BOM thừa, Stderr sạch tuyệt đối`;
    });

    // Reset lại CSDL sạch sẽ về dữ liệu mẫu chuẩn sau khi kiểm thử sâu
    const resetProc = spawn('dotnet', [dllPath], {
      cwd: backendDir,
      env: { ...process.env, ResetDatabaseOnStartup: 'true', Urls: 'http://127.0.0.1:4099' },
      stdio: 'ignore',
    });
    await new Promise((r) => setTimeout(r, 3500));
    resetProc.kill();
  } finally {
    proc.kill();
  }

  const passed = results.filter((r) => r.passed).length;
  console.log(`\n=============================================`);
  console.log(`DEEP VALIDATION SUITE: ${passed}/${results.length} PASS`);
  console.log(`=============================================`);
  if (passed < results.length) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
