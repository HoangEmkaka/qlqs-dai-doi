import React, { useEffect, useState } from 'react';
import { Printer, Sparkles } from 'lucide-react';
import { api, localDateTimeInput, UserInfo } from '../api/client';
import { getPermissions } from '../auth/permissions';
import { DataTable, PagedMeta, buildPagedUrl, normalizeMeta } from '../components/shared/DataTable';
import { FormModal, FormField, StatusBadge, inputCls } from '../components/shared/FormModal';
import { PrintModal } from '../components/shared/PrintModal';

const EMPTY_META: PagedMeta = { page: 1, pageSize: 10, total: 0, totalPages: 1 };
const HIDDEN_PRINT_KEYS = /^(ma_?luot|madkrn|makb|matk|maqn|madv)$/i;

export function SoDangKyView({ user, notify }: { user: UserInfo; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [subTab, setSubTab] = useState<'mb01' | 'mb02' | 'mb03'>('mb01');
  const [loading, setLoading] = useState(false);

  const [raNgoai, setRaNgoai] = useState<any[]>([]);
  const [rnPage, setRnPage] = useState(1);
  const [rnSearch, setRnSearch] = useState('');
  const [rnMeta, setRnMeta] = useState<PagedMeta>(EMPTY_META);

  const [khamBenh, setKhamBenh] = useState<any[]>([]);
  const [kbPage, setKbPage] = useState(1);
  const [kbSearch, setKbSearch] = useState('');
  const [kbMeta, setKbMeta] = useState<PagedMeta>(EMPTY_META);

  const [tiepKhach, setTiepKhach] = useState<any[]>([]);
  const [tkPage, setTkPage] = useState(1);
  const [tkSearch, setTkSearch] = useState('');
  const [tkMeta, setTkMeta] = useState<PagedMeta>(EMPTY_META);

  const [soldiers, setSoldiers] = useState<any[]>([]);
  const [cards, setCards] = useState<any[]>([]);

  // Modal điều khiển chung
  const [addOpen, setAddOpen] = useState(false);
  const [actionModal, setActionModal] = useState<{ type: string; row: any } | null>(null);
  const [dssHint, setDssHint] = useState<any>(null);
  const [printState, setPrintState] = useState<{ open: boolean; title: string; rows: any[] }>({ open: false, title: '', rows: [] });

  // Form states
  const defaultHenVe = localDateTimeInput(3);
  const [rnForm, setRnForm] = useState({ maqn: '', lydo: '', tghenve: defaultHenVe, ghichu: '' });
  const [kbForm, setKbForm] = useState({ maqn: '', canbenh: '', mucRiengtu: 'THONG_THUONG' });
  const [tkForm, setTkForm] = useState({ maqn: '', vitri: 'Nhà khách đơn vị', quanhe: 'Bố mẹ', tenKhach: '', gioHenKetthuc: '17:00' });

  const [actForm, setActForm] = useState({ dongY: true, ghichu: '', sothe: '', ketluanqy: '', phaiDieuTri: false, noiDieuTri: 'BENH_XA', gio: '' });

  const perm = getPermissions(user);
  const hasRowActions = perm.canSubmitToCommander || perm.canApproveLeave || perm.canExecuteDutyLedgerActions;

  const loadLookups = async () => {
    try {
      if (perm.canCreateLeaveEntry) {
        const qnRes = await api.get('/quan-nhan?trangthai=Đang quản lý&pageSize=200');
        setSoldiers(qnRes.data || []);
      }
      if (perm.canExecuteDutyLedgerActions) {
        const cardRes = await api.get('/the-ra-ngoai?pageSize=200');
        setCards(cardRes.data || []);
      }
    } catch {
      // Handled by main data loader
    }
  };

  const loadRaNgoai = async (p = rnPage, s = rnSearch) => {
    const res = await api.get(buildPagedUrl('/ra-ngoai', p, s));
    setRaNgoai(res.data || []);
    setRnMeta(normalizeMeta(res.meta, p, (res.data || []).length));
  };

  const loadKhamBenh = async (p = kbPage, s = kbSearch) => {
    const res = await api.get(buildPagedUrl('/kham-benh', p, s));
    setKhamBenh(res.data || []);
    setKbMeta(normalizeMeta(res.meta, p, (res.data || []).length));
  };

  const loadTiepKhach = async (p = tkPage, s = tkSearch) => {
    const res = await api.get(buildPagedUrl('/tiep-khach', p, s));
    setTiepKhach(res.data || []);
    setTkMeta(normalizeMeta(res.meta, p, (res.data || []).length));
  };

  const loadData = async () => {
    setLoading(true);
    try {
      await Promise.all([loadLookups(), loadRaNgoai(), loadKhamBenh(), loadTiepKhach()]);
    } catch (e: any) {
      notify(e.message, 'err');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLookups();
  }, [user.username]);

  useEffect(() => {
    setLoading(true);
    loadRaNgoai(rnPage, rnSearch)
      .catch((e: any) => notify(e.message, 'err'))
      .finally(() => setLoading(false));
  }, [rnPage, rnSearch, user.username]);

  useEffect(() => {
    setLoading(true);
    loadKhamBenh(kbPage, kbSearch)
      .catch((e: any) => notify(e.message, 'err'))
      .finally(() => setLoading(false));
  }, [kbPage, kbSearch, user.username]);

  useEffect(() => {
    setLoading(true);
    loadTiepKhach(tkPage, tkSearch)
      .catch((e: any) => notify(e.message, 'err'))
      .finally(() => setLoading(false));
  }, [tkPage, tkSearch, user.username]);

  const openApproveWithDss = async (type: string, row: any) => {
    setDssHint(null);
    setActForm({ ...actForm, dongY: true, ghichu: '' });
    setActionModal({ type, row });
    if (type === 'rn-duyet') {
      try {
        const res = await api.get(`/ke-hoach-dss/goi-y-duyet/${row.maqn}`);
        setDssHint(res.data);
      } catch {}
    }
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (subTab === 'mb01') {
        const selectedName = soldiers.find((s) => s.maqn === rnForm.maqn)?.hoten || 'quân nhân';
        const res = await api.post('/ra-ngoai', rnForm, {
          type: 'DE_XUAT_RA_NGOAI',
          desc: `Đề xuất ra ngoài cho ${selectedName}`,
          payload: rnForm,
        });
        notify(res.message || 'Đã tạo đăng ký ra ngoài.');
      } else if (subTab === 'mb02') {
        const res = await api.post('/kham-benh', kbForm);
        notify(res.message || 'Đã lập đăng ký khám bệnh.');
      } else {
        const res = await api.post('/tiep-khach', tkForm);
        notify(res.message || 'Đã lập đăng ký tiếp khách.');
      }
      setAddOpen(false);
      loadData();
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  const handleActionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionModal) return;
    const { type, row } = actionModal;
    try {
      let res: any;
      if (type === 'rn-duyet') {
        res = await api.post(`/ra-ngoai/${row.madkrn}/duyet`, { dongY: actForm.dongY, ghichu: actForm.ghichu });
      } else if (type === 'rn-capthe') {
        res = await api.post(
          `/ra-ngoai/${row.madkrn}/cap-the`,
          { sothe: actForm.sothe },
          { type: 'CAP_THE_OFFLINE', desc: `Cấp thẻ ${actForm.sothe} cho ${row.hoten || 'quân nhân'}`, payload: { madkrn: row.madkrn, sothe: actForm.sothe } }
        );
      } else if (type === 'rn-ve') {
        res = await api.post(`/ra-ngoai/${row.madkrn}/ghi-nhan-ve`, { sotheTra: actForm.sothe || row.sothe, ghichu: actForm.ghichu });
      } else if (type === 'kb-duyet') {
        res = await api.post(`/kham-benh/${row.makb}/duyet`, { dongY: actForm.dongY, ghichu: actForm.ghichu });
      } else if (type === 'kb-ketluan') {
        res = await api.post(`/kham-benh/${row.makb}/ket-luan`, {
          ketluanqy: actForm.ketluanqy,
          phaiDieuTri: actForm.phaiDieuTri,
          noiDieuTri: actForm.noiDieuTri,
        });
      } else if (type === 'kb-ravien') {
        res = await api.post(`/kham-benh/${row.makb}/ra-vien`, {});
      } else if (type === 'tk-duyet') {
        res = await api.post(`/tiep-khach/${row.matk}/duyet`, { dongY: actForm.dongY, ghichu: actForm.ghichu });
      } else if (type === 'tk-di') {
        res = await api.post(`/tiep-khach/${row.matk}/bat-dau`, { gio: actForm.gio });
      } else if (type === 'tk-ve') {
        res = await api.post(`/tiep-khach/${row.matk}/ket-thuc`, { gio: actForm.gio });
      }
      notify(res?.message || 'Thao tác thành công.');
      setActionModal(null);
      loadData();
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  const openPrintLedger = async (ledger: 'rn' | 'kb' | 'tk') => {
    try {
      const endpoint =
        ledger === 'rn'
          ? '/ra-ngoai/mb01?tuNgay=2026-10-01&denNgay=2026-12-31'
          : ledger === 'kb'
          ? '/kham-benh/mb02?tuNgay=2026-10-01&denNgay=2026-12-31'
          : '/tiep-khach/mb03?tuNgay=2026-10-01&denNgay=2026-12-31';
      const res = await api.get(endpoint);
      const titles = {
        rn: 'SỔ ĐĂNG KÝ RA VÀO DOANH TRẠI',
        kb: 'SỔ KHÁM CHỮA BỆNH',
        tk: 'SỔ TIẾP KHÁCH',
      };
      setPrintState({ open: true, title: titles[ledger], rows: res.data || [] });
    } catch (e: any) {
      notify(e.message, 'err');
    }
  };

  const availableCards = cards.filter((c) => c.tinhtrang === 'Sẵn sàng');
  const availableSoldiers = soldiers.filter((s) => s.tinhTrangHienTai === 'Có mặt');
  const printColumns = printState.rows[0]
    ? Object.keys(printState.rows[0]).filter((k) => !HIDDEN_PRINT_KEYS.test(k))
    : [];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 flex-wrap">
        {[
          { id: 'mb01', label: 'Sổ Ra Vào Doanh Trại' },
          { id: 'mb02', label: 'Sổ Khám Chữa Bệnh' },
          { id: 'mb03', label: 'Sổ Tiếp Khách' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as any)}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition ${
              subTab === t.id ? 'bg-emerald-700 text-white shadow-xs' : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Ra ngoài */}
      {subTab === 'mb01' && (
        <DataTable
          title={perm.isQuanNhan ? 'Lịch Sử & Đề Nghị Ra Ngoài Cá Nhân' : perm.isLopTruong ? `Đề Xuất Ra Ngoài — ${user.tenDV || 'Lớp'}` : 'Sổ Đăng Ký Quân Nhân Ra Vào Doanh Trại'}
          loading={loading}
          onRefresh={() => loadData()}
          data={raNgoai}
          onSearchChange={(q) => {
            setRnSearch(q);
            setRnPage(1);
          }}
          serverPagination={{
            ...rnMeta,
            onPageChange: (p) => setRnPage(p),
          }}
          extraActions={perm.canPrintLedgers ? [{ label: 'Xem / In Sổ', icon: <Printer className="w-4 h-4" />, onClick: () => openPrintLedger('rn') }] : []}
          primaryAction={
            perm.canCreateLeaveEntry
              ? {
                  label: perm.isQuanNhan ? 'Gửi đề nghị ra ngoài' : perm.isLopTruong ? 'Đề xuất ra ngoài' : 'Lập đăng ký ra ngoài',
                  onClick: () => {
                    const defaultMaqn = perm.isQuanNhan ? (user.maQN || availableSoldiers[0]?.maqn || '') : (availableSoldiers[0]?.maqn || '');
                    setRnForm({ maqn: defaultMaqn, lydo: '', tghenve: defaultHenVe, ghichu: '' });
                    setAddOpen(true);
                  },
                }
              : undefined
          }
          columns={[
            { key: 'stt', header: 'STT', className: 'w-14 text-center font-semibold', render: (_r, i) => i + 1 },
            { key: 'ngaydk', header: 'Ngày ĐK' },
            { key: 'hoten', header: 'Họ và tên', className: 'font-semibold' },
            { key: 'lop', header: 'Lớp' },
            { key: 'lydo', header: 'Lý do ra ngoài' },
            { key: 'sothe', header: 'Số thẻ', className: 'font-mono font-bold text-center' },
            { key: 'tgdi', header: 'Giờ đi' },
            { key: 'tghenve', header: 'Hẹn về' },
            { key: 'tgve', header: 'Giờ về' },
            { key: 'chihuyduyet', header: 'Chỉ huy duyệt' },
            {
              key: 'trangthai_luot',
              header: 'Trạng thái',
              render: (r) => <StatusBadge value={r.dangQuaGio ? 'QUA_GIO' : r.trangthai_luot} />,
            },
            ...(hasRowActions
              ? [
                  {
                    key: 'actions',
                    header: 'Thao tác nghiệp vụ',
                    render: (r: any) => (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {perm.canSubmitToCommander && r.trangthai_luot === 'CHO_TRUC_BAN' && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await api.post(`/ra-ngoai/${r.madkrn}/trinh-duyet`);
                                notify('Đã ghi sổ và trình Chỉ huy duyệt.');
                                loadData();
                              } catch (err: any) {
                                notify(err.message, 'err');
                              }
                            }}
                            className="px-2.5 py-1 text-xs font-semibold bg-amber-50 text-amber-800 rounded-lg hover:bg-amber-100"
                          >
                            Trình duyệt
                          </button>
                        )}
                        {perm.canApproveLeave && (r.trangthai_luot === 'CHO_DUYET' || r.trangthai_luot === 'CHO_TRUC_BAN') && (
                          <button
                            type="button"
                            onClick={() => openApproveWithDss('rn-duyet', r)}
                            className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-800 rounded-lg hover:bg-emerald-100"
                          >
                            Duyệt
                          </button>
                        )}
                        {perm.canExecuteDutyLedgerActions && r.trangthai_luot === 'DA_DUYET' && !r.tgdi && (
                          <button
                            type="button"
                            onClick={() => {
                              setActForm({ ...actForm, sothe: availableCards[0]?.sothe || '' });
                              setActionModal({ type: 'rn-capthe', row: r });
                            }}
                            className="px-2.5 py-1 text-xs font-semibold bg-sky-50 text-sky-800 rounded-lg hover:bg-sky-100"
                          >
                            Cấp thẻ
                          </button>
                        )}
                        {perm.canExecuteDutyLedgerActions && r.tgdi && !r.tgve && (
                          <button
                            type="button"
                            onClick={() => {
                              setActForm({ ...actForm, sothe: r.sothe || '', ghichu: '' });
                              setActionModal({ type: 'rn-ve', row: r });
                            }}
                            className="px-2.5 py-1 text-xs font-semibold bg-indigo-50 text-indigo-800 rounded-lg hover:bg-indigo-100"
                          >
                            Thu thẻ / Về
                          </button>
                        )}
                      </div>
                    ),
                  },
                ]
              : []),
          ]}
        />
      )}

      {/* Khám bệnh */}
      {subTab === 'mb02' && (
        <DataTable
          title={perm.isQuanNhan ? 'Lịch Sử & Đăng Ký Khám Bệnh Cá Nhân' : perm.isLopTruong ? `Đề Xuất Khám Bệnh — ${user.tenDV || 'Lớp'}` : 'Sổ Khám Chữa Bệnh Quân Nhân'}
          loading={loading}
          onRefresh={() => loadData()}
          data={khamBenh}
          onSearchChange={(q) => {
            setKbSearch(q);
            setKbPage(1);
          }}
          serverPagination={{
            ...kbMeta,
            onPageChange: (p) => setKbPage(p),
          }}
          extraActions={perm.canPrintLedgers ? [{ label: 'Xem / In Sổ', icon: <Printer className="w-4 h-4" />, onClick: () => openPrintLedger('kb') }] : []}
          primaryAction={
            perm.canCreateLeaveEntry
              ? {
                  label: perm.isQuanNhan ? 'Đăng ký khám bệnh' : perm.isLopTruong ? 'Đề xuất khám bệnh' : 'Lập đăng ký khám bệnh',
                  onClick: () => {
                    const defaultMaqn = perm.isQuanNhan ? (user.maQN || availableSoldiers[0]?.maqn || '') : (availableSoldiers[0]?.maqn || '');
                    setKbForm({ maqn: defaultMaqn, canbenh: '', mucRiengtu: 'THONG_THUONG' });
                    setAddOpen(true);
                  },
                }
              : undefined
          }
          columns={[
            { key: 'stt', header: 'STT', className: 'w-14 text-center font-semibold', render: (_r, i) => i + 1 },
            { key: 'ngaykham', header: 'Ngày khám' },
            { key: 'hoten', header: 'Họ và tên', className: 'font-semibold' },
            { key: 'donvi', header: 'Đơn vị' },
            { key: 'canbenh', header: 'Căn bệnh / Triệu chứng' },
            { key: 'chihuyduyet', header: 'Chỉ huy duyệt' },
            { key: 'ketluanqy', header: 'Kết luận của Quân y' },
            { key: 'tgvao', header: 'Vào B.xá/B.viện' },
            { key: 'tgra', header: 'Ra viện / Về ĐV' },
            { key: 'trangthai_luot', header: 'Trạng thái', render: (r) => <StatusBadge value={r.trangthai_luot} /> },
            ...(hasRowActions
              ? [
                  {
                    key: 'actions',
                    header: 'Thao tác',
                    render: (r: any) => (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {perm.canApproveLeave && !r.chihuyduyet && r.trangthai_luot !== 'TU_CHOI' && (
                          <button
                            type="button"
                            onClick={() => openApproveWithDss('kb-duyet', r)}
                            className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-800 rounded-lg hover:bg-emerald-100"
                          >
                            Duyệt khám
                          </button>
                        )}
                        {perm.canExecuteDutyLedgerActions && r.chihuyduyet && !r.ketluanqy && (
                          <button
                            type="button"
                            onClick={() => {
                              setActForm({ ...actForm, ketluanqy: '', phaiDieuTri: false, noiDieuTri: 'BENH_XA' });
                              setActionModal({ type: 'kb-ketluan', row: r });
                            }}
                            className="px-2.5 py-1 text-xs font-semibold bg-sky-50 text-sky-800 rounded-lg hover:bg-sky-100"
                          >
                            Ghi kết luận Quân y
                          </button>
                        )}
                        {perm.canExecuteDutyLedgerActions && r.chihuyduyet && !r.tgra && (
                          <button
                            type="button"
                            onClick={() => setActionModal({ type: 'kb-ravien', row: r })}
                            className="px-2.5 py-1 text-xs font-semibold bg-indigo-50 text-indigo-800 rounded-lg hover:bg-indigo-100"
                          >
                            {r.tgvao ? 'Báo ra viện' : 'Khám xong về'}
                          </button>
                        )}
                      </div>
                    ),
                  },
                ]
              : []),
          ]}
        />
      )}

      {/* Tiếp khách */}
      {subTab === 'mb03' && (
        <DataTable
          title={perm.isQuanNhan ? 'Lịch Sử & Đăng Ký Tiếp Khách Cá Nhân' : perm.isLopTruong ? `Đề Xuất Tiếp Khách — ${user.tenDV || 'Lớp'}` : 'Sổ Đăng Ký Tiếp Khách'}
          loading={loading}
          onRefresh={() => loadData()}
          data={tiepKhach}
          onSearchChange={(q) => {
            setTkSearch(q);
            setTkPage(1);
          }}
          serverPagination={{
            ...tkMeta,
            onPageChange: (p) => setTkPage(p),
          }}
          extraActions={perm.canPrintLedgers ? [{ label: 'Xem / In Sổ', icon: <Printer className="w-4 h-4" />, onClick: () => openPrintLedger('tk') }] : []}
          primaryAction={
            perm.canCreateLeaveEntry
              ? {
                  label: perm.isQuanNhan ? 'Đăng ký tiếp khách' : perm.isLopTruong ? 'Đề xuất tiếp khách' : 'Lập đăng ký tiếp khách',
                  onClick: () => {
                    const defaultMaqn = perm.isQuanNhan ? (user.maQN || availableSoldiers[0]?.maqn || '') : (availableSoldiers[0]?.maqn || '');
                    setTkForm({ maqn: defaultMaqn, vitri: 'Nhà khách đơn vị', quanhe: 'Bố mẹ', tenKhach: '', gioHenKetthuc: '17:00' });
                    setAddOpen(true);
                  },
                }
              : undefined
          }
          columns={[
            { key: 'stt', header: 'STT', className: 'w-14 text-center font-semibold', render: (_r, i) => i + 1 },
            { key: 'ngaytiep', header: 'Ngày tiếp' },
            { key: 'hoten', header: 'Họ và tên QN', className: 'font-semibold' },
            { key: 'lop', header: 'Lớp' },
            { key: 'ten_khach', header: 'Họ tên khách' },
            { key: 'quanhe', header: 'Quan hệ' },
            { key: 'vitri', header: 'Vị trí tiếp khách' },
            { key: 'giodi', header: 'Giờ đi' },
            { key: 'giove', header: 'Giờ về' },
            { key: 'chihuyduyet', header: 'Chỉ huy duyệt' },
            { key: 'trangthai_luot', header: 'Trạng thái', render: (r) => <StatusBadge value={r.trangthai_luot} /> },
            ...(hasRowActions
              ? [
                  {
                    key: 'actions',
                    header: 'Thao tác',
                    render: (r: any) => (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {perm.canApproveLeave && !r.chihuyduyet && r.trangthai_luot !== 'TU_CHOI' && (
                          <button
                            type="button"
                            onClick={() => openApproveWithDss('tk-duyet', r)}
                            className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-800 rounded-lg hover:bg-emerald-100"
                          >
                            Phê duyệt
                          </button>
                        )}
                        {perm.canExecuteDutyLedgerActions && r.chihuyduyet && !r.giodi && (
                          <button
                            type="button"
                            onClick={() => {
                              setActForm({ ...actForm, gio: new Date().toTimeString().slice(0, 5) });
                              setActionModal({ type: 'tk-di', row: r });
                            }}
                            className="px-2.5 py-1 text-xs font-semibold bg-sky-50 text-sky-800 rounded-lg hover:bg-sky-100"
                          >
                            Ghi giờ đi
                          </button>
                        )}
                        {perm.canExecuteDutyLedgerActions && r.giodi && !r.giove && (
                          <button
                            type="button"
                            onClick={() => {
                              setActForm({ ...actForm, gio: new Date().toTimeString().slice(0, 5) });
                              setActionModal({ type: 'tk-ve', row: r });
                            }}
                            className="px-2.5 py-1 text-xs font-semibold bg-indigo-50 text-indigo-800 rounded-lg hover:bg-indigo-100"
                          >
                            Ghi giờ về
                          </button>
                        )}
                      </div>
                    ),
                  },
                ]
              : []),
          ]}
        />
      )}

      {/* Modal Thêm mới */}
      <FormModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={
          subTab === 'mb01'
            ? 'Đăng ký / Đề xuất quân nhân ra ngoài'
            : subTab === 'mb02'
            ? 'Đăng ký quân nhân đi khám chữa bệnh'
            : 'Đăng ký quân nhân tiếp khách'
        }
        size="md"
        onSubmit={handleAddSubmit}
      >
        <FormField label={perm.isQuanNhan ? 'Quân nhân đăng ký' : 'Chọn quân nhân (Đang có mặt)'} required>
          <select
            className={inputCls}
            disabled={perm.isQuanNhan}
            value={subTab === 'mb01' ? rnForm.maqn : subTab === 'mb02' ? kbForm.maqn : tkForm.maqn}
            onChange={(e) => {
              const v = e.target.value;
              setRnForm({ ...rnForm, maqn: v });
              setKbForm({ ...kbForm, maqn: v });
              setTkForm({ ...tkForm, maqn: v });
            }}
            required
          >
            {!perm.isQuanNhan && <option value="">-- Chọn quân nhân --</option>}
            {availableSoldiers.map((s) => (
              <option key={s.maqn} value={s.maqn}>
                {s.hoten} ({s.capbac} · {s.tendv})
              </option>
            ))}
          </select>
        </FormField>

        {subTab === 'mb01' && (
          <>
            <FormField label="Lý do ra ngoài" required>
              <input className={inputCls} value={rnForm.lydo} onChange={(e) => setRnForm({ ...rnForm, lydo: e.target.value })} placeholder="VD: Mua đồ dùng học tập / Đi phép" required />
            </FormField>
            <FormField label="Thời gian hẹn về" required>
              <input type="datetime-local" className={inputCls} value={rnForm.tghenve} onChange={(e) => setRnForm({ ...rnForm, tghenve: e.target.value })} required />
            </FormField>
            <FormField label="Ghi chú">
              <input className={inputCls} value={rnForm.ghichu} onChange={(e) => setRnForm({ ...rnForm, ghichu: e.target.value })} />
            </FormField>
          </>
        )}

        {subTab === 'mb02' && (
          <>
            <FormField label="Triệu chứng / Căn bệnh ban đầu" required>
              <input className={inputCls} value={kbForm.canbenh} onChange={(e) => setKbForm({ ...kbForm, canbenh: e.target.value })} placeholder="VD: Sốt cao, viêm họng..." required />
            </FormField>
            <FormField label="Mức bảo vệ thông tin y tế">
              <select className={inputCls} value={kbForm.mucRiengtu} onChange={(e) => setKbForm({ ...kbForm, mucRiengtu: e.target.value })}>
                <option value="THONG_THUONG">Thông thường</option>
                <option value="NHAY_CAM">Nhạy cảm — Chỉ người có thẩm quyền xem chi tiết</option>
              </select>
            </FormField>
          </>
        )}

        {subTab === 'mb03' && (
          <>
            <FormField label="Họ tên thân nhân đến thăm">
              <input className={inputCls} value={tkForm.tenKhach} onChange={(e) => setTkForm({ ...tkForm, tenKhach: e.target.value })} />
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Quan hệ với quân nhân" required>
                <input className={inputCls} value={tkForm.quanhe} onChange={(e) => setTkForm({ ...tkForm, quanhe: e.target.value })} required />
              </FormField>
              <FormField label="Giờ hẹn kết thúc">
                <input type="time" className={inputCls} value={tkForm.gioHenKetthuc} onChange={(e) => setTkForm({ ...tkForm, gioHenKetthuc: e.target.value })} />
              </FormField>
            </div>
            <FormField label="Vị trí tiếp khách quy định" required>
              <input className={inputCls} value={tkForm.vitri} onChange={(e) => setTkForm({ ...tkForm, vitri: e.target.value })} required />
            </FormField>
          </>
        )}
      </FormModal>

      {/* Modal Thao tác nghiệp vụ */}
      <FormModal
        open={!!actionModal}
        onClose={() => setActionModal(null)}
        title={`Xử lý nghiệp vụ — ${actionModal?.row?.hoten || ''}`}
        size="md"
        onSubmit={handleActionSubmit}
        submitLabel="Xác nhận thực hiện"
      >
        {dssHint && actionModal?.type === 'rn-duyet' && (
          <div className="p-3.5 rounded-xl bg-emerald-50/80 border border-emerald-200 text-xs space-y-1">
            <div className="flex items-center justify-between font-bold text-emerald-900">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-emerald-700" /> Gợi ý hỗ trợ phê duyệt
              </span>
              <StatusBadge value={dssHint.mucDeXuat} />
            </div>
            <p className="text-slate-700">{dssHint.phanTich}</p>
          </div>
        )}

        {(actionModal?.type === 'rn-duyet' || actionModal?.type === 'kb-duyet' || actionModal?.type === 'tk-duyet') && (
          <>
            <FormField label="Quyết định của Chỉ huy">
              <select
                className={inputCls}
                value={actForm.dongY ? 'true' : 'false'}
                onChange={(e) => setActForm({ ...actForm, dongY: e.target.value === 'true' })}
              >
                <option value="true">Đồng ý phê duyệt</option>
                <option value="false">Không duyệt (Từ chối)</option>
              </select>
            </FormField>
            <FormField label="Ý kiến / Ghi chú chỉ huy">
              <input className={inputCls} value={actForm.ghichu} onChange={(e) => setActForm({ ...actForm, ghichu: e.target.value })} placeholder="Ghi chú hoặc lý do từ chối..." />
            </FormField>
          </>
        )}

        {actionModal?.type === 'rn-capthe' && (
          <FormField label="Chọn thẻ ra ngoài trạng thái 'Sẵn sàng' (Để trống nếu đi phép dài ngày)">
            <select className={inputCls} value={actForm.sothe} onChange={(e) => setActForm({ ...actForm, sothe: e.target.value })}>
              <option value="">-- Không cấp thẻ (Đi phép có giấy phép riêng) --</option>
              {availableCards.map((c) => (
                <option key={c.sothe} value={c.sothe}>
                  Thẻ {c.sothe}
                </option>
              ))}
            </select>
          </FormField>
        )}

        {actionModal?.type === 'rn-ve' && (
          <>
            {actionModal.row.sothe && (
              <FormField label={`Đối chiếu số thẻ thu hồi (Đã cấp: ${actionModal.row.sothe})`} required>
                <input className={inputCls} value={actForm.sothe} onChange={(e) => setActForm({ ...actForm, sothe: e.target.value })} required />
              </FormField>
            )}
            <FormField label="Ghi chú khi trở về">
              <input className={inputCls} value={actForm.ghichu} onChange={(e) => setActForm({ ...actForm, ghichu: e.target.value })} placeholder="Hệ thống tự động ghi nhận 'Về muộn' nếu trễ giờ hẹn" />
            </FormField>
          </>
        )}

        {actionModal?.type === 'kb-ketluan' && (
          <>
            <FormField label="Kết luận của Quân y" required>
              <textarea rows={3} className={inputCls} value={actForm.ketluanqy} onChange={(e) => setActForm({ ...actForm, ketluanqy: e.target.value })} required />
            </FormField>
            <FormField label="Hướng điều trị">
              <select
                className={inputCls}
                value={actForm.phaiDieuTri ? 'true' : 'false'}
                onChange={(e) => setActForm({ ...actForm, phaiDieuTri: e.target.value === 'true' })}
              >
                <option value="false">Cấp thuốc, trở về đơn vị (không nằm viện)</option>
                <option value="true">Nhập Bệnh xá / Bệnh viện điều trị nội trú</option>
              </select>
            </FormField>
            {actForm.phaiDieuTri && (
              <FormField label="Tuyến điều trị">
                <select className={inputCls} value={actForm.noiDieuTri} onChange={(e) => setActForm({ ...actForm, noiDieuTri: e.target.value })}>
                  <option value="BENH_XA">Bệnh xá Tiểu đoàn</option>
                  <option value="BENH_VIEN">Bệnh viện Quân y</option>
                </select>
              </FormField>
            )}
          </>
        )}

        {actionModal?.type === 'kb-ravien' && (
          <p className="text-sm text-slate-700">
            Xác nhận quân nhân <strong>{actionModal.row.hoten}</strong> đã kết thúc khám/điều trị và trở về đơn vị có mặt tại thời điểm hiện tại?
          </p>
        )}

        {(actionModal?.type === 'tk-di' || actionModal?.type === 'tk-ve') && (
          <FormField label={actionModal.type === 'tk-di' ? 'Giờ bắt đầu tiếp khách' : 'Giờ kết thúc tiếp khách'} required>
            <input type="time" className={inputCls} value={actForm.gio} onChange={(e) => setActForm({ ...actForm, gio: e.target.value })} required />
          </FormField>
        )}
      </FormModal>

      {/* Modal In sổ */}
      <PrintModal open={printState.open} onClose={() => setPrintState({ ...printState, open: false })} title={printState.title}>
        <table className="w-full border-collapse border border-slate-400 text-[11px]">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-400 px-2 py-1.5 text-center">STT</th>
              {printColumns.map((k) => (
                <th key={k} className="border border-slate-400 px-2 py-1.5 text-left">
                  {k}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {printState.rows.map((r, i) => (
              <tr key={i}>
                <td className="border border-slate-400 px-2 py-1 text-center">{i + 1}</td>
                {printColumns.map((k) => (
                  <td key={k} className="border border-slate-400 px-2 py-1">
                    {r[k] ?? ''}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </PrintModal>
    </div>
  );
}
