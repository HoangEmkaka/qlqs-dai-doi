import React from 'react';
import { Printer } from 'lucide-react';
import { FormModal } from './FormModal';

interface PrintModalProps {
  open: boolean;
  onClose: () => void;
  formCode: string;
  title: string;
  subtitle?: string;
  leftSignLabel?: string;
  rightSignLabel?: string;
  children: React.ReactNode;
}

export function PrintModal({
  open,
  onClose,
  formCode,
  title,
  subtitle,
  leftSignLabel = 'TRỰC BAN ĐẠI ĐỘI',
  rightSignLabel = 'CHỈ HUY ĐẠI ĐỘI',
  children,
}: PrintModalProps) {
  return (
    <FormModal open={open} onClose={onClose} title={`${formCode} — ${title}`} subtitle="Biểu mẫu chuẩn in A4" size="2xl" hideFooter>
      <div className="flex justify-end mb-3 print:hidden">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-800 hover:bg-slate-900 rounded-xl"
        >
          <Printer className="w-4 h-4" />
          In mẫu biểu ({formCode})
        </button>
      </div>

      <div id="print-area" className="p-6 border border-slate-300 rounded-xl bg-white text-slate-900 space-y-4">
        <div className="grid grid-cols-2 text-xs font-semibold">
          <div>
            <p>TIỂU ĐOÀN 1</p>
            <p className="underline">ĐẠI ĐỘI 159</p>
          </div>
          <div className="text-right">
            <p>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p>
            <p className="underline">Độc lập - Tự do - Hạnh phúc</p>
          </div>
        </div>

        <div className="text-center py-2">
          <h2 className="text-base font-bold uppercase">{title}</h2>
          {subtitle && <p className="text-xs italic text-slate-600 mt-1">{subtitle}</p>}
        </div>

        <div className="overflow-x-auto text-xs">{children}</div>

        <div className="grid grid-cols-2 pt-4 pb-10 text-xs font-bold text-center">
          <div>{leftSignLabel}</div>
          <div>{rightSignLabel}</div>
        </div>
      </div>
    </FormModal>
  );
}
