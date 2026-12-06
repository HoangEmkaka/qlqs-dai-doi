import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface FormModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  onSubmit?: (e: React.FormEvent) => void;
  submitLabel?: string;
  submitting?: boolean;
  hideFooter?: boolean;
  children: React.ReactNode;
}

const sizeClasses: Record<NonNullable<FormModalProps['size']>, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
  '2xl': 'max-w-6xl',
};

export function FormModal({
  open,
  onClose,
  title,
  subtitle,
  size = 'lg',
  onSubmit,
  submitLabel = 'Lưu thông tin',
  submitting = false,
  hideFooter = false,
  children,
}: FormModalProps) {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;

  const content = (
    <>
      <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between bg-slate-50/80 rounded-t-2xl">
        <div>
          <h3 className="text-lg font-bold text-slate-900">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-6 py-5 overflow-y-auto max-h-[74vh] space-y-4">{children}</div>

      {!hideFooter && (
        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 rounded-b-2xl flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-100 transition"
          >
            Đóng
          </button>
          {onSubmit && (
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-xl shadow-sm transition"
            >
              {submitting ? 'Đang xử lý...' : submitLabel}
            </button>
          )}
        </div>
      )}
    </>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs animate-fadeIn">
      <div className={`w-full ${sizeClasses[size]} bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col`}>
        {onSubmit ? <form onSubmit={onSubmit}>{content}</form> : content}
      </div>
    </div>
  );
}

export function FormField({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-xs font-semibold uppercase tracking-wide text-slate-700">
        {label} {required && <span className="text-rose-600">*</span>}
      </span>
      {children}
      {hint && <span className="block text-[11px] text-slate-500">{hint}</span>}
    </label>
  );
}

export const inputCls =
  'w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600 transition';

export const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Quản trị hệ thống',
  BP3_CHIHUY: 'Ban chỉ huy Đại đội',
  BP1_TRUCBAN: 'Trực ban đại đội',
  BP2_LOPTRUONG: 'Lớp trưởng',
  MT1_QUANNHAN: 'Quân nhân',
};

const DISPLAY_LABELS: Record<string, string> = {
  ...ROLE_LABELS,
  CHO_DUYET: 'Chờ chỉ huy duyệt',
  CHO_TRUC_BAN: 'Chờ trực ban xác nhận',
  DA_DUYET: 'Đã duyệt',
  TU_CHOI: 'Từ chối',
  DANG_VANG: 'Đang vắng',
  DA_VE: 'Đã về đơn vị',
  QUA_GIO: 'Quá giờ hẹn về',
  SAP_DEN_GIO: 'Sắp đến giờ về',
  TRONG_HAN: 'Trong hạn hẹn',
  CHO_NHAN: 'Chờ nhận phiên',
  DA_NHAN: 'Đã nhận phiên',
  CO_CHENH_LECH: 'Có chênh lệch',
  DA_KY_DUYET: 'Đã ký duyệt',
  CHO_LOP_KY: 'Chờ lớp xác nhận',
  CHO_CHIHUY_KY: 'Chờ chỉ huy ký',
  CAN_DOI_CHIEU_LAI: 'Cần đối chiếu lại',
  CHO_AP_DUNG: 'Chờ áp dụng',
  DA_AP_DUNG: 'Đã áp dụng',
  THUONG_XUYEN: 'Trực thường xuyên',
  TANG_CUONG: 'Sẵn sàng chiến đấu tăng cường',
  CAO_DIEM: 'Trực cao điểm',
  DIEM_DANH_DOT_XUAT: 'Điểm danh đột xuất',
  QUET_THE_QR: 'Quét thẻ nhanh',
  RECON: 'Kiểm tra hiện trường',
  SURVEILLANCE: 'Theo dõi trực tuyến',
  INTELLIGENCE: 'Phân tích bất thường',
  NGHIEM_TRONG: 'Nghiêm trọng',
  CANH_BAO: 'Cảnh báo',
  THONG_TIN: 'Thông tin',
  DAM_BAO_TOT: 'Đảm bảo tốt',
  SAT_NGUONG: 'Sát ngưỡng định mức',
  VI_PHAM_DINH_MUC: 'Vi phạm định mức',
  DE_XUAT_DUYET: 'Đề xuất phê duyệt',
  CAN_NHAC_KY: 'Cần cân nhắc kỹ',
  KHUYEN_NGHI_TU_CHOI: 'Khuyến nghị từ chối',
  HOAT_DONG: 'Đang hoạt động',
  THANH_CONG: 'Khớp số liệu',
  XUNG_DOT: 'Xung đột dữ liệu',
  NHAY_CAM: 'Riêng tư nâng cao',
  THONG_THUONG: 'Thông thường',
  HV: 'Học viên',
  SQ: 'Sĩ quan',
  KHAN_CAP: 'Khẩn cấp',
  BINH_THUONG: 'Bình thường',
  THU_CONG: 'Lập thủ công',
  AUTO_C2: 'Điều phối tự động',
  BENH_XA: 'Bệnh xá Tiểu đoàn',
  BENH_VIEN: 'Bệnh viện Quân y',
  DE_XUAT_RA_NGOAI: 'Đề xuất ra ngoài',
  CAP_THE_OFFLINE: 'Cấp thẻ ra ngoài',
  '22h': 'Mốc 22 giờ',
  '13h30': 'Mốc 13 giờ 30',
};

export function getDisplayLabel(value?: string | null): string {
  if (!value) return '—';
  return DISPLAY_LABELS[value] ?? value;
}

export function StatusBadge({ value }: { value?: string | null }) {
  const raw = value || '—';
  const label = getDisplayLabel(value);
  let color = 'bg-slate-100 text-slate-700 ring-slate-200';

  if (
    ['Sẵn sàng', 'Đang quản lý', 'Có mặt', 'DA_VE', 'Đã về', 'Đã kết thúc', 'DA_KY_DUYET', 'DA_AP_DUNG', 'THANH_CONG', 'DAM_BAO_TOT', 'DE_XUAT_DUYET', 'HOAT_DONG', 'TRONG_HAN', 'BINH_THUONG'].includes(raw)
  ) {
    color = 'bg-emerald-50 text-emerald-700 ring-emerald-200';
  } else if (
    ['CHO_DUYET', 'CHO_TRUC_BAN', 'CHO_LOP_KY', 'CHO_CHIHUY_KY', 'CHO_NHAN', 'Đã phân công', 'DA_DUYET', 'CANH_BAO', 'SAT_NGUONG', 'CAN_NHAC_KY', 'SAP_DEN_GIO', 'TANG_CUONG'].includes(raw)
  ) {
    color = 'bg-amber-50 text-amber-800 ring-amber-200';
  } else if (
    ['DANG_VANG', 'Đang cấp', 'Đang thực hiện', 'Đang ra ngoài', 'Đang tiếp khách', 'Đang làm nhiệm vụ', 'Khám / Điều trị quân y', 'DA_NHAN', 'THONG_TIN'].includes(raw)
  ) {
    color = 'bg-sky-50 text-sky-700 ring-sky-200';
  } else if (
    ['TU_CHOI', 'Không duyệt', 'Hỏng', 'Mất', 'QUA_GIO', 'NGHIEM_TRONG', 'CO_CHENH_LECH', 'XUNG_DOT', 'VI_PHAM_DINH_MUC', 'KHUYEN_NGHI_TU_CHOI', 'Đã chuyển đi', 'KHAN_CAP', 'CAO_DIEM'].includes(raw)
  ) {
    color = 'bg-rose-50 text-rose-700 ring-rose-200';
  }

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ring-1 ring-inset ${color}`}>
      {label}
    </span>
  );
}
