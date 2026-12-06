import React, { useMemo, useRef, useState } from 'react';
import { Plus, Search, RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react';

export interface ColumnDef<T = any> {
  key: string;
  header: string;
  className?: string;
  render?: (row: T, index: number) => React.ReactNode;
}

export interface ServerPagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export type PagedMeta = Omit<ServerPagination, 'onPageChange'>;

export function buildPagedUrl(base: string, page: number, search?: string, extraParams?: Record<string, string | undefined>): string {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('pageSize', '10');
  if (search && search.trim()) params.set('search', search.trim());
  if (extraParams) {
    for (const [k, v] of Object.entries(extraParams)) {
      if (v) params.set(k, v);
    }
  }
  return `${base}${base.includes('?') ? '&' : '?'}${params.toString()}`;
}

export function normalizeMeta(meta: any, currentPage: number, rowCount: number) {
  return {
    page: meta?.page ?? currentPage,
    pageSize: meta?.pageSize ?? 10,
    total: meta?.total ?? rowCount,
    totalPages: meta?.totalPages ?? Math.max(1, Math.ceil(rowCount / 10)),
  };
}

interface ActionBtn {
  label: string;
  onClick: () => void;
  icon?: React.ReactNode;
  variant?: 'primary' | 'secondary';
}

interface DataTableProps<T = any> {
  title: string;
  subtitle?: string;
  badgeCode?: string;
  columns: ColumnDef<T>[];
  data: T[];
  loading?: boolean;
  onRefresh?: () => void;
  primaryAction?: ActionBtn;
  extraActions?: ActionBtn[];
  filterSlot?: React.ReactNode;
  searchPlaceholder?: string;
  pageSize?: number;
  serverPagination?: ServerPagination;
  onSearchChange?: (query: string) => void;
  emptyText?: string;
}

export function DataTable<T extends Record<string, any>>({
  title,
  subtitle,
  columns,
  data,
  loading = false,
  onRefresh,
  primaryAction,
  extraActions = [],
  filterSlot,
  searchPlaceholder = 'Tìm kiếm nhanh trong bảng...',
  pageSize = 10,
  serverPagination,
  onSearchChange,
  emptyText = 'Chưa có bản ghi nào phù hợp.',
}: DataTableProps<T>) {
  const [query, setQuery] = useState('');
  const [clientPage, setClientPage] = useState(1);
  const debounceRef = useRef<number | null>(null);

  const filtered = useMemo(() => {
    if (onSearchChange) return data;
    const q = query.trim().toLowerCase();
    if (!q) return data;
    return data.filter((row) =>
      Object.values(row).some((v) => v !== null && v !== undefined && String(v).toLowerCase().includes(q))
    );
  }, [data, query, onSearchChange]);

  const effectivePageSize = serverPagination ? serverPagination.pageSize : pageSize;
  const totalCount = serverPagination ? serverPagination.total : filtered.length;
  const totalPages = serverPagination
    ? Math.max(1, serverPagination.totalPages)
    : Math.max(1, Math.ceil(filtered.length / effectivePageSize));
  const safePage = serverPagination
    ? Math.min(Math.max(1, serverPagination.page), totalPages)
    : Math.min(clientPage, totalPages);

  const paged = useMemo(() => {
    if (serverPagination) return filtered;
    return filtered.slice((safePage - 1) * effectivePageSize, safePage * effectivePageSize);
  }, [filtered, safePage, effectivePageSize, serverPagination]);

  const goToPage = (nextPage: number) => {
    const target = Math.min(Math.max(1, nextPage), totalPages);
    if (serverPagination) {
      serverPagination.onPageChange(target);
    } else {
      setClientPage(target);
    }
  };

  const handleSearchInput = (value: string) => {
    setQuery(value);
    if (onSearchChange) {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      debounceRef.current = window.setTimeout(() => {
        onSearchChange(value);
      }, 260);
    } else {
      setClientPage(1);
    }
  };

  const pageNumbers = useMemo(() => {
    const pages: number[] = [];
    const start = Math.max(1, safePage - 2);
    const end = Math.min(totalPages, safePage + 2);
    for (let p = start; p <= end; p++) pages.push(p);
    return pages;
  }, [safePage, totalPages]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      {/* Header chung */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 bg-gradient-to-r from-slate-50 to-white">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">{title}</h2>
            <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
              {totalCount} bản ghi
            </span>
          </div>
          {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              title="Làm mới dữ liệu"
              className="p-2 text-slate-600 bg-white border border-slate-300 rounded-xl hover:bg-slate-100 transition"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          )}
          {extraActions.map((act, idx) => (
            <button
              key={idx}
              type="button"
              onClick={act.onClick}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-100 transition"
            >
              {act.icon}
              {act.label}
            </button>
          ))}
          {primaryAction && (
            <button
              type="button"
              onClick={primaryAction.onClick}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl shadow-xs transition"
            >
              {primaryAction.icon ?? <Plus className="w-4 h-4" />}
              {primaryAction.label}
            </button>
          )}
        </div>
      </div>

      {/* Thanh tìm kiếm & Bộ lọc chung */}
      <div className="px-5 py-3 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => handleSearchInput(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600/25 focus:border-emerald-600"
          />
        </div>
        {filterSlot && <div className="flex items-center gap-2 flex-wrap">{filterSlot}</div>}
      </div>

      {/* Bảng dữ liệu */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left border-collapse">
          <thead>
            <tr className="bg-slate-100/80 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
              {columns.map((col) => (
                <th key={col.key} className={`px-4 py-3 whitespace-nowrap ${col.className ?? ''}`}>
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-10 text-center text-slate-500">
                  Đang tải dữ liệu từ máy chủ...
                </td>
              </tr>
            ) : paged.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-10 text-center text-slate-400">
                  {emptyText}
                </td>
              </tr>
            ) : (
              paged.map((row, idx) => (
                <tr key={idx} className="hover:bg-emerald-50/35 transition-colors">
                  {columns.map((col) => (
                    <td key={col.key} className={`px-4 py-2.5 align-middle text-slate-800 ${col.className ?? ''}`}>
                      {col.render
                        ? col.render(row, (safePage - 1) * effectivePageSize + idx)
                        : (row[col.key] ?? <span className="text-slate-300">—</span>)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Phân trang */}
      {totalCount > 0 && (
        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/40 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>
            Trang <strong>{safePage}</strong> / {totalPages} · Hiển thị {paged.length}/{totalCount} dòng ({effectivePageSize} dòng/trang)
          </span>
          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Trang trước"
                disabled={safePage <= 1}
                onClick={() => goToPage(safePage - 1)}
                className="p-1.5 rounded-lg border border-slate-300 bg-white disabled:opacity-40 hover:bg-slate-100"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              {pageNumbers.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => goToPage(p)}
                  className={`min-w-7 px-2 py-1 rounded-lg border text-xs font-semibold transition ${
                    p === safePage
                      ? 'bg-emerald-700 border-emerald-700 text-white'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {p}
                </button>
              ))}
              <button
                type="button"
                aria-label="Trang sau"
                disabled={safePage >= totalPages}
                onClick={() => goToPage(safePage + 1)}
                className="p-1.5 rounded-lg border border-slate-300 bg-white disabled:opacity-40 hover:bg-slate-100"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
