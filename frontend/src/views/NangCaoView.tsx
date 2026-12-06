import React, { useEffect, useState } from 'react';
import { QrCode, Cpu, ShieldCheck, Gauge, Lock, Download } from 'lucide-react';
import { api, localDateInput, offlineStorage, UserInfo } from '../api/client';
import { DataTable, PagedMeta, buildPagedUrl, normalizeMeta } from '../components/shared/DataTable';
import { FormModal, FormField, StatusBadge, getDisplayLabel, inputCls } from '../components/shared/FormModal';

const EMPTY_META: PagedMeta = { page: 1, pageSize: 10, total: 0, totalPages: 1 };

function formatActionLabel(raw?: string | null): string {
  if (!raw) return '—';
  const cleaned = raw.replace(/^\d+\.\d+\.\d+_/, '').replace(/^4\.\d+_/, '');
  return cleaned
    .toLowerCase()
    .split('_')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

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
  const [donViOptions, setDonViOptions] = useState<any[]>([]);

  // Kế hoạch & Đối chiếu state
  const [dssRows, setDssRows] = useState<any[]>([]);
  const [dssPage, setDssPage] = useState(1);
  const [dssSearch, setDssSearch] = useState('');
  const [dssMeta, setDssMeta] = useState<PagedMeta>(EMPTY_META);

  const [khOpen, setKhOpen] = useState(false);
  const [khForm, setKhForm] = useState({
    ngayKh: localDateInput(),
    madv: 'DV01',
    cheDoTruc: 'TANG_CUONG',
    noiDungKehoach: 'Huấn luyện chuyên ngành & trực sẵn sàng chiến đấu',
    tyleComatMin: 80,
    hanmucRangoaiMax: 1,
  });

  // Giám sát & Tự động hóa state
  const [isrTab, setIsrTab] = useState<'isr' | 'auto'>('isr');
  const [reconRows, setReconRows] = useState<any[]>([]);
  const [tsPage, setTsPage] = useState(1);
  const [tsSearch, setTsSearch] = useState('');
  const [tsMeta, setTsMeta] = useState<PagedMeta>(EMPTY_META);

  const [alertRows, setAlertRows] = useState<any[]>([]);
  const [cbPage, setCbPage] = useState(1);
  const [cbSearch, setCbSearch] = useState('');
  const [cbMeta, setCbMeta] = useState<PagedMeta>(EMPTY_META);

  const [kyLuatRows, setKyLuatRows] = useState<any[]>([]);
  const [klPage, setKlPage] = useState(1);
  const [klSearch, setKlSearch] = useState('');
  const [klMeta, setKlMeta] = useState<PagedMeta>(EMPTY_META);

  const [tsOpen, setTsOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrResult, setQrResult] = useState<any>(null);
  const [qrCode, setQrCode] = useState('QR-C159-THE-04');
  const [tsForm, setTsForm] = useState({ loaiTrinhsat: 'DIEM_DANH_DOT_XUAT', madv: 'DV01', viTri: 'Phòng tự học nhà B2', qsThucte: 2, dsChenhLech: '' });
  const [autoModal, setAutoModal] = useState<any>(null);

  // An toàn / Riêng tư / Dung lượng / Đồng bộ state
  const [secTab, setSecTab] = useState<'audit' | 'privacy' | 'storage' | 'offline'>('audit');
  const [auditData, setAuditData] = useState<any>(null);
  const [auditPage, setAuditPage] = useState(1);
  const [auditSearch, setAuditSearch] = useState('');
  const [auditMeta, setAuditMeta] = useState<PagedMeta>(EMPTY_META);

  const [privacyData, setPrivacyData] = useState<any>(null);

  const [storageData, setStorageData] = useState<any>(null);
  const [stoPage, setStoPage] = useState(1);
  const [stoSearch, setStoSearch] = useState('');
  const [stoMeta, setStoMeta] = useState<PagedMeta>(EMPTY_META);

  const [syncLogs, setSyncLogs] = useState<any[]>([]);
  const [syncPage, setSyncPage] = useState(1);
  const [syncSearch, setSyncSearch] = useState('');
  const [syncMeta, setSyncMeta] = useState<PagedMeta>(EMPTY_META);

  const [resultModal, setResultModal] = useState<{ title: string; data: any } | null>(null);

  const isCommand = user.vaiTro === 'ADMIN' || user.vaiTro === 'BP3_CHIHUY';

  const loadDonViOptions = async () => {
    try {
      const res = await api.get('/don-vi?pageSize=200');
      setDonViOptions(res.data || []);
    } catch {
      // Surfacing handled by main view loader
    }
  };

  const loadDss = async (p = dssPage, s = dssSearch) => {
    const res = await api.get(buildPagedUrl('/ke-hoach-dss/doi-chieu', p, s));
    setDssRows(res.data || []);
    setDssMeta(normalizeMeta(res.meta, p, (res.data || []).length));
  };

  const loadRecon = async (p = tsPage, s = tsSearch) => {
    const res = await api.get(buildPagedUrl('/isr/trinh-sat', p, s));
    setReconRows(res.data || []);
    setTsMeta(normalizeMeta(res.meta, p, (res.data || []).length));
  };

  const loadAlerts = async (p = cbPage, s = cbSearch) => {
    const res = await api.get(buildPagedUrl('/isr/canh-bao', p, s));
    setAlertRows(res.data || []);
    setCbMeta(normalizeMeta(res.meta, p, (res.data || []).length));
  };

  const loadKyLuat = async (p = klPage, s = klSearch) => {
    const res = await api.get(buildPagedUrl('/isr/ky-luat-gio', p, s));
    setKyLuatRows(res.data || []);
    setKlMeta(normalizeMeta(res.meta, p, (res.data || []).length));
  };

  const loadAudit = async (p = auditPage, s = auditSearch) => {
    const res = await api.get(buildPagedUrl('/kiem-soat/audit-logs', p, s));
    setAuditData(res.data);
    setAuditMeta(normalizeMeta(res.meta, p, (res.data?.logs || []).length));
  };

  const loadStorage = async (p = stoPage, s = stoSearch) => {
    const res = await api.get(buildPagedUrl('/kiem-soat/dung-luong-csdl', p, s));
    setStorageData(res.data);
    setStoMeta(normalizeMeta(res.meta, p, (res.data?.chiTietTheoBang || []).length));
  };

  const loadSync = async (p = syncPage, s = syncSearch) => {
    const res = await api.get(buildPagedUrl('/sync/logs', p, s));
    setSyncLogs(res.data || []);
    setSyncMeta(normalizeMeta(res.meta, p, (res.data || []).length));
  };

  const load = async () => {
    setLoading(true);
    try {
      await loadDonViOptions();
      if (section === 'dss') {
        await loadDss();
      } else if (section === 'isr-auto') {
        await Promise.all([loadRecon(), loadAlerts(), loadKyLuat()]);
      } else {
        await Promise.all([loadAudit(), loadStorage(), loadSync()]);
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

  useEffect(() => {
    if (section !== 'dss') return;
    setLoading(true);
    loadDss(dssPage, dssSearch).catch((e: any) => notify(e.message, 'err')).finally(() => setLoading(false));
  }, [dssPage, dssSearch]);

  useEffect(() => {
    if (section !== 'isr-auto') return;
    setLoading(true);
    loadRecon(tsPage, tsSearch).catch((e: any) => notify(e.message, 'err')).finally(() => setLoading(false));
  }, [tsPage, tsSearch]);

  useEffect(() => {
    if (section !== 'isr-auto') return;
    setLoading(true);
    loadAlerts(cbPage, cbSearch).catch((e: any) => notify(e.message, 'err')).finally(() => setLoading(false));
  }, [cbPage, cbSearch]);

  useEffect(() => {
    if (section !== 'isr-auto') return;
    setLoading(true);
    loadKyLuat(klPage, klSearch).catch((e: any) => notify(e.message, 'err')).finally(() => setLoading(false));
  }, [klPage, klSearch]);

  useEffect(() => {
    if (section !== 'security') return;
    setLoading(true);
    loadAudit(auditPage, auditSearch).catch((e: any) => notify(e.message, 'err')).finally(() => setLoading(false));
  }, [auditPage, auditSearch]);

  useEffect(() => {
    if (section !== 'security') return;
    setLoading(true);
    loadStorage(stoPage, stoSearch).catch((e: any) => notify(e.message, 'err')).finally(() => setLoading(false));
  }, [stoPage, stoSearch]);

  useEffect(() => {
    if (section !== 'security') return;
    setLoading(true);
    loadSync(syncPage, syncSearch).catch((e: any) => notify(e.message, 'err')).finally(() => setLoading(false));
  }, [syncPage, syncSearch]);

  // =================== KẾ HOẠCH & HỖ TRỢ RA QUYẾT ĐỊNH ===================
  if (section === 'dss') {
    return (
      <div className="space-y-4">
        <DataTable
          title="Đối Sánh Kế Hoạch Quân Số & Thực Tế"
          subtitle="Tự động tính toán độ lệch giữa định mức kế hoạch và quân số thực tế để đưa ra khuyến nghị chỉ huy"
          loading={loading}
          onRefresh={() => loadDss()}
          data={dssRows}
          onSearchChange={(q) => {
            setDssSearch(q);
            setDssPage(1);
          }}
          serverPagination={{
            ...dssMeta,
            onPageChange: (p) => setDssPage(p),
          }}
          primaryAction={
            isCommand
              ? {
                  label: 'Thiết lập Kế hoạch quân số',
                  onClick: () => setKhOpen(true),
                }
              : undefined
          }
          columns={[
            { key: 'stt', header: 'STT', className: 'w-14 text-center font-semibold', render: (_r, i) => i + 1 },
            { key: 'donVi', header: 'Đơn vị', className: 'font-bold' },
            { key: 'cheDoTruc', header: 'Chế độ trực KH', render: (r) => <StatusBadge value={r.cheDoTruc} /> },
            { key: 'noiDungKeHoach', header: 'Nội dung kế hoạch' },
            { key: 'quanSoBienChe', header: 'Biên chế', className: 'text-center font-semibold' },
            {
              key: 'quanSoKeHoachMin',
              header: 'Định mức tối thiểu',
              render: (r) => (
                <span className="font-semibold">
                  {r.quanSoKeHoachMin} đ/c ({r.tyLeKeHoachMin}%)
                </span>
              ),
            },
            {
              key: 'quanSoCoMatThucTe',
              header: 'Có mặt thực tế',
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
            { key: 'danhGia', header: 'Đánh giá', render: (r) => <StatusBadge value={r.danhGia} /> },
            { key: 'khuyenNghiDss', header: 'Khuyến nghị chỉ huy', className: 'max-w-sm text-xs' },
          ]}
        />

        <FormModal
          open={khOpen}
          onClose={() => setKhOpen(false)}
          title="Thiết lập Kế hoạch thực hiện & Định mức quân số"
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
                {donViOptions.map((d) => (
                  <option key={d.madv} value={d.madv}>
                    {d.tendv}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Chế độ trực">
              <select className={inputCls} value={khForm.cheDoTruc} onChange={(e) => setKhForm({ ...khForm, cheDoTruc: e.target.value })}>
                <option value="THUONG_XUYEN">Thường xuyên</option>
                <option value="TANG_CUONG">Tăng cường</option>
                <option value="CAO_DIEM">Cao điểm 100%</option>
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

  // =================== GIÁM SÁT & TỰ ĐỘNG HÓA ===================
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
              Trung tâm Giám sát & Cảnh báo
            </button>
            <button
              type="button"
              onClick={() => setIsrTab('auto')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold ${isrTab === 'auto' ? 'bg-emerald-700 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
            >
              Điều phối tự động chỉ huy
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
              <QrCode className="w-4 h-4" /> Quét mã thẻ ra ngoài
            </button>
            <button
              type="button"
              onClick={async () => {
                const res = await api.post('/tu-dong-hoa/chay-kich-ban', { maKichBan: 'BAO_DONG_A1', thucThiThucTe: false });
                setAutoModal(res.data);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-xl shadow-xs"
            >
              <Cpu className="w-4 h-4" /> Chạy mô phỏng Điều phối tự động
            </button>
          </div>
        </div>

        {isrTab === 'isr' ? (
          <div className="space-y-5">
            <DataTable
              title="Lịch Sử Kiểm Tra Điểm Danh Đột Xuất & Quét Thẻ Cổng Kiểm Soát"
              loading={loading}
              onRefresh={() => loadRecon()}
              data={reconRows}
              onSearchChange={(q) => {
                setTsSearch(q);
                setTsPage(1);
              }}
              serverPagination={{
                ...tsMeta,
                onPageChange: (p) => setTsPage(p),
              }}
              primaryAction={{
                label: 'Tạo đợt điểm danh đột xuất',
                onClick: () => setTsOpen(true),
              }}
              columns={[
                { key: 'stt', header: 'STT', className: 'w-14 text-center font-semibold', render: (_r, i) => i + 1 },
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
              title="Cảnh Báo Giám Sát Thời Gian Thực & Phát Hiện Bất Thường"
              subtitle="Tự động phát hiện cụm dịch tễ theo lớp, quân nhân quá giờ hẹn về và tần suất vi phạm giờ giấc"
              loading={loading}
              onRefresh={() => loadAlerts()}
              data={alertRows}
              onSearchChange={(q) => {
                setCbSearch(q);
                setCbPage(1);
              }}
              serverPagination={{
                ...cbMeta,
                onPageChange: (p) => setCbPage(p),
              }}
              columns={[
                { key: 'stt', header: 'STT', className: 'w-14 text-center font-semibold', render: (_r, i) => i + 1 },
                { key: 'phan_loai_isr', header: 'Phân loại', render: (r) => <StatusBadge value={r.phan_loai_isr} /> },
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
                          notify('Đã xác nhận xử lý cảnh báo.');
                          loadAlerts();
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
            title="Bảng Thống Kê Chấp Hành Giờ Giấc Ra Vào"
            subtitle="Bấm nút 'Chạy mô phỏng Điều phối tự động' phía trên để chạy kịch bản tự động hóa 4 bước kèm phân tích phản biện"
            loading={loading}
            onRefresh={() => loadKyLuat()}
            data={kyLuatRows}
            onSearchChange={(q) => {
              setKlSearch(q);
              setKlPage(1);
            }}
            serverPagination={{
              ...klMeta,
              onPageChange: (p) => setKlPage(p),
            }}
            columns={[
              { key: 'stt', header: 'STT', className: 'w-14 text-center font-semibold', render: (_r, i) => i + 1 },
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
          title="Ghi nhận Đợt điểm danh đột xuất"
          size="md"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const res = await api.post('/isr/trinh-sat', tsForm);
              notify(res.message || 'Đã ghi nhận đợt điểm danh đột xuất.');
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
                {donViOptions.map((d) => (
                  <option key={d.madv} value={d.madv}>
                    {d.tendv}
                  </option>
                ))}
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
          title="Kiểm tra thẻ ra ngoài tại Cổng trực ban"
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
            <input className={inputCls} value={qrCode} onChange={(e) => setQrCode(e.target.value)} placeholder="VD: T04" required />
          </FormField>
          {qrResult && (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
              <p><strong>Thẻ:</strong> {qrResult.card.sothe} — <StatusBadge value={qrResult.card.tinhtrang} /></p>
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

        {/* Modal Kết quả Điều phối tự động & Phản biện */}
        <FormModal
          open={!!autoModal}
          onClose={() => setAutoModal(null)}
          title="Mô phỏng Phương án Điều phối Tự động & Phân tích Phản biện"
          subtitle="Minh họa chu trình tự động hoàn toàn và phân tích các giới hạn cần con người kiểm soát"
          size="2xl"
          hideFooter
        >
          {autoModal && (
            <div className="space-y-4 text-xs">
              <div className="flex items-center justify-between p-3 rounded-xl bg-indigo-50 border border-indigo-200">
                <span className="font-bold text-indigo-950">
                  Chế độ hiện tại: {autoModal.cheDo === 'THUC_THI_CSDL' ? 'Thực thi lưu hệ thống' : 'Mô phỏng an toàn'}
                </span>
                {!autoModal.autoSophieu && isCommand && (
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await api.post('/tu-dong-hoa/chay-kich-ban', { maKichBan: 'BAO_DONG_A1', thucThiThucTe: true });
                      setAutoModal(res.data);
                      notify('Đã tạo nhiệm vụ điều phối trong hệ thống!');
                    }}
                    className="px-3 py-1.5 bg-indigo-700 text-white font-semibold rounded-lg hover:bg-indigo-800"
                  >
                    Thực thi tạo nhiệm vụ vào hệ thống
                  </button>
                )}
              </div>

              <div className="space-y-2">
                <p className="font-bold text-slate-900 uppercase">I. Các bước hệ thống tự động xử lý</p>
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
                <p className="font-bold text-amber-900 mb-1">III. Các điểm chốt bắt buộc cần người chỉ huy xác nhận trong thực tế:</p>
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

  // =================== AN TOÀN, RIÊNG TƯ & ĐỒNG BỘ ===================
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex gap-2 flex-wrap">
          {[
            { id: 'audit', label: 'Nhật ký kiểm soát truy cập' },
            ...(isCommand ? [{ id: 'privacy', label: 'Bảo vệ quyền riêng tư' }] : []),
            { id: 'storage', label: 'Ước tính dung lượng lưu trữ' },
            { id: 'offline', label: 'Lịch sử đồng bộ & Chịu tải' },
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
              setResultModal({ title: 'Kiểm chứng an toàn xử lý đồng thời (10 luồng song song)', data: res.data });
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-700" /> Kiểm tra an toàn đồng thời
          </button>
          <button
            type="button"
            onClick={async () => {
              const res = await api.post('/kiem-soat/benchmark?concurrentRequests=40');
              setResultModal({ title: 'Kết quả Kiểm thử Chịu tải 40 truy vấn đồng thời', data: res.data });
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-900 rounded-xl"
          >
            <Gauge className="w-4 h-4" /> Chạy Kiểm thử Chịu Tải
          </button>
        </div>
      </div>

      {secTab === 'audit' && (
        <DataTable
          title="Nhật Ký Kiểm Soát Truy Cập & Toàn Vẹn Dữ Liệu"
          subtitle={`Tính toàn vẹn chuỗi nhật ký: ${auditData?.verification?.isValid ? 'Toàn vẹn 100%' : 'Phát hiện can thiệp'} · Tổng bản ghi: ${auditData?.verification?.totalRecords ?? 0}`}
          loading={loading}
          onRefresh={() => loadAudit()}
          data={auditData?.logs || []}
          onSearchChange={(q) => {
            setAuditSearch(q);
            setAuditPage(1);
          }}
          serverPagination={{
            ...auditMeta,
            onPageChange: (p) => setAuditPage(p),
          }}
          columns={[
            { key: 'stt', header: 'STT', className: 'w-14 text-center font-semibold', render: (_r, i) => i + 1 },
            { key: 'thoigian', header: 'Thời điểm' },
            { key: 'username', header: 'Tài khoản', className: 'font-semibold' },
            { key: 'vaitro', header: 'Vai trò', render: (r) => <StatusBadge value={r.vaitro} /> },
            { key: 'hanhdong', header: 'Thao tác', className: 'font-semibold', render: (r) => formatActionLabel(r.hanhdong) },
            { key: 'chi_tiet', header: 'Chi tiết' },
            {
              key: 'curr_hash',
              header: 'Mã xác thực',
              render: (r) => <span className="font-mono text-[11px] text-slate-500">{String(r.curr_hash).slice(0, 14)}...</span>,
            },
          ]}
        />
      )}

      {secTab === 'privacy' && isCommand && (
        <div className="space-y-5">
          <DataTable
            title="Kiểm Tra Dữ Liệu Quân Nhân Đã Mã Hóa Trong Lưu Trữ"
            subtitle={privacyData?.thuatToan}
            data={privacyData?.mauBangQuanNhan || []}
            extraActions={[
              {
                label: 'Xuất dữ liệu ẩn danh thống kê',
                icon: <Download className="w-4 h-4" />,
                onClick: async () => {
                  const res = await api.get('/kiem-soat/export-pseudonymized');
                  setResultModal({ title: 'Dữ liệu thống kê đã ẩn danh (Không lộ danh tính cá nhân)', data: res.data });
                },
              },
            ]}
            columns={[
              { key: 'stt', header: 'STT', className: 'w-14 text-center font-semibold', render: (_r, i) => i + 1 },
              { key: 'hoten', header: 'Họ tên', className: 'font-semibold' },
              {
                key: 'sdtMaHoaVatLy',
                header: 'Số điện thoại đã mã hóa',
                render: (r) => (
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded">
                    <Lock className="w-3 h-3" /> {String(r.sdtMaHoaVatLy || '').slice(0, 32)}...
                  </span>
                ),
              },
              {
                key: 'blindIndexTraCuu',
                header: 'Mã tra cứu bảo mật',
                render: (r) => <span className="font-mono text-[11px] text-slate-500">{String(r.blindIndexTraCuu || '').slice(0, 20)}...</span>,
              },
            ]}
          />

          <DataTable
            title="Bảo Vệ Hồ Sơ Bệnh Án Nhạy Cảm"
            data={privacyData?.mauBangKhamBenh || []}
            columns={[
              { key: 'stt', header: 'STT', className: 'w-14 text-center font-semibold', render: (_r, i) => i + 1 },
              { key: 'muc_riengtu', header: 'Mức riêng tư', render: (r) => <StatusBadge value={r.muc_riengtu} /> },
              { key: 'hienThiBangVatLy', header: 'Hiển thị thông thường' },
              {
                key: 'banMaAes256Gcm',
                header: 'Bản mã lưu trữ an toàn',
                render: (r) => <span className="font-mono text-[11px] text-emerald-800">{String(r.banMaAes256Gcm || '').slice(0, 38)}...</span>,
              },
            ]}
          />
        </div>
      )}

      {secTab === 'storage' && (
        <DataTable
          title="Bảng Tính Toán Dung Lượng Lưu Trữ Sau 1 Năm Và 5 Năm"
          subtitle={`Tổng 1 năm (kèm sao lưu): ${storageData?.tongHop?.tongHeThong1NamKemBackupMB ?? 0} MB · Tổng 5 năm: ${storageData?.tongHop?.tongHeThong5NamKemBackupMB ?? 0} MB`}
          loading={loading}
          onRefresh={() => loadStorage()}
          data={storageData?.chiTietTheoBang || []}
          onSearchChange={(q) => {
            setStoSearch(q);
            setStoPage(1);
          }}
          serverPagination={{
            ...stoMeta,
            onPageChange: (p) => setStoPage(p),
          }}
          columns={[
            { key: 'stt', header: 'STT', className: 'w-14 text-center font-semibold', render: (_r, i) => i + 1 },
            { key: 'yNghia', header: 'Nhóm dữ liệu lưu trữ', className: 'font-semibold' },
            { key: 'kichThuocBanGhiBytes', header: 'Kích thước 1 dòng (Bytes)', className: 'text-center' },
            { key: 'banGhiMoiNgay', header: 'Số bản ghi / ngày', className: 'text-center' },
            { key: 'dungLuong1NamKB', header: 'Sau 365 ngày (KB)', className: 'text-right font-semibold' },
            { key: 'dungLuong5NamMB', header: 'Sau 5 năm (MB)', className: 'text-right font-bold text-emerald-800' },
          ]}
        />
      )}

      {secTab === 'offline' && (
        <DataTable
          title="Lịch Sử Đồng Bộ Ngoại Tuyến & Xử Lý Xung Đột"
          subtitle={`Số thao tác đang nằm trong hàng đợi trình duyệt hiện tại: ${offlineStorage.getQueue().length}`}
          loading={loading}
          onRefresh={() => loadSync()}
          data={syncLogs}
          onSearchChange={(q) => {
            setSyncSearch(q);
            setSyncPage(1);
          }}
          serverPagination={{
            ...syncMeta,
            onPageChange: (p) => setSyncPage(p),
          }}
          columns={[
            { key: 'stt', header: 'STT', className: 'w-14 text-center font-semibold', render: (_r, i) => i + 1 },
            { key: 'loai_thaotac', header: 'Loại thao tác', className: 'font-semibold', render: (r) => getDisplayLabel(r.loai_thaotac) },
            { key: 'client_timestamp', header: 'Thời điểm lưu tạm' },
            { key: 'server_timestamp', header: 'Thời điểm đồng bộ' },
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
