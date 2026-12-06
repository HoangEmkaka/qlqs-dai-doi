import React, { useEffect, useState } from 'react';
import { QrCode, Edit2 } from 'lucide-react';
import { api, UserInfo } from '../api/client';
import { DataTable } from '../components/shared/DataTable';
import { FormModal, FormField, StatusBadge, inputCls } from '../components/shared/FormModal';

export function DanhMucView({ user, notify }: { user: UserInfo; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [subTab, setSubTab] = useState<'quan-nhan' | 'don-vi' | 'the' | 'tai-khoan'>('quan-nhan');
  const [loading, setLoading] = useState(false);

  const [quanNhan, setQuanNhan] = useState<any[]>([]);
  const [donVi, setDonVi] = useState<any[]>([]);
  const [theList, setTheList] = useState<any[]>([]);
  const [taiKhoan, setTaiKhoan] = useState<any[]>([]);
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

  const isCommand = user.vaiTro === 'ADMIN' || user.vaiTro === 'BP3_CHIHUY';
  const canManageCard = isCommand || user.vaiTro === 'BP1_TRUCBAN';

  const loadAll = async () => {
    setLoading(true);
    try {
      const [dvRes, qnRes, theRes] = await Promise.all([
        api.get('/don-vi'),
        api.get(`/quan-nhan${filterDv ? `?madv=${filterDv}` : ''}`),
        api.get('/the-ra-ngoai'),
      ]);
      setDonVi(dvRes.data || []);
      setQuanNhan(qnRes.data || []);
      setTheList(theRes.data || []);
      if (isCommand) {
        const tkRes = await api.get('/tai-khoan');
        setTaiKhoan(tkRes.data || []);
      }
    } catch (e: any) {
      notify(e.message, 'err');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [filterDv]);

  const submitQuanNhan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (qnModal.edit) {
        await api.put(`/quan-nhan/${qnModal.edit.maqn}`, qnForm);
        notify('Đã cập nhật hồ sơ quân nhân.');
      } else {
        await api.post('/quan-nhan', qnForm);
        notify('Đã thêm mới hồ sơ quân nhân (tự động mã hóa AES-256-GCM thông tin cá nhân).');
      }
      setQnModal({ open: false });
      loadAll();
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
        await api.post('/don-vi', dvForm);
        notify('Đã thêm đơn vị mới.');
      }
      setDvModal({ open: false });
      loadAll();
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
        notify('Đã thêm thẻ ra ngoài mới kèm mã QR.');
      }
      setTheModal({ open: false });
      loadAll();
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  const submitTaiKhoan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/tai-khoan', tkForm);
      notify('Đã tạo tài khoản phân quyền mới.');
      setTkModal(false);
      loadAll();
    } catch (err: any) {
      notify(err.message, 'err');
    }
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation */}
      <div className="flex items-center gap-2 flex-wrap">
        {[
          { id: 'quan-nhan', label: 'Hồ sơ Quân nhân (K03)' },
          { id: 'don-vi', label: 'Đơn vị / Lớp (K02)' },
          { id: 'the', label: 'Thẻ ra ngoài QR (K01)' },
          ...(isCommand ? [{ id: 'tai-khoan', label: 'Tài khoản & Phân quyền (RBAC)' }] : []),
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

      {subTab === 'quan-nhan' && (
        <DataTable
          badgeCode="K03 · QUANNHAN"
          title="Danh Sách Hồ Sơ Quân Nhân Đại Đội 159"
          subtitle="Số điện thoại và quê quán được mã hóa AES-256-GCM trong CSDL và che mờ tự động theo vai trò người xem (Mục 4.11)"
          loading={loading}
          onRefresh={loadAll}
          data={quanNhan}
          primaryAction={
            isCommand
              ? {
                  label: 'Thêm mới quân nhân',
                  onClick: () => {
                    setQnForm({ maqn: '', madv: 'DV01', hoten: '', capbac: 'Trung sĩ', doituong: 'HV', chucvu: 'Học viên', ngaysinh: '2005-05-15', quequan: '', sdt: '', trangthai: 'Đang quản lý' });
                    setQnModal({ open: true });
                  },
                }
              : undefined
          }
          filterSlot={
            user.vaiTro !== 'BP2_LOPTRUONG' && (
              <select className={`${inputCls} !w-auto !py-1.5`} value={filterDv} onChange={(e) => setFilterDv(e.target.value)}>
                <option value="">Tất cả đơn vị</option>
                {donVi.map((d) => (
                  <option key={d.madv} value={d.madv}>
                    {d.tendv}
                  </option>
                ))}
              </select>
            )
          }
          columns={[
            { key: 'maqn', header: 'Mã QN', className: 'font-mono font-bold text-xs' },
            { key: 'hoten', header: 'Họ và tên', className: 'font-semibold' },
            { key: 'capbac', header: 'Cấp bậc' },
            { key: 'doituong', header: 'Đối tượng', className: 'text-center font-semibold' },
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
          badgeCode="K02 · DONVI"
          title="Danh Mục Đơn Vị & Các Lớp Trực Thuộc"
          loading={loading}
          onRefresh={loadAll}
          data={donVi}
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
            { key: 'madv', header: 'Mã đơn vị', className: 'font-mono font-bold' },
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
          badgeCode="K01 · THERANGOAI"
          title="Danh Sách Thẻ Ra Ngoài Doanh Trại & Định Danh QR"
          subtitle="Mỗi thẻ gắn mã QR phục vụ kiểm soát nhanh tại phòng trực ban / cổng gác (Mục 4.6 ISR)"
          loading={loading}
          onRefresh={loadAll}
          data={theList}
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
            { key: 'sothe', header: 'Số thẻ', className: 'font-mono font-bold' },
            {
              key: 'ma_qr',
              header: 'Mã định danh QR',
              render: (r) => (
                <span className="inline-flex items-center gap-1.5 font-mono text-xs bg-slate-100 px-2.5 py-1 rounded-lg">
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

      {subTab === 'tai-khoan' && isCommand && (
        <DataTable
          badgeCode="B10 · TAIKHOAN"
          title="Danh Sách Tài Khoản & Phân Quyền Theo Bộ Phận (RBAC + ABAC)"
          loading={loading}
          onRefresh={loadAll}
          data={taiKhoan}
          primaryAction={
            user.vaiTro === 'ADMIN'
              ? {
                  label: 'Thêm mới tài khoản',
                  onClick: () => setTkModal(true),
                }
              : undefined
          }
          columns={[
            { key: 'matk', header: 'Mã TK', className: 'font-mono text-xs' },
            { key: 'username', header: 'Tên đăng nhập', className: 'font-bold' },
            { key: 'hoten_hienthi', header: 'Họ tên & Chức danh' },
            { key: 'vaitro', header: 'Vai trò hệ thống', render: (r) => <StatusBadge value={r.vaitro} /> },
            { key: 'tendv', header: 'Phạm vi đơn vị (ABAC)' },
            { key: 'so_lan_sai', header: 'Số lần sai MK', className: 'text-center' },
            { key: 'trangthai', header: 'Trạng thái', render: (r) => <StatusBadge value={r.trangthai} /> },
          ]}
        />
      )}

      {/* Modal Quân nhân */}
      <FormModal
        open={qnModal.open}
        onClose={() => setQnModal({ open: false })}
        title={qnModal.edit ? `Cập nhật hồ sơ quân nhân (${qnModal.edit.maqn})` : 'Thêm mới hồ sơ quân nhân'}
        subtitle="Thông tin SĐT & Quê quán được tự động mã hóa AES-256-GCM khi lưu vào SQL Server"
        onSubmit={submitQuanNhan}
      >
        <div className="grid sm:grid-cols-2 gap-4">
          {!qnModal.edit && (
            <FormField label="Mã quân nhân (Để trống tự sinh)" hint="Ví dụ: QN20">
              <input className={inputCls} value={qnForm.maqn} onChange={(e) => setQnForm({ ...qnForm, maqn: e.target.value })} placeholder="Tự động sinh mã..." />
            </FormField>
          )}
          <FormField label="Họ và tên" required>
            <input className={inputCls} value={qnForm.hoten} onChange={(e) => setQnForm({ ...qnForm, hoten: e.target.value })} required />
          </FormField>
          <FormField label="Đơn vị biên chế" required>
            <select className={inputCls} value={qnForm.madv} onChange={(e) => setQnForm({ ...qnForm, madv: e.target.value })}>
              {donVi.map((d) => (
                <option key={d.madv} value={d.madv}>
                  {d.tendv} ({d.madv})
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Đối tượng" required>
            <select className={inputCls} value={qnForm.doituong} onChange={(e) => setQnForm({ ...qnForm, doituong: e.target.value })}>
              <option value="HV">HV - Học viên</option>
              <option value="SQ">SQ - Sĩ quan</option>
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
          <FormField label="Số điện thoại (Bảo mật AES-256)">
            <input className={inputCls} value={qnForm.sdt} onChange={(e) => setQnForm({ ...qnForm, sdt: e.target.value })} placeholder="098xxxxxxx" />
          </FormField>
          <div className="sm:col-span-2">
            <FormField label="Quê quán (Bảo mật AES-256)">
              <input className={inputCls} value={qnForm.quequan} onChange={(e) => setQnForm({ ...qnForm, quequan: e.target.value })} />
            </FormField>
          </div>
        </div>
      </FormModal>

      {/* Modal Đơn vị */}
      <FormModal
        open={dvModal.open}
        onClose={() => setDvModal({ open: false })}
        title={dvModal.edit ? `Cập nhật đơn vị ${dvModal.edit.madv}` : 'Thêm mới đơn vị trực thuộc'}
        size="md"
        onSubmit={submitDonVi}
      >
        <FormField label="Mã đơn vị" required>
          <input className={inputCls} value={dvForm.madv} disabled={!!dvModal.edit} onChange={(e) => setDvForm({ ...dvForm, madv: e.target.value })} placeholder="VD: DV06" required />
        </FormField>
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
      <FormModal open={tkModal} onClose={() => setTkModal(false)} title="Thêm tài khoản phân quyền mới" size="md" onSubmit={submitTaiKhoan}>
        <div className="grid sm:grid-cols-2 gap-4">
          <FormField label="Username" required>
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
          <FormField label="Vai trò (RBAC)" required>
            <select className={inputCls} value={tkForm.vaitro} onChange={(e) => setTkForm({ ...tkForm, vaitro: e.target.value })}>
              <option value="BP2_LOPTRUONG">BP2_LOPTRUONG (Lớp trưởng)</option>
              <option value="BP1_TRUCBAN">BP1_TRUCBAN (Trực ban đại đội)</option>
              <option value="BP3_CHIHUY">BP3_CHIHUY (Ban chỉ huy)</option>
              <option value="ADMIN">ADMIN (Quản trị)</option>
            </select>
          </FormField>
          <FormField label="Phạm vi đơn vị (ABAC)">
            <select className={inputCls} value={tkForm.madvPhamvi} onChange={(e) => setTkForm({ ...tkForm, madvPhamvi: e.target.value })}>
              <option value="">Toàn đại đội</option>
              {donVi.map((d) => (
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
