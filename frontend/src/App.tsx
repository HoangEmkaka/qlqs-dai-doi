import { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  BookOpenCheck,
  Siren,
  ClipboardCheck,
  ArrowLeftRight,
  FileSpreadsheet,
  Target,
  Radar,
  ShieldAlert,
  Wifi,
  WifiOff,
  UploadCloud,
  LogOut,
  Menu,
} from 'lucide-react';
import { api, authStorage, offlineStorage, UserInfo } from './api/client';
import { getAllowedNavIds, getDefaultTabForRole, getNavLabelForRole, getPermissions, NavTabId } from './auth/permissions';
import { ROLE_LABELS } from './components/shared/FormModal';
import { LoginView, DashboardView } from './views/LoginAndDashboardView';
import { DanhMucView } from './views/DanhMucView';
import { SoDangKyView } from './views/SoDangKyView';
import { NhiemVuView } from './views/NhiemVuView';
import { BaoCaoGiaoCaThangView } from './views/BaoCaoGiaoCaThangView';
import { NangCaoView } from './views/NangCaoView';

const NAV_ITEMS: { id: NavTabId; label: string; icon: any }[] = [
  { id: 'dashboard', label: 'Tổng quan Quân số', icon: LayoutDashboard },
  { id: 'danh-muc', label: 'Hồ sơ & Danh mục', icon: Users },
  { id: 'so-dang-ky', label: 'Sổ Đăng ký Vắng mặt', icon: BookOpenCheck },
  { id: 'nhiem-vu', label: 'Nhiệm vụ Đột xuất', icon: Siren },
  { id: 'mb04', label: 'Báo cáo Quân số Ngày', icon: ClipboardCheck },
  { id: 'mb05', label: 'Giao ca Trực ban', icon: ArrowLeftRight },
  { id: 'qt07', label: 'Biến động & BC Tháng', icon: FileSpreadsheet },
  { id: 'dss', label: 'Kế hoạch & Hỗ trợ QĐ', icon: Target },
  { id: 'isr-auto', label: 'Giám sát & Tự động hóa', icon: Radar },
  { id: 'security', label: 'An toàn & Riêng tư', icon: ShieldAlert },
];

export function App() {
  const [user, setUser] = useState<UserInfo | null>(() => authStorage.getUser());
  const [activeTab, setActiveTab] = useState<NavTabId>(() => {
    const saved = authStorage.getUser();
    return saved ? getDefaultTabForRole(saved.vaiTro) : 'dashboard';
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'ok' | 'err' } | null>(null);
  const [simOffline, setSimOffline] = useState(() => offlineStorage.isSimulatedOffline());
  const [queueCount, setQueueCount] = useState(() => offlineStorage.getQueue().length);

  const notify = (msg: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ msg, type });
    setTimeout(() => setToast((cur) => (cur?.msg === msg ? null : cur)), 4200);
  };

  useEffect(() => {
    const onUnauth = () => setUser(null);
    const onOffline = () => {
      setSimOffline(offlineStorage.isSimulatedOffline());
      setQueueCount(offlineStorage.getQueue().length);
    };
    window.addEventListener('qlqs-unauthorized', onUnauth);
    window.addEventListener('qlqs-offline-change', onOffline);
    return () => {
      window.removeEventListener('qlqs-unauthorized', onUnauth);
      window.removeEventListener('qlqs-offline-change', onOffline);
    };
  }, []);

  const syncOfflineQueue = async () => {
    const queue = offlineStorage.getQueue();
    if (queue.length === 0) return;
    offlineStorage.setSimulatedOffline(false);
    try {
      const res = await api.post('/sync/batch', { items: queue });
      offlineStorage.clearQueue();
      const conflicts = (res.data || []).filter((x: any) => x.status === 'XUNG_DOT');
      if (conflicts.length > 0) {
        notify(`Đã đồng bộ xong, phát hiện ${conflicts.length} xung đột cần kiểm tra tại mục An toàn & Riêng tư!`, 'err');
      } else {
        notify(res.message || 'Đồng bộ hàng đợi Offline thành công!');
      }
    } catch (e: any) {
      notify(e.message, 'err');
    }
  };

  if (!user) {
    return (
      <>
        {toast && (
          <div
            className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-xl shadow-lg text-sm font-semibold text-white ${
              toast.type === 'err' ? 'bg-rose-600' : 'bg-emerald-700'
            }`}
          >
            {toast.msg}
          </div>
        )}
        <LoginView
          notify={notify}
          onLoginSuccess={(token, u) => {
            authStorage.setSession(token, u);
            setActiveTab(getDefaultTabForRole(u.vaiTro));
            setUser(u);
          }}
        />
      </>
    );
  }

  const allowedIds = getAllowedNavIds(user.vaiTro);
  const perm = getPermissions(user);
  const visibleNavItems = NAV_ITEMS.filter((n) => allowedIds.includes(n.id)).map((n) => ({
    ...n,
    label: getNavLabelForRole(user.vaiTro, n.id, n.label),
  }));
  const safeActiveTab: NavTabId = allowedIds.includes(activeTab) ? activeTab : getDefaultTabForRole(user.vaiTro);
  const currentNav = visibleNavItems.find((n) => n.id === safeActiveTab) || visibleNavItems[0];

  return (
    <div className="min-h-screen flex bg-slate-100">
      {/* Toast thông báo chung */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 max-w-md px-4 py-3 rounded-2xl shadow-xl text-xs sm:text-sm font-semibold text-white animate-fadeIn ${
            toast.type === 'err' ? 'bg-rose-600' : 'bg-emerald-800'
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* Sidebar điều hướng chung */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-slate-900 text-slate-200 flex flex-col transition-transform lg:translate-x-0 lg:static ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-5 border-b border-slate-800">
          <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">TIỂU ĐOÀN 1 · ĐẠI ĐỘI 159</p>
          <h1 className="text-base font-extrabold text-white mt-0.5">Quản Lý Quân Số C159</h1>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = safeActiveTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition ${
                  active ? 'bg-emerald-700 text-white shadow-sm' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 bg-slate-950/60 text-xs">
          <p className="font-bold text-white truncate">{user.hoTen}</p>
          <p className="text-emerald-400 text-[11px] mt-0.5">
            {ROLE_LABELS[user.vaiTro] || user.vaiTro} {user.tenDV ? `· ${user.tenDV}` : ''}
          </p>
          <button
            type="button"
            onClick={() => {
              authStorage.clear();
              setUser(null);
            }}
            className="mt-3 w-full inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-700 text-slate-200 hover:text-white font-semibold transition"
          >
            <LogOut className="w-3.5 h-3.5" /> Đăng xuất / Đổi vai trò
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900">{currentNav.label}</h2>
            </div>
          </div>

          {/* Công tắc chế độ Offline & Đồng bộ */}
          {perm.canUseOfflineSync && (
            <div className="flex items-center gap-2">
              {queueCount > 0 && (
                <button
                  type="button"
                  onClick={syncOfflineQueue}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-xs"
                >
                  <UploadCloud className="w-3.5 h-3.5" /> Đồng bộ ({queueCount})
                </button>
              )}
              <button
                type="button"
                onClick={() => offlineStorage.setSimulatedOffline(!simOffline)}
                title="Bật/tắt giả lập mất kết nối mạng để kiểm thử hàng đợi ngoại tuyến"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                  simOffline
                    ? 'bg-rose-50 border-rose-300 text-rose-700'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                }`}
              >
                {simOffline ? <WifiOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5" />}
                {simOffline ? 'Đang Giả lập Offline' : 'Trực tuyến'}
              </button>
            </div>
          )}
        </header>

        <main className="p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {safeActiveTab === 'dashboard' && (
            <DashboardView
              user={user}
              notify={notify}
              onNavigate={(tab) => {
                if (allowedIds.includes(tab as NavTabId)) setActiveTab(tab as NavTabId);
              }}
            />
          )}
          {safeActiveTab === 'danh-muc' && <DanhMucView user={user} notify={notify} />}
          {safeActiveTab === 'so-dang-ky' && <SoDangKyView user={user} notify={notify} />}
          {safeActiveTab === 'nhiem-vu' && <NhiemVuView user={user} notify={notify} />}
          {safeActiveTab === 'mb04' && <BaoCaoGiaoCaThangView mode="mb04" user={user} notify={notify} />}
          {safeActiveTab === 'mb05' && <BaoCaoGiaoCaThangView mode="mb05" user={user} notify={notify} />}
          {safeActiveTab === 'qt07' && <BaoCaoGiaoCaThangView mode="qt07" user={user} notify={notify} />}
          {safeActiveTab === 'dss' && <NangCaoView section="dss" user={user} notify={notify} />}
          {safeActiveTab === 'isr-auto' && <NangCaoView section="isr-auto" user={user} notify={notify} />}
          {safeActiveTab === 'security' && <NangCaoView section="security" user={user} notify={notify} />}
        </main>
      </div>
    </div>
  );
}
