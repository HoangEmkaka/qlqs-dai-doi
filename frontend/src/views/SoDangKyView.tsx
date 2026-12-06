import React, { useEffect, useState } from 'react';
import { Printer, Sparkles } from 'lucide-react';
import { api, UserInfo } from '../api/client';
import { DataTable } from '../components/shared/DataTable';
import { FormModal, FormField, StatusBadge, inputCls } from '../components/shared/FormModal';
import { PrintModal } from '../components/shared/PrintModal';

export function SoDangKyView({ user, notify }: { user: UserInfo; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [subTab, setSubTab] = useState<'mb01' | 'mb02' | 'mb03'>('mb01');
  const [loading, setLoading] = useState(false);

  const [raNgoai, setRaNgoai] = useState<any[]>([]);
  const [khamBenh, setKhamBenh] = useState<any[]>([]);
  const [tiepKhach, setTiepKhach] = useState<any[]>([]);
  const [soldiers, setSoldiers] = useState<any[]>([]);
  const [cards, setCards] = useState<any[]>([]);

  // Modal điều khiển chung
  const [addOpen, setAddOpen] = useState(false);
  const [actionModal, setActionModal] = useState<{ type: string; row: any } | null>(null);
  const [dssHint, setDssHint] = useState<any>(null);
  const [printState, setPrintState] = useState<{ open: boolean; code: string; title: string; rows: any[] }>({ open: false, code: '', title: '', rows: [] });

  // Form states
  const defaultHenVe = new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 16);
  const [rnForm, setRnForm] = useState({ maqn: '', lydo: '', tghenve: defaultHenVe, ghichu: '' });
  const [kbForm, setKbForm] = useState({ maqn: '', canbenh: '', mucRiengtu: 'THONG_THUONG' });
  const [tkForm, setTkForm] = useState({ maqn: '', vitri: 'Nhà khách đơn vị', quanhe: 'Bố mẹ', tenKhach: '', gioHenKetthuc: '17:00' });

  const [actForm, setActForm] = useState({ dongY: true, ghichu: '', sothe: '', ketluanqy: '', phaiDieuTri: false, noiDieuTri: 'BENH_XA', gio: '' });

  const isCommand = user.vaiTro === 'ADMIN' || user.vaiTro === 'BP3_CHIHUY';
  const isDutyOrCmd = isCommand || user.vaiTro === 'BP1_TRUCBAN';
  const canCreate = user.vaiTro !== 'MT1_QUANNHAN';

  const loadData = async () => {
    setLoading(true);
    try {
      const [rnRes, kbRes, tkRes, qnRes, cardRes] = await Promise.all([
        api.get('/ra-ngoai'),
        api.get('/kham-benh'),
        api.get('/tiep-khach'),
        api.get('/quan-nhan?trangthai=Đang quản lý'),
        api.get('/the-ra-ngoai'),
      ]);
      setRaNgoai(rnRes.data || []);
      setKhamBenh(kbRes.data || []);
      setTiepKhach(tkRes.data || []);
      setSoldiers(qnRes.data || []);
      setCards(cardRes.data || []);
    } catch (e: any) {
      notify(e.message, 'err');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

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
        const res = await api.post('/ra-ngoai', rnForm, {
          type: 'DE_XUAT_RA_NGOAI',
          desc: `Đề xuất ra ngoài cho ${rnForm.maqn}`,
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
          { type: 'CAP_THE_OFFLINE', desc: `Cấp thẻ ${actForm.sothe} cho lượt ${row.madkrn}`, payload: { madkrn: row.madkrn, sothe: actForm.sothe } }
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

  const openPrintLedger = async (code: 'MB01' | 'MB02' | 'MB03') => {
    try {
      const endpoint = code === 'MB01' ? '/ra-ngoai/mb01?tuNgay=2026-10-01&denNgay=2026-12-31'
        : code === 'MB02' ? '/kham-benh/mb02?tuNgay=2026-10-01&denNgay=2026-12-31'
        : '/tiep-khach/mb03?tuNgay=2026-10-01&denNgay=2026-12-31';
      const res = await api.get(endpoint);
      const titles = {
        MB01: 'SỔ ĐĂNG KÝ RA VÀO DOANH TRẠI',
        MB02: 'SỔ KHÁM CHỮA BỆNH',
        MB03: 'SỔ TIẾP KHÁCH',
      };
      setPrintState({ open: true, code, title: titles[code], rows: res.data || [] });
    } catch (e: any) {
      notify(e.message, 'err');
    }
  };

  const availableCards = cards.filter((c) => c.tinhtrang === 'Sẵn sàng');
  const availableSoldiers = soldiers.filter((s) => s.tinhTrangHienTai === 'Có mặt');

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 flex-wrap">
        {[
          { id: 'mb01', label: 'QT01 · Sổ Ra Vào Doanh Trại (MB01)' },
          { id: 'mb02', label: 'QT02 · Sổ Khám Chữa Bệnh (MB02)' },
          { id: 'mb03', label: 'QT03 · Sổ Tiếp Khách (MB03)' },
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

      {/* MB01 */}
      {subTab === 'mb01' && (
        <DataTable
          badgeCode="QT01 · MB01"
          title="Sổ Đăng Ký Quân Nhân Ra Vào Doanh Trại"
          subtitle="Kiểm soát chặt chẽ đề xuất lớp trưởng -> trực ban lập sổ -> chỉ huy duyệt -> cấp/thu thẻ Transaction chống trùng vắng"
          loading={loading}
          onRefresh={loadData}
          data={raNgoai}
          extraActions={[{ label: 'Xem / In Sổ MB01', icon: <Printer className="w-4 h-4" />, onClick: () => openPrintLedger('MB01') }]}
          primaryAction={
            canCreate
              ? {
                  label: user.vaiTro === 'BP2_LOPTRUONG' ? 'Đề xuất ra ngoài (02.01.01)' : 'Thêm đăng ký ra ngoài',
                  onClick: () => {
                    setRnForm({ maqn: availableSoldiers[0]?.maqn || '', lydo: '', tghenve: defaultHenVe, ghichu: '' });
                    setAddOpen(true);
                  },
                }
              : undefined
          }
          columns={[
            { key: 'madkrn', header: 'Mã lượt', className: 'font-mono text-xs font-bold' },
            { key: 'ngaydk', header: 'Ngày ĐK' },
            { key: 'hoten', header: 'Họ và tên', className: 'font-semibold' },
            { key: 'lop', header: 'Lớp' },
            { key: 'lydo', header: 'Lý do ra ngoài' },
            { key: 'sothe', header: 'Thẻ', className: 'font-mono font-bold text-center' },
            { key: 'tgdi', header: 'Giờ đi' },
            { key: 'tghenve', header: 'Hẹn về' },
            { key: 'tgve', header: 'Giờ về' },
            { key: 'chihuyduyet', header: 'Chỉ huy duyệt' },
            {
              key: 'trangthai_luot',
              header: 'Trạng thái',
              render: (r) => <StatusBadge value={r.dangQuaGio ? 'QUA_GIO' : r.trangthai_luot} />,
            },
            {
              key: 'actions',
              header: 'Thao tác nghiệp vụ',
              render: (r) => (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {isDutyOrCmd && r.trangthai_luot === 'CHO_TRUC_BAN' && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await api.post(`/ra-ngoai/${r.madkrn}/trinh-duyet`);
                          notify('Đã ghi sổ và trình Chỉ huy duyệt (01.01.02).');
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
                  {isCommand && (r.trangthai_luot === 'CHO_DUYET' || r.trangthai_luot === 'CHO_TRUC_BAN') && (
                    <button
                      type="button"
                      onClick={() => openApproveWithDss('rn-duyet', r)}
                      className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-800 rounded-lg hover:bg-emerald-100"
                    >
                      Duyệt
                    </button>
                  )}
                  {isDutyOrCmd && r.trangthai_luot === 'DA_DUYET' && !r.tgdi && (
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
                  {isDutyOrCmd && r.tgdi && !r.tgve && (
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
          ]}
        />
      )}

      {/* MB02 */}
      {subTab === 'mb02' && (
        <DataTable
          badgeCode="QT02 · MB02"
          title="Sổ Khám Chữa Bệnh Quân Nhân"
          subtitle="Bệnh lý nhạy cảm được mã hóa AES-256-GCM và ẩn chi tiết với tài khoản không có thẩm quyền (Mục 4.11)"
          loading={loading}
          onRefresh={loadData}
          data={khamBenh}
          extraActions={[{ label: 'Xem / In Sổ MB02', icon: <Printer className="w-4 h-4" />, onClick: () => openPrintLedger('MB02') }]}
          primaryAction={
            canCreate
              ? {
                  label: 'Thêm đăng ký khám bệnh',
                  onClick: () => {
                    setKbForm({ maqn: availableSoldiers[0]?.maqn || '', canbenh: '', mucRiengtu: 'THONG_THUONG' });
                    setAddOpen(true);
                  },
                }
              : undefined
          }
          columns={[
            { key: 'makb', header: 'Mã KB', className: 'font-mono text-xs font-bold' },
            { key: 'ngaykham', header: 'Ngày khám' },
            { key: 'hoten', header: 'Họ và tên', className: 'font-semibold' },
            { key: 'donvi', header: 'Đơn vị' },
            { key: 'canbenh', header: 'Căn bệnh / Triệu chứng' },
            { key: 'chihuyduyet', header: 'Chỉ huy duyệt' },
            { key: 'ketluanqy', header: 'Kết luận của Quân y' },
            { key: 'tgvao', header: 'Vào B.xá/B.viện' },
            { key: 'tgra', header: 'Ra viện / Về ĐV' },
            { key: 'trangthai_luot', header: 'Trạng thái', render: (r) => <StatusBadge value={r.trangthai_luot} /> },
            {
              key: 'actions',
              header: 'Thao tác',
              render: (r) => (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {isCommand && !r.chihuyduyet && r.trangthai_luot !== 'TU_CHOI' && (
                    <button
                      type="button"
                      onClick={() => openApproveWithDss('kb-duyet', r)}
                      className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-800 rounded-lg hover:bg-emerald-100"
                    >
                      Duyệt khám
                    </button>
                  )}
                  {isDutyOrCmd && r.chihuyduyet && !r.ketluanqy && (
                    <button
                      type="button"
                      onClick={() => {
                        setActForm({ ...actForm, ketluanqy: '', phaiDieuTri: false, noiDieuTri: 'BENH_XA' });
                        setActionModal({ type: 'kb-ketluan', row: r });
                      }}
                      className="px-2.5 py-1 text-xs font-semibold bg-sky-50 text-sky-800 rounded-lg hover:bg-sky-100"
                    >
                      Ghi kết luận QY
                    </button>
                  )}
                  {isDutyOrCmd && r.chihuyduyet && !r.tgra && (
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
          ]}
        />
      )}

      {/* MB03 */}
      {subTab === 'mb03' && (
        <DataTable
          badgeCode="QT03 · MB03"
          title="Sổ Đăng Ký Tiếp Khách"
          subtitle="Bắt buộc xác định vị trí tiếp khách và quan hệ thân nhân trước khi trình Chỉ huy phê duyệt"
          loading={loading}
          onRefresh={loadData}
          data={tiepKhach}
          extraActions={[{ label: 'Xem / In Sổ MB03', icon: <Printer className="w-4 h-4" />, onClick: () => openPrintLedger('MB03') }]}
          primaryAction={
            canCreate
              ? {
                  label: 'Thêm đăng ký tiếp khách',
                  onClick: () => {
                    setTkForm({ maqn: availableSoldiers[0]?.maqn || '', vitri: 'Nhà khách đơn vị', quanhe: 'Bố mẹ', tenKhach: '', gioHenKetthuc: '17:00' });
                    setAddOpen(true);
                  },
                }
              : undefined
          }
          columns={[
            { key: 'matk', header: 'Mã TK', className: 'font-mono text-xs font-bold' },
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
            {
              key: 'actions',
              header: 'Thao tác',
              render: (r) => (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {isCommand && !r.chihuyduyet && r.trangthai_luot !== 'TU_CHOI' && (
                    <button
                      type="button"
                      onClick={() => openApproveWithDss('tk-duyet', r)}
                      className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-800 rounded-lg hover:bg-emerald-100"
                    >
                      Phê duyệt
                    </button>
                  )}
                  {isDutyOrCmd && r.chihuyduyet && !r.giodi && (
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
                  {isDutyOrCmd && r.giodi && !r.giove && (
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
          ]}
        />
      )}

      {/* Modal Thêm mới chung cho MB01 / MB02 / MB03 */}
      <FormModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={
          subTab === 'mb01'
            ? 'Đăng ký / Đề xuất quân nhân ra ngoài (MB01)'
            : subTab === 'mb02'
            ? 'Đăng ký quân nhân đi khám chữa bệnh (MB02)'
            : 'Đăng ký quân nhân tiếp khách (MB03)'
        }
        subtitle="Chỉ liệt kê quân nhân đang có mặt thực tế tại đơn vị (chống trùng trạng thái vắng)"
        size="md"
        onSubmit={handleAddSubmit}
      >
        <FormField label="Chọn quân nhân (Đang có mặt)" required>
          <select
            className={inputCls}
            value={subTab === 'mb01' ? rnForm.maqn : subTab === 'mb02' ? kbForm.maqn : tkForm.maqn}
            onChange={(e) => {
              const v = e.target.value;
              setRnForm({ ...rnForm, maqn: v });
              setKbForm({ ...kbForm, maqn: v });
              setTkForm({ ...tkForm, maqn: v });
            }}
            required
          >
            <option value="">-- Chọn quân nhân --</option>
            {availableSoldiers.map((s) => (
              <option key={s.maqn} value={s.maqn}>
                {s.maqn} — {s.hoten} ({s.capbac} · {s.tendv})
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
            <FormField label="Mức bảo vệ quyền riêng tư y tế (Mục 4.11)">
              <select className={inputCls} value={kbForm.mucRiengtu} onChange={(e) => setKbForm({ ...kbForm, mucRiengtu: e.target.value })}>
                <option value="THONG_THUONG">Thông thường</option>
                <option value="NHAY_CAM">Nhạy cảm — Ẩn bệnh án với người ngoài & Mã hóa AES-256</option>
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

      {/* Modal Thao tác nghiệp vụ (Duyệt / Cấp thẻ / Thu thẻ / Kết luận QY...) */}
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
                <Sparkles className="w-4 h-4 text-emerald-700" /> Gợi ý Hỗ trợ ra quyết định (DSS Mục 4.7)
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
          <FormField label="Chọn thẻ ra ngoài trạng thái 'Sẵn sàng' (Để trống nếu đi phép dài ngày)" hint="Hệ thống khóa Transaction cập nhật đồng thời thẻ và sổ MB01">
            <select className={inputCls} value={actForm.sothe} onChange={(e) => setActForm({ ...actForm, sothe: e.target.value })}>
              <option value="">-- Không cấp thẻ (Đi phép có giấy phép riêng) --</option>
              {availableCards.map((c) => (
                <option key={c.sothe} value={c.sothe}>
                  Thẻ {c.sothe} ({c.ma_qr})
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
              <input className={inputCls} value={actForm.ghichu} onChange={(e) => setActForm({ ...actForm, ghichu: e.target.value })} placeholder="Hệ thống tự động gắn 'Về muộn' nếu trễ giờ hẹn" />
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

      {/* Modal In sổ MB01..MB03 */}
      <PrintModal open={printState.open} onClose={() => setPrintState({ ...printState, open: false })} formCode={printState.code} title={printState.title}>
        <table className="w-full border-collapse border border-slate-400 text-[11px]">
          <thead>
            <tr className="bg-slate-100">
              {printState.rows[0] &&
                Object.keys(printState.rows[0]).map((k) => (
                  <th key={k} className="border border-slate-400 px-2 py-1.5 text-left">
                    {k}
                  </th>
                ))}
            </tr>
          </thead>
          <tbody>
            {printState.rows.map((r, i) => (
              <tr key={i}>
                {Object.values(r).map((v: any, j) => (
                  <td key={j} className="border border-slate-400 px-2 py-1">
                    {v ?? ''}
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
