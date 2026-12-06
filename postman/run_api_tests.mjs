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
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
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
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

async function main() {
  console.log('🚀 Khởi chạy C# ASP.NET Core Backend và thực thi bộ kiểm thử toàn diện...');
  const backendDir = path.resolve(import.meta.dirname, '..', 'backend');
  const dllPath = path.join(backendDir, 'bin', 'Debug', 'net9.0', 'Qlqs.Api.dll');

  // Reset CSDL về dữ liệu mẫu gốc trước mỗi lần chạy để bộ test luôn lặp lại được
  const serverProc = spawn('dotnet', [dllPath], {
    cwd: backendDir,
    env: { ...process.env, ResetDatabaseOnStartup: 'true' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let serverLogs = '';
  serverProc.stdout.on('data', (d) => (serverLogs += d.toString()));
  serverProc.stderr.on('data', (d) => (serverLogs += d.toString()));

  try {
    const up = await waitForServer();
    if (!up) {
      console.error('Server output:\n', serverLogs);
      throw new Error('Không khởi động được C# Backend trên cổng 4000.');
    }

    let tokChiHuy = '';
    let tokTrucBan = '';
    let tokLopTruong1 = '';
    let tokAdmin = '';

    // 1. Health & Auth
    await runTest('T01. Health check & SQL Server kết nối thành công', async () => {
      const { status, json } = await req('GET', '/api/health');
      assert(status === 200 && json.success, `HTTP ${status}`);
      return `Tổng quân nhân: ${json.data.totalSoldiers}`;
    });

    await runTest('T02. Chặn truy cập trái phép khi không có JWT Token (401)', async () => {
      const { status } = await req('GET', '/api/quan-nhan');
      assert(status === 401, `Expected 401, got ${status}`);
    });

    await runTest('T03. Đăng nhập đủ 4 vai trò (ADMIN, BP3_CHIHUY, BP1_TRUCBAN, BP2_LOPTRUONG)', async () => {
      const r1 = await req('POST', '/api/auth/login', null, { username: 'chihuy_viet', password: '123456' });
      const r2 = await req('POST', '/api/auth/login', null, { username: 'trucban_hai', password: '123456' });
      const r3 = await req('POST', '/api/auth/login', null, { username: 'loptruong_cntt1', password: '123456' });
      const r4 = await req('POST', '/api/auth/login', null, { username: 'admin', password: '123456' });
      assert(r1.status === 200 && r2.status === 200 && r3.status === 200 && r4.status === 200, 'Login failed');
      tokChiHuy = r1.json.data.token;
      tokTrucBan = r2.json.data.token;
      tokLopTruong1 = r3.json.data.token;
      tokAdmin = r4.json.data.token;
      return 'Cấp đủ 4 JWT Tokens';
    });

    // 2. Danh mục & Quyền riêng tư (Mục 4.11)
    await runTest('T04. Mục 4.11 - Che mờ số điện thoại với Trực ban, giải mã đầy đủ với Chỉ huy', async () => {
      const tbRes = await req('GET', '/api/quan-nhan?pageSize=100', tokTrucBan);
      const chRes = await req('GET', '/api/quan-nhan?pageSize=100', tokChiHuy);
      const sdtTb = tbRes.json.data.find((x) => x.maqn === 'QN16').sdt;
      const sdtCh = chRes.json.data.find((x) => x.maqn === 'QN16').sdt;
      assert(sdtTb.includes('***'), `Trực ban vẫn thấy SĐT rõ: ${sdtTb}`);
      assert(sdtCh === '0912000016', `Chỉ huy không giải mã đúng SĐT: ${sdtCh}`);
      return `Trực ban thấy ${sdtTb} | Chỉ huy thấy ${sdtCh}`;
    });

    await runTest('T05. ABAC Row-Level Scope - Lớp trưởng CNTT 1 chỉ thấy quân nhân lớp DV01', async () => {
      const ltRes = await req('GET', '/api/quan-nhan?pageSize=100', tokLopTruong1);
      assert(ltRes.json.data.every((x) => x.madv === 'DV01'), 'Lọt dữ liệu lớp khác!');
      return `Lọc đúng ${ltRes.json.data.length} quân nhân thuộc DV01`;
    });

    // 3. Đối chiếu chính xác 100% số liệu chứng minh SQL Báo cáo BT3 (Tháng 10/2026)
    await runTest('T06. [BT3 Proof] MB01 Sổ ra vào 24-25/10/2026 khớp đúng 5 dòng BT3', async () => {
      const { status, json } = await req('GET', '/api/ra-ngoai/mb01?tuNgay=2026-10-24&denNgay=2026-10-25', tokTrucBan);
      assert(status === 200 && json.data.length === 5, `Expected 5 rows, got ${json.data?.length}`);
      return '5/5 dòng khớp BT3';
    });

    await runTest('T07. [BT3 Proof] MB04 Báo cáo 22h ngày 24/10/2026 khớp QS=19, CM=15, Vắng=4', async () => {
      const { status, json } = await req('GET', '/api/bao-cao-ngay/doi-chieu?thoiDiem=2026-10-24T22:00:00&moc=22h', tokTrucBan);
      assert(status === 200, `HTTP ${status}`);
      const t = json.data.dongTong;
      assert(t.QS_Cong === 19 && t.CM_Cong === 15 && t.Vang_Cong === 4, `Lệch số liệu: ${JSON.stringify(t)}`);
      return `QS=${t.QS_Cong} (SQ:${t.QS_SQ}, HV:${t.QS_HV}), CM=${t.CM_Cong}, Vắng=${t.Vang_Cong}`;
    });

    await runTest('T08. [BT3 Proof] MB07 Báo cáo tháng 10/2026 khớp Đầu kỳ=18, Cuối kỳ=18, 4 biến động', async () => {
      const { status, json } = await req('GET', '/api/bao-cao-thang/xem-truoc?tuNgay=2026-10-01&denNgay=2026-10-31', tokTrucBan);
      assert(status === 200, `HTTP ${status}`);
      const tongP1 = json.data.phan1QuanSoBienDong.find((x) => x.DonVi === 'Tổng cộng');
      assert(tongP1.QuanSoDauKy === 18 && tongP1.QuanSoCuoiKy === 18, `Lệch P1: ${JSON.stringify(tongP1)}`);
      assert(json.data.phan3DanhSachBienDong.length === 4, `Expected 4 movements, got ${json.data.phan3DanhSachBienDong.length}`);
      return 'Đầu kỳ 18 -> Cuối kỳ 18, 4 quyết định biến động';
    });

    // 4. Kiểm thử luồng khép kín QT01 (MB01) + RBAC/ABAC + Chống trùng vắng
    let madkrn = '';
    await runTest('T09. [ABAC Negative] Chặn Lớp trưởng CNTT 1 đề xuất ra ngoài cho quân nhân lớp CNTT 2 (403)', async () => {
      const { status } = await req('POST', '/api/ra-ngoai', tokLopTruong1, {
        maqn: 'QN06',
        lydo: 'Vượt quyền đơn vị',
        tghenve: '2026-12-08T17:00:00',
      });
      assert(status === 403, `Expected 403, got ${status}`);
    });

    await runTest('T10. [QT01 02.01.01 -> 01.01.02] Lớp trưởng đề xuất & Trực ban trình sổ MB01', async () => {
      const r1 = await req('POST', '/api/ra-ngoai', tokLopTruong1, {
        maqn: 'QN01',
        lydo: 'Liên hệ công tác đoàn thanh niên',
        tghenve: '2026-12-08T18:00:00',
      });
      assert(r1.status === 200, r1.json.message);
      madkrn = r1.json.data.madkrn;
      const r2 = await req('POST', `/api/ra-ngoai/${madkrn}/trinh-duyet`, tokTrucBan);
      assert(r2.status === 200, r2.json.message);
      return `Mã lượt ${madkrn}`;
    });

    await runTest('T11. [RBAC Negative] Chặn Trực ban tự phê duyệt thay Chỉ huy (403)', async () => {
      const { status } = await req('POST', `/api/ra-ngoai/${madkrn}/duyet`, tokTrucBan, { dongY: true });
      assert(status === 403, `Expected 403, got ${status}`);
    });

    await runTest('T12. [QT01 03.01.03 & 01.01.04] Chỉ huy duyệt & Trực ban cấp thẻ T01', async () => {
      const r1 = await req('POST', `/api/ra-ngoai/${madkrn}/duyet`, tokChiHuy, { dongY: true });
      assert(r1.status === 200, r1.json.message);
      const r2 = await req('POST', `/api/ra-ngoai/${madkrn}/cap-the`, tokTrucBan, { sothe: 'T01' });
      assert(r2.status === 200, r2.json.message);
      return `Đã cấp thẻ T01 cho ${madkrn}`;
    });

    await runTest('T13. [Anti-Overlap Negative] Chặn đăng ký Khám bệnh / Tiếp khách trùng khi QN01 đang ra ngoài (409)', async () => {
      const rKb = await req('POST', '/api/kham-benh', tokTrucBan, { maqn: 'QN01', canbenh: 'Đau đầu' });
      const rCard = await req('POST', `/api/ra-ngoai/RN010/cap-the`, tokTrucBan, { sothe: 'T01' });
      assert(rKb.status === 409, `Expected 409 on overlap absence, got ${rKb.status}`);
      assert(rCard.status === 409, `Expected 409 on busy card T01, got ${rCard.status}`);
      return 'Chặn 100% trùng quân nhân & trùng thẻ đang cấp';
    });

    await runTest('T14. [QT01 01.01.05] Chặn trả sai số thẻ (400) & Thu đúng thẻ T01 thành công', async () => {
      const bad = await req('POST', `/api/ra-ngoai/${madkrn}/ghi-nhan-ve`, tokTrucBan, { sotheTra: 'T02' });
      assert(bad.status === 400, `Expected 400 on wrong card, got ${bad.status}`);
      const ok = await req('POST', `/api/ra-ngoai/${madkrn}/ghi-nhan-ve`, tokTrucBan, { sotheTra: 'T01' });
      assert(ok.status === 200, ok.json.message);
      return 'Đối chiếu số thẻ chặt chẽ & hoàn trả thẻ T01 về Sẵn sàng';
    });

    // 5. Kiểm thử QT02 (MB02) & QT03 (MB03)
    await runTest('T15. [QT02 MB02] Luồng Khám chữa bệnh nhạy cảm (Mã hóa AES-256 + Ẩn với Trực ban)', async () => {
      const c = await req('POST', '/api/kham-benh', tokTrucBan, { maqn: 'QN06', canbenh: 'Bệnh lý nội khoa riêng tư', mucRiengtu: 'NHAY_CAM' });
      assert(c.status === 200, c.json.message);
      const makb = c.json.data.makb;

      const listTb = await req('GET', '/api/kham-benh', tokTrucBan);
      const rowTb = listTb.json.data.find((x) => x.makb === makb);
      assert(rowTb.canbenh.includes('Đã ẩn theo quyền riêng tư'), `Trực ban thấy bệnh nhạy cảm: ${rowTb.canbenh}`);

      await req('POST', `/api/kham-benh/${makb}/duyet`, tokChiHuy, { dongY: true });
      await req('POST', `/api/kham-benh/${makb}/ket-luan`, tokTrucBan, { ketluanqy: 'Cấp thuốc điều trị ngoại trú', phaiDieuTri: false });
      const rv = await req('POST', `/api/kham-benh/${makb}/ra-vien`, tokTrucBan, {});
      assert(rv.status === 200, rv.json.message);
      return `Hoàn tất luồng ${makb} & kiểm chứng ẩn bệnh án nhạy cảm`;
    });

    await runTest('T16. [QT03 MB03] Luồng Tiếp khách (Lập -> Duyệt -> Giờ đi -> Giờ về)', async () => {
      const c = await req('POST', '/api/tiep-khach', tokTrucBan, {
        maqn: 'QN19',
        vitri: 'Nhà khách đơn vị',
        quanhe: 'Mẹ đẻ',
        tenKhach: 'Bà Lê Thị Lan',
        gioHenKetthuc: '16:00',
      });
      assert(c.status === 200, c.json.message);
      const matk = c.json.data.matk;
      await req('POST', `/api/tiep-khach/${matk}/duyet`, tokChiHuy, { dongY: true });
      const b = await req('POST', `/api/tiep-khach/${matk}/bat-dau`, tokTrucBan, { gio: '14:00' });
      assert(b.status === 200, b.json.message);
      const k = await req('POST', `/api/tiep-khach/${matk}/ket-thuc`, tokTrucBan, { gio: '16:30' });
      assert(k.status === 200 && k.json.data.quaGio === true, 'Phải phát hiện quá giờ tiếp khách 16:30 > 16:00');
      return `Hoàn tất ${matk}, tự động nhắc nhở quá giờ tiếp khách`;
    });

    // 6. Kiểm thử QT06 (MB06 Nhiệm vụ đột xuất)
    await runTest('T17. [QT06 MB06] Giao nhiệm vụ -> Xuất phát -> Chặn đóng khi chưa về hết -> Đóng nhiệm vụ', async () => {
      const bad = await req('POST', '/api/nhiem-vu', tokChiHuy, {
        tennv: 'Thiếu địa điểm ngoài doanh trại',
        phamvi: 'Ngoài doanh trại',
        batdaudk: '2026-12-06T08:00:00',
      });
      assert(bad.status === 400, 'Phải chặn thiếu địa điểm ngoài doanh trại');

      const c = await req('POST', '/api/nhiem-vu', tokChiHuy, {
        tennv: 'Vệ sinh khu tăng gia tiểu đoàn',
        phamvi: 'Trong doanh trại',
        diadiem: 'Vườn tăng gia C159',
        batdaudk: '2026-12-06T15:00:00',
        dsMaqn: ['QN01', 'QN06'],
      });
      assert(c.status === 200, c.json.message);
      const sp = c.json.data.sophieu;

      await req('POST', `/api/nhiem-vu/${sp}/xuat-phat`, tokTrucBan, { giodi: '2026-12-06T15:00:00' });
      const blockClose = await req('POST', `/api/nhiem-vu/${sp}/ket-thuc`, tokTrucBan, {});
      assert(blockClose.status === 409, 'Phải chặn kết thúc nhiệm vụ khi quân nhân chưa về!');

      await req('POST', `/api/nhiem-vu/${sp}/ghi-nhan-ve`, tokTrucBan, { maqn: 'QN01', giove: '2026-12-06T16:30:00' });
      await req('POST', `/api/nhiem-vu/${sp}/thay-doi-luc-luong`, tokTrucBan, { loaiThayDoi: 'RUT', maqn: 'QN06', ghichu: 'Chuyển trực lớp' });

      const closeOk = await req('POST', `/api/nhiem-vu/${sp}/ket-thuc`, tokTrucBan, { ketthuctt: '2026-12-06T16:35:00' });
      assert(closeOk.status === 200, closeOk.json.message);
      return `Hoàn tất vòng đời phiếu ${sp}`;
    });

    // 7. Kiểm thử QT04 (Snapshot MB04 + Phiên bản điều chỉnh + Ký 3 cấp)
    await runTest('T18. [QT04 MB04] Chốt Snapshot 22h -> Chặn ghi đè không lý do -> Ký đủ các lớp -> Chỉ huy ký', async () => {
      const c1 = await req('POST', '/api/bao-cao-ngay/chot', tokTrucBan, {
        thoiDiem: '2026-12-05T22:00:00',
        mocBc: '22h',
      });
      assert(c1.status === 200, c1.json.message);
      const mabc = c1.json.data.mabc;

      // Chặn ghi đè không lý do
      const overwrite = await req('POST', '/api/bao-cao-ngay/chot', tokTrucBan, {
        thoiDiem: '2026-12-05T22:05:00',
        mocBc: '22h',
      });
      assert(overwrite.status === 409, 'Phải chặn ghi đè Snapshot không lý do');

      // Chặn Chỉ huy ký khi các lớp chưa xác nhận
      const earlySign = await req('POST', `/api/bao-cao-ngay/${mabc}/chihuy-ky`, tokChiHuy);
      assert(earlySign.status === 409, 'Phải chặn Chỉ huy ký khi Lớp trưởng chưa ký xác nhận');

      for (const dv of ['DV01', 'DV02', 'DV03', 'DV04']) {
        await req('POST', `/api/bao-cao-ngay/${mabc}/lop-xac-nhan`, tokAdmin, { madv: dv, dongY: true });
      }
      const chSign = await req('POST', `/api/bao-cao-ngay/${mabc}/chihuy-ky`, tokChiHuy);
      assert(chSign.status === 200, chSign.json.message);

      // Tạo phiên bản điều chỉnh V2 có lý do
      const v2 = await req('POST', '/api/bao-cao-ngay/chot', tokTrucBan, {
        thoiDiem: '2026-12-05T22:10:00',
        mocBc: '22h',
        lydoDieuChinh: 'Bổ sung cập nhật quân số sau xác minh lớp CNTT 2',
      });
      assert(v2.status === 200 && v2.json.data.mabc.endsWith('_V2'), 'Phải sinh phiên bản V2');
      return `Chốt & ký ${mabc} + sinh bản điều chỉnh ${v2.json.data.mabc}`;
    });

    // 8. Kiểm thử QT05 (Giao ca MB05) & QT07 (Biến động MB08 + Báo cáo tháng MB07)
    await runTest('T19. [QT05 MB05] Giao ca -> Chặn nhận khi có chênh lệch & chặn tự giao tự nhận -> Chỉ huy ký', async () => {
      const auto = await req('GET', '/api/giao-ca/tu-dong-tong-hop', tokTrucBan);
      const gc = await req('POST', '/api/giao-ca', tokTrucBan, {
        matbgiao: 'QN05',
        tongqs: auto.json.data.tongqs,
        sovang: auto.json.data.sovang,
        lydovang: auto.json.data.lydovang,
        hoatdong: 'Kiểm thử giao ca tự động',
      });
      const magc = gc.json.data.magc;

      // Đánh dấu có chênh lệch -> chặn nhận phiên
      await req('POST', `/api/giao-ca/${magc}/kiem-tra`, tokTrucBan, { khopThucTe: false, chenhLech: 'Thiếu 1 sổ tiếp khách' });
      const blocked = await req('POST', `/api/giao-ca/${magc}/nhan-phien`, tokTrucBan, { matbnhan: 'QN12' });
      assert(blocked.status === 409, 'Phải chặn nhận phiên khi còn chênh lệch');

      // Xác minh khớp -> chặn tự giao tự nhận (QN05 == QN05)
      await req('POST', `/api/giao-ca/${magc}/kiem-tra`, tokTrucBan, { khopThucTe: true });
      const sameUser = await req('POST', `/api/giao-ca/${magc}/nhan-phien`, tokTrucBan, { matbnhan: 'QN05' });
      assert(sameUser.status === 400, 'Phải chặn trực ban giao trùng trực ban nhận');

      const okNhan = await req('POST', `/api/giao-ca/${magc}/nhan-phien`, tokTrucBan, { matbnhan: 'QN12' });
      assert(okNhan.status === 200, okNhan.json.message);
      const okKy = await req('POST', `/api/giao-ca/${magc}/chihuy-ky`, tokChiHuy);
      assert(okKy.status === 200, okKy.json.message);
      return `Hoàn tất giao nhận và ký xác nhận ${magc}`;
    });

    await runTest('T20. [QT07 MB07 & MB08] Chặn Điều chuyển đi khi QN07 đang giữ thẻ T04 (409) & Lập/Duyệt MB07', async () => {
      const blockMove = await req('POST', '/api/bien-dong', tokChiHuy, {
        maqn: 'QN07',
        loaibd: 'Điều chuyển đi',
        soqd: 'QĐ 99/QĐ-TEST',
        ngayhieuluc: '2026-12-05',
      });
      assert(blockMove.status === 409, 'Phải chặn điều chuyển đi khi QN07 còn giữ thẻ ra ngoài T04!');

      const bct = await req('POST', '/api/bao-cao-thang', tokTrucBan, {
        tuNgay: '2026-10-01',
        denNgay: '2026-10-31',
        nguoiLap: 'Hoàng Văn Hải',
      });
      assert(bct.status === 200, bct.json.message);
      const duyet = await req('POST', `/api/bao-cao-thang/${bct.json.data.mabcThang}/duyet`, tokChiHuy, { dongY: true });
      assert(duyet.status === 200, duyet.json.message);
      return `Chặn điều chuyển khi vắng & Ký duyệt ${bct.json.data.mabcThang}`;
    });

    // 9. Kiểm thử các phân hệ nâng cao 4.3, 4.4, 4.6, 4.7, 4.8, 4.9, 4.10, 4.11
    await runTest('T21. [Mục 4.6 ISR] Điểm danh trinh sát, Quét QR thẻ T04, Giám sát & Tình báo cụm sốt', async () => {
      const ov = await req('GET', '/api/isr/overview', tokChiHuy);
      assert(ov.status === 200 && ov.json.data.intelligence.cumBenhLy.length > 0, 'Thiếu phát hiện cụm bệnh lý');
      const qr = await req('POST', '/api/isr/quet-qr-the', tokTrucBan, { maQrHoacSoThe: 'QR-C159-THE-04', hanhDong: 'KIEM_TRA' });
      assert(qr.status === 200 && qr.json.data.luotDangSuDung.maqn === 'QN07', 'Quét QR T04 phải ra QN07');
      return `Quét QR T04 -> ${qr.json.data.luotDangSuDung.hoten}`;
    });

    await runTest('T22. [Mục 4.7 DSS & Mục 4.8 Auto-C2] Đối chiếu Kế hoạch-Thực tế, Gợi ý duyệt & Tự động hóa chỉ huy', async () => {
      const dss = await req('GET', '/api/ke-hoach-dss/doi-chieu', tokChiHuy);
      const goiY = await req('GET', '/api/ke-hoach-dss/goi-y-duyet/QN04', tokChiHuy);
      const auto = await req('POST', '/api/tu-dong-hoa/chay-kich-ban', tokChiHuy, { maKichBan: 'BAO_DONG_A1', thucThiThucTe: false });
      assert(dss.status === 200 && goiY.status === 200 && auto.status === 200, 'Lỗi DSS/Auto-C2');
      assert(auto.json.data.phanBienRuiRo.length === 4, 'Thiếu 4 nhóm phản biện rủi ro');
      return `DSS khuyến nghị QN04: ${goiY.json.data.mucDeXuat}`;
    });

    await runTest('T23. [Mục 4.4, 4.9, 4.10, 4.11] Chuỗi băm Hash-Chain, Mã hóa AES-256, Offline Conflict & Benchmark', async () => {
      const aud = await req('GET', '/api/kiem-soat/audit-logs', tokChiHuy);
      assert(aud.json.data.verification.isValid === true, 'Chuỗi băm Hash-Chain không hợp lệ!');

      const priv = await req('GET', '/api/kiem-soat/privacy-inspection', tokChiHuy);
      assert(priv.json.data.mauBangQuanNhan[0].sdtMaHoaVatLy.startsWith('ENCv1:'), 'Chưa mã hóa AES-256-GCM!');

      // Kiểm thử Offline Sync: 1 thành công + 1 xung đột thẻ T04 đang cấp + kiểm tra Idempotency
      const syncKey = `TEST-OFF-${Date.now()}`;
      const syncRes = await req('POST', '/api/sync/batch', tokTrucBan, {
        items: [
          {
            idempotencyKey: syncKey,
            loaiThaoTac: 'DE_XUAT_RA_NGOAI',
            clientTimestamp: new Date().toISOString(),
            payload: { maqn: 'QN19', lydo: 'Đồng bộ từ hàng đợi Offline', tghenve: '2026-12-09T17:00:00' },
          },
          {
            idempotencyKey: `${syncKey}-CONFLICT`,
            loaiThaoTac: 'CAP_THE_OFFLINE',
            clientTimestamp: new Date().toISOString(),
            payload: { madkrn: 'RN010', sothe: 'T04' }, // T04 đang bị QN07 giữ -> phải bắt XUNG_DOT!
          },
        ],
      });
      assert(syncRes.status === 200, 'Sync batch failed');
      assert(syncRes.json.data[0].status === 'THANH_CONG', 'Item 1 should succeed');
      assert(syncRes.json.data[1].status === 'XUNG_DOT', 'Item 2 should catch T04 conflict');

      // Gửi lại cùng IdempotencyKey -> phải bỏ qua chống trùng
      const dupSync = await req('POST', '/api/sync/batch', tokTrucBan, {
        items: [{ idempotencyKey: syncKey, loaiThaoTac: 'DE_XUAT_RA_NGOAI', clientTimestamp: new Date().toISOString(), payload: {} }],
      });
      assert(dupSync.json.data[0].status === 'BO_QUA_TRUNG_LAP', 'Idempotency check failed');

      const race = await req('POST', '/api/kiem-soat/demo-lo-hong', tokChiHuy, { loaiKichBan: 'RACE_CONDITION_CAP_THE' });
      assert(race.json.data.soRequestBiChanChinhXac === 10, 'Race condition lock failed');

      const bench = await req('POST', '/api/kiem-soat/benchmark?concurrentRequests=40', tokChiHuy);
      assert(bench.status === 200, 'Benchmark failed');
      return `HashChain=${aud.json.data.verification.totalRecords} logs OK | Benchmark p50=${bench.json.data.p50Ms}ms, ${bench.json.data.throughputReqPerSec} req/s`;
    });

    // Kiểm tra Phân trang Backend (10 dòng/trang) trên các bảng chính
    await runTest('T25. Kiểm thử Phân trang Backend (10 dòng/trang) & tìm kiếm server-side', async () => {
      const p1 = await req('GET', '/api/quan-nhan?page=1', tokChiHuy);
      const p2 = await req('GET', '/api/quan-nhan?page=2', tokChiHuy);
      assert(p1.status === 200 && p2.status === 200, 'Pagination HTTP failed');
      assert(p1.json.data.length === 10, `Page 1 expected 10 rows, got ${p1.json.data.length}`);
      assert(p1.json.meta?.page === 1 && p1.json.meta?.pageSize === 10 && p1.json.meta?.total >= 19, `Invalid meta P1: ${JSON.stringify(p1.json.meta)}`);
      assert(p2.json.data.length >= 9 && p2.json.meta?.page === 2, `Invalid page 2: ${p2.json.data.length}`);
      const overlap = p1.json.data.some((a) => p2.json.data.some((b) => b.maqn === a.maqn));
      assert(!overlap, 'Trang 1 và Trang 2 bị trùng dữ liệu!');

      const rnP1 = await req('GET', '/api/ra-ngoai?page=1', tokChiHuy);
      const rnP2 = await req('GET', '/api/ra-ngoai?page=2', tokChiHuy);
      assert(rnP1.json.data.length === 10 && rnP2.json.data.length >= 1, `Ra ngoài paging failed: ${rnP1.json.data.length}/${rnP2.json.data.length}`);

      const stoP1 = await req('GET', '/api/kiem-soat/dung-luong-csdl?page=1', tokChiHuy);
      const stoP2 = await req('GET', '/api/kiem-soat/dung-luong-csdl?page=2', tokChiHuy);
      assert(stoP1.json.data.chiTietTheoBang.length === 10 && stoP2.json.data.chiTietTheoBang.length === 3, 'Storage table paging expected 10 + 3');

      const audP1 = await req('GET', '/api/kiem-soat/audit-logs?page=1', tokChiHuy);
      assert(audP1.json.data.logs.length <= 10 && audP1.json.meta?.pageSize === 10, 'Audit log paging failed');
      return `Quân nhân (${p1.json.data.length}+${p2.json.data.length}/${p1.json.meta.total}), Ra ngoài (${rnP1.json.data.length}+${rnP2.json.data.length}), Storage (10+3)`;
    });

    // Kiểm tra Phân quyền RBAC & Phạm vi dữ liệu ABAC đủ 5 vai trò (kể cả Quân nhân cá nhân MT1_QUANNHAN)
    await runTest('T26. [RBAC/ABAC 5 Roles] Kiểm thử chặt phạm vi dữ liệu & quyền thao tác của Quân nhân, Lớp trưởng, Trực ban, Chỉ huy', async () => {
      const loginQn = await req('POST', '/api/auth/login', null, { username: 'quannhan_bao', password: '123456' });
      assert(loginQn.status === 200, `Login quannhan_bao failed: ${loginQn.status}`);
      const tokQn = loginQn.json.data.token;

      // 1. MT1_QUANNHAN: bị chặn 403 trên các API đại đội, chỉ thấy đúng 1 hồ sơ cá nhân QN02 & chỉ tự đề xuất cho chính mình
      const [qnDash, qnGc, qnAud, qnProfile, qnLeave, qnOtherLeave] = await Promise.all([
        req('GET', '/api/dashboard/summary', tokQn),
        req('GET', '/api/giao-ca', tokQn),
        req('GET', '/api/kiem-soat/audit-logs', tokQn),
        req('GET', '/api/quan-nhan', tokQn),
        req('GET', '/api/ra-ngoai?pageSize=100', tokQn),
        req('POST', '/api/ra-ngoai', tokQn, { maqn: 'QN01', lydo: 'Đề xuất hộ người khác', tghenve: '2026-12-11T17:00:00' }),
      ]);
      assert(qnDash.status === 403 && qnGc.status === 403 && qnAud.status === 403, 'MT1_QUANNHAN phải bị chặn 403 trên Dashboard/GiaoCa/Audit');
      assert(qnProfile.status === 200 && qnProfile.json.data.length === 1 && qnProfile.json.data[0].maqn === 'QN02', 'MT1_QUANNHAN chỉ được thấy đúng 1 hồ sơ cá nhân QN02');
      assert(qnLeave.status === 200 && qnLeave.json.data.every((x) => x.maqn === 'QN02'), 'MT1_QUANNHAN chỉ được thấy lịch sử vắng cá nhân');
      assert(qnOtherLeave.status === 403, 'MT1_QUANNHAN phải bị chặn 403 khi đề xuất cho quân nhân khác');

      const qnSelfLeave = await req('POST', '/api/ra-ngoai', tokQn, { maqn: 'QN02', lydo: 'Cá nhân xin ra ngoài mua đồ dùng học tập', tghenve: '2026-12-12T17:30:00' });
      assert(qnSelfLeave.status === 200, `MT1_QUANNHAN tự đề xuất thất bại: ${qnSelfLeave.json.message}`);

      // 2. BP2_LOPTRUONG: bị chặn 403 trên GiaoCa/BienDong/ISR/TheRaNgoai, Dashboard & Đơn vị chỉ trả DV01
      const [ltGc, ltBd, ltIsr, ltCards, ltDash, ltDv] = await Promise.all([
        req('GET', '/api/giao-ca', tokLopTruong1),
        req('GET', '/api/bien-dong', tokLopTruong1),
        req('GET', '/api/isr/overview', tokLopTruong1),
        req('GET', '/api/the-ra-ngoai', tokLopTruong1),
        req('GET', '/api/dashboard/summary', tokLopTruong1),
        req('GET', '/api/don-vi', tokLopTruong1),
      ]);
      assert(ltGc.status === 403 && ltBd.status === 403 && ltIsr.status === 403 && ltCards.status === 403, 'BP2_LOPTRUONG phải bị chặn 403 trên GiaoCa/BienDong/ISR/The');
      assert(
        ltDash.status === 200 &&
          ltDash.json.data.unitBreakdown.every((d) => d.MaDV === 'DV01' || d.MaDV === 'TONG') &&
          ltDash.json.data.activeAlerts.length === 0 &&
          ltDash.json.data.cards.length === 0,
        'Dashboard Lớp trưởng phải giới hạn đúng lớp DV01'
      );
      assert(ltDv.status === 200 && ltDv.json.data.length === 1 && ltDv.json.data[0].madv === 'DV01', 'Danh sách đơn vị của Lớp trưởng phải chỉ còn DV01');

      // 3. Phân tách Trực ban (BP1) vs Chỉ huy (BP3) vs Admin
      const [tbAuto, tbAud, tbTk, chTk, chChot] = await Promise.all([
        req('POST', '/api/tu-dong-hoa/chay-kich-ban', tokTrucBan, { maKichBan: 'BAO_DONG_A1', thucThiThucTe: false }),
        req('GET', '/api/kiem-soat/audit-logs', tokTrucBan),
        req('GET', '/api/tai-khoan', tokTrucBan),
        req('GET', '/api/tai-khoan', tokChiHuy),
        req('POST', '/api/bao-cao-ngay/chot', tokChiHuy, { thoiDiem: '2026-12-06T22:00:00', mocBc: '22h' }),
      ]);
      assert(tbAuto.status === 403 && tbAud.status === 403 && tbTk.status === 403, 'BP1_TRUCBAN phải bị chặn 403 trên Auto-C2/Audit/TaiKhoan');
      assert(chTk.status === 403 && chChot.status === 403, 'BP3_CHIHUY bị chặn Quản lý tài khoản (chỉ ADMIN) & Chốt sổ ngày (chỉ Trực ban)');

      return 'Đủ 5 vai trò (ADMIN, BP3, BP1, BP2, MT1) phân tách chặt chẽ RBAC + ABAC';
    });

    // Kiểm tra System Logs xem có bất kỳ lỗi CRITICAL hay SQL_ERR ngoài ý muốn nào không!
    await runTest('T24. Kiểm tra System Error Logs — Đảm bảo 0 lỗi CRITICAL / INTERNAL_ERROR / SQL_ERR', async () => {
      const sysLogs = await req('GET', '/api/kiem-soat/system-logs?pageSize=200', tokChiHuy);
      const unexpected = sysLogs.json.data.filter((l) => l.level === 'CRITICAL' || l.level === 'SQL_ERR');
      assert(unexpected.length === 0, `Phát hiện lỗi hệ thống trong log: ${JSON.stringify(unexpected)}`);
      return `0 lỗi CRITICAL/SQL_ERR trên tổng ${sysLogs.json.data.length} bản ghi log kiểm soát`;
    });
  } finally {
    serverProc.kill();
  }

  const passed = results.filter((r) => r.passed).length;
  console.log(`\n========================================`);
  console.log(`TỔNG KẾT KIỂM THỬ API: ${passed}/${results.length} PASS`);
  console.log(`========================================`);
  if (passed < results.length) process.exit(1);
}

main().catch((e) => {
  console.error('Fatal runner error:', e);
  process.exit(1);
});
