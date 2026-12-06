import React, { useEffect, useState } from 'react';
import { Printer, Sparkles, Play, CheckCircle2, UserPlus } from 'lucide-react';
import { api, localDateTimeInput, UserInfo } from '../api/client';
import { getPermissions } from '../auth/permissions';
import { DataTable, PagedMeta, buildPagedUrl, normalizeMeta } from '../components/shared/DataTable';
import { FormModal, FormField, StatusBadge, inputCls } from '../components/shared/FormModal';
import { PrintModal } from '../components/shared/PrintModal';

export function NhiemVuView({ user, notify }: { user: UserInfo; notify: (m: string, t?: 'ok' | 'err') => void }) {
  const [list, setList] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [meta, setMeta] = useState<PagedMeta>({ page: 1, pageSize: 10, total: 0, totalPages: 1 });
  const [soldiers, setSoldiers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [detailModal, setDetailModal] = useState<any>(null);
  const [printData, setPrintData] = useState<any>(null);

  const nowStr = localDateTimeInput(0);
  const endStr = localDateTimeInput(3);
  const [form, setForm] = useState({
    tennv: '',
    noidung: '',
    phamvi: 'Ngoài doanh trại',
    diadiem: '',
    batdaudk: nowStr,
    ketthucdk: endStr,
    soLuongYeucau: 3,
    mucKhanCap: 'BINH_THUONG',
    dsMaqn: [] as string[],
  });

  const [addMemberMaqn, setAddMemberMaqn] = useState('');
  const [dssNote, setDssNote] = useState('');

  const perm = getPermissions(user);
  const canProcessDetailRows = perm.canOperateTaskFieldActions || perm.canModifyRunningTaskForce;

  const load = async (p = page, q = search) => {
    setLoading(true);
    try {
      const nvPromise = api.get(buildPagedUrl('/nhiem-vu', p, q));
      if (perm.canCreateTask || perm.canNominateClassSoldiers) {
        const [nvRes, qnRes] = await Promise.all([
          nvPromise,
          api.get('/quan-nhan?chiDangCoMat=true&pageSize=200'),
        ]);
        setList(nvRes.data || []);
        setMeta(normalizeMeta(nvRes.meta, p, (nvRes.data || []).length));
        setSoldiers(qnRes.data || []);
      } else {
        const nvRes = await nvPromise;
        setList(nvRes.data || []);
        setMeta(normalizeMeta(nvRes.meta, p, (nvRes.data || []).length));
        setSoldiers([]);
      }
    } catch (e: any) {
      notify(e.message, 'err');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(page, search);
  }, [page, search, user.username]);

  const openDetail = async (sophieu: string) => {
    try {
      const res = await api.get(`/nhiem-vu/${sophieu}`);
      setDetailModal(res.data);
    } catch (e: any) {
      notify(e.message, 'err');
    }
  };

  const openPrint = async (sophieu: string) => {
    try {
      const res = await api.get(`/nhiem-vu/${sophieu}/mb06`);
      setPrintData(res.data);
    } catch (e: any) {
      notify(e.message, 'err');
    }
  };

  const runDssSuggest = async () => {
    try {
      const res = await api.post('/ke-hoach-dss/goi-y-huy-dong', {
        soNguoiCanHuyDong: form.soLuongYeucau,
        phamVi: form.phamvi,
      });
      const ids = (res.data.danhSachDeXuat || []).map((x: any) => x.maqn);
      setForm({ ...form, dsMaqn: ids });
      setDssNote(res.data.quyTacThuatToan);
      notify(`Đã chọn tự động ${ids.length} quân nhân công bằng giữa các lớp.`);
    } catch (e: any) {
      notify(e.message, 'err');
    }
  };

  const submitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/nhiem-vu', form);
      notify(res.message || 'Đã lập phiếu huy động lực lượng.');
      setCreateOpen(false);
      load();
    } catch (e: any) {
      notify(e.message, 'err');
    }
  };

  return (
    <div className="space-y-4">
      <DataTable
        title={perm.isQuanNhan ? 'Nhiệm Vụ Cá Nhân Được Phân Công' : perm.isLopTruong ? `Nhiệm Vụ Đột Xuất — Đề Cử Quân Nhân ${user.tenDV || 'Lớp'}` : 'Danh Sách Nhiệm Vụ Đột Xuất'}
        loading={loading}
        onRefresh={() => load()}
        data={list}
        onSearchChange={(q) => {
          setSearch(q);
          setPage(1);
        }}
        serverPagination={{
          ...meta,
          onPageChange: (p) => setPage(p),
        }}
        primaryAction={
          perm.canCreateTask
            ? {
                label: perm.isChiHuy ? 'Giao nhiệm vụ đột xuất' : 'Lập phiếu huy động',
                onClick: () => {
                  setDssNote('');
                  setForm({
                    tennv: '',
                    noidung: '',
                    phamvi: 'Ngoài doanh trại',
                    diadiem: '',
                    batdaudk: nowStr,
                    ketthucdk: endStr,
                    soLuongYeucau: 3,
                    mucKhanCap: 'BINH_THUONG',
                    dsMaqn: [],
                  });
                  setCreateOpen(true);
                },
              }
            : undefined
        }
        columns={[
          { key: 'stt', header: 'STT', className: 'w-14 text-center font-semibold', render: (_r, i) => i + 1 },
          { key: 'ngaylap', header: 'Ngày lập' },
          { key: 'tennv', header: 'Tên nhiệm vụ', className: 'font-semibold' },
          { key: 'phamvi', header: 'Phạm vi', render: (r) => <StatusBadge value={r.phamvi} /> },
          { key: 'diadiem', header: 'Địa điểm' },
          { key: 'batdaudk', header: 'Bắt đầu DK' },
          { key: 'chihuygiao', header: 'Chỉ huy giao' },
          { key: 'tongSoNguoi', header: 'Quân số', className: 'text-center font-bold' },
          { key: 'trangthai', header: 'Trạng thái', render: (r) => <StatusBadge value={r.trangthai} /> },
          {
            key: 'actions',
            header: 'Thao tác',
            render: (r) => (
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => openDetail(r.sophieu)}
                  className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-800 rounded-lg hover:bg-emerald-100"
                >
                  {perm.isQuanNhan ? 'Xem chi tiết' : perm.isLopTruong ? 'Đề cử quân nhân lớp' : 'Điều hành lực lượng'}
                </button>
                {perm.canPrintTask && (
                  <button
                    type="button"
                    onClick={() => openPrint(r.sophieu)}
                    className="px-2.5 py-1 text-xs font-semibold bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 inline-flex items-center gap-1"
                  >
                    <Printer className="w-3 h-3" /> In phiếu
                  </button>
                )}
              </div>
            ),
          },
        ]}
      />

      {/* Modal Lập phiếu huy động */}
      <FormModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Giao nhiệm vụ & Huy động lực lượng"
        size="xl"
        onSubmit={submitCreate}
      >
        <div className="grid sm:grid-cols-2 gap-4">
          <FormField label="Tên nhiệm vụ đột xuất" required>
            <input className={inputCls} value={form.tennv} onChange={(e) => setForm({ ...form, tennv: e.target.value })} required />
          </FormField>
          <FormField label="Phạm vi thực hiện" required>
            <select className={inputCls} value={form.phamvi} onChange={(e) => setForm({ ...form, phamvi: e.target.value })}>
              <option value="Ngoài doanh trại">Ngoài doanh trại (Tính vắng mặt)</option>
              <option value="Trong doanh trại">Trong doanh trại (Vẫn tính có mặt)</option>
            </select>
          </FormField>
          <FormField label="Địa điểm thực hiện" required={form.phamvi === 'Ngoài doanh trại'}>
            <input className={inputCls} value={form.diadiem} onChange={(e) => setForm({ ...form, diadiem: e.target.value })} required={form.phamvi === 'Ngoài doanh trại'} placeholder="Bắt buộc với nhiệm vụ ngoài doanh trại" />
          </FormField>
          <FormField label="Số lượng quân nhân cần huy động" required>
            <div className="flex gap-2">
              <input type="number" min={1} max={15} className={inputCls} value={form.soLuongYeucau} onChange={(e) => setForm({ ...form, soLuongYeucau: Number(e.target.value) })} />
              <button
                type="button"
                onClick={runDssSuggest}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-emerald-100 text-emerald-900 hover:bg-emerald-200 rounded-xl"
              >
                <Sparkles className="w-3.5 h-3.5" /> Gợi ý quân số
              </button>
            </div>
          </FormField>
          <FormField label="Bắt đầu dự kiến" required>
            <input type="datetime-local" className={inputCls} value={form.batdaudk} onChange={(e) => setForm({ ...form, batdaudk: e.target.value })} required />
          </FormField>
          <FormField label="Kết thúc dự kiến">
            <input type="datetime-local" className={inputCls} value={form.ketthucdk} onChange={(e) => setForm({ ...form, ketthucdk: e.target.value })} />
          </FormField>
          <div className="sm:col-span-2">
            <FormField label="Nội dung chi tiết nhiệm vụ">
              <textarea rows={2} className={inputCls} value={form.noidung} onChange={(e) => setForm({ ...form, noidung: e.target.value })} />
            </FormField>
          </div>
        </div>

        {dssNote && <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 p-2.5 rounded-xl">{dssNote}</p>}

        <FormField label={`Chọn quân nhân đang có mặt tham gia (Đã chọn: ${form.dsMaqn.length})`}>
          <div className="grid sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto p-2.5 border border-slate-200 rounded-xl bg-slate-50/50">
            {soldiers.map((s) => {
              const checked = form.dsMaqn.includes(s.maqn);
              return (
                <label key={s.maqn} className="flex items-center gap-2 text-xs p-1.5 rounded-lg hover:bg-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      const next = e.target.checked ? [...form.dsMaqn, s.maqn] : form.dsMaqn.filter((x) => x !== s.maqn);
                      setForm({ ...form, dsMaqn: next });
                    }}
                  />
                  <span className="font-semibold">{s.hoten}</span>
                  <span className="text-slate-500">({s.tendv})</span>
                </label>
              );
            })}
          </div>
        </FormField>
      </FormModal>

      {/* Modal Điều hành chi tiết lực lượng nhiệm vụ */}
      <FormModal
        open={!!detailModal}
        onClose={() => setDetailModal(null)}
        title={`Điều hành nhiệm vụ — ${detailModal?.phieu?.tennv || ''}`}
        subtitle={`Phạm vi: ${detailModal?.phieu?.phamvi} · Trạng thái: ${detailModal?.phieu?.trangthai}`}
        size="xl"
        hideFooter
      >
        {detailModal && (
          <div className="space-y-4">
            {/* Các nút hành động cấp phiếu */}
            {((detailModal.phieu.trangthai === 'Đã phân công' && perm.canNominateClassSoldiers) ||
              (detailModal.phieu.trangthai === 'Đang thực hiện' && perm.canModifyRunningTaskForce) ||
              perm.canOperateTaskFieldActions) &&
              detailModal.phieu.trangthai !== 'Đã kết thúc' && (
                <div className="flex items-center justify-between gap-2 flex-wrap p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="flex items-center gap-2 flex-wrap">
                    {((detailModal.phieu.trangthai === 'Đã phân công' && perm.canNominateClassSoldiers) ||
                      (detailModal.phieu.trangthai === 'Đang thực hiện' && perm.canModifyRunningTaskForce)) && (
                      <div className="flex items-center gap-1.5">
                        <select className={`${inputCls} !py-1.5 !text-xs`} value={addMemberMaqn} onChange={(e) => setAddMemberMaqn(e.target.value)}>
                          <option value="">-- Chọn QN có mặt bổ sung --</option>
                          {soldiers.map((s) => (
                            <option key={s.maqn} value={s.maqn}>
                              {s.hoten} ({s.tendv})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!addMemberMaqn) return;
                            try {
                              if (detailModal.phieu.trangthai === 'Đã phân công') {
                                await api.post(`/nhiem-vu/${detailModal.phieu.sophieu}/chon-quan-nhan`, { dsMaqn: [addMemberMaqn] });
                              } else {
                                await api.post(`/nhiem-vu/${detailModal.phieu.sophieu}/thay-doi-luc-luong`, { loaiThayDoi: 'BO_SUNG', maqn: addMemberMaqn });
                              }
                              notify('Đã bổ sung quân nhân tham gia nhiệm vụ.');
                              openDetail(detailModal.phieu.sophieu);
                              load();
                            } catch (e: any) {
                              notify(e.message, 'err');
                            }
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-xl hover:bg-slate-100"
                        >
                          <UserPlus className="w-3.5 h-3.5" /> {perm.isLopTruong ? 'Đề cử' : 'Bổ sung'}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {perm.canOperateTaskFieldActions && detailModal.phieu.trangthai === 'Đã phân công' && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await api.post(`/nhiem-vu/${detailModal.phieu.sophieu}/xuat-phat`, {});
                            notify('Đã kiểm đếm lực lượng và xuất phát.');
                            openDetail(detailModal.phieu.sophieu);
                            load();
                          } catch (e: any) {
                            notify(e.message, 'err');
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-xl"
                      >
                        <Play className="w-3.5 h-3.5" /> Kiểm đếm Xuất phát
                      </button>
                    )}

                    {perm.canOperateTaskFieldActions && detailModal.phieu.trangthai === 'Đang thực hiện' && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await api.post(`/nhiem-vu/${detailModal.phieu.sophieu}/ket-thuc`, {});
                            notify('Đã xác nhận kết thúc nhiệm vụ đột xuất.');
                            openDetail(detailModal.phieu.sophieu);
                            load();
                          } catch (e: any) {
                            notify(e.message, 'err');
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Kết thúc nhiệm vụ
                      </button>
                    )}
                  </div>
                </div>
              )}

            {/* Bảng danh sách quân nhân trong phiếu */}
            <table className="w-full text-xs border-collapse border border-slate-200">
              <thead className="bg-slate-100 text-slate-700 font-bold">
                <tr>
                  <th className="p-2.5 text-center">STT</th>
                  <th className="p-2.5 text-left">Họ tên</th>
                  <th className="p-2.5 text-left">Lớp</th>
                  <th className="p-2.5 text-left">Giờ đi</th>
                  <th className="p-2.5 text-left">Giờ về</th>
                  <th className="p-2.5 text-left">Tình trạng</th>
                  <th className="p-2.5 text-left">Ghi chú</th>
                  {canProcessDetailRows && <th className="p-2.5 text-left">Xử lý</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(detailModal.chiTiet || []).map((c: any, idx: number) => (
                  <tr key={c.maqn}>
                    <td className="p-2.5 text-center font-semibold">{idx + 1}</td>
                    <td className="p-2.5 font-semibold">{c.hoten}</td>
                    <td className="p-2.5">{c.lop}</td>
                    <td className="p-2.5">{c.giodi || '—'}</td>
                    <td className="p-2.5">{c.giove || '—'}</td>
                    <td className="p-2.5">
                      <StatusBadge value={c.tinhtrang} />
                    </td>
                    <td className="p-2.5">{c.ghichu || '—'}</td>
                    {canProcessDetailRows && (
                      <td className="p-2.5">
                        <div className="flex gap-1.5">
                          {perm.canOperateTaskFieldActions && c.tinhtrang === 'Đang thực hiện' && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await api.post(`/nhiem-vu/${detailModal.phieu.sophieu}/ghi-nhan-ve`, { maqn: c.maqn });
                                  notify(`Đã ghi nhận ${c.hoten} trở về.`);
                                  openDetail(detailModal.phieu.sophieu);
                                  load();
                                } catch (e: any) {
                                  notify(e.message, 'err');
                                }
                              }}
                              className="px-2 py-1 bg-emerald-50 text-emerald-800 font-semibold rounded-lg hover:bg-emerald-100"
                            >
                              Báo đã về
                            </button>
                          )}
                          {perm.canModifyRunningTaskForce && (c.tinhtrang === 'Đã phân công' || c.tinhtrang === 'Đang thực hiện') && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await api.post(`/nhiem-vu/${detailModal.phieu.sophieu}/thay-doi-luc-luong`, {
                                    loaiThayDoi: 'RUT',
                                    maqn: c.maqn,
                                    ghichu: 'Rút theo điều động',
                                  });
                                  notify(`Đã rút ${c.hoten} khỏi nhiệm vụ.`);
                                  openDetail(detailModal.phieu.sophieu);
                                  load();
                                } catch (e: any) {
                                  notify(e.message, 'err');
                                }
                              }}
                              className="px-2 py-1 bg-rose-50 text-rose-700 font-semibold rounded-lg hover:bg-rose-100"
                            >
                              Rút QN
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </FormModal>

      {/* Modal In MB06 */}
      <PrintModal
        open={!!printData}
        onClose={() => setPrintData(null)}
        title="PHIẾU HUY ĐỘNG LỰC LƯỢNG LÀM NHIỆM VỤ ĐỘT XUẤT"
        subtitle={printData ? `Ngày lập: ${printData.thongTinPhieu.Ngay}` : ''}
      >
        {printData && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 text-xs">
              <p><strong>Tên nhiệm vụ:</strong> {printData.thongTinPhieu.TenNhiemVu}</p>
              <p><strong>Phạm vi:</strong> {printData.thongTinPhieu.PhamVi}</p>
              <p><strong>Địa điểm:</strong> {printData.thongTinPhieu.DiaDiem || '—'}</p>
              <p><strong>Chỉ huy giao:</strong> {printData.thongTinPhieu.ChiHuyGiaoNhiemVu}</p>
              <p><strong>Bắt đầu DK:</strong> {printData.thongTinPhieu.BatDauDuKien}</p>
              <p><strong>Tổng quân số tham gia:</strong> {printData.thongTinPhieu.TongSoNguoi} đồng chí</p>
            </div>
            <table className="w-full border-collapse border border-slate-400 text-[11px]">
              <thead className="bg-slate-100">
                <tr>
                  <th className="border border-slate-400 p-1.5">STT</th>
                  <th className="border border-slate-400 p-1.5">Họ và tên</th>
                  <th className="border border-slate-400 p-1.5">Cấp bậc</th>
                  <th className="border border-slate-400 p-1.5">Lớp</th>
                  <th className="border border-slate-400 p-1.5">Giờ đi</th>
                  <th className="border border-slate-400 p-1.5">Giờ về</th>
                  <th className="border border-slate-400 p-1.5">Tình trạng</th>
                  <th className="border border-slate-400 p-1.5">Ghi chú</th>
                </tr>
              </thead>
              <tbody>
                {(printData.chiTietLucLuong || []).map((r: any) => (
                  <tr key={r.STT}>
                    <td className="border border-slate-400 p-1.5 text-center">{r.STT}</td>
                    <td className="border border-slate-400 p-1.5">{r.HoTen}</td>
                    <td className="border border-slate-400 p-1.5">{r.CapBac}</td>
                    <td className="border border-slate-400 p-1.5">{r.Lop}</td>
                    <td className="border border-slate-400 p-1.5">{r.GioDi || ''}</td>
                    <td className="border border-slate-400 p-1.5">{r.GioVe || ''}</td>
                    <td className="border border-slate-400 p-1.5">{r.TinhTrang}</td>
                    <td className="border border-slate-400 p-1.5">{r.GhiChu || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PrintModal>
    </div>
  );
}
