import { UserInfo } from '../api/client';

export type RoleCode = UserInfo['vaiTro'];
export type NavTabId =
  | 'dashboard'
  | 'danh-muc'
  | 'so-dang-ky'
  | 'nhiem-vu'
  | 'mb04'
  | 'mb05'
  | 'qt07'
  | 'dss'
  | 'isr-auto'
  | 'security';

const NAV_BY_ROLE: Record<RoleCode, NavTabId[]> = {
  ADMIN: ['dashboard', 'danh-muc', 'so-dang-ky', 'nhiem-vu', 'mb04', 'mb05', 'qt07', 'dss', 'isr-auto', 'security'],
  BP3_CHIHUY: ['dashboard', 'danh-muc', 'so-dang-ky', 'nhiem-vu', 'mb04', 'mb05', 'qt07', 'dss', 'isr-auto', 'security'],
  BP1_TRUCBAN: ['dashboard', 'danh-muc', 'so-dang-ky', 'nhiem-vu', 'mb04', 'mb05', 'qt07', 'isr-auto'],
  BP2_LOPTRUONG: ['dashboard', 'danh-muc', 'so-dang-ky', 'nhiem-vu', 'mb04'],
  MT1_QUANNHAN: ['danh-muc', 'so-dang-ky', 'nhiem-vu'],
};

const NAV_LABEL_OVERRIDES: Partial<Record<RoleCode, Partial<Record<NavTabId, string>>>> = {
  BP2_LOPTRUONG: {
    dashboard: 'Tổng quan Quân số Lớp',
    'danh-muc': 'Quân nhân Lớp',
    'so-dang-ky': 'Đề xuất Vắng mặt Lớp',
    'nhiem-vu': 'Đề cử Nhiệm vụ Lớp',
    mb04: 'Báo cáo Quân số Lớp',
  },
  MT1_QUANNHAN: {
    'danh-muc': 'Hồ sơ Cá nhân',
    'so-dang-ky': 'Đăng ký Cá nhân',
    'nhiem-vu': 'Nhiệm vụ Cá nhân',
  },
};

export function getAllowedNavIds(role: RoleCode): NavTabId[] {
  return NAV_BY_ROLE[role] ?? ['danh-muc'];
}

export function getDefaultTabForRole(role: RoleCode): NavTabId {
  return getAllowedNavIds(role)[0];
}

export function getNavLabelForRole(role: RoleCode, id: NavTabId, defaultLabel: string): string {
  return NAV_LABEL_OVERRIDES[role]?.[id] ?? defaultLabel;
}

export function getPermissions(user: UserInfo) {
  const r = user.vaiTro;
  const isAdmin = r === 'ADMIN';
  const isChiHuy = r === 'BP3_CHIHUY';
  const isTrucBan = r === 'BP1_TRUCBAN';
  const isLopTruong = r === 'BP2_LOPTRUONG';
  const isQuanNhan = r === 'MT1_QUANNHAN';

  return {
    isAdmin,
    isChiHuy,
    isTrucBan,
    isLopTruong,
    isQuanNhan,

    // Header
    canUseOfflineSync: !isQuanNhan,

    // Dashboard
    canViewCompanyCardsAndAlerts: isAdmin || isChiHuy || isTrucBan,

    // Danh mục
    canViewUnitsTab: isAdmin || isChiHuy,
    canManageUnits: isAdmin || isChiHuy,
    canManageSoldiers: isAdmin || isChiHuy,
    canFilterUnits: isAdmin || isChiHuy || isTrucBan,
    canViewCardsTab: isAdmin || isChiHuy || isTrucBan,
    canManageCards: isAdmin || isChiHuy || isTrucBan,
    canViewAccountsTab: isAdmin,
    canCreateAccount: isAdmin,

    // Sổ đăng ký (Ra ngoài / Khám bệnh / Tiếp khách)
    // Theo DFD: Quân nhân / Lớp trưởng đề xuất, Trực ban lập sổ & cấp/thu thẻ/ghi giờ, Chỉ huy phê duyệt
    canCreateLeaveEntry: isAdmin || isTrucBan || isLopTruong || isQuanNhan,
    canSubmitToCommander: isAdmin || isTrucBan,
    canApproveLeave: isAdmin || isChiHuy,
    canExecuteDutyLedgerActions: isAdmin || isTrucBan,
    canPrintLedgers: isAdmin || isChiHuy || isTrucBan,

    // Nhiệm vụ đột xuất
    canCreateTask: isAdmin || isChiHuy || isTrucBan,
    canNominateClassSoldiers: isAdmin || isChiHuy || isTrucBan || isLopTruong,
    canOperateTaskFieldActions: isAdmin || isTrucBan,
    canModifyRunningTaskForce: isAdmin || isChiHuy || isTrucBan,
    canPrintTask: isAdmin || isChiHuy || isTrucBan,

    // Báo cáo quân số ngày (MB04)
    canReportClassStrength: isAdmin || isLopTruong,
    canLockDailyReport: isAdmin || isTrucBan,
    canSignClassRow: (rowMadv?: string) =>
      isAdmin || (isLopTruong && !!user.maDVPhamVi && user.maDVPhamVi.toUpperCase() === (rowMadv || '').toUpperCase()),
    canSignDailyReportCommander: isAdmin || isChiHuy,

    // Giao ca trực ban (MB05)
    canCreateAndReceiveHandover: isAdmin || isTrucBan,
    canSignHandoverCommander: isAdmin || isChiHuy,

    // Biến động & Báo cáo tháng (QT07)
    canManageMovements: isAdmin || isChiHuy,
    canCreateMonthlyReport: isAdmin || isTrucBan,
    canApproveMonthlyReport: isAdmin || isChiHuy,

    // Kế hoạch, Giám sát & An toàn
    canEditPlan: isAdmin || isChiHuy,
    canScanCardAndRecon: isAdmin || isChiHuy || isTrucBan,
    canRunAutoCommand: isAdmin || isChiHuy,
    canViewPrivacyInspection: isAdmin || isChiHuy,
  };
}
