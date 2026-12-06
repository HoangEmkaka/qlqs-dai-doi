import React, { useEffect, useState } from 'react';
import { QrCode, Edit2 } from 'lucide-react';
import { api, UserInfo } from '../api/client';
import { getPermissions } from '../auth/permissions';
import { DataTable, PagedMeta, buildPagedUrl, normalizeMeta } from '../components/shared/DataTable';
import { FormModal, FormField, StatusBadge, getDisplayLabel, inputCls } from '../components/shared/FormModal';

const EMPTY_META: PagedMeta = { page: 1, pageSize: 10, total: 0, totalPages: 1 };

export function DanhMucView({ user, notify }: { user: UserInfo; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [subTab, setSubTab] = useState<'quan-nhan' | 'don-vi' | 'the' | 'tai-khoan'>('quan-nhan');
  const [loading, setLoading] = useState(false);

  const [quanNhan, setQuanNhan] = useState<any[]>([]);
  const [qnPage, setQnPage] = useState(1);
  const [qnSearch, setQnSearch] = useState('');
  const [qnMeta, setQnMeta] = useState<PagedMeta>(EMPTY_META);

  const [donVi, setDonVi] = useState<any[]>([]);
  const [dvPage, setDvPage] = useState(1);
  const [dvSearch, setDvSearch] = useState('');
  const [dvMeta, setDvMeta] = useState<PagedMeta>(EMPTY_META);
  const [donViOptions, setDonViOptions] = useState<any[]>([]);

  const [theList, setTheList] = useState<any[]>([]);
  const [thePage, setThePage] = useState(1);
  const [theSearch, setTheSearch] = useState('');
  const [theMeta, setTheMeta] = useState<PagedMeta>(EMPTY_META);

  const [taiKhoan, setTaiKhoan] = useState<any[]>([]);
  const [tkPage, setTkPage] = useState(1);
  const [tkSearch, setTkSearch] = useState('');
  const [tkMeta, setTkMeta] = useState<PagedMeta>(EMPTY_META);

  const [filterDv, setFilterDv] = useState('');

  // Modal states
  const [qnModal, setQnModal] = useState<{ open: boolean; edit?: any }>({ open: false });
  const [dvModal, setDvModal] = useState<{ open: boolean; edit?: any }>({ open: false });
  const [theModal, setTheModal] = useState<{ open: boolean; edit?: any }>({ open: false });
  const [tkModal, setTkModal] = useState(false);

  // Forms
  const [qnForm, setQnForm] = useState({ maqn: '', madv: 'DV01', hoten: '', capbac: 'Trung sĩ', doituong: 'HV', chucvu: 'Học viên', ngaysinh: '2005-05-15', quequan: '', sdt: '', trangthai: 'Đang quản lý' });
  const [dvForm, setDvForm] = useState({ madv: '', tendv: '', loaidv: 'Lớp' });
  const [theForm, setTheForm] = useState({ sothe: '', tinhtrang: 'Sẵn sàng' });
  const [tkForm, setTkForm] = useState({ username: '', password: '123456', hotenHienthi: '', vaitro: 'BP2_LOPTRUONG', maqn: '', madvPhamvi: 'DV01' });

  const perm = getPermissions(user);
  const isCommand = perm.canManageSoldiers;
  const canManageCard = perm.canManageCards;

  const loadDonViOptions = async () => {
    if (!perm.canFilterUnits && !perm.canManageSoldiers && !perm.canCreateAccount) return;
    try {
      const res = await api.get('/don-vi?pageSize=200');
      setDonViOptions(res.data || []);
    } catch {
      // Ignored here; main fetch surfaces API errors
    }
  };

  const loadQuanNhan = async (p = qnPage, s = qnSearch, dv = filterDv) => {
    const res = await api.get(buildPagedUrl('/quan-nhan', p, s, { madv: dv || undefined }));
    setQuanNhan(res.data || []);
    setQnMeta(normalizeMeta(res.meta, p, (res.data || []).length));
  };

  const loadDonVi = async (p = dvPage, s = dvSearch) => {
    if (!perm.canViewUnitsTab) return;
    const res = await api.get(buildPagedUrl('/don-vi', p, s));
    setDonVi(res.data || []);
    setDvMeta(normalizeMeta(res.meta, p, (res.data || []).length));
  };

  const loadThe = async (p = thePage, s = theSearch) => {
    if (!perm.canViewCardsTab) return;
    const res = await api.get(buildPagedUrl('/the-ra-ngoai', p, s));
    setTheList(res.data || []);
    setTheMeta(normalizeMeta(res.meta, p, (res.data || []).length));
  };

  const loadTaiKhoan = async (p = tkPage, s = tkSearch) => {
    if (!perm.canViewAccountsTab) return;
    const res = await api.get(buildPagedUrl('/tai-khoan', p, s));
    setTaiKhoan(res.data || []);
    setTkMeta(normalizeMeta(res.meta, p, (res.data || []).length));
  };

  useEffect(() => {
    setSubTab('quan-nhan');
    loadDonViOptions();
  }, [user.username]);

  useEffect(() => {
    setLoading(true);
    loadQuanNhan(qnPage, qnSearch, filterDv)
      .catch((e: any) => notify(e.message, 'err'))
      .finally(() => setLoading(false));
  }, [qnPage, qnSearch, filterDv, user.username]);

  useEffect(() => {
    if (!perm.canViewUnitsTab) return;
    setLoading(true);
    loadDonVi(dvPage, dvSearch)
      .catch((e: any) => notify(e.message, 'err'))
      .finally(() => setLoading(false));
  }, [dvPage, dvSearch, user.username]);

  useEffect(() => {
    if (!perm.canViewCardsTab) return;
    setLoading(true);
    loadThe(thePage, theSearch)
      .catch((e: any) => notify(e.message, 'err'))
      .finally(() => setLoading(false));
  }, [thePage, theSearch, user.username]);

  useEffect(() => {
    if (!perm.canViewAccountsTab) return;
    setLoading(true);
    loadTaiKhoan(tkPage, tkSearch)
      .catch((e: any) => notify(e.message, 'err'))
      .finally(() => setLoading(false));
  }, [tkPage, tkSearch, user.username]);

  const submitQuanNhan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (qnModal.edit) {
        await api.put(`/quan-nhan/${qnModal.edit.maqn}`, qnForm);
        notify('Đã cập nhật hồ sơ quân nhân.');
      } else {
        await api.post('/quan-nhan', { ...qnForm, maqn: '' });
        notify('Đã thêm mới hồ sơ quân nhân.');
      }
      setQnModal({ open: false });
      await loadQuanNhan();
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  const submitDonVi = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (dvModal.edit) {
        await api.put(`/don-vi/${dvModal.edit.madv}`, dvForm);
        notify('Đã cập nhật đơn vị.');
      } else {
        await api.post('/don-vi', { tendv: dvForm.tendv, loaidv: dvForm.loaidv });
        notify('Đã thêm đơn vị mới.');
      }
      setDvModal({ open: false });
      await Promise.all([loadDonVi(), loadDonViOptions()]);
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  const submitThe = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (theModal.edit) {
        await api.put(`/the-ra-ngoai/${theModal.edit.sothe}`, theForm);
        notify('Đã cập nhật tình trạng thẻ.');
      } else {
        await api.post('/the-ra-ngoai', theForm);
        notify('Đã thêm thẻ ra ngoài mới.');
      }
      setTheModal({ open: false });
      await loadThe();
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  const submitTaiKhoan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/tai-khoan', tkForm);
      notify('Đã tạo tài khoản người dùng mới.');
      setTkModal(false);
      await loadTaiKhoan();
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  const visibleTabs = [
    { id: 'quan-nhan', label: perm.isQuanNhan ? 'Hồ sơ Cá nhân' : perm.isLopTruong ? `Quân nhân ${user.tenDV || 'Lớp'}` : 'Hồ sơ Quân nhân' },
    ...(perm.canViewUnitsTab ? [{ id: 'don-vi', label: 'Đơn vị / Lớp' }] : []),
    ...(perm.canViewCardsTab ? [{ id: 'the', label: 'Thẻ ra ngoài' }] : []),
    ...(perm.canViewAccountsTab ? [{ id: 'tai-khoan', label: 'Tài khoản & Phân quyền' }] : []),
  ];

  return (
    <div className="space-y-4">
      {/* Sub-navigation */}
      {visibleTabs.length > 1 && (
        <div className="flex items-center gap-2 flex-wrap">
          {visibleTabs.map((t) => (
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
      )}

      {subTab === 'quan-nhan' && (
        <DataTable
          title={perm.isQuanNhan ? 'Thông Tin Hồ Sơ Cá Nhân' : perm.isLopTruong ? `Danh Sách Quân Nhân — ${user.tenDV || 'Lớp'}` : 'Danh Sách Hồ Sơ Quân Nhân Đại Đội 159'}
          loading={loading}
          onRefresh={() => loadQuanNhan()}
          data={quanNhan}
          onSearchChange={(q) => {
            setQnSearch(q);
            setQnPage(1);
          }}
          serverPagination={{
            ...qnMeta,
            onPageChange: (p) => setQnPage(p),
          }}
          primaryAction={
            perm.canManageSoldiers
              ? {
                  label: 'Thêm mới quân nhân',
                  onClick: () => {
                    setQnForm({
                      maqn: '',
                      madv: donViOptions[0]?.madv || 'DV01',
                      hoten: '',
                      capbac: 'Trung sĩ',
                      doituong: 'HV',
                      chucvu: 'Học viên',
                      ngaysinh: '2005-05-15',
                      quequan: '',
                      sdt: '',
                      trangthai: 'Đang quản lý',
                    });
                    setQnModal({ open: true });
                  },
                }
              : undefined
          }
          filterSlot={
            perm.canFilterUnits && (
              <select
                className={`${inputCls} !w-auto !py-1.5`}
                value={filterDv}
                onChange={(e) => {
                  setFilterDv(e.target.value);
                  setQnPage(1);
                }}
              >
                <option value="">Tất cả đơn vị</option>
                {donViOptions.map((d) => (
                  <option key={d.madv} value={d.madv}>
                    {d.tendv}
                  </option>
                ))}
              </select>
            )
          }
          columns={[
            { key: 'stt', header: 'STT', className: 'w-14 text-center font-semibold', render: (_r, i) => i + 1 },
            { key: 'hoten', header: 'Họ và tên', className: 'font-semibold' },
            { key: 'capbac', header: 'Cấp bậc' },
            { key: 'doituong', header: 'Đối tượng', render: (r) => getDisplayLabel(r.doituong) },
            { key: 'tendv', header: 'Đơn vị / Lớp' },
            { key: 'chucvu', header: 'Chức vụ' },
            { key: 'ngaysinh', header: 'Ngày sinh' },
            { key: 'quequan', header: 'Quê quán' },
            { key: 'sdt', header: 'Điện thoại', className: 'font-mono text-xs' },
            { key: 'tinhTrangHienTai', header: 'Hiện diện', render: (r) => <StatusBadge value={r.tinhTrangHienTai} /> },
            { key: 'trangthai', header: 'Quản lý', render: (r) => <StatusBadge value={r.trangthai} /> },
            ...(isCommand
              ? [
                  {
                    key: 'actions',
                    header: 'Thao tác',
                    render: (r: any) => (
                      <button
                        type="button"
                        onClick={() => {
                          setQnForm({
                            maqn: r.maqn,
                            madv: r.madv,
                            hoten: r.hoten,
                            capbac: r.capbac,
                            doituong: r.doituong,
                            chucvu: r.chucvu,
                            ngaysinh: r.ngaysinh || '',
                            quequan: r.quequan || '',
                            sdt: r.sdt || '',
                            trangthai: r.trangthai,
                          });
                          setQnModal({ open: true, edit: r });
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg"
                      >
                        <Edit2 className="w-3.5 h-3.5" /> Sửa
                      </button>
                    ),
                  },
                ]
              : []),
          ]}
        />
      )}

      {subTab === 'don-vi' && (
        <DataTable
          title="Danh Mục Đơn Vị & Các Lớp Trực Thuộc"
          loading={loading}
          onRefresh={() => loadDonVi()}
          data={donVi}
          onSearchChange={(q) => {
            setDvSearch(q);
            setDvPage(1);
          }}
          serverPagination={{
            ...dvMeta,
            onPageChange: (p) => setDvPage(p),
          }}
          primaryAction={
            isCommand
              ? {
                  label: 'Thêm mới đơn vị',
                  onClick: () => {
                    setDvForm({ madv: '', tendv: '', loaidv: 'Lớp' });
                    setDvModal({ open: true });
                  },
                }
              : undefined
          }
          columns={[
            { key: 'stt', header: 'STT', className: 'w-14 text-center font-semibold', render: (_r, i) => i + 1 },
            { key: 'tendv', header: 'Tên đơn vị', className: 'font-semibold' },
            { key: 'loaidv', header: 'Loại đơn vị', render: (r) => <StatusBadge value={r.loaidv} /> },
            { key: 'quanSoHienTai', header: 'Quân số đang quản lý', className: 'text-center font-bold' },
            ...(isCommand
              ? [
                  {
                    key: 'act',
                    header: 'Thao tác',
                    render: (r: any) => (
                      <button
                        type="button"
                        onClick={() => {
                          setDvForm({ madv: r.madv, tendv: r.tendv, loaidv: r.loaidv });
                          setDvModal({ open: true, edit: r });
                        }}
                        className="px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 rounded-lg hover:bg-emerald-100"
                      >
                        Sửa
                      </button>
                    ),
                  },
                ]
              : []),
          ]}
        />
      )}

      {subTab === 'the' && (
        <DataTable
          title="Danh Sách Thẻ Ra Ngoài Doanh Trại"
          loading={loading}
          onRefresh={() => loadThe()}
          data={theList}
          onSearchChange={(q) => {
            setTheSearch(q);
            setThePage(1);
          }}
          serverPagination={{
            ...theMeta,
            onPageChange: (p) => setThePage(p),
          }}
          primaryAction={
            canManageCard
              ? {
                  label: 'Thêm mới thẻ ra ngoài',
                  onClick: () => {
                    setTheForm({ sothe: '', tinhtrang: 'Sẵn sàng' });
                    setTheModal({ open: true });
                  },
                }
              : undefined
          }
          columns={[
            { key: 'stt', header: 'STT', className: 'w-14 text-center font-semibold', render: (_r, i) => i + 1 },
            { key: 'sothe', header: 'Số thẻ', className: 'font-mono font-bold' },
            {
              key: 'ma_qr',
              header: 'Mã định danh QR',
              render: (r) => (
                <span className="inline-flex items-center gap-1.5 text-xs bg-slate-100 px-2.5 py-1 rounded-lg">
                  <QrCode className="w-3.5 h-3.5 text-slate-600" /> {r.ma_qr || `QR-${r.sothe}`}
                </span>
              ),
            },
            { key: 'tinhtrang', header: 'Tình trạng thẻ', render: (r) => <StatusBadge value={r.tinhtrang} /> },
            { key: 'nguoiDangGiu', header: 'Quân nhân đang giữ' },
            { key: 'tghenve', header: 'Giờ hẹn về' },
            ...(canManageCard
              ? [
                  {
                    key: 'act',
                    header: 'Thao tác',
                    render: (r: any) => (
                      <button
                        type="button"
                        onClick={() => {
                          setTheForm({ sothe: r.sothe, tinhtrang: r.tinhtrang });
                          setTheModal({ open: true, edit: r });
                        }}
                        className="px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 rounded-lg hover:bg-emerald-100"
                      >
                        Đổi trạng thái
                      </button>
                    ),
                  },
                ]
              : []),
          ]}
        />
      )}

      {subTab === 'tai-khoan' && perm.canViewAccountsTab && (
        <DataTable
          title="Danh Sách Tài Khoản & Phân Quyền"
          loading={loading}
          onRefresh={() => loadTaiKhoan()}
          data={taiKhoan}
          onSearchChange={(q) => {
            setTkSearch(q);
            setTkPage(1);
          }}
          serverPagination={{
            ...tkMeta,
            onPageChange: (p) => setTkPage(p),
          }}
          primaryAction={
            perm.canCreateAccount
              ? {
                  label: 'Thêm mới tài khoản',
                  onClick: () => setTkModal(true),
                }
              : undefined
          }
          columns={[
            { key: 'stt', header: 'STT', className: 'w-14 text-center font-semibold', render: (_r, i) => i + 1 },
            { key: 'username', header: 'Tên đăng nhập', className: 'font-bold' },
            { key: 'hoten_hienthi', header: 'Họ tên & Chức danh' },
            { key: 'vaitro', header: 'Vai trò hệ thống', render: (r) => <StatusBadge value={r.vaitro} /> },
            { key: 'tendv', header: 'Phạm vi đơn vị' },
            { key: 'so_lan_sai', header: 'Số lần sai mật khẩu', className: 'text-center' },
            { key: 'trangthai', header: 'Trạng thái', render: (r) => <StatusBadge value={r.trangthai} /> },
          ]}
        />
      )}

      {/* Modal Quân nhân */}
      <FormModal
        open={qnModal.open}
        onClose={() => setQnModal({ open: false })}
        title={qnModal.edit ? `Cập nhật hồ sơ — ${qnModal.edit.hoten}` : 'Thêm mới hồ sơ quân nhân'}
        onSubmit={submitQuanNhan}
      >
        <div className="grid sm:grid-cols-2 gap-4">
          <FormField label="Họ và tên" required>
            <input className={inputCls} value={qnForm.hoten} onChange={(e) => setQnForm({ ...qnForm, hoten: e.target.value })} required />
          </FormField>
          <FormField label="Đơn vị biên chế" required>
            <select className={inputCls} value={qnForm.madv} onChange={(e) => setQnForm({ ...qnForm, madv: e.target.value })}>
              {donViOptions.map((d) => (
                <option key={d.madv} value={d.madv}>
                  {d.tendv}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Đối tượng" required>
            <select className={inputCls} value={qnForm.doituong} onChange={(e) => setQnForm({ ...qnForm, doituong: e.target.value })}>
              <option value="HV">Học viên</option>
              <option value="SQ">Sĩ quan</option>
            </select>
          </FormField>
          <FormField label="Cấp bậc" required>
            <input className={inputCls} value={qnForm.capbac} onChange={(e) => setQnForm({ ...qnForm, capbac: e.target.value })} required />
          </FormField>
          <FormField label="Chức vụ" required>
            <input className={inputCls} value={qnForm.chucvu} onChange={(e) => setQnForm({ ...qnForm, chucvu: e.target.value })} required />
          </FormField>
          <FormField label="Ngày sinh">
            <input type="date" className={inputCls} value={qnForm.ngaysinh} onChange={(e) => setQnForm({ ...qnForm, ngaysinh: e.target.value })} />
          </FormField>
          <FormField label="Số điện thoại">
            <input className={inputCls} value={qnForm.sdt} onChange={(e) => setQnForm({ ...qnForm, sdt: e.target.value })} placeholder="098xxxxxxx" />
          </FormField>
          <FormField label="Quê quán">
            <input className={inputCls} value={qnForm.quequan} onChange={(e) => setQnForm({ ...qnForm, quequan: e.target.value })} />
          </FormField>
        </div>
      </FormModal>

      {/* Modal Đơn vị */}
      <FormModal
        open={dvModal.open}
        onClose={() => setDvModal({ open: false })}
        title={dvModal.edit ? `Cập nhật đơn vị — ${dvModal.edit.tendv}` : 'Thêm mới đơn vị trực thuộc'}
        size="md"
        onSubmit={submitDonVi}
      >
        <FormField label="Tên đơn vị / Lớp" required>
          <input className={inputCls} value={dvForm.tendv} onChange={(e) => setDvForm({ ...dvForm, tendv: e.target.value })} placeholder="VD: CNTT 4" required />
        </FormField>
        <FormField label="Loại đơn vị" required>
          <select className={inputCls} value={dvForm.loaidv} onChange={(e) => setDvForm({ ...dvForm, loaidv: e.target.value })}>
            <option value="Lớp">Lớp</option>
            <option value="Chỉ huy">Chỉ huy</option>
          </select>
        </FormField>
      </FormModal>

      {/* Modal Thẻ ra ngoài */}
      <FormModal
        open={theModal.open}
        onClose={() => setTheModal({ open: false })}
        title={theModal.edit ? `Cập nhật tình trạng thẻ ${theModal.edit.sothe}` : 'Thêm mới thẻ ra ngoài'}
        size="sm"
        onSubmit={submitThe}
      >
        <FormField label="Số thẻ (in trên thẻ)" required>
          <input className={inputCls} value={theForm.sothe} disabled={!!theModal.edit} onChange={(e) => setTheForm({ ...theForm, sothe: e.target.value })} placeholder="VD: T06" required />
        </FormField>
        <FormField label="Tình trạng thẻ" required>
          <select className={inputCls} value={theForm.tinhtrang} onChange={(e) => setTheForm({ ...theForm, tinhtrang: e.target.value })}>
            <option value="Sẵn sàng">Sẵn sàng</option>
            <option value="Hỏng">Hỏng</option>
            <option value="Mất">Mất</option>
          </select>
        </FormField>
      </FormModal>

      {/* Modal Tài khoản */}
      <FormModal open={tkModal} onClose={() => setTkModal(false)} title="Thêm tài khoản người dùng mới" size="md" onSubmit={submitTaiKhoan}>
        <div className="grid sm:grid-cols-2 gap-4">
          <FormField label="Tên đăng nhập" required>
            <input className={inputCls} value={tkForm.username} onChange={(e) => setTkForm({ ...tkForm, username: e.target.value })} required />
          </FormField>
          <FormField label="Mật khẩu khởi tạo" required>
            <input type="password" className={inputCls} value={tkForm.password} onChange={(e) => setTkForm({ ...tkForm, password: e.target.value })} required />
          </FormField>
          <div className="sm:col-span-2">
            <FormField label="Họ tên hiển thị" required>
              <input className={inputCls} value={tkForm.hotenHienthi} onChange={(e) => setTkForm({ ...tkForm, hotenHienthi: e.target.value })} required />
            </FormField>
          </div>
          <FormField label="Vai trò" required>
            <select className={inputCls} value={tkForm.vaitro} onChange={(e) => setTkForm({ ...tkForm, vaitro: e.target.value })}>
              <option value="BP2_LOPTRUONG">Lớp trưởng</option>
              <option value="BP1_TRUCBAN">Trực ban đại đội</option>
              <option value="BP3_CHIHUY">Ban chỉ huy Đại đội</option>
              <option value="ADMIN">Quản trị hệ thống</option>
            </select>
          </FormField>
          <FormField label="Phạm vi đơn vị">
            <select className={inputCls} value={tkForm.madvPhamvi} onChange={(e) => setTkForm({ ...tkForm, madvPhamvi: e.target.value })}>
              <option value="">Toàn đại đội</option>
              {donViOptions.map((d) => (
                <option key={d.madv} value={d.madv}>
                  {d.tendv}
                </option>
              ))}
            </select>
          </FormField>
        </div>
      </FormModal>
    </div>
  );
}
