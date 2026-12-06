import React, { useEffect, useState } from 'react';
import { QrCode, Cpu, ShieldCheck, Gauge, Lock, Download } from 'lucide-react';
import { api, offlineStorage, UserInfo } from '../api/client';
import { DataTable } from '../components/shared/DataTable';
import { FormModal, FormField, StatusBadge, inputCls } from '../components/shared/FormModal';

export function NangCaoView({
  section,
  user,
  notify,
}: {
  section: 'dss' | 'isr-auto' | 'security';
  user: UserInfo;
  notify: (m: string, t?: 'ok' | 'err') => void;
}) {
  const [loading, setLoading] = useState(false);

  // DSS state (Mục 4.7)
  const [dssRows, setDssRows] = useState<any[]>([]);
  const [khOpen, setKhOpen] = useState(false);
  const [khForm, setKhForm] = useState({
    ngayKh: new Date().toISOString().slice(0, 10),
    madv: 'DV01',
    cheDoTruc: 'TANG_CUONG',
    noiDungKehoach: 'Huấn luyện chuyên ngành & trực SSCĐ',
    tyleComatMin: 80,
    hanmucRangoaiMax: 1,
  });

  // ISR & Auto-Command state (Mục 4.6 & 4.8)
  const [isrTab, setIsrTab] = useState<'isr' | 'auto'>('isr');
  const [isrData, setIsrData] = useState<any>(null);
  const [tsOpen, setTsOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrResult, setQrResult] = useState<any>(null);
  const [qrCode, setQrCode] = useState('QR-C159-THE-04');
  const [tsForm, setTsForm] = useState({ loaiTrinhsat: 'DIEM_DANH_DOT_XUAT', madv: 'DV01', viTri: 'Phòng tự học nhà B2', qsThucte: 2, dsChenhLech: '' });
  const [autoModal, setAutoModal] = useState<any>(null);

  // Security / Privacy / Storage / Benchmark / Offline state (Mục 4.3, 4.4, 4.9, 4.10, 4.11)
  const [secTab, setSecTab] = useState<'audit' | 'privacy' | 'storage' | 'offline'>('audit');
  const [auditData, setAuditData] = useState<any>(null);
  const [privacyData, setPrivacyData] = useState<any>(null);
  const [storageData, setStorageData] = useState<any>(null);
  const [syncLogs, setSyncLogs] = useState<any[]>([]);
  const [resultModal, setResultModal] = useState<{ title: string; data: any } | null>(null);

  const isCommand = user.vaiTro === 'ADMIN' || user.vaiTro === 'BP3_CHIHUY';

  const load = async () => {
    setLoading(true);
    try {
      if (section === 'dss') {
        const res = await api.get('/ke-hoach-dss/doi-chieu');
        setDssRows(res.data || []);
      } else if (section === 'isr-auto') {
        const res = await api.get('/isr/overview');
        setIsrData(res.data);
      } else {
        const [aud, sto, syn] = await Promise.all([
          api.get('/kiem-soat/audit-logs'),
          api.get('/kiem-soat/dung-luong-csdl'),
          api.get('/sync/logs'),
        ]);
        setAuditData(aud.data);
        setStorageData(sto.data);
        setSyncLogs(syn.data || []);
        if (isCommand) {
          const priv = await api.get('/kiem-soat/privacy-inspection');
          setPrivacyData(priv.data);
        }
      }
    } catch (e: any) {
      notify(e.message, 'err');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [section]);

  // =================== MỤC 4.7: DSS & KẾ HOẠCH VS THỰC TẾ ===================
  if (section === 'dss') {
    return (
      <div className="space-y-4">
        <DataTable
          badgeCode="MỤC 4.7 · DSS PLAN VS ACTUAL"
          title="Đối Sánh Phân Hệ Kế Hoạch Thực Hiện & Phân Hệ Thực Tế Quân Số"
          subtitle="Hệ thống hỗ trợ ra quyết định tự động tính toán độ lệch giữa định mức kế hoạch SSCĐ và quân số thực tế để đưa ra khuyến nghị chỉ huy"
          loading={loading}
          onRefresh={load}
          data={dssRows}
          primaryAction={
            isCommand
              ? {
                  label: 'Thiết lập Kế hoạch quân số',
                  onClick: () => setKhOpen(true),
                }
              : undefined
          }
          columns={[
            { key: 'donVi', header: 'Đơn vị', className: 'font-bold' },
            { key: 'cheDoTruc', header: 'Chế độ trực KH', render: (r) => <StatusBadge value={r.cheDoTruc} /> },
            { key: 'noiDungKeHoach', header: 'Nội dung kế hoạch' },
            { key: 'quanSoBienChe', header: 'Biên chế', className: 'text-center font-semibold' },
            {
              key: 'quanSoKeHoachMin',
              header: 'Định mức KH tối thiểu',
              render: (r) => (
                <span className="font-semibold">
                  {r.quanSoKeHoachMin} đ/c ({r.tyLeKeHoachMin}%)
                </span>
              ),
            },
            {
              key: 'quanSoCoMatThucTe',
              header: 'Có mặt Thực tế',
              render: (r) => (
                <span className="font-bold text-emerald-700">
                  {r.quanSoCoMatThucTe} đ/c ({r.tyLeThucTe}%)
                </span>
              ),
            },
            {
              key: 'doLechNguoi',
              header: 'Độ lệch (Thực tế - KH)',
              render: (r) => (
                <span className={`font-bold ${r.doLechNguoi < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                  {r.doLechNguoi > 0 ? `+${r.doLechNguoi}` : r.doLechNguoi} đ/c ({r.doLechPhanTram > 0 ? `+${r.doLechPhanTram}` : r.doLechPhanTram}%)
                </span>
              ),
            },
            { key: 'danhGia', header: 'Đánh giá DSS', render: (r) => <StatusBadge value={r.danhGia} /> },
            { key: 'khuyenNghiDss', header: 'Khuyến nghị hỗ trợ ra quyết định', className: 'max-w-sm text-xs' },
          ]}
        />

        <FormModal
          open={khOpen}
          onClose={() => setKhOpen(false)}
          title="Thiết lập Kế hoạch thực hiện & Định mức quân số (Mục 4.7)"
          size="md"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await api.post('/ke-hoach-dss/ke-hoach', khForm);
              notify('Đã cập nhật Kế hoạch thực hiện quân số.');
              setKhOpen(false);
              load();
            } catch (err: any) {
              notify(err.message, 'err');
            }
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Ngày kế hoạch" required>
              <input type="date" className={inputCls} value={khForm.ngayKh} onChange={(e) => setKhForm({ ...khForm, ngayKh: e.target.value })} required />
            </FormField>
            <FormField label="Đơn vị" required>
              <select className={inputCls} value={khForm.madv} onChange={(e) => setKhForm({ ...khForm, madv: e.target.value })}>
                <option value="DV01">CNTT 1</option>
                <option value="DV02">CNTT 2</option>
                <option value="DV03">CNTT 3</option>
                <option value="DV04">TLHQ</option>
                <option value="DV05">Chỉ huy c</option>
              </select>
            </FormField>
            <FormField label="Chế độ trực SSCĐ">
              <select className={inputCls} value={khForm.cheDoTruc} onChange={(e) => setKhForm({ ...khForm, cheDoTruc: e.target.value })}>
                <option value="THUONG_XUYEN">THUONG_XUYEN (Thường xuyên)</option>
                <option value="TANG_CUONG">TANG_CUONG (Tăng cường)</option>
                <option value="CAO_DIEM">CAO_DIEM (Cao điểm 100%)</option>
              </select>
            </FormField>
            <FormField label="Tỷ lệ có mặt tối thiểu (%)" required>
              <input type="number" min={50} max={100} className={inputCls} value={khForm.tyleComatMin} onChange={(e) => setKhForm({ ...khForm, tyleComatMin: Number(e.target.value) })} required />
            </FormField>
          </div>
          <FormField label="Hạn mức ra ngoài tối đa cùng lúc (người)">
            <input type="number" min={0} max={10} className={inputCls} value={khForm.hanmucRangoaiMax} onChange={(e) => setKhForm({ ...khForm, hanmucRangoaiMax: Number(e.target.value) })} />
          </FormField>
          <FormField label="Nội dung hoạt động kế hoạch" required>
            <input className={inputCls} value={khForm.noiDungKehoach} onChange={(e) => setKhForm({ ...khForm, noiDungKehoach: e.target.value })} required />
          </FormField>
        </FormModal>
      </div>
    );
  }

  // =================== MỤC 4.6 ISR & MỤC 4.8 TỰ ĐỘNG HÓA ===================
  if (section === 'isr-auto') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setIsrTab('isr')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold ${isrTab === 'isr' ? 'bg-emerald-700 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
            >
              Mục 4.6 · Trung tâm ISR (Trinh sát - Giám sát - Tình báo)
            </button>
            <button
              type="button"
              onClick={() => setIsrTab('auto')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold ${isrTab === 'auto' ? 'bg-emerald-700 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
            >
              Mục 4.8 · Phương án Tự động hóa chỉ huy toàn bộ
            </button>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setQrResult(null);
                setQrOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
            >
              <QrCode className="w-4 h-4" /> Quét QR Thẻ (R)
            </button>
            <button
              type="button"
              onClick={async () => {
                const res = await api.post('/tu-dong-hoa/chay-kich-ban', { maKichBan: 'BAO_DONG_A1', thucThiThucTe: false });
                setAutoModal(res.data);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-xl shadow-xs"
            >
              <Cpu className="w-4 h-4" /> Chạy Tự động hóa Chỉ huy (Mục 4.8)
            </button>
          </div>
        </div>

        {isrTab === 'isr' ? (
          <div className="space-y-5">
            <DataTable
              badgeCode="4.6 · R (RECONNAISSANCE)"
              title="Lịch Sử Trinh Sát Điểm Danh Đột Xuất & Quét Thẻ Cổng Kiểm Soát"
              loading={loading}
              onRefresh={load}
              data={isrData?.reconnaissance || []}
              primaryAction={{
                label: 'Tạo đợt điểm danh đột xuất',
                onClick: () => setTsOpen(true),
              }}
              columns={[
                { key: 'madot', header: 'Mã đợt', className: 'font-mono font-bold text-xs' },
                { key: 'thoigian', header: 'Thời gian' },
                { key: 'loai_trinhsat', header: 'Hình thức', render: (r) => <StatusBadge value={r.loai_trinhsat} /> },
                { key: 'tendv', header: 'Đơn vị' },
                { key: 'vi_tri', header: 'Vị trí kiểm tra' },
                { key: 'qs_hethong', header: 'QS Hệ thống', className: 'text-center font-semibold' },
                { key: 'qs_thucte', header: 'Đếm thực tế', className: 'text-center font-bold' },
                { key: 'ket_luan', header: 'Kết luận đối chiếu', className: 'font-medium' },
              ]}
            />

            <DataTable
              badgeCode="4.6 · S & I (SURVEILLANCE & INTELLIGENCE)"
              title="Cảnh Báo Giám Sát Thời Gian Thực & Phát Hiện Phân Tích Tình Báo"
              subtitle="Phát hiện tự động cụm dịch tễ (sốt/cúm theo lớp), quân nhân quá giờ hẹn về và tần suất vi phạm kỷ luật giờ giấc"
              loading={loading}
              data={isrData?.canhBao || []}
              columns={[
                { key: 'macb', header: 'Mã CB', className: 'font-mono font-bold text-xs' },
                { key: 'phan_loai_isr', header: 'Phân hệ', render: (r) => <StatusBadge value={r.phan_loai_isr} /> },
                { key: 'muc_do', header: 'Mức độ', render: (r) => <StatusBadge value={r.muc_do} /> },
                { key: 'tieu_de', header: 'Tiêu đề phát hiện', className: 'font-semibold' },
                { key: 'noi_dung', header: 'Phân tích chi tiết', className: 'max-w-sm text-xs' },
                { key: 'de_xuat_xuly', header: 'Đề xuất chỉ huy', className: 'max-w-xs text-xs text-emerald-800' },
                {
                  key: 'da_xuly',
                  header: 'Trạng thái',
                  render: (r) =>
                    r.da_xuly ? (
                      <StatusBadge value="DA_VE" />
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          await api.post(`/isr/canh-bao/${r.macb}/xu-ly`);
                          notify('Đã đánh dấu xử lý cảnh báo ISR.');
                          load();
                        }}
                        className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-800 rounded-lg"
                      >
                        Xác nhận xử lý
                      </button>
                    ),
                },
              ]}
            />
          </div>
        ) : (
          <DataTable
            badgeCode="4.8 · INTELLIGENCE DISCIPLINE RANKING"
            title="Dữ Liệu Lõi Đánh Giá Chấp Hành Giờ Giấc Phục Vụ Suy Diễn Tự Động Hóa Chỉ Huy"
            subtitle="Bấm nút 'Chạy Tự động hóa Chỉ huy (Mục 4.8)' phía trên để kích hoạt mô phỏng xử lý 4 bước không cần con người & xem bảng phản biện"
            data={isrData?.intelligence?.thongKeKyLuatGio || []}
            columns={[
              { key: 'maqn', header: 'Mã QN', className: 'font-mono font-bold text-xs' },
              { key: 'hoten', header: 'Họ và tên', className: 'font-semibold' },
              { key: 'lop', header: 'Đơn vị / Lớp' },
              { key: 'tongLuotRaNgoai', header: 'Tổng lượt ra ngoài', className: 'text-center' },
              { key: 'soLanViPhamGio', header: 'Số lần về muộn / quá giờ', className: 'text-center font-bold text-rose-600' },
            ]}
          />
        )}

        {/* Modal Điểm danh đột xuất */}
        <FormModal
          open={tsOpen}
          onClose={() => setTsOpen(false)}
          title="Ghi nhận Đợt điểm danh trinh sát đột xuất (Reconnaissance)"
          size="md"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const res = await api.post('/isr/trinh-sat', tsForm);
              notify(res.message || 'Đã ghi nhận đợt điểm danh trinh sát.');
              setTsOpen(false);
              load();
            } catch (err: any) {
              notify(err.message, 'err');
            }
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Đơn vị kiểm tra" required>
              <select className={inputCls} value={tsForm.madv} onChange={(e) => setTsForm({ ...tsForm, madv: e.target.value })}>
                <option value="DV01">CNTT 1</option>
                <option value="DV02">CNTT 2</option>
                <option value="DV03">CNTT 3</option>
                <option value="DV04">TLHQ</option>
              </select>
            </FormField>
            <FormField label="Quân số đếm thực tế tại chỗ" required>
              <input type="number" min={0} className={inputCls} value={tsForm.qsThucte} onChange={(e) => setTsForm({ ...tsForm, qsThucte: Number(e.target.value) })} required />
            </FormField>
          </div>
          <FormField label="Vị trí kiểm tra đột xuất" required>
            <input className={inputCls} value={tsForm.viTri} onChange={(e) => setTsForm({ ...tsForm, viTri: e.target.value })} required />
          </FormField>
        </FormModal>

        {/* Modal Quét QR thẻ */}
        <FormModal
          open={qrOpen}
          onClose={() => setQrOpen(false)}
          title="Trinh sát Quét mã QR Thẻ ra ngoài tại Cổng trực ban"
          size="md"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const res = await api.post('/isr/quet-qr-the', { maQrHoacSoThe: qrCode, hanhDong: 'KIEM_TRA' });
              setQrResult(res.data);
            } catch (err: any) {
              notify(err.message, 'err');
            }
          }}
          submitLabel="Quét kiểm tra"
        >
          <FormField label="Mã QR hoặc Số thẻ" required>
            <input className={inputCls} value={qrCode} onChange={(e) => setQrCode(e.target.value)} placeholder="VD: QR-C159-THE-04 hoặc T04" required />
          </FormField>
          {qrResult && (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
              <p><strong>Thẻ:</strong> {qrResult.card.sothe} ({qrResult.card.ma_qr}) — <StatusBadge value={qrResult.card.tinhtrang} /></p>
              {qrResult.luotDangSuDung ? (
                <p className="text-amber-800">
                  <strong>Người đang giữ:</strong> {qrResult.luotDangSuDung.hoten} ({qrResult.luotDangSuDung.lop}) · Hẹn về: {qrResult.luotDangSuDung.tghenve}
                </p>
              ) : (
                <p className="text-emerald-700">Thẻ đang lưu tại tủ trực ban, không có quân nhân mang ra ngoài.</p>
              )}
            </div>
          )}
        </FormModal>

        {/* Modal Kết quả Tự động hóa chỉ huy & Phản biện (Mục 4.8) */}
        <FormModal
          open={!!autoModal}
          onClose={() => setAutoModal(null)}
          title="Mô phỏng Phương án Tự động hóa Chỉ huy Toàn bộ & Phản biện (Mục 4.8)"
          subtitle="Minh họa chu trình tự động khép kín không có can thiệp con người và phân tích các giới hạn thực tế"
          size="2xl"
          hideFooter
        >
          {autoModal && (
            <div className="space-y-4 text-xs">
              <div className="flex items-center justify-between p-3 rounded-xl bg-indigo-50 border border-indigo-200">
                <span className="font-bold text-indigo-950">Chế độ hiện tại: {autoModal.cheDo}</span>
                {!autoModal.autoSophieu && isCommand && (
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await api.post('/tu-dong-hoa/chay-kich-ban', { maKichBan: 'BAO_DONG_A1', thucThiThucTe: true });
                      setAutoModal(res.data);
                      notify(`Đã tự động tạo phiếu huy động thật ${res.data.autoSophieu} trong CSDL!`);
                    }}
                    className="px-3 py-1.5 bg-indigo-700 text-white font-semibold rounded-lg hover:bg-indigo-800"
                  >
                    Thực thi ghi Phiếu huy động thật vào CSDL
                  </button>
                )}
              </div>

              <div className="space-y-2">
                <p className="font-bold text-slate-900 uppercase">I. Các bước hệ thống tự động xử lý (Zero-Human-Intervention)</p>
                {(autoModal.cacBuocXuLy || []).map((b: any) => (
                  <div key={b.buoc} className="p-3 rounded-xl border border-slate-200 bg-white">
                    <p className="font-bold text-emerald-800">Bước {b.buoc}: {b.tenBuoc}</p>
                    <p className="text-slate-700 mt-1">{b.ketQua}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <p className="font-bold text-rose-800 uppercase">II. Phản biện: Điểm yếu & Rủi ro khi loại bỏ hoàn toàn con người</p>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {(autoModal.phanBienRuiRo || []).map((r: any, idx: number) => (
                    <div key={idx} className="p-3 rounded-xl border border-rose-200 bg-rose-50/50">
                      <p className="font-bold text-rose-900">{r.nhomRuiRo}</p>
                      <p className="text-slate-700 mt-1">{r.phanTich}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                <p className="font-bold text-amber-900 mb-1">III. Các điểm chốt bắt buộc cần người chỉ huy xác nhận trong thực tế (Human-in-the-loop):</p>
                <ul className="list-disc pl-5 space-y-1 text-slate-800">
                  {(autoModal.diemCanConNguoiXacNhan || []).map((d: string, i: number) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </FormModal>
      </div>
    );
  }

  // =================== MỤC 4.3, 4.4, 4.9, 4.10, 4.11 ===================
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex gap-2 flex-wrap">
          {[
            { id: 'audit', label: '4.4 · Nhật ký Hash-Chain SHA-256' },
            ...(isCommand ? [{ id: 'privacy', label: '4.11 · Mã hóa Quyền riêng tư AES-256' }] : []),
            { id: 'storage', label: '4.3 · Đánh giá Dung lượng CSDL' },
            { id: 'offline', label: '4.10 · Đồng bộ Offline & Chịu tải' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSecTab(t.id as any)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold ${secTab === t.id ? 'bg-emerald-700 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex gap-2 flex-wrap">
          <button
            type="button"
            onClick={async () => {
              const res = await api.post('/kiem-soat/demo-lo-hong', { loaiKichBan: 'RACE_CONDITION_CAP_THE' });
              setResultModal({ title: 'Mục 4.9 — Kiểm chứng Chống Race Condition (10 luồng song song)', data: res.data });
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-700" /> Demo Chặn Lỗ Hổng (4.9)
          </button>
          <button
            type="button"
            onClick={async () => {
              const res = await api.post('/kiem-soat/benchmark?concurrentRequests=40');
              setResultModal({ title: 'Mục 4.10 — Kết quả Kiểm thử Chịu tải 40 truy vấn đồng thời', data: res.data });
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-900 rounded-xl"
          >
            <Gauge className="w-4 h-4" /> Chạy Benchmark Chịu Tải (4.10)
          </button>
        </div>
      </div>

      {secTab === 'audit' && (
        <DataTable
          badgeCode={`HASH-CHAIN: ${auditData?.verification?.isValid ? 'TOÀN VẸN 100%' : 'PHÁT HIỆN CAN THIỆP'}`}
          title="Nhật Ký Kiểm Soát Truy Cập & Chuỗi Băm Toàn Vẹn Liên Hoàn (Mục 4.4)"
          subtitle={`Tổng bản ghi: ${auditData?.verification?.totalRecords ?? 0} · Mã băm đỉnh chuỗi: ${auditData?.verification?.lastChainHash || '—'}`}
          loading={loading}
          onRefresh={load}
          data={auditData?.logs || []}
          columns={[
            { key: 'id', header: 'ID', className: 'font-mono text-xs font-bold' },
            { key: 'thoigian', header: 'Thời điểm' },
            { key: 'username', header: 'Tài khoản', className: 'font-semibold' },
            { key: 'vaitro', header: 'Vai trò', render: (r) => <StatusBadge value={r.vaitro} /> },
            { key: 'hanhdong', header: 'Hành động', className: 'font-mono text-xs font-semibold' },
            { key: 'bang_tacdong', header: 'Bảng' },
            { key: 'khoa_ban_ghi', header: 'Khóa' },
            { key: 'chi_tiet', header: 'Chi tiết' },
            {
              key: 'curr_hash',
              header: 'SHA-256 Chain',
              render: (r) => <span className="font-mono text-[11px] text-slate-500">{String(r.curr_hash).slice(0, 14)}...</span>,
            },
          ]}
        />
      )}

      {secTab === 'privacy' && isCommand && (
        <div className="space-y-5">
          <DataTable
            badgeCode="MỤC 4.11 · AES-256-GCM"
            title="Đối Chiếu Dữ Liệu Vật Lý Đã Mã Hóa Trong Bảng QUANNHAN (Bảo Vệ Kể Cả Khi Lộ CSDL)"
            subtitle={privacyData?.thuatToan}
            data={privacyData?.mauBangQuanNhan || []}
            extraActions={[
              {
                label: 'Xuất dữ liệu Giả danh hóa (Pseudonymized)',
                icon: <Download className="w-4 h-4" />,
                onClick: async () => {
                  const res = await api.get('/kiem-soat/export-pseudonymized');
                  setResultModal({ title: 'Mục 4.11 — Dữ liệu thống kê đã Giả danh hóa (Không lộ danh tính quân nhân)', data: res.data });
                },
              },
            ]}
            columns={[
              { key: 'maqn', header: 'Mã QN', className: 'font-mono font-bold' },
              { key: 'hoten', header: 'Họ tên' },
              {
                key: 'sdtMaHoaVatLy',
                header: 'Cột sdt_enc lưu trên đĩa (AES-256-GCM)',
                render: (r) => (
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded">
                    <Lock className="w-3 h-3" /> {String(r.sdtMaHoaVatLy || '').slice(0, 32)}...
                  </span>
                ),
              },
              {
                key: 'blindIndexTraCuu',
                header: 'Blind Index HMAC-SHA256',
                render: (r) => <span className="font-mono text-[11px] text-slate-500">{String(r.blindIndexTraCuu || '').slice(0, 20)}...</span>,
              },
            ]}
          />

          <DataTable
            badgeCode="MỤC 4.11 · Y TẾ BẢO MẬT"
            title="Mã Hóa Bệnh Án Nhạy Cảm Trong Bảng DANGKYKHAMBENH"
            data={privacyData?.mauBangKhamBenh || []}
            columns={[
              { key: 'makb', header: 'Mã KB', className: 'font-mono font-bold' },
              { key: 'maqn', header: 'Mã QN' },
              { key: 'muc_riengtu', header: 'Mức riêng tư', render: (r) => <StatusBadge value={r.muc_riengtu} /> },
              { key: 'hienThiBangVatLy', header: 'Hiển thị cột thường' },
              {
                key: 'banMaAes256Gcm',
                header: 'Bản mã AES-256-GCM (canbenh_enc)',
                render: (r) => <span className="font-mono text-[11px] text-emerald-800">{String(r.banMaAes256Gcm || '').slice(0, 38)}...</span>,
              },
            ]}
          />
        </div>
      )}

      {secTab === 'storage' && (
        <DataTable
          badgeCode="MỤC 4.3 · DUNG LƯỢNG CSDL"
          title="Bảng Tính Toán Dung Lượng Sử Dụng CSDL Sau 365 Ngày Và 5 Năm"
          subtitle={`${storageData?.congThuc || ''} · Tổng 1 năm (kèm Log & Backup): ${storageData?.tongHop?.tongHeThong1NamKemBackupMB ?? 0} MB · Tổng 5 năm: ${storageData?.tongHop?.tongHeThong5NamKemBackupMB ?? 0} MB`}
          data={storageData?.chiTietTheoBang || []}
          columns={[
            { key: 'tenBang', header: 'Tên bảng quan hệ', className: 'font-mono font-bold text-xs' },
            { key: 'yNghia', header: 'Ý nghĩa lưu trữ' },
            { key: 'kichThuocBanGhiBytes', header: 'Kích thước 1 dòng (Bytes)', className: 'text-center' },
            { key: 'banGhiMoiNgay', header: 'Số bản ghi / ngày', className: 'text-center' },
            { key: 'dungLuong1NamKB', header: 'Sau 365 ngày (KB)', className: 'text-right font-semibold' },
            { key: 'dungLuong5NamMB', header: 'Sau 5 năm (MB)', className: 'text-right font-bold text-emerald-800' },
          ]}
        />
      )}

      {secTab === 'offline' && (
        <DataTable
          badgeCode="MỤC 4.10 · OFFLINE SYNC LOG"
          title="Lịch Sử Đồng Bộ Hàng Đợi Mất Kết Nối & Xử Lý Xung Đột (Idempotency)"
          subtitle={`Số thao tác đang nằm trong hàng đợi trình duyệt hiện tại: ${offlineStorage.getQueue().length}`}
          data={syncLogs}
          onRefresh={load}
          columns={[
            { key: 'idempotency_key', header: 'Idempotency Key', className: 'font-mono text-xs' },
            { key: 'loai_thaotac', header: 'Loại thao tác', className: 'font-semibold' },
            { key: 'client_timestamp', header: 'Thời điểm Offline' },
            { key: 'server_timestamp', header: 'Thời điểm Đồng bộ' },
            { key: 'username', header: 'Người thực hiện' },
            { key: 'trangthai_sync', header: 'Kết quả', render: (r) => <StatusBadge value={r.trangthai_sync} /> },
            { key: 'thongbao_xungdot', header: 'Chi tiết xung đột (nếu có)', className: 'text-rose-700 text-xs' },
          ]}
        />
      )}

      <FormModal open={!!resultModal} onClose={() => setResultModal(null)} title={resultModal?.title || ''} size="lg" hideFooter>
        <pre className="p-4 rounded-xl bg-slate-900 text-emerald-300 text-xs overflow-x-auto leading-relaxed">
          {JSON.stringify(resultModal?.data, null, 2)}
        </pre>
      </FormModal>
    </div>
  );
}
