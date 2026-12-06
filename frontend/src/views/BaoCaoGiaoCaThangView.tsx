import React, { useEffect, useState } from 'react';
import { Printer, CheckCircle, FileCheck2 } from 'lucide-react';
import { api, localDateInput, localDateTimeInput, UserInfo } from '../api/client';
import { getPermissions } from '../auth/permissions';
import { DataTable, PagedMeta, buildPagedUrl, normalizeMeta } from '../components/shared/DataTable';
import { FormModal, FormField, StatusBadge, getDisplayLabel, inputCls } from '../components/shared/FormModal';
import { PrintModal } from '../components/shared/PrintModal';

const EMPTY_META: PagedMeta = { page: 1, pageSize: 10, total: 0, totalPages: 1 };

export function BaoCaoGiaoCaThangView({
  mode,
  user,
  notify,
}: {
  mode: 'mb04' | 'mb05' | 'qt07';
  user: UserInfo;
  notify: (m: string, t?: 'ok' | 'err') => void;
}) {
  const [loading, setLoading] = useState(false);

  // Báo cáo quân số ngày state
  const [doiChieu, setDoiChieu] = useState<any[]>([]);
  const [dsMb04, setDsMb04] = useState<any[]>([]);
  const [mb04Page, setMb04Page] = useState(1);
  const [mb04Search, setMb04Search] = useState('');
  const [mb04Meta, setMb04Meta] = useState<PagedMeta>(EMPTY_META);

  const [mb04Detail, setMb04Detail] = useState<any>(null);
  const [baoLopOpen, setBaoLopOpen] = useState(false);
  const [chotMb04Open, setChotMb04Open] = useState(false);
  const [baoLopForm, setBaoLopForm] = useState({ madv: user.maDVPhamVi || 'DV01', qsTongBao: 4, qsComatBao: 3, qsVangBao: 1, chitietVangBao: '' });
  const [chotForm, setChotForm] = useState({ thoiDiem: localDateTimeInput(0), mocBc: '22h', lydoDieuChinh: '', ghichu: '' });

  // Giao ca state
  const [dsGiaoCa, setDsGiaoCa] = useState<any[]>([]);
  const [gcPage, setGcPage] = useState(1);
  const [gcSearch, setGcSearch] = useState('');
  const [gcMeta, setGcMeta] = useState<PagedMeta>(EMPTY_META);

  const [gcOpen, setGcOpen] = useState(false);
  const [gcPrint, setGcPrint] = useState<any>(null);
  const [kiemTraModal, setKiemTraModal] = useState<any>(null);
  const [kiemTraForm, setKiemTraForm] = useState({ khopThucTe: true, chenhLech: '' });
  const [gcForm, setGcForm] = useState({
    tongqs: 18,
    sovang: 0,
    lydovang: '',
    vukhi: 'Không mang vũ khí ra ngoài',
    hoatdong: '',
    phandoi: 'Phân đội canh phòng bảo đảm tốt',
    viecdotxuat: '',
    nhanxet: 'Nội vụ vệ sinh gọn gàng, chấp hành nghiêm chế độ',
    viectieptuc: '',
    bangiaososach: '',
  });

  // Biến động & Báo cáo tháng state
  const [qt07Tab, setQt07Tab] = useState<'mb08' | 'mb07'>(() => (user.vaiTro === 'BP1_TRUCBAN' ? 'mb07' : 'mb08'));
  const [bienDong, setBienDong] = useState<any[]>([]);
  const [bdPage, setBdPage] = useState(1);
  const [bdSearch, setBdSearch] = useState('');
  const [bdMeta, setBdMeta] = useState<PagedMeta>(EMPTY_META);

  const [baoCaoThang, setBaoCaoThang] = useState<any[]>([]);
  const [bctPage, setBctPage] = useState(1);
  const [bctSearch, setBctSearch] = useState('');
  const [bctMeta, setBctMeta] = useState<PagedMeta>(EMPTY_META);

  const [soldiers, setSoldiers] = useState<any[]>([]);
  const [donVi, setDonVi] = useState<any[]>([]);
  const [bdOpen, setBdOpen] = useState(false);
  const [bctOpen, setBctOpen] = useState(false);
  const [mb07Preview, setMb07Preview] = useState<any>(null);

  const [bdForm, setBdForm] = useState({
    maqn: '',
    loaibd: 'Chuyển lớp',
    soqd: '',
    ngayhieuluc: localDateInput(),
    madvmoi: 'DV02',
    chucvumoi: '',
    ghichu: '',
    hotenMoi: '',
    capbacMoi: 'Hạ sĩ',
    doituongMoi: 'HV',
  });
  const [bctForm, setBctForm] = useState({ tuNgay: '2026-10-01', denNgay: '2026-10-31', nguoiLap: '' });

  const perm = getPermissions(user);

  useEffect(() => {
    setQt07Tab(user.vaiTro === 'BP1_TRUCBAN' ? 'mb07' : 'mb08');
  }, [user.username, user.vaiTro]);

  const loadMb04List = async (p = mb04Page, s = mb04Search) => {
    const res = await api.get(buildPagedUrl('/bao-cao-ngay', p, s));
    setDsMb04(res.data || []);
    setMb04Meta(normalizeMeta(res.meta, p, (res.data || []).length));
  };

  const loadGiaoCaList = async (p = gcPage, s = gcSearch) => {
    const res = await api.get(buildPagedUrl('/giao-ca', p, s));
    setDsGiaoCa(res.data || []);
    setGcMeta(normalizeMeta(res.meta, p, (res.data || []).length));
  };

  const loadBienDongList = async (p = bdPage, s = bdSearch) => {
    const res = await api.get(buildPagedUrl('/bien-dong', p, s));
    setBienDong(res.data || []);
    setBdMeta(normalizeMeta(res.meta, p, (res.data || []).length));
  };

  const loadBaoCaoThangList = async (p = bctPage, s = bctSearch) => {
    const res = await api.get(buildPagedUrl('/bao-cao-thang', p, s));
    setBaoCaoThang(res.data || []);
    setBctMeta(normalizeMeta(res.meta, p, (res.data || []).length));
  };

  const load = async () => {
    setLoading(true);
    try {
      if (mode === 'mb04') {
        const dc = await api.get('/bao-cao-ngay/doi-chieu');
        setDoiChieu(dc.data?.chiTietDonVi || []);
        if (perm.canReportClassStrength) {
          const dv = await api.get('/don-vi?pageSize=200');
          setDonVi(dv.data || []);
        }
        await loadMb04List();
      } else if (mode === 'mb05') {
        await loadGiaoCaList();
      } else {
        if (perm.canManageMovements) {
          const [qn, dv] = await Promise.all([api.get('/quan-nhan?pageSize=200'), api.get('/don-vi?pageSize=200')]);
          setSoldiers(qn.data || []);
          setDonVi(dv.data || []);
        }
        await Promise.all([loadBienDongList(), loadBaoCaoThangList()]);
      }
    } catch (e: any) {
      notify(e.message, 'err');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [mode, user.username]);

  useEffect(() => {
    if (mode !== 'mb04') return;
    setLoading(true);
    loadMb04List(mb04Page, mb04Search)
      .catch((e: any) => notify(e.message, 'err'))
      .finally(() => setLoading(false));
  }, [mb04Page, mb04Search]);

  useEffect(() => {
    if (mode !== 'mb05') return;
    setLoading(true);
    loadGiaoCaList(gcPage, gcSearch)
      .catch((e: any) => notify(e.message, 'err'))
      .finally(() => setLoading(false));
  }, [gcPage, gcSearch]);

  useEffect(() => {
    if (mode !== 'qt07') return;
    setLoading(true);
    loadBienDongList(bdPage, bdSearch)
      .catch((e: any) => notify(e.message, 'err'))
      .finally(() => setLoading(false));
  }, [bdPage, bdSearch]);

  useEffect(() => {
    if (mode !== 'qt07') return;
    setLoading(true);
    loadBaoCaoThangList(bctPage, bctSearch)
      .catch((e: any) => notify(e.message, 'err'))
      .finally(() => setLoading(false));
  }, [bctPage, bctSearch]);

  // =================== BÁO CÁO QUÂN SỐ NGÀY ===================
  if (mode === 'mb04') {
    return (
      <div className="space-y-5">
        <DataTable
          title={perm.isLopTruong ? 'Đối Chiếu Quân Số Lớp Với Sổ Nghiệp Vụ' : 'Đối Chiếu Quân Số Các Lớp Báo Lên Với Sổ Nghiệp Vụ'}
          loading={loading}
          onRefresh={load}
          data={doiChieu}
          extraActions={
            perm.canReportClassStrength
              ? [
                  {
                    label: 'Báo quân số lớp',
                    onClick: () => {
                      const defaultDv = user.maDVPhamVi || donVi[0]?.madv || 'DV01';
                      const curRow = doiChieu.find((x: any) => (x.madv || '').toUpperCase() === defaultDv.toUpperCase());
                      setBaoLopForm({
                        madv: defaultDv,
                        qsTongBao: curRow?.qsCong ?? 4,
                        qsComatBao: curRow?.cmCong ?? 3,
                        qsVangBao: curRow?.vangCong ?? 1,
                        chitietVangBao: curRow?.lyDoVangHeThong || '',
                      });
                      setBaoLopOpen(true);
                    },
                  },
                ]
              : []
          }
          primaryAction={
            perm.canLockDailyReport
              ? {
                  label: 'Chốt Báo cáo quân số ngày',
                  onClick: () => setChotMb04Open(true),
                }
              : undefined
          }
          columns={[
            { key: 'stt', header: 'STT', className: 'w-14 text-center font-semibold', render: (_r, i) => i + 1 },
            { key: 'donVi', header: 'Đơn vị', className: 'font-bold' },
            { key: 'qsCong', header: 'QS Hệ thống', className: 'text-center font-semibold' },
            { key: 'cmCong', header: 'Có mặt HT', className: 'text-center text-emerald-700 font-bold' },
            { key: 'vangCong', header: 'Vắng HT', className: 'text-center text-amber-700 font-bold' },
            { key: 'lopBaoTong', header: 'Lớp báo (QS)', className: 'text-center' },
            { key: 'lopBaoVang', header: 'Lớp báo (Vắng)', className: 'text-center' },
            {
              key: 'coChenhLech',
              header: 'Kết quả đối chiếu',
              render: (r) => (
                <StatusBadge value={!r.daBaoCao ? 'CHO_TRUC_BAN' : r.coChenhLech ? 'CO_CHENH_LECH' : 'THANH_CONG'} />
              ),
            },
            { key: 'lyDoVangHeThong', header: 'Người vắng theo sổ đăng ký' },
          ]}
        />

        <DataTable
          title="Danh Sách Báo Cáo Quân Số Ngày Đã Chốt"
          loading={loading}
          onRefresh={() => loadMb04List()}
          data={dsMb04}
          onSearchChange={(q) => {
            setMb04Search(q);
            setMb04Page(1);
          }}
          serverPagination={{
            ...mb04Meta,
            onPageChange: (p) => setMb04Page(p),
          }}
          columns={[
            { key: 'stt', header: 'STT', className: 'w-14 text-center font-semibold', render: (_r, i) => i + 1 },
            { key: 'ngay_bc', header: 'Ngày BC' },
            { key: 'moc_bc', header: 'Mốc chốt', render: (r) => <StatusBadge value={r.moc_bc} /> },
            { key: 'phien_ban', header: 'Phiên bản', render: (r) => <span className="font-bold">Lần {r.phien_ban}</span> },
            { key: 'tong_qs', header: 'Tổng QS', className: 'text-center font-bold' },
            { key: 'tong_comat', header: 'Có mặt', className: 'text-center text-emerald-700 font-bold' },
            { key: 'tong_vang', header: 'Vắng', className: 'text-center text-amber-700 font-bold' },
            {
              key: 'soDonViDaKy',
              header: 'Lớp ký xác nhận',
              render: (r) => (
                <span className="text-xs font-semibold">
                  {r.soDonViDaKy}/{r.tongDonVi} đơn vị
                </span>
              ),
            },
            { key: 'trangthai_bc', header: 'Trạng thái', render: (r) => <StatusBadge value={r.trangthai_bc} /> },
            {
              key: 'actions',
              header: 'Thao tác',
              render: (r) => (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await api.get(`/bao-cao-ngay/${r.mabc}`);
                    setMb04Detail(res.data);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-800 rounded-lg hover:bg-emerald-100"
                >
                  <Printer className="w-3.5 h-3.5" />{' '}
                  {perm.isLopTruong ? 'Xem & Ký lớp' : perm.canSignDailyReportCommander ? 'Xem & Ký duyệt' : 'Xem & In báo cáo'}
                </button>
              ),
            },
          ]}
        />

        {/* Modal Lớp trưởng báo quân số */}
        <FormModal
          open={baoLopOpen}
          onClose={() => setBaoLopOpen(false)}
          title="Lớp trưởng báo cáo quân số lớp cho Trực ban"
          size="md"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await api.post('/bao-cao-ngay/bao-quan-so-lop', baoLopForm);
              notify('Đã gửi báo cáo quân số lớp để đối chiếu.');
              setBaoLopOpen(false);
              load();
            } catch (err: any) {
              notify(err.message, 'err');
            }
          }}
        >
          <FormField label="Đơn vị / Lớp" required>
            <select
              className={inputCls}
              value={baoLopForm.madv}
              disabled={user.vaiTro === 'BP2_LOPTRUONG'}
              onChange={(e) => setBaoLopForm({ ...baoLopForm, madv: e.target.value })}
              required
            >
              {donVi.map((d) => (
                <option key={d.madv} value={d.madv}>
                  {d.tendv}
                </option>
              ))}
            </select>
          </FormField>
          <div className="grid grid-cols-3 gap-3">
            <FormField label="Tổng quân số" required>
              <input type="number" className={inputCls} value={baoLopForm.qsTongBao} onChange={(e) => setBaoLopForm({ ...baoLopForm, qsTongBao: Number(e.target.value) })} required />
            </FormField>
            <FormField label="Có mặt" required>
              <input type="number" className={inputCls} value={baoLopForm.qsComatBao} onChange={(e) => setBaoLopForm({ ...baoLopForm, qsComatBao: Number(e.target.value) })} required />
            </FormField>
            <FormField label="Vắng" required>
              <input type="number" className={inputCls} value={baoLopForm.qsVangBao} onChange={(e) => setBaoLopForm({ ...baoLopForm, qsVangBao: Number(e.target.value) })} required />
            </FormField>
          </div>
          <FormField label="Chi tiết họ tên & lý do người vắng">
            <input className={inputCls} value={baoLopForm.chitietVangBao} onChange={(e) => setBaoLopForm({ ...baoLopForm, chitietVangBao: e.target.value })} />
          </FormField>
        </FormModal>

        {/* Modal Chốt báo cáo ngày */}
        <FormModal
          open={chotMb04Open}
          onClose={() => setChotMb04Open(false)}
          title="Chốt Báo Cáo Quân Số Hằng Ngày"
          size="md"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const res = await api.post('/bao-cao-ngay/chot', chotForm);
              notify(res.message || 'Đã chốt báo cáo quân số ngày.');
              setChotMb04Open(false);
              load();
            } catch (err: any) {
              notify(err.message, 'err');
            }
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Thời điểm chốt số liệu" required>
              <input type="datetime-local" className={inputCls} value={chotForm.thoiDiem} onChange={(e) => setChotForm({ ...chotForm, thoiDiem: e.target.value })} required />
            </FormField>
            <FormField label="Mốc báo cáo" required>
              <select className={inputCls} value={chotForm.mocBc} onChange={(e) => setChotForm({ ...chotForm, mocBc: e.target.value })}>
                <option value="22h">Mốc 22 giờ tối</option>
                <option value="13h30">Mốc 13 giờ 30 hôm sau</option>
              </select>
            </FormField>
          </div>
          <FormField label="Lý do điều chỉnh (Nếu chốt lại phiên bản mới)">
            <input className={inputCls} value={chotForm.lydoDieuChinh} onChange={(e) => setChotForm({ ...chotForm, lydoDieuChinh: e.target.value })} placeholder="Để trống nếu chốt lần đầu..." />
          </FormField>
          <FormField label="Ghi chú báo cáo">
            <input className={inputCls} value={chotForm.ghichu} onChange={(e) => setChotForm({ ...chotForm, ghichu: e.target.value })} />
          </FormField>
        </FormModal>

        {/* Modal In & Ký xác nhận báo cáo ngày */}
        <PrintModal
          open={!!mb04Detail}
          onClose={() => setMb04Detail(null)}
          title="SỔ TỔNG HỢP BÁO CÁO QUÂN SỐ HẰNG NGÀY"
          subtitle={
            mb04Detail
              ? `Ngày: ${mb04Detail.baoCao.ngay_bc} · Mốc: ${getDisplayLabel(mb04Detail.baoCao.moc_bc)} · Phiên bản: ${mb04Detail.baoCao.phien_ban}`
              : ''
          }
          leftSignLabel={`TRỰC BAN (${mb04Detail?.baoCao?.hotenTrucBan || ''})`}
          rightSignLabel={`TRỰC CHỈ HUY (${mb04Detail?.baoCao?.hotenTrucChiHuy || 'Chưa ký'})`}
        >
          {mb04Detail && (
            <div className="space-y-3">
              {perm.canSignDailyReportCommander && mb04Detail.baoCao.trangthai_bc !== 'DA_KY_DUYET' && (
                <div className="flex justify-end print:hidden">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await api.post(`/bao-cao-ngay/${mb04Detail.baoCao.mabc}/chihuy-ky`);
                        notify('Trực chỉ huy đã ký xác nhận báo cáo quân số.');
                        const updated = await api.get(`/bao-cao-ngay/${mb04Detail.baoCao.mabc}`);
                        setMb04Detail(updated.data);
                        load();
                      } catch (err: any) {
                        notify(err.message, 'err');
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl"
                  >
                    <FileCheck2 className="w-4 h-4" /> Trực chỉ huy Ký xác nhận
                  </button>
                </div>
              )}

              <table className="w-full border-collapse border border-slate-400 text-[11px]">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-400 p-1.5">Đơn vị</th>
                    <th className="border border-slate-400 p-1.5">QS Sĩ quan</th>
                    <th className="border border-slate-400 p-1.5">QS Học viên</th>
                    <th className="border border-slate-400 p-1.5">Tổng QS</th>
                    <th className="border border-slate-400 p-1.5">CM Sĩ quan</th>
                    <th className="border border-slate-400 p-1.5">CM Học viên</th>
                    <th className="border border-slate-400 p-1.5">Tổng có mặt</th>
                    <th className="border border-slate-400 p-1.5">Tổng vắng</th>
                    <th className="border border-slate-400 p-1.5">Lý do vắng</th>
                    <th className="border border-slate-400 p-1.5">Lớp trưởng xác nhận</th>
                  </tr>
                </thead>
                <tbody>
                  {(mb04Detail.chiTietDonVi || []).map((c: any) => (
                    <tr key={c.madv}>
                      <td className="border border-slate-400 p-1.5 font-semibold">{c.tendv}</td>
                      <td className="border border-slate-400 p-1.5 text-center">{c.qs_sq}</td>
                      <td className="border border-slate-400 p-1.5 text-center">{c.qs_hv}</td>
                      <td className="border border-slate-400 p-1.5 text-center font-bold">{c.qs_sq + c.qs_hv}</td>
                      <td className="border border-slate-400 p-1.5 text-center">{c.cm_sq}</td>
                      <td className="border border-slate-400 p-1.5 text-center">{c.cm_hv}</td>
                      <td className="border border-slate-400 p-1.5 text-center font-bold">{c.cm_sq + c.cm_hv}</td>
                      <td className="border border-slate-400 p-1.5 text-center font-bold">{c.vang_sq + c.vang_hv}</td>
                      <td className="border border-slate-400 p-1.5">{c.lydo_vang || ''}</td>
                      <td className="border border-slate-400 p-1.5 text-center">
                        {c.loptruong_xacnhan ? (
                          <span className="text-emerald-700 font-bold">Đã ký: {c.hoten_loptruong}</span>
                        ) : perm.canSignClassRow(c.madv) ? (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await api.post(`/bao-cao-ngay/${mb04Detail.baoCao.mabc}/lop-xac-nhan`, { madv: c.madv, dongY: true });
                                notify(`Đã ký xác nhận đơn vị ${c.tendv}.`);
                                const updated = await api.get(`/bao-cao-ngay/${mb04Detail.baoCao.mabc}`);
                                setMb04Detail(updated.data);
                                load();
                              } catch (err: any) {
                                notify(err.message, 'err');
                              }
                            }}
                            className="px-2 py-0.5 bg-amber-100 text-amber-900 rounded font-semibold hover:bg-amber-200 print:hidden"
                          >
                            Ký xác nhận lớp
                          </button>
                        ) : (
                          <span className="text-slate-400">Chưa ký</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50 font-bold">
                    <td className="border border-slate-400 p-1.5">TỔNG</td>
                    <td colSpan={2} className="border border-slate-400 p-1.5 text-center" />
                    <td className="border border-slate-400 p-1.5 text-center">{mb04Detail.baoCao.tong_qs}</td>
                    <td colSpan={2} className="border border-slate-400 p-1.5 text-center" />
                    <td className="border border-slate-400 p-1.5 text-center">{mb04Detail.baoCao.tong_comat}</td>
                    <td className="border border-slate-400 p-1.5 text-center">{mb04Detail.baoCao.tong_vang}</td>
                    <td colSpan={2} className="border border-slate-400 p-1.5" />
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </PrintModal>
      </div>
    );
  }

  // =================== SỔ GIAO CA TRỰC BAN ===================
  if (mode === 'mb05') {
    return (
      <div className="space-y-4">
        <DataTable
          title="Sổ Giao Ca Trực Ban Đại Đội"
          loading={loading}
          onRefresh={() => loadGiaoCaList()}
          data={dsGiaoCa}
          onSearchChange={(q) => {
            setGcSearch(q);
            setGcPage(1);
          }}
          serverPagination={{
            ...gcMeta,
            onPageChange: (p) => setGcPage(p),
          }}
          primaryAction={
            perm.canCreateAndReceiveHandover
              ? {
                  label: 'Lập Sổ giao ca mới',
                  onClick: async () => {
                    try {
                      const res = await api.get('/giao-ca/tu-dong-tong-hop');
                      const d = res.data;
                      setGcForm({
                        tongqs: d.tongqs,
                        sovang: d.sovang,
                        lydovang: d.lydovang,
                        vukhi: 'Không mang vũ khí trang bị lớn ra khỏi doanh trại',
                        hoatdong: 'Duy trì nghiêm chế độ học tập, công tác trong ngày',
                        phandoi: 'Phân đội canh phòng thực hiện nhiệm vụ đúng quy định',
                        viecdotxuat: d.viecdotxuat,
                        nhanxet: 'Nội vụ gọn gàng, lễ tiết tác phong tốt',
                        viectieptuc: d.viectieptuc,
                        bangiaososach: d.bangiaososach,
                      });
                      setGcOpen(true);
                    } catch (err: any) {
                      notify(err.message, 'err');
                    }
                  },
                }
              : undefined
          }
          columns={[
            { key: 'stt', header: 'STT', className: 'w-14 text-center font-semibold', render: (_r, i) => i + 1 },
            { key: 'ngaygiao', header: 'Thời điểm giao' },
            { key: 'hotenGiao', header: 'Trực ban giao', className: 'font-semibold' },
            { key: 'hotenNhan', header: 'Trực ban nhận' },
            { key: 'tongqs', header: 'Tổng QS', className: 'text-center font-bold' },
            { key: 'sovang', header: 'Vắng', className: 'text-center text-amber-700 font-bold' },
            { key: 'trucchihuy', header: 'Trực chỉ huy ký' },
            { key: 'trangthai_gc', header: 'Trạng thái', render: (r) => <StatusBadge value={r.trangthai_gc} /> },
            {
              key: 'actions',
              header: 'Thao tác giao nhận',
              render: (r) => (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {perm.canCreateAndReceiveHandover && !r.matbnhan && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setKiemTraForm({ khopThucTe: true, chenhLech: '' });
                          setKiemTraModal(r);
                        }}
                        className="px-2.5 py-1 text-xs font-semibold bg-amber-50 text-amber-800 rounded-lg hover:bg-amber-100"
                      >
                        Kiểm tra thực tế
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const nhanMaqn = r.matbgiao === 'QN05' ? 'QN12' : 'QN05';
                            await api.post(`/giao-ca/${r.magc}/nhan-phien`, { matbnhan: nhanMaqn });
                            notify('Đã ký nhận phiên trực.');
                            load();
                          } catch (err: any) {
                            notify(err.message, 'err');
                          }
                        }}
                        className="px-2.5 py-1 text-xs font-semibold bg-sky-50 text-sky-800 rounded-lg hover:bg-sky-100"
                      >
                        Nhận phiên
                      </button>
                    </>
                  )}
                  {perm.canSignHandoverCommander && r.matbnhan && !r.trucchihuy && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await api.post(`/giao-ca/${r.magc}/chihuy-ky`);
                          notify('Trực chỉ huy đã ký xác nhận Sổ giao ca.');
                          load();
                        } catch (err: any) {
                          notify(err.message, 'err');
                        }
                      }}
                      className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-800 rounded-lg hover:bg-emerald-100"
                    >
                      Chỉ huy ký
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await api.get(`/giao-ca/${r.magc}/mb05`);
                      setGcPrint(res.data);
                    }}
                    className="px-2.5 py-1 text-xs font-semibold bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 inline-flex items-center gap-1"
                  >
                    <Printer className="w-3 h-3" /> In sổ
                  </button>
                </div>
              ),
            },
          ]}
        />

        {/* Modal Lập sổ giao ca */}
        <FormModal
          open={gcOpen}
          onClose={() => setGcOpen(false)}
          title="Lập Sổ Giao Ca Trực Ban"
          size="xl"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const res = await api.post('/giao-ca', {
                ...gcForm,
                dsViecTon: gcForm.viectieptuc ? gcForm.viectieptuc.split(';').map((s) => s.trim()) : [],
              });
              notify(res.message || 'Đã lập sổ giao ca.');
              setGcOpen(false);
              load();
            } catch (err: any) {
              notify(err.message, 'err');
            }
          }}
        >
          <div className="grid sm:grid-cols-3 gap-3">
            <FormField label="Tổng quân số" required>
              <input type="number" className={inputCls} value={gcForm.tongqs} onChange={(e) => setGcForm({ ...gcForm, tongqs: Number(e.target.value) })} required />
            </FormField>
            <FormField label="Có mặt (Tự tính)">
              <input type="number" className={`${inputCls} bg-slate-50`} value={gcForm.tongqs - gcForm.sovang} disabled />
            </FormField>
            <FormField label="Vắng mặt" required>
              <input type="number" className={inputCls} value={gcForm.sovang} onChange={(e) => setGcForm({ ...gcForm, sovang: Number(e.target.value) })} required />
            </FormField>
          </div>
          <FormField label="Lý do vắng mặt (Tự động tổng hợp)">
            <input className={inputCls} value={gcForm.lydovang} onChange={(e) => setGcForm({ ...gcForm, lydovang: e.target.value })} />
          </FormField>
          <div className="grid sm:grid-cols-2 gap-3">
            <FormField label="Vũ khí trang bị lớn mang ra ngoài">
              <input className={inputCls} value={gcForm.vukhi} onChange={(e) => setGcForm({ ...gcForm, vukhi: e.target.value })} />
            </FormField>
            <FormField label="Bàn giao sổ sách, thẻ ra ngoài">
              <input className={inputCls} value={gcForm.bangiaososach} onChange={(e) => setGcForm({ ...gcForm, bangiaososach: e.target.value })} />
            </FormField>
          </div>
          <FormField label="Hoạt động chính trong ngày">
            <input className={inputCls} value={gcForm.hoatdong} onChange={(e) => setGcForm({ ...gcForm, hoatdong: e.target.value })} />
          </FormField>
          <FormField label="Những việc đột xuất xảy ra">
            <input className={inputCls} value={gcForm.viecdotxuat} onChange={(e) => setGcForm({ ...gcForm, viecdotxuat: e.target.value })} />
          </FormField>
          <FormField label="Những việc cần tiếp tục giải quyết ở phiên sau">
            <textarea rows={2} className={inputCls} value={gcForm.viectieptuc} onChange={(e) => setGcForm({ ...gcForm, viectieptuc: e.target.value })} />
          </FormField>
        </FormModal>

        {/* Modal Kiểm tra giao ca */}
        <FormModal
          open={!!kiemTraModal}
          onClose={() => setKiemTraModal(null)}
          title={`Kiểm tra thực tế nội dung giao ca (${kiemTraModal?.ngaygiao || ''})`}
          size="md"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const res = await api.post(`/giao-ca/${kiemTraModal.magc}/kiem-tra`, kiemTraForm);
              notify(res.message || 'Đã kiểm tra nội dung giao ca.');
              setKiemTraModal(null);
              load();
            } catch (err: any) {
              notify(err.message, 'err');
            }
          }}
        >
          <FormField label="Kết quả đối chiếu thực tế (Quân số, Thẻ ra ngoài, Sổ sách)">
            <select className={inputCls} value={kiemTraForm.khopThucTe ? 'true' : 'false'} onChange={(e) => setKiemTraForm({ ...kiemTraForm, khopThucTe: e.target.value === 'true' })}>
              <option value="true">Khớp hoàn toàn với thực tế</option>
              <option value="false">Phát hiện chênh lệch (Chặn nhận phiên để xác minh)</option>
            </select>
          </FormField>
          {!kiemTraForm.khopThucTe && (
            <FormField label="Nội dung chênh lệch phát hiện" required>
              <textarea rows={2} className={inputCls} value={kiemTraForm.chenhLech} onChange={(e) => setKiemTraForm({ ...kiemTraForm, chenhLech: e.target.value })} required />
            </FormField>
          )}
        </FormModal>

        {/* Modal In Sổ Giao Ca */}
        <PrintModal
          open={!!gcPrint}
          onClose={() => setGcPrint(null)}
          title="SỔ GIAO CA TRỰC BAN"
          subtitle={gcPrint ? `Ngày: ${gcPrint.soGiaoCa.Ngay}` : ''}
          leftSignLabel={`TRỰC BAN GIAO (${gcPrint?.soGiaoCa?.TrucBanGiaoPhien || ''})`}
          rightSignLabel={`TRỰC BAN NHẬN (${gcPrint?.soGiaoCa?.TrucBanNhanPhien || 'Chưa nhận'}) · TRỰC CHỈ HUY (${gcPrint?.soGiaoCa?.TrucChiHuy || 'Chưa ký'})`}
        >
          {gcPrint && (
            <div className="space-y-2 text-xs leading-relaxed">
              <p><strong>I.1a) Quân số:</strong> Tổng {gcPrint.soGiaoCa.TongQuanSo} · Có mặt: {gcPrint.soGiaoCa.CoMat} · Vắng: {gcPrint.soGiaoCa.VangMat} ({gcPrint.soGiaoCa.LyDoVangMat})</p>
              <p><strong>I.1b) Vũ khí trang bị lớn mang ra:</strong> {gcPrint.soGiaoCa.VuKhiTrangBiMangRa}</p>
              <p><strong>I.2) Hoạt động chính trong ngày:</strong> {gcPrint.soGiaoCa.HoatDongChinh}</p>
              <p><strong>II. Tình hình phân đội canh phòng, công tác:</strong> {gcPrint.soGiaoCa.TinhHinhPhanDoi}</p>
              <p><strong>III. Những việc đột xuất xảy ra:</strong> {gcPrint.soGiaoCa.ViecDotXuat}</p>
              <p><strong>IV. Nhận xét nội vụ:</strong> {gcPrint.soGiaoCa.NhanXetNoiVu}</p>
              <p><strong>V. Những việc cần tiếp tục giải quyết:</strong> {gcPrint.soGiaoCa.ViecCanTiepTuc}</p>
              <p><strong>* Bàn giao sổ sách, trang bị:</strong> {gcPrint.soGiaoCa.BanGiaoSoSachTrangBi}</p>
            </div>
          )}
        </PrintModal>
      </div>
    );
  }

  // =================== BIẾN ĐỘNG & BÁO CÁO THÁNG ===================
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => setQt07Tab('mb08')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold ${qt07Tab === 'mb08' ? 'bg-emerald-700 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
        >
          Quyết định biến động quân nhân
        </button>
        <button
          type="button"
          onClick={() => setQt07Tab('mb07')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold ${qt07Tab === 'mb07' ? 'bg-emerald-700 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
        >
          Báo cáo quân số & biến động tháng
        </button>
      </div>

      {qt07Tab === 'mb08' ? (
        <DataTable
          title="Sổ Theo Dõi Quyết Định Biến Động Quân Nhân"
          loading={loading}
          onRefresh={() => loadBienDongList()}
          data={bienDong}
          onSearchChange={(q) => {
            setBdSearch(q);
            setBdPage(1);
          }}
          serverPagination={{
            ...bdMeta,
            onPageChange: (p) => setBdPage(p),
          }}
          primaryAction={
            perm.canManageMovements
              ? {
                  label: 'Thêm quyết định biến động',
                  onClick: () => {
                    setBdForm({
                      maqn: soldiers[0]?.maqn || '',
                      loaibd: 'Chuyển lớp',
                      soqd: '',
                      ngayhieuluc: localDateInput(),
                      madvmoi: donVi[0]?.madv || 'DV02',
                      chucvumoi: '',
                      ghichu: '',
                      hotenMoi: '',
                      capbacMoi: 'Hạ sĩ',
                      doituongMoi: 'HV',
                    });
                    setBdOpen(true);
                  },
                }
              : undefined
          }
          columns={[
            { key: 'stt', header: 'STT', className: 'w-14 text-center font-semibold', render: (_r, i) => i + 1 },
            { key: 'soqd', header: 'Số quyết định', className: 'font-semibold' },
            { key: 'ngayhieuluc', header: 'Ngày hiệu lực' },
            { key: 'hoten', header: 'Họ và tên', className: 'font-semibold' },
            { key: 'loaibd', header: 'Loại biến động', render: (r) => <StatusBadge value={r.loaibd} /> },
            { key: 'tenDonViCu', header: 'Đơn vị cũ' },
            { key: 'tenDonViMoi', header: 'Đơn vị mới' },
            { key: 'chucvumoi', header: 'Chức vụ mới' },
            { key: 'trangthai_apdung', header: 'Trạng thái', render: (r) => <StatusBadge value={r.trangthai_apdung} /> },
            ...(perm.canManageMovements
              ? [
                  {
                    key: 'act',
                    header: 'Thao tác',
                    render: (r: any) =>
                      r.trangthai_apdung === 'CHO_AP_DUNG' ? (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await api.post(`/bien-dong/${r.mabd}/ap-dung`);
                              notify('Đã áp dụng biến động vào hồ sơ quân nhân.');
                              load();
                            } catch (err: any) {
                              notify(err.message, 'err');
                            }
                          }}
                          className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-800 rounded-lg"
                        >
                          Áp dụng
                        </button>
                      ) : null,
                  },
                ]
              : []),
          ]}
        />
      ) : (
        <DataTable
          title="Danh Sách Báo Cáo Quân Số Và Biến Động Tháng"
          loading={loading}
          onRefresh={() => loadBaoCaoThangList()}
          data={baoCaoThang}
          onSearchChange={(q) => {
            setBctSearch(q);
            setBctPage(1);
          }}
          serverPagination={{
            ...bctMeta,
            onPageChange: (p) => setBctPage(p),
          }}
          extraActions={[
            {
              label: 'Xem thử số liệu tháng 10/2026',
              icon: <Printer className="w-4 h-4" />,
              onClick: async () => {
                const res = await api.get('/bao-cao-thang/xem-truoc?tuNgay=2026-10-01&denNgay=2026-10-31');
                setMb07Preview(res.data);
              },
            },
          ]}
          primaryAction={
            perm.canCreateMonthlyReport
              ? {
                  label: 'Lập Báo cáo tháng mới',
                  onClick: () => setBctOpen(true),
                }
              : undefined
          }
          columns={[
            { key: 'stt', header: 'STT', className: 'w-14 text-center font-semibold', render: (_r, i) => i + 1 },
            { key: 'sohieu_bc', header: 'Số hiệu báo cáo', className: 'font-semibold' },
            { key: 'tu_ngay', header: 'Từ ngày' },
            { key: 'den_ngay', header: 'Đến ngày' },
            { key: 'nguoi_lap', header: 'Người lập' },
            { key: 'chihuy_duyet', header: 'Chỉ huy duyệt' },
            { key: 'trangthai', header: 'Trạng thái', render: (r) => <StatusBadge value={r.trangthai} /> },
            {
              key: 'actions',
              header: 'Thao tác',
              render: (r) => (
                <div className="flex gap-1.5">
                  {perm.canApproveMonthlyReport && r.trangthai === 'CHO_DUYET' && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await api.post(`/bao-cao-thang/${r.mabc_thang}/duyet`, { dongY: true });
                          notify('Đã ký duyệt Báo cáo tháng.');
                          load();
                        } catch (err: any) {
                          notify(err.message, 'err');
                        }
                      }}
                      className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-800 rounded-lg inline-flex items-center gap-1"
                    >
                      <CheckCircle className="w-3.5 h-3.5" /> Ký duyệt
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const res = await api.get(`/bao-cao-thang/${r.mabc_thang}`);
                        setMb07Preview({
                          thongTin: { SoHieuBaoCao: res.data.info.sohieu_bc, TuNgay: res.data.info.tu_ngay, DenNgay: res.data.info.den_ngay, NguoiLap: res.data.info.nguoi_lap },
                          ...res.data,
                        });
                      } catch (err: any) {
                        notify(err.message, 'err');
                      }
                    }}
                    className="px-2.5 py-1 text-xs font-semibold bg-slate-100 text-slate-700 rounded-lg inline-flex items-center gap-1"
                  >
                    <Printer className="w-3.5 h-3.5" /> Xem / In báo cáo
                  </button>
                </div>
              ),
            },
          ]}
        />
      )}

      {/* Modal Lưu Quyết Định Biến Động */}
      <FormModal
        open={bdOpen}
        onClose={() => setBdOpen(false)}
        title="Lưu Quyết Định Biến Động Quân Nhân"
        size="lg"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            const res = await api.post('/bien-dong', bdForm);
            notify(res.message || 'Thao tác thành công.');
            setBdOpen(false);
            load();
          } catch (err: any) {
            notify(err.message, 'err');
          }
        }}
      >
        <div className="grid sm:grid-cols-2 gap-4">
          <FormField label="Loại biến động" required>
            <select className={inputCls} value={bdForm.loaibd} onChange={(e) => setBdForm({ ...bdForm, loaibd: e.target.value })}>
              <option value="Chuyển lớp">Chuyển lớp</option>
              <option value="Thay đổi chức vụ">Thay đổi chức vụ</option>
              <option value="Điều chuyển đến">Điều chuyển đến</option>
              <option value="Điều chuyển đi">Điều chuyển đi</option>
            </select>
          </FormField>
          <FormField label="Số quyết định (Căn cứ cấp trên)" required>
            <input className={inputCls} value={bdForm.soqd} onChange={(e) => setBdForm({ ...bdForm, soqd: e.target.value })} placeholder="VD: QĐ 45/QĐ-d1" required />
          </FormField>
          <FormField label="Ngày hiệu lực" required>
            <input type="date" className={inputCls} value={bdForm.ngayhieuluc} onChange={(e) => setBdForm({ ...bdForm, ngayhieuluc: e.target.value })} required />
          </FormField>
          <FormField label="Quân nhân hiện có (Để trống nếu Điều chuyển đến người mới)">
            <select className={inputCls} value={bdForm.maqn} onChange={(e) => setBdForm({ ...bdForm, maqn: e.target.value })}>
              <option value="">-- Lập hồ sơ quân nhân mới --</option>
              {soldiers.map((s) => (
                <option key={s.maqn} value={s.maqn}>
                  {s.hoten} ({s.tendv})
                </option>
              ))}
            </select>
          </FormField>

          {bdForm.loaibd === 'Điều chuyển đến' && !bdForm.maqn && (
            <>
              <FormField label="Họ tên quân nhân mới" required>
                <input className={inputCls} value={bdForm.hotenMoi} onChange={(e) => setBdForm({ ...bdForm, hotenMoi: e.target.value })} required />
              </FormField>
              <FormField label="Cấp bậc / Đối tượng">
                <div className="grid grid-cols-2 gap-2">
                  <input className={inputCls} value={bdForm.capbacMoi} onChange={(e) => setBdForm({ ...bdForm, capbacMoi: e.target.value })} />
                  <select className={inputCls} value={bdForm.doituongMoi} onChange={(e) => setBdForm({ ...bdForm, doituongMoi: e.target.value })}>
                    <option value="HV">Học viên</option>
                    <option value="SQ">Sĩ quan</option>
                  </select>
                </div>
              </FormField>
            </>
          )}

          {(bdForm.loaibd === 'Chuyển lớp' || bdForm.loaibd === 'Điều chuyển đến') && (
            <FormField label="Đơn vị mới" required>
              <select className={inputCls} value={bdForm.madvmoi} onChange={(e) => setBdForm({ ...bdForm, madvmoi: e.target.value })}>
                {donVi.map((d) => (
                  <option key={d.madv} value={d.madv}>
                    {d.tendv}
                  </option>
                ))}
              </select>
            </FormField>
          )}

          {(bdForm.loaibd === 'Thay đổi chức vụ' || bdForm.loaibd === 'Điều chuyển đến') && (
            <FormField label="Chức vụ mới">
              <input className={inputCls} value={bdForm.chucvumoi} onChange={(e) => setBdForm({ ...bdForm, chucvumoi: e.target.value })} placeholder="VD: Lớp phó / Học viên" />
            </FormField>
          )}
        </div>
      </FormModal>

      {/* Modal Lập Báo Cáo Tháng */}
      <FormModal
        open={bctOpen}
        onClose={() => setBctOpen(false)}
        title="Lập Báo Cáo Quân Số Và Biến Động Tháng"
        size="md"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            const res = await api.post('/bao-cao-thang', bctForm);
            notify(res.message || 'Thao tác thành công.');
            setBctOpen(false);
            load();
          } catch (err: any) {
            notify(err.message, 'err');
          }
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Từ ngày" required>
            <input type="date" className={inputCls} value={bctForm.tuNgay} onChange={(e) => setBctForm({ ...bctForm, tuNgay: e.target.value })} required />
          </FormField>
          <FormField label="Đến ngày" required>
            <input type="date" className={inputCls} value={bctForm.denNgay} onChange={(e) => setBctForm({ ...bctForm, denNgay: e.target.value })} required />
          </FormField>
        </div>
      </FormModal>

      {/* Modal Xem/In Báo Cáo Tháng */}
      <PrintModal
        open={!!mb07Preview}
        onClose={() => setMb07Preview(null)}
        title="BÁO CÁO QUÂN SỐ VÀ BIẾN ĐỘNG THÁNG"
        subtitle={mb07Preview?.thongTin ? `Số hiệu: ${mb07Preview.thongTin.SoHieuBaoCao} · Kỳ báo cáo: ${mb07Preview.thongTin.TuNgay} đến ${mb07Preview.thongTin.DenNgay}` : ''}
        leftSignLabel={`NGƯỜI LẬP (${mb07Preview?.thongTin?.NguoiLap || ''})`}
        rightSignLabel="CHỈ HUY ĐẠI ĐỘI DUYỆT"
      >
        {mb07Preview && (
          <div className="space-y-4">
            <div>
              <p className="font-bold mb-1">I. Quân số và biến động trong kỳ</p>
              <table className="w-full border-collapse border border-slate-400 text-[11px]">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-400 p-1">Đơn vị</th>
                    <th className="border border-slate-400 p-1">Đầu kỳ</th>
                    <th className="border border-slate-400 p-1">Điều đến</th>
                    <th className="border border-slate-400 p-1">Chuyển lớp đến</th>
                    <th className="border border-slate-400 p-1">Điều đi</th>
                    <th className="border border-slate-400 p-1">Chuyển lớp đi</th>
                    <th className="border border-slate-400 p-1">Cuối kỳ</th>
                  </tr>
                </thead>
                <tbody>
                  {(mb07Preview.phan1QuanSoBienDong || []).map((r: any, i: number) => (
                    <tr key={i} className={!r.STT ? 'font-bold bg-slate-50' : ''}>
                      <td className="border border-slate-400 p-1">{r.DonVi}</td>
                      <td className="border border-slate-400 p-1 text-center">{r.QuanSoDauKy}</td>
                      <td className="border border-slate-400 p-1 text-center">{r.DieuDen}</td>
                      <td className="border border-slate-400 p-1 text-center">{r.ChuyenLopDen}</td>
                      <td className="border border-slate-400 p-1 text-center">{r.DieuDi}</td>
                      <td className="border border-slate-400 p-1 text-center">{r.ChuyenLopDi}</td>
                      <td className="border border-slate-400 p-1 text-center">{r.QuanSoCuoiKy}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div>
              <p className="font-bold mb-1">II. Tình hình vắng mặt theo sổ đăng ký trong kỳ</p>
              <table className="w-full border-collapse border border-slate-400 text-[11px]">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-400 p-1">Đơn vị</th>
                    <th className="border border-slate-400 p-1">Ra ngoài</th>
                    <th className="border border-slate-400 p-1">Về muộn</th>
                    <th className="border border-slate-400 p-1">Khám bệnh</th>
                    <th className="border border-slate-400 p-1">Vào viện</th>
                    <th className="border border-slate-400 p-1">Tiếp khách</th>
                    <th className="border border-slate-400 p-1">Nhiệm vụ đột xuất</th>
                  </tr>
                </thead>
                <tbody>
                  {(mb07Preview.phan2TinhHinhVangMat || []).map((r: any, i: number) => (
                    <tr key={i} className={!r.STT ? 'font-bold bg-slate-50' : ''}>
                      <td className="border border-slate-400 p-1">{r.DonVi}</td>
                      <td className="border border-slate-400 p-1 text-center">{r.LuotRaNgoai}</td>
                      <td className="border border-slate-400 p-1 text-center">{r.LuotVeMuon}</td>
                      <td className="border border-slate-400 p-1 text-center">{r.LuotKhamChuaBenh}</td>
                      <td className="border border-slate-400 p-1 text-center">{r.LuotVaoBXaBVien}</td>
                      <td className="border border-slate-400 p-1 text-center">{r.LuotTiepKhach}</td>
                      <td className="border border-slate-400 p-1 text-center">{r.LuotNhiemVuDotXuat}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div>
              <p className="font-bold mb-1">III. Danh sách biến động trong kỳ</p>
              <table className="w-full border-collapse border border-slate-400 text-[11px]">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-400 p-1">Họ và tên</th>
                    <th className="border border-slate-400 p-1">Cấp bậc</th>
                    <th className="border border-slate-400 p-1">Loại biến động</th>
                    <th className="border border-slate-400 p-1">Nội dung</th>
                    <th className="border border-slate-400 p-1">Số QĐ</th>
                    <th className="border border-slate-400 p-1">Ngày hiệu lực</th>
                  </tr>
                </thead>
                <tbody>
                  {(mb07Preview.phan3DanhSachBienDong || []).map((r: any, i: number) => (
                    <tr key={i}>
                      <td className="border border-slate-400 p-1">{r.HoTen}</td>
                      <td className="border border-slate-400 p-1">{r.CapBac}</td>
                      <td className="border border-slate-400 p-1">{r.LoaiBienDong}</td>
                      <td className="border border-slate-400 p-1">{r.NoiDung}</td>
                      <td className="border border-slate-400 p-1">{r.SoQuyetDinh}</td>
                      <td className="border border-slate-400 p-1">{r.NgayHieuLuc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </PrintModal>
    </div>
  );
}
