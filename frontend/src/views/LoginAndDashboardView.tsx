import React, { useEffect, useState } from 'react';
import { Shield, Users, UserCheck, UserMinus, CreditCard, AlertTriangle, LogIn } from 'lucide-react';
import { api, UserInfo } from '../api/client';
import { getPermissions } from '../auth/permissions';
import { DataTable, buildPagedUrl, normalizeMeta } from '../components/shared/DataTable';
import { StatusBadge, getDisplayLabel, inputCls } from '../components/shared/FormModal';

export function LoginView({ onLoginSuccess, notify }: { onLoginSuccess: (token: string, user: UserInfo) => void; notify: (msg: string, type?: 'ok' | 'err') => void }) {
  const [username, setUsername] = useState('chihuy_viet');
  const [password, setPassword] = useState('123456');
  const [loading, setLoading] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState< any[] >([]);

  useEffect(() => {
    api.get('/auth/demo-accounts').then((r) => setDemoAccounts(r.data || [])).catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent, quickUser?: string) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/login', { username: quickUser ?? username, password });
      onLoginSuccess(res.data.token, res.data.user);
      notify(res.message || 'Đăng nhập thành công!');
    } catch (err: any) {
      notify(err.message, 'err');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl grid md:grid-cols-12 bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-700/40">
        {/* Cột trái: Nhận diện đơn vị */}
        <div className="md:col-span-5 bg-gradient-to-b from-emerald-900 to-slate-900 text-white p-8 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-800/70 border border-emerald-600/40 text-xs font-semibold tracking-wider uppercase text-emerald-200">
              <Shield className="w-3.5 h-3.5" /> Tiểu đoàn 1 · Đại đội 159
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold mt-5 leading-tight">
              Hệ Thống Quản Lý Quân Số Cấp Đại Đội
            </h1>
            <p className="text-sm text-emerald-100/80 mt-3 leading-relaxed">
              Quản lý quân số hằng ngày, sổ đăng ký ra vào, khám bệnh, tiếp khách, giao ca trực ban và nhiệm vụ đột xuất.
            </p>
          </div>
        </div>

        {/* Cột phải: Form đăng nhập */}
        <div className="md:col-span-7 p-8">
          <h2 className="text-xl font-bold text-slate-900">Đăng nhập hệ thống</h2>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tên đăng nhập</label>
                <input className={inputCls} value={username} onChange={(e) => setUsername(e.target.value)} required />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mật khẩu</label>
                <input type="password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm shadow-sm transition disabled:opacity-50"
            >
              <LogIn className="w-4 h-4" />
              {loading ? 'Đang xác thực...' : 'Đăng nhập vào hệ thống'}
            </button>
          </form>

          {demoAccounts.length > 0 && (
            <div className="mt-6 pt-5 border-t border-slate-200">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                Chọn nhanh vai trò sử dụng (Mật khẩu mặc định: 123456)
              </p>
              <div className="grid sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                {demoAccounts.map((acc) => (
                  <button
                    key={acc.username}
                    type="button"
                    onClick={(e) => {
                      setUsername(acc.username);
                      handleSubmit(e as any, acc.username);
                    }}
                    className="text-left p-2.5 rounded-xl border border-slate-200 hover:border-emerald-600 hover:bg-emerald-50/50 transition group"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 group-hover:text-emerald-800 truncate">{acc.hoten_hienthi}</span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 shrink-0">
                        {getDisplayLabel(acc.vaitro)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">Tài khoản: {acc.username}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function DashboardView({
  user,
  notify,
  onNavigate,
}: {
  user: UserInfo;
  notify: (m: string, t?: 'ok' | 'err') => void;
  onNavigate: (tab: string) => void;
}) {
  const perm = getPermissions(user);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [alertPage, setAlertPage] = useState(1);
  const [alertSearch, setAlertSearch] = useState('');
  const [alertMeta, setAlertMeta] = useState({ page: 1, pageSize: 10, total: 0, totalPages: 1 });

  const load = async (page = alertPage, search = alertSearch) => {
    setLoading(true);
    try {
      const sumRes = await api.get('/dashboard/summary');
      setData(sumRes.data);
      if (perm.canViewCompanyCardsAndAlerts) {
        const alertRes = await api.get(buildPagedUrl('/isr/canh-bao', page, search));
        setAlerts(alertRes.data || []);
        setAlertMeta(normalizeMeta(alertRes.meta, page, (alertRes.data || []).length));
      } else {
        setAlerts([]);
      }
    } catch (e: any) {
      notify(e.message, 'err');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(alertPage, alertSearch);
  }, [alertPage, alertSearch, user.username]);

  const units: any[] = data?.unitBreakdown || [];
  const tongRow = units.find((u) => u.MaDV === 'TONG') || {};
  const counters = data?.counters || {};
  const cards: any[] = data?.cards || [];
  const cardReady = cards.find((c) => c.tinhtrang === 'Sẵn sàng')?.so_luong ?? 0;

  const totalPending =
    (counters.choDuyetRaNgoai || 0) + (counters.choDuyetKhamBenh || 0) + (counters.choDuyetTiepKhach || 0);

  return (
    <div className="space-y-5">
      {/* Thẻ chỉ số nhanh */}
      <div className={`grid grid-cols-2 ${perm.canViewCompanyCardsAndAlerts ? 'lg:grid-cols-5' : 'lg:grid-cols-4'} gap-3.5`}>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>{perm.isLopTruong ? `QUÂN SỐ ${user.tenDV?.toUpperCase() || 'LỚP'}` : 'QUÂN SỐ QUẢN LÝ'}</span>
            <Users className="w-4 h-4 text-slate-700" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{tongRow.QS_Cong ?? 0}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Sĩ quan: <strong>{tongRow.QS_SQ ?? 0}</strong> · Học viên: <strong>{tongRow.QS_HV ?? 0}</strong>
          </p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-xs">
          <div className="flex items-center justify-between text-emerald-700 text-xs font-semibold">
            <span>ĐANG CÓ MẶT</span>
            <UserCheck className="w-4 h-4" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1">{tongRow.CM_Cong ?? 0}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Sĩ quan: <strong>{tongRow.CM_SQ ?? 0}</strong> · Học viên: <strong>{tongRow.CM_HV ?? 0}</strong>
          </p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-xs">
          <div className="flex items-center justify-between text-amber-700 text-xs font-semibold">
            <span>VẮNG HIỆU LỰC</span>
            <UserMinus className="w-4 h-4" />
          </div>
          <p className="text-2xl font-extrabold text-amber-700 mt-1">{tongRow.Vang_Cong ?? 0}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Không cộng trùng lý do</p>
        </div>

        <div
          onClick={() => onNavigate('so-dang-ky')}
          className="bg-white p-4 rounded-2xl border border-sky-200 shadow-xs cursor-pointer hover:bg-sky-50/40 transition"
        >
          <div className="flex items-center justify-between text-sky-700 text-xs font-semibold">
            <span>{perm.canViewCompanyCardsAndAlerts ? 'THẺ RA NGOÀI SẴN SÀNG' : 'ĐỀ XUẤT ĐANG CHỜ'}</span>
            <CreditCard className="w-4 h-4" />
          </div>
          <p className="text-2xl font-extrabold text-sky-700 mt-1">{perm.canViewCompanyCardsAndAlerts ? cardReady : totalPending}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {perm.canViewCompanyCardsAndAlerts ? `${totalPending} lượt đang chờ duyệt` : `${counters.quaGioRaNgoai ?? 0} đ/c quá giờ hẹn về`}
          </p>
        </div>

        {perm.canViewCompanyCardsAndAlerts && (
          <div
            onClick={() => onNavigate('isr-auto')}
            className="bg-white p-4 rounded-2xl border border-rose-200 shadow-xs cursor-pointer hover:bg-rose-50/40 transition"
          >
            <div className="flex items-center justify-between text-rose-700 text-xs font-semibold">
              <span>CẢNH BÁO GIÁM SÁT</span>
              <AlertTriangle className="w-4 h-4" />
            </div>
            <p className="text-2xl font-extrabold text-rose-700 mt-1">{counters.canhBaoChuaXuLy ?? 0}</p>
            <p className="text-[11px] text-rose-600 mt-0.5">{counters.quaGioRaNgoai ?? 0} đ/c quá giờ hẹn về</p>
          </div>
        )}
      </div>

      {/* Bảng 1: Tổng hợp quân số thời gian thực theo từng đơn vị */}
      <DataTable
        title={perm.isLopTruong ? `Quân Số Thực Tế — ${user.tenDV || 'Lớp'}` : 'Bảng Tổng Hợp Quân Số Thực Tế Theo Đơn Vị'}
        subtitle={data?.serverTime ? `Cập nhật: ${data.serverTime}` : undefined}
        loading={loading}
        onRefresh={() => load()}
        data={perm.isLopTruong ? units.filter((u) => u.MaDV !== 'TONG') : units}
        columns={[
          { key: 'stt', header: 'STT', className: 'w-14 text-center font-semibold', render: (_r, i) => i + 1 },
          {
            key: 'DonVi',
            header: 'Đơn vị',
            render: (r) => (
              <span className={r.MaDV === 'TONG' ? 'font-extrabold text-emerald-800' : 'font-semibold text-slate-900'}>
                {r.DonVi}
              </span>
            ),
          },
          { key: 'QS_SQ', header: 'QS Sĩ quan', className: 'text-center' },
          { key: 'QS_HV', header: 'QS Học viên', className: 'text-center' },
          {
            key: 'QS_Cong',
            header: 'Tổng QS',
            className: 'text-center font-bold bg-slate-50',
          },
          { key: 'CM_SQ', header: 'CM Sĩ quan', className: 'text-center text-emerald-700' },
          { key: 'CM_HV', header: 'CM Học viên', className: 'text-center text-emerald-700' },
          {
            key: 'CM_Cong',
            header: 'Tổng có mặt',
            className: 'text-center font-bold text-emerald-700 bg-emerald-50/40',
          },
          { key: 'Vang_SQ', header: 'Vắng SQ', className: 'text-center text-amber-700' },
          { key: 'Vang_HV', header: 'Vắng HV', className: 'text-center text-amber-700' },
          {
            key: 'Vang_Cong',
            header: 'Tổng vắng',
            className: 'text-center font-bold text-amber-700 bg-amber-50/40',
          },
          { key: 'LyDoVang', header: 'Họ tên & Lý do vắng', className: 'max-w-xs truncate' },
          { key: 'LopTruong', header: 'Lớp trưởng / Phụ trách' },
        ]}
      />

      {/* Bảng 2: Cảnh báo giám sát đang hiệu lực (Chỉ dành cho Chỉ huy / Trực ban / Admin) */}
      {perm.canViewCompanyCardsAndAlerts && (
        <DataTable
          title="Danh Sách Cảnh Báo Giám Sát Đang Hiệu Lực"
          loading={loading}
          data={alerts}
          onSearchChange={(q) => {
            setAlertSearch(q);
            setAlertPage(1);
          }}
          serverPagination={{
            ...alertMeta,
            onPageChange: (p) => setAlertPage(p),
          }}
          columns={[
            { key: 'stt', header: 'STT', className: 'w-14 text-center font-semibold', render: (_r, i) => i + 1 },
            { key: 'phan_loai_isr', header: 'Phân loại giám sát', render: (r) => <StatusBadge value={r.phan_loai_isr} /> },
            { key: 'muc_do', header: 'Mức độ', render: (r) => <StatusBadge value={r.muc_do} /> },
            { key: 'tieu_de', header: 'Nội dung cảnh báo', className: 'font-semibold' },
            { key: 'noi_dung', header: 'Chi tiết phát hiện', className: 'max-w-md' },
            { key: 'thoigian', header: 'Thời điểm' },
          ]}
        />
      )}
    </div>
  );
}
