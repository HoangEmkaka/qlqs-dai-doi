import React, { useEffect, useState } from 'react';
import { Printer, CheckCircle, FileCheck2 } from 'lucide-react';
import { api, localDateInput, localDateTimeInput, UserInfo } from '../api/client';
import { DataTable } from '../components/shared/DataTable';
import { FormModal, FormField, StatusBadge, inputCls } from '../components/shared/FormModal';
import { PrintModal } from '../components/shared/PrintModal';

export function BaoCaoGiaoCaThangView({
  mode,
  user,
  notify,
}: {
  mode: 'mb04' | 'mb05' | 'qt07';
  user: UserInfo;
  notify: (m: string, t?: 'ok' | 'err') => void;
}) {
  const [loading, setLoading] = useState(false);

  // MB04 state
  const [doiChieu, setDoiChieu] = useState<any[]>([]);
  const [dsMb04, setDsMb04] = useState<any[]>([]);
  const [mb04Detail, setMb04Detail] = useState<any>(null);
  const [baoLopOpen, setBaoLopOpen] = useState(false);
  const [chotMb04Open, setChotMb04Open] = useState(false);
  const [baoLopForm, setBaoLopForm] = useState({ madv: user.maDVPhamVi || 'DV01', qsTongBao: 4, qsComatBao: 3, qsVangBao: 1, chitietVangBao: '' });
  const [chotForm, setChotForm] = useState({ thoiDiem: localDateTimeInput(0), mocBc: '22h', lydoDieuChinh: '', ghichu: '' });

  // MB05 state
  const [dsGiaoCa, setDsGiaoCa] = useState<any[]>([]);
  const [gcOpen, setGcOpen] = useState(false);
  const [gcPrint, setGcPrint] = useState<any>(null);
  const [kiemTraModal, setKiemTraModal] = useState<any>(null);
  const [kiemTraForm, setKiemTraForm] = useState({ khopThucTe: true, chenhLech: '' });
  const [gcForm, setGcForm] = useState({
    tongqs: 18,
    sovang: 0,
    lydovang: '',
    vukhi: 'Không mang vũ khí ra ngoài',
    hoatdong: '',
    phandoi: 'Phân đội canh phòng bảo đảm tốt',
    viecdotxuat: '',
    nhanxet: 'Nội vụ vệ sinh gọn gàng, chấp hành nghiêm chế độ',
    viectieptuc: '',
    bangiaososach: '',
  });

  // QT07 (MB08 + MB07) state
  const [qt07Tab, setQt07Tab] = useState<'mb08' | 'mb07'>('mb08');
  const [bienDong, setBienDong] = useState<any[]>([]);
  const [baoCaoThang, setBaoCaoThang] = useState<any[]>([]);
  const [soldiers, setSoldiers] = useState<any[]>([]);
  const [donVi, setDonVi] = useState<any[]>([]);
  const [bdOpen, setBdOpen] = useState(false);
  const [bctOpen, setBctOpen] = useState(false);
  const [mb07Preview, setMb07Preview] = useState<any>(null);

  const [bdForm, setBdForm] = useState({
    maqn: '',
    loaibd: 'Chuyển lớp',
    soqd: '',
    ngayhieuluc: localDateInput(),
    madvmoi: 'DV02',
    chucvumoi: '',
    ghichu: '',
    hotenMoi: '',
    capbacMoi: 'Hạ sĩ',
    doituongMoi: 'HV',
  });
  const [bctForm, setBctForm] = useState({ tuNgay: '2026-10-01', denNgay: '2026-10-31', nguoiLap: '' });

  const isCommand = user.vaiTro === 'ADMIN' || user.vaiTro === 'BP3_CHIHUY';
  const isDutyOrCmd = isCommand || user.vaiTro === 'BP1_TRUCBAN';

  const load = async () => {
    setLoading(true);
    try {
      if (mode === 'mb04') {
        const [dc, list] = await Promise.all([api.get('/bao-cao-ngay/doi-chieu'), api.get('/bao-cao-ngay')]);
        setDoiChieu(dc.data?.chiTietDonVi || []);
        setDsMb04(list.data || []);
      } else if (mode === 'mb05') {
        const res = await api.get('/giao-ca');
        setDsGiaoCa(res.data || []);
      } else {
        const [bd, bct, qn, dv] = await Promise.all([
          api.get('/bien-dong'),
          api.get('/bao-cao-thang'),
          api.get('/quan-nhan'),
          api.get('/don-vi'),
        ]);
        setBienDong(bd.data || []);
        setBaoCaoThang(bct.data || []);
        setSoldiers(qn.data || []);
        setDonVi(dv.data || []);
      }
    } catch (e: any) {
      notify(e.message, 'err');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [mode]);

  // =================== RENDER MB04 ===================
  if (mode === 'mb04') {
    return (
      <div className="space-y-5">
        <DataTable
          badgeCode="01.04.01 · ĐỐI CHIẾU LỚP"
          title="Đối Chiếu Quân Số Các Lớp Báo Lên Với Sổ Nghiệp Vụ Hệ Thống"
          subtitle="Phát hiện tự động chênh lệch giữa số liệu Lớp trưởng báo cáo và các lượt chưa kết thúc trên MB01, MB02, MB03, MB06"
          loading={loading}
          onRefresh={load}
          data={doiChieu}
          extraActions={
            user.vaiTro !== 'MT1_QUANNHAN'
              ? [
                  {
                    label: 'Lớp trưởng báo quân số lớp',
                    onClick: () => setBaoLopOpen(true),
                  },
                ]
              : []
          }
          primaryAction={
            isDutyOrCmd
              ? {
                  label: 'Chốt Sổ tổng hợp MB04 (22h / 13h30)',
                  onClick: () => setChotMb04Open(true),
                }
              : undefined
          }
          columns={[
            { key: 'donVi', header: 'Đơn vị', className: 'font-bold' },
            { key: 'qsCong', header: 'QS Hệ thống', className: 'text-center font-semibold' },
            { key: 'cmCong', header: 'Có mặt HT', className: 'text-center text-emerald-700 font-bold' },
            { key: 'vangCong', header: 'Vắng HT', className: 'text-center text-amber-700 font-bold' },
            { key: 'lopBaoTong', header: 'Lớp báo (QS)', className: 'text-center' },
            { key: 'lopBaoVang', header: 'Lớp báo (Vắng)', className: 'text-center' },
            {
              key: 'coChenhLech',
              header: 'Kết quả đối chiếu',
              render: (r) => (
                <StatusBadge value={!r.daBaoCao ? 'CHO_TRUC_BAN' : r.coChenhLech ? 'CO_CHENH_LECH' : 'THANH_CONG'} />
              ),
            },
            { key: 'lyDoVangHeThong', header: 'Người vắng theo sổ đăng ký' },
          ]}
        />

        <DataTable
          badgeCode="QT04 · MB04 SNAPSHOT"
          title="Danh Sách Sổ Tổng Hợp Báo Cáo Quân Số Đã Chốt (Mốc 22h & 13h30)"
          subtitle="Mỗi bản chốt gắn mã kiểm tra toàn vẹn SHA-256; sửa số liệu sau khi chốt bắt buộc tạo Phiên bản điều chỉnh mới"
          loading={loading}
          data={dsMb04}
          columns={[
            { key: 'mabc', header: 'Mã báo cáo', className: 'font-mono text-xs font-bold' },
            { key: 'ngay_bc', header: 'Ngày BC' },
            { key: 'moc_bc', header: 'Mốc chốt', render: (r) => <StatusBadge value={r.moc_bc} /> },
            { key: 'phien_ban', header: 'Phiên bản', render: (r) => <span className="font-bold">V{r.phien_ban}</span> },
            { key: 'tong_qs', header: 'Tổng QS', className: 'text-center font-bold' },
            { key: 'tong_comat', header: 'Có mặt', className: 'text-center text-emerald-700 font-bold' },
            { key: 'tong_vang', header: 'Vắng', className: 'text-center text-amber-700 font-bold' },
            {
              key: 'soDonViDaKy',
              header: 'Lớp ký xác nhận',
              render: (r) => (
                <span className="text-xs font-semibold">
                  {r.soDonViDaKy}/{r.tongDonVi} đơn vị
                </span>
              ),
            },
            { key: 'trangthai_bc', header: 'Trạng thái', render: (r) => <StatusBadge value={r.trangthai_bc} /> },
            {
              key: 'actions',
              header: 'Thao tác',
              render: (r) => (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await api.get(`/bao-cao-ngay/${r.mabc}`);
                    setMb04Detail(res.data);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-800 rounded-lg hover:bg-emerald-100"
                >
                  <Printer className="w-3.5 h-3.5" /> Ký & In MB04
                </button>
              ),
            },
          ]}
        />

        {/* Modal Lớp trưởng báo quân số */}
        <FormModal
          open={baoLopOpen}
          onClose={() => setBaoLopOpen(false)}
          title="Lớp trưởng báo cáo quân số lớp cho Trực ban"
          size="md"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await api.post('/bao-cao-ngay/bao-quan-so-lop', baoLopForm);
              notify('Đã gửi báo cáo quân số lớp để đối chiếu.');
              setBaoLopOpen(false);
              load();
            } catch (err: any) {
              notify(err.message, 'err');
            }
          }}
        >
          <FormField label="Mã đơn vị / Lớp" required>
            <input className={inputCls} value={baoLopForm.madv} disabled={user.vaiTro === 'BP2_LOPTRUONG'} onChange={(e) => setBaoLopForm({ ...baoLopForm, madv: e.target.value })} required />
          </FormField>
          <div className="grid grid-cols-3 gap-3">
            <FormField label="Tổng quân số" required>
              <input type="number" className={inputCls} value={baoLopForm.qsTongBao} onChange={(e) => setBaoLopForm({ ...baoLopForm, qsTongBao: Number(e.target.value) })} required />
            </FormField>
            <FormField label="Có mặt" required>
              <input type="number" className={inputCls} value={baoLopForm.qsComatBao} onChange={(e) => setBaoLopForm({ ...baoLopForm, qsComatBao: Number(e.target.value) })} required />
            </FormField>
            <FormField label="Vắng" required>
              <input type="number" className={inputCls} value={baoLopForm.qsVangBao} onChange={(e) => setBaoLopForm({ ...baoLopForm, qsVangBao: Number(e.target.value) })} required />
            </FormField>
          </div>
          <FormField label="Chi tiết họ tên & lý do người vắng">
            <input className={inputCls} value={baoLopForm.chitietVangBao} onChange={(e) => setBaoLopForm({ ...baoLopForm, chitietVangBao: e.target.value })} />
          </FormField>
        </FormModal>

        {/* Modal Chốt MB04 */}
        <FormModal
          open={chotMb04Open}
          onClose={() => setChotMb04Open(false)}
          title="Chốt Sổ Tổng Hợp Báo Cáo Quân Số Hằng Ngày (MB04)"
          subtitle="Hệ thống tự động lưu Snapshot bất biến và sinh mã kiểm tra toàn vẹn SHA-256"
          size="md"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const res = await api.post('/bao-cao-ngay/chot', chotForm);
              notify(res.message || 'Đã chốt sổ tổng hợp MB04.');
              setChotMb04Open(false);
              load();
            } catch (err: any) {
              notify(err.message, 'err');
            }
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Thời điểm chốt số liệu" required>
              <input type="datetime-local" className={inputCls} value={chotForm.thoiDiem} onChange={(e) => setChotForm({ ...chotForm, thoiDiem: e.target.value })} required />
            </FormField>
            <FormField label="Mốc báo cáo" required>
              <select className={inputCls} value={chotForm.mocBc} onChange={(e) => setChotForm({ ...chotForm, mocBc: e.target.value })}>
                <option value="22h">Mốc 22 giờ (01.04.02)</option>
                <option value="13h30">Mốc 13 giờ 30 hôm sau (01.04.03)</option>
              </select>
            </FormField>
          </div>
          <FormField label="Lý do điều chỉnh (Bắt buộc nếu chốt lại phiên bản V2, V3...)">
            <input className={inputCls} value={chotForm.lydoDieuChinh} onChange={(e) => setChotForm({ ...chotForm, lydoDieuChinh: e.target.value })} placeholder="Để trống nếu chốt lần đầu..." />
          </FormField>
          <FormField label="Ghi chú báo cáo">
            <input className={inputCls} value={chotForm.ghichu} onChange={(e) => setChotForm({ ...chotForm, ghichu: e.target.value })} />
          </FormField>
        </FormModal>

        {/* Modal In & Ký xác nhận MB04 */}
        <PrintModal
          open={!!mb04Detail}
          onClose={() => setMb04Detail(null)}
          formCode="MB04"
          title="SỔ TỔNG HỢP BÁO CÁO QUÂN SỐ HẰNG NGÀY"
          subtitle={
            mb04Detail
              ? `Mã: ${mb04Detail.baoCao.mabc} · Ngày: ${mb04Detail.baoCao.ngay_bc} · Mốc: ${mb04Detail.baoCao.moc_bc} · SHA256: ${String(mb04Detail.baoCao.integrity_hash).slice(0, 16)}...`
              : ''
          }
          leftSignLabel={`TRỰC BAN (${mb04Detail?.baoCao?.hotenTrucBan || ''})`}
          rightSignLabel={`TRỰC CHỈ HUY (${mb04Detail?.baoCao?.hotenTrucChiHuy || 'Chưa ký'})`}
        >
          {mb04Detail && (
            <div className="space-y-3">
              {isCommand && mb04Detail.baoCao.trangthai_bc !== 'DA_KY_DUYET' && (
                <div className="flex justify-end print:hidden">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await api.post(`/bao-cao-ngay/${mb04Detail.baoCao.mabc}/chihuy-ky`);
                        notify('Trực chỉ huy đã ký xác nhận Sổ tổng hợp MB04 (03.04.06).');
                        const updated = await api.get(`/bao-cao-ngay/${mb04Detail.baoCao.mabc}`);
                        setMb04Detail(updated.data);
                        load();
                      } catch (err: any) {
                        notify(err.message, 'err');
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl"
                  >
                    <FileCheck2 className="w-4 h-4" /> Trực chỉ huy Ký xác nhận (03.04.06)
                  </button>
                </div>
              )}

              <table className="w-full border-collapse border border-slate-400 text-[11px]">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-400 p-1.5">Đơn vị</th>
                    <th className="border border-slate-400 p-1.5">QS SQ</th>
                    <th className="border border-slate-400 p-1.5">QS HV</th>
                    <th className="border border-slate-400 p-1.5">QS (+)</th>
                    <th className="border border-slate-400 p-1.5">CM SQ</th>
                    <th className="border border-slate-400 p-1.5">CM HV</th>
                    <th className="border border-slate-400 p-1.5">CM (+)</th>
                    <th className="border border-slate-400 p-1.5">Vắng (+)</th>
                    <th className="border border-slate-400 p-1.5">Lý do vắng</th>
                    <th className="border border-slate-400 p-1.5">Lớp trưởng xác nhận (02.04.05)</th>
                  </tr>
                </thead>
                <tbody>
                  {(mb04Detail.chiTietDonVi || []).map((c: any) => (
                    <tr key={c.madv}>
                      <td className="border border-slate-400 p-1.5 font-semibold">{c.tendv}</td>
                      <td className="border border-slate-400 p-1.5 text-center">{c.qs_sq}</td>
                      <td className="border border-slate-400 p-1.5 text-center">{c.qs_hv}</td>
                      <td className="border border-slate-400 p-1.5 text-center font-bold">{c.qs_sq + c.qs_hv}</td>
                      <td className="border border-slate-400 p-1.5 text-center">{c.cm_sq}</td>
                      <td className="border border-slate-400 p-1.5 text-center">{c.cm_hv}</td>
                      <td className="border border-slate-400 p-1.5 text-center font-bold">{c.cm_sq + c.cm_hv}</td>
                      <td className="border border-slate-400 p-1.5 text-center font-bold">{c.vang_sq + c.vang_hv}</td>
                      <td className="border border-slate-400 p-1.5">{c.lydo_vang || ''}</td>
                      <td className="border border-slate-400 p-1.5 text-center">
                        {c.loptruong_xacnhan ? (
                          <span className="text-emerald-700 font-bold">Đã ký: {c.hoten_loptruong}</span>
                        ) : (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await api.post(`/bao-cao-ngay/${mb04Detail.baoCao.mabc}/lop-xac-nhan`, { madv: c.madv, dongY: true });
                                notify(`Đã ký xác nhận đơn vị ${c.tendv} (02.04.05).`);
                                const updated = await api.get(`/bao-cao-ngay/${mb04Detail.baoCao.mabc}`);
                                setMb04Detail(updated.data);
                                load();
                              } catch (err: any) {
                                notify(err.message, 'err');
                              }
                            }}
                            className="px-2 py-0.5 bg-amber-100 text-amber-900 rounded font-semibold hover:bg-amber-200 print:hidden"
                          >
                            Ký xác nhận lớp
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50 font-bold">
                    <td className="border border-slate-400 p-1.5">TỔNG</td>
                    <td colSpan={2} className="border border-slate-400 p-1.5 text-center" />
                    <td className="border border-slate-400 p-1.5 text-center">{mb04Detail.baoCao.tong_qs}</td>
                    <td colSpan={2} className="border border-slate-400 p-1.5 text-center" />
                    <td className="border border-slate-400 p-1.5 text-center">{mb04Detail.baoCao.tong_comat}</td>
                    <td className="border border-slate-400 p-1.5 text-center">{mb04Detail.baoCao.tong_vang}</td>
                    <td colSpan={2} className="border border-slate-400 p-1.5" />
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </PrintModal>
      </div>
    );
  }

  // =================== RENDER MB05 (GIAO CA) ===================
  if (mode === 'mb05') {
    return (
      <div className="space-y-4">
        <DataTable
          badgeCode="QT05 · MB05"
          title="Sổ Giao Ca Trực Ban Đại Đội"
          subtitle="Tự động điền quân số, lý do vắng, nhiệm vụ đột xuất và bàn giao việc tồn giữa hai phiên trực"
          loading={loading}
          onRefresh={load}
          data={dsGiaoCa}
          primaryAction={
            isDutyOrCmd
              ? {
                  label: 'Lập Sổ giao ca mới (01.05.01)',
                  onClick: async () => {
                    try {
                      const res = await api.get('/giao-ca/tu-dong-tong-hop');
                      const d = res.data;
                      setGcForm({
                        tongqs: d.tongqs,
                        sovang: d.sovang,
                        lydovang: d.lydovang,
                        vukhi: 'Không mang vũ khí trang bị lớn ra khỏi doanh trại',
                        hoatdong: 'Duy trì nghiêm chế độ học tập, công tác trong ngày',
                        phandoi: 'Phân đội canh phòng thực hiện nhiệm vụ đúng quy định',
                        viecdotxuat: d.viecdotxuat,
                        nhanxet: 'Nội vụ gọn gàng, lễ tiết tác phong tốt',
                        viectieptuc: d.viectieptuc,
                        bangiaososach: d.bangiaososach,
                      });
                      setGcOpen(true);
                    } catch (err: any) {
                      notify(err.message, 'err');
                    }
                  },
                }
              : undefined
          }
          columns={[
            { key: 'magc', header: 'Mã GC', className: 'font-mono font-bold text-xs' },
            { key: 'ngaygiao', header: 'Thời điểm giao' },
            { key: 'hotenGiao', header: 'Trực ban giao', className: 'font-semibold' },
            { key: 'hotenNhan', header: 'Trực ban nhận' },
            { key: 'tongqs', header: 'Tổng QS', className: 'text-center font-bold' },
            { key: 'sovang', header: 'Vắng', className: 'text-center text-amber-700 font-bold' },
            { key: 'trucchihuy', header: 'Trực chỉ huy ký' },
            { key: 'trangthai_gc', header: 'Trạng thái', render: (r) => <StatusBadge value={r.trangthai_gc} /> },
            {
              key: 'actions',
              header: 'Thao tác giao nhận',
              render: (r) => (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {isDutyOrCmd && !r.matbnhan && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setKiemTraForm({ khopThucTe: true, chenhLech: '' });
                          setKiemTraModal(r);
                        }}
                        className="px-2.5 py-1 text-xs font-semibold bg-amber-50 text-amber-800 rounded-lg hover:bg-amber-100"
                      >
                        Kiểm tra (01.05.02)
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const nhanMaqn = r.matbgiao === 'QN05' ? 'QN12' : 'QN05';
                            await api.post(`/giao-ca/${r.magc}/nhan-phien`, { matbnhan: nhanMaqn });
                            notify('Đã ký nhận phiên trực (01.05.03).');
                            load();
                          } catch (err: any) {
                            notify(err.message, 'err');
                          }
                        }}
                        className="px-2.5 py-1 text-xs font-semibold bg-sky-50 text-sky-800 rounded-lg hover:bg-sky-100"
                      >
                        Nhận phiên
                      </button>
                    </>
                  )}
                  {isCommand && r.matbnhan && !r.trucchihuy && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await api.post(`/giao-ca/${r.magc}/chihuy-ky`);
                          notify('Trực chỉ huy đã ký xác nhận Sổ giao ca (03.05.04).');
                          load();
                        } catch (err: any) {
                          notify(err.message, 'err');
                        }
                      }}
                      className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-800 rounded-lg hover:bg-emerald-100"
                    >
                      Chỉ huy ký
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await api.get(`/giao-ca/${r.magc}/mb05`);
                      setGcPrint(res.data);
                    }}
                    className="px-2.5 py-1 text-xs font-semibold bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 inline-flex items-center gap-1"
                  >
                    <Printer className="w-3 h-3" /> MB05
                  </button>
                </div>
              ),
            },
          ]}
        />

        {/* Modal Lập sổ giao ca */}
        <FormModal
          open={gcOpen}
          onClose={() => setGcOpen(false)}
          title="Lập Sổ Giao Ca Trực Ban (MB05 — 01.05.01)"
          subtitle="Số liệu quân số, vắng mặt và việc tồn đã được hệ thống tự động điền từ các sổ nghiệp vụ"
          size="xl"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const res = await api.post('/giao-ca', {
                ...gcForm,
                dsViecTon: gcForm.viectieptuc ? gcForm.viectieptuc.split(';').map((s) => s.trim()) : [],
              });
              notify(res.message || 'Đã lập sổ giao ca.');
              setGcOpen(false);
              load();
            } catch (err: any) {
              notify(err.message, 'err');
            }
          }}
        >
          <div className="grid sm:grid-cols-3 gap-3">
            <FormField label="Tổng quân số" required>
              <input type="number" className={inputCls} value={gcForm.tongqs} onChange={(e) => setGcForm({ ...gcForm, tongqs: Number(e.target.value) })} required />
            </FormField>
            <FormField label="Có mặt (Tự tính)">
              <input type="number" className={`${inputCls} bg-slate-50`} value={gcForm.tongqs - gcForm.sovang} disabled />
            </FormField>
            <FormField label="Vắng mặt" required>
              <input type="number" className={inputCls} value={gcForm.sovang} onChange={(e) => setGcForm({ ...gcForm, sovang: Number(e.target.value) })} required />
            </FormField>
          </div>
          <FormField label="Lý do vắng mặt (Tự động tổng hợp)">
            <input className={inputCls} value={gcForm.lydovang} onChange={(e) => setGcForm({ ...gcForm, lydovang: e.target.value })} />
          </FormField>
          <div className="grid sm:grid-cols-2 gap-3">
            <FormField label="Vũ khí trang bị lớn mang ra ngoài">
              <input className={inputCls} value={gcForm.vukhi} onChange={(e) => setGcForm({ ...gcForm, vukhi: e.target.value })} />
            </FormField>
            <FormField label="Bàn giao sổ sách, thẻ ra ngoài">
              <input className={inputCls} value={gcForm.bangiaososach} onChange={(e) => setGcForm({ ...gcForm, bangiaososach: e.target.value })} />
            </FormField>
          </div>
          <FormField label="Hoạt động chính trong ngày">
            <input className={inputCls} value={gcForm.hoatdong} onChange={(e) => setGcForm({ ...gcForm, hoatdong: e.target.value })} />
          </FormField>
          <FormField label="Những việc đột xuất xảy ra">
            <input className={inputCls} value={gcForm.viecdotxuat} onChange={(e) => setGcForm({ ...gcForm, viecdotxuat: e.target.value })} />
          </FormField>
          <FormField label="Những việc cần tiếp tục giải quyết ở phiên sau">
            <textarea rows={2} className={inputCls} value={gcForm.viectieptuc} onChange={(e) => setGcForm({ ...gcForm, viectieptuc: e.target.value })} />
          </FormField>
        </FormModal>

        {/* Modal Kiểm tra giao ca 01.05.02 */}
        <FormModal
          open={!!kiemTraModal}
          onClose={() => setKiemTraModal(null)}
          title={`Kiểm tra thực tế nội dung giao ca (${kiemTraModal?.magc})`}
          size="md"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const res = await api.post(`/giao-ca/${kiemTraModal.magc}/kiem-tra`, kiemTraForm);
              notify(res.message || 'Đã kiểm tra nội dung giao ca.');
              setKiemTraModal(null);
              load();
            } catch (err: any) {
              notify(err.message, 'err');
            }
          }}
        >
          <FormField label="Kết quả đối chiếu thực tế (Quân số, Thẻ K01, Sổ sách)">
            <select className={inputCls} value={kiemTraForm.khopThucTe ? 'true' : 'false'} onChange={(e) => setKiemTraForm({ ...kiemTraForm, khopThucTe: e.target.value === 'true' })}>
              <option value="true">Khớp hoàn toàn với thực tế</option>
              <option value="false">Phát hiện chênh lệch (Chặn nhận phiên để xác minh)</option>
            </select>
          </FormField>
          {!kiemTraForm.khopThucTe && (
            <FormField label="Nội dung chênh lệch phát hiện" required>
              <textarea rows={2} className={inputCls} value={kiemTraForm.chenhLech} onChange={(e) => setKiemTraForm({ ...kiemTraForm, chenhLech: e.target.value })} required />
            </FormField>
          )}
        </FormModal>

        {/* Modal In MB05 */}
        <PrintModal
          open={!!gcPrint}
          onClose={() => setGcPrint(null)}
          formCode="MB05"
          title="SỔ GIAO CA TRỰC BAN"
          subtitle={gcPrint ? `Ngày: ${gcPrint.soGiaoCa.Ngay}` : ''}
          leftSignLabel={`TRỰC BAN GIAO (${gcPrint?.soGiaoCa?.TrucBanGiaoPhien || ''})`}
          rightSignLabel={`TRỰC BAN NHẬN (${gcPrint?.soGiaoCa?.TrucBanNhanPhien || 'Chưa nhận'}) · TRỰC CHỈ HUY (${gcPrint?.soGiaoCa?.TrucChiHuy || 'Chưa ký'})`}
        >
          {gcPrint && (
            <div className="space-y-2 text-xs leading-relaxed">
              <p><strong>I.1a) Quân số:</strong> Tổng {gcPrint.soGiaoCa.TongQuanSo} · Có mặt: {gcPrint.soGiaoCa.CoMat} · Vắng: {gcPrint.soGiaoCa.VangMat} ({gcPrint.soGiaoCa.LyDoVangMat})</p>
              <p><strong>I.1b) Vũ khí trang bị lớn mang ra:</strong> {gcPrint.soGiaoCa.VuKhiTrangBiMangRa}</p>
              <p><strong>I.2) Hoạt động chính trong ngày:</strong> {gcPrint.soGiaoCa.HoatDongChinh}</p>
              <p><strong>II. Tình hình phân đội canh phòng, công tác:</strong> {gcPrint.soGiaoCa.TinhHinhPhanDoi}</p>
              <p><strong>III. Những việc đột xuất xảy ra:</strong> {gcPrint.soGiaoCa.ViecDotXuat}</p>
              <p><strong>IV. Nhận xét nội vụ:</strong> {gcPrint.soGiaoCa.NhanXetNoiVu}</p>
              <p><strong>V. Những việc cần tiếp tục giải quyết:</strong> {gcPrint.soGiaoCa.ViecCanTiepTuc}</p>
              <p><strong>* Bàn giao sổ sách, trang bị:</strong> {gcPrint.soGiaoCa.BanGiaoSoSachTrangBi}</p>
            </div>
          )}
        </PrintModal>
      </div>
    );
  }

  // =================== RENDER QT07 (MB08 + MB07) ===================
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setQt07Tab('mb08')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold ${qt07Tab === 'mb08' ? 'bg-emerald-700 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
        >
          03.07.01–02 · Quyết định biến động quân nhân (MB08)
        </button>
        <button
          type="button"
          onClick={() => setQt07Tab('mb07')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold ${qt07Tab === 'mb07' ? 'bg-emerald-700 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
        >
          01.07.03–04 · Báo cáo quân số & biến động tháng (MB07)
        </button>
      </div>

      {qt07Tab === 'mb08' ? (
        <DataTable
          badgeCode="QT07 · MB08"
          title="Sổ Theo Dõi Quyết Định Biến Động Quân Nhân"
          subtitle="Tự động kiểm tra ràng buộc loại biến động và chặn Điều chuyển đi nếu quân nhân còn giữ thẻ hoặc đang vắng chưa kết thúc"
          loading={loading}
          onRefresh={load}
          data={bienDong}
          primaryAction={
            isCommand
              ? {
                  label: 'Lưu Quyết định biến động (MB08)',
                  onClick: () => {
                    setBdForm({
                      maqn: soldiers[0]?.maqn || '',
                      loaibd: 'Chuyển lớp',
                      soqd: '',
                      ngayhieuluc: localDateInput(),
                      madvmoi: 'DV02',
                      chucvumoi: '',
                      ghichu: '',
                      hotenMoi: '',
                      capbacMoi: 'Hạ sĩ',
                      doituongMoi: 'HV',
                    });
                    setBdOpen(true);
                  },
                }
              : undefined
          }
          columns={[
            { key: 'mabd', header: 'Mã BĐ', className: 'font-mono font-bold text-xs' },
            { key: 'soqd', header: 'Số quyết định', className: 'font-semibold' },
            { key: 'ngayhieuluc', header: 'Ngày hiệu lực' },
            { key: 'hoten', header: 'Họ và tên', className: 'font-semibold' },
            { key: 'loaibd', header: 'Loại biến động', render: (r) => <StatusBadge value={r.loaibd} /> },
            { key: 'tenDonViCu', header: 'Đơn vị cũ' },
            { key: 'tenDonViMoi', header: 'Đơn vị mới' },
            { key: 'chucvumoi', header: 'Chức vụ mới' },
            { key: 'trangthai_apdung', header: 'Trạng thái', render: (r) => <StatusBadge value={r.trangthai_apdung} /> },
            {
              key: 'act',
              header: 'Thao tác',
              render: (r) =>
                isCommand && r.trangthai_apdung === 'CHO_AP_DUNG' ? (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await api.post(`/bien-dong/${r.mabd}/ap-dung`);
                        notify('Đã áp dụng biến động vào hồ sơ quân nhân (03.07.02).');
                        load();
                      } catch (err: any) {
                        notify(err.message, 'err');
                      }
                    }}
                    className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-800 rounded-lg"
                  >
                    Áp dụng
                  </button>
                ) : null,
            },
          ]}
        />
      ) : (
        <DataTable
          badgeCode="QT07 · MB07"
          title="Danh Sách Báo Cáo Quân Số Và Biến Động Tháng"
          subtitle="Tổng hợp 3 phần chuẩn MB07: (I) Quân số đầu/cuối kỳ, (II) Thống kê 6 chỉ tiêu vắng mặt, (III) Danh sách biến động"
          loading={loading}
          onRefresh={load}
          data={baoCaoThang}
          extraActions={[
            {
              label: 'Xem thử số liệu tháng 10/2026 (Đối chiếu BT3)',
              icon: <Printer className="w-4 h-4" />,
              onClick: async () => {
                const res = await api.get('/bao-cao-thang/xem-truoc?tuNgay=2026-10-01&denNgay=2026-10-31');
                setMb07Preview(res.data);
              },
            },
          ]}
          primaryAction={
            isDutyOrCmd
              ? {
                  label: 'Lập Báo cáo tháng mới (01.07.03)',
                  onClick: () => setBctOpen(true),
                }
              : undefined
          }
          columns={[
            { key: 'mabc_thang', header: 'Mã BC', className: 'font-mono font-bold text-xs' },
            { key: 'sohieu_bc', header: 'Số hiệu báo cáo', className: 'font-semibold' },
            { key: 'tu_ngay', header: 'Từ ngày' },
            { key: 'den_ngay', header: 'Đến ngày' },
            { key: 'nguoi_lap', header: 'Người lập' },
            { key: 'chihuy_duyet', header: 'Chỉ huy duyệt' },
            { key: 'trangthai', header: 'Trạng thái', render: (r) => <StatusBadge value={r.trangthai} /> },
            {
              key: 'actions',
              header: 'Thao tác',
              render: (r) => (
                <div className="flex gap-1.5">
                  {isCommand && r.trangthai === 'CHO_DUYET' && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await api.post(`/bao-cao-thang/${r.mabc_thang}/duyet`, { dongY: true });
                          notify('Đã ký duyệt Báo cáo tháng MB07 gửi Tiểu đoàn 1 (03.07.04).');
                          load();
                        } catch (err: any) {
                          notify(err.message, 'err');
                        }
                      }}
                      className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-800 rounded-lg inline-flex items-center gap-1"
                    >
                      <CheckCircle className="w-3.5 h-3.5" /> Ký duyệt
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const res = await api.get(`/bao-cao-thang/${r.mabc_thang}`);
                        setMb07Preview({
                          thongTin: { SoHieuBaoCao: res.data.info.sohieu_bc, TuNgay: res.data.info.tu_ngay, DenNgay: res.data.info.den_ngay, NguoiLap: res.data.info.nguoi_lap },
                          ...res.data,
                        });
                      } catch (err: any) {
                        notify(err.message, 'err');
                      }
                    }}
                    className="px-2.5 py-1 text-xs font-semibold bg-slate-100 text-slate-700 rounded-lg inline-flex items-center gap-1"
                  >
                    <Printer className="w-3.5 h-3.5" /> Xem / In MB07
                  </button>
                </div>
              ),
            },
          ]}
        />
      )}

      {/* Modal Lưu MB08 */}
      <FormModal
        open={bdOpen}
        onClose={() => setBdOpen(false)}
        title="Lưu Trích Quyết Định Biến Động Quân Nhân (MB08)"
        size="lg"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            const res = await api.post('/bien-dong', bdForm);
            notify(res.message || 'Thao tác thành công.');
            setBdOpen(false);
            load();
          } catch (err: any) {
            notify(err.message, 'err');
          }
        }}
      >
        <div className="grid sm:grid-cols-2 gap-4">
          <FormField label="Loại biến động" required>
            <select className={inputCls} value={bdForm.loaibd} onChange={(e) => setBdForm({ ...bdForm, loaibd: e.target.value })}>
              <option value="Chuyển lớp">Chuyển lớp</option>
              <option value="Thay đổi chức vụ">Thay đổi chức vụ</option>
              <option value="Điều chuyển đến">Điều chuyển đến</option>
              <option value="Điều chuyển đi">Điều chuyển đi</option>
            </select>
          </FormField>
          <FormField label="Số quyết định (Căn cứ cấp trên)" required>
            <input className={inputCls} value={bdForm.soqd} onChange={(e) => setBdForm({ ...bdForm, soqd: e.target.value })} placeholder="VD: QĐ 45/QĐ-d1" required />
          </FormField>
          <FormField label="Ngày hiệu lực" required>
            <input type="date" className={inputCls} value={bdForm.ngayhieuluc} onChange={(e) => setBdForm({ ...bdForm, ngayhieuluc: e.target.value })} required />
          </FormField>
          <FormField label="Quân nhân hiện có (Để trống nếu Điều chuyển đến người mới)">
            <select className={inputCls} value={bdForm.maqn} onChange={(e) => setBdForm({ ...bdForm, maqn: e.target.value })}>
              <option value="">-- Lập hồ sơ quân nhân mới --</option>
              {soldiers.map((s) => (
                <option key={s.maqn} value={s.maqn}>
                  {s.maqn} — {s.hoten} ({s.tendv})
                </option>
              ))}
            </select>
          </FormField>

          {bdForm.loaibd === 'Điều chuyển đến' && !bdForm.maqn && (
            <>
              <FormField label="Họ tên quân nhân mới" required>
                <input className={inputCls} value={bdForm.hotenMoi} onChange={(e) => setBdForm({ ...bdForm, hotenMoi: e.target.value })} required />
              </FormField>
              <FormField label="Cấp bậc / Đối tượng">
                <div className="grid grid-cols-2 gap-2">
                  <input className={inputCls} value={bdForm.capbacMoi} onChange={(e) => setBdForm({ ...bdForm, capbacMoi: e.target.value })} />
                  <select className={inputCls} value={bdForm.doituongMoi} onChange={(e) => setBdForm({ ...bdForm, doituongMoi: e.target.value })}>
                    <option value="HV">HV</option>
                    <option value="SQ">SQ</option>
                  </select>
                </div>
              </FormField>
            </>
          )}

          {(bdForm.loaibd === 'Chuyển lớp' || bdForm.loaibd === 'Điều chuyển đến') && (
            <FormField label="Đơn vị mới" required>
              <select className={inputCls} value={bdForm.madvmoi} onChange={(e) => setBdForm({ ...bdForm, madvmoi: e.target.value })}>
                {donVi.map((d) => (
                  <option key={d.madv} value={d.madv}>
                    {d.tendv}
                  </option>
                ))}
              </select>
            </FormField>
          )}

          {(bdForm.loaibd === 'Thay đổi chức vụ' || bdForm.loaibd === 'Điều chuyển đến') && (
            <FormField label="Chức vụ mới">
              <input className={inputCls} value={bdForm.chucvumoi} onChange={(e) => setBdForm({ ...bdForm, chucvumoi: e.target.value })} placeholder="VD: Lớp phó / Học viên" />
            </FormField>
          )}
        </div>
      </FormModal>

      {/* Modal Lập MB07 */}
      <FormModal
        open={bctOpen}
        onClose={() => setBctOpen(false)}
        title="Lập Báo Cáo Quân Số Và Biến Động Tháng (MB07)"
        size="md"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            const res = await api.post('/bao-cao-thang', bctForm);
            notify(res.message || 'Thao tác thành công.');
            setBctOpen(false);
            load();
          } catch (err: any) {
            notify(err.message, 'err');
          }
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Từ ngày" required>
            <input type="date" className={inputCls} value={bctForm.tuNgay} onChange={(e) => setBctForm({ ...bctForm, tuNgay: e.target.value })} required />
          </FormField>
          <FormField label="Đến ngày" required>
            <input type="date" className={inputCls} value={bctForm.denNgay} onChange={(e) => setBctForm({ ...bctForm, denNgay: e.target.value })} required />
          </FormField>
        </div>
      </FormModal>

      {/* Modal Xem/In MB07 */}
      <PrintModal
        open={!!mb07Preview}
        onClose={() => setMb07Preview(null)}
        formCode="MB07"
        title="BÁO CÁO QUÂN SỐ VÀ BIẾN ĐỘNG THÁNG"
        subtitle={mb07Preview?.thongTin ? `Số hiệu: ${mb07Preview.thongTin.SoHieuBaoCao} · Kỳ báo cáo: ${mb07Preview.thongTin.TuNgay} đến ${mb07Preview.thongTin.DenNgay}` : ''}
        leftSignLabel={`NGƯỜI LẬP (${mb07Preview?.thongTin?.NguoiLap || ''})`}
        rightSignLabel="CHỈ HUY ĐẠI ĐỘI DUYỆT"
      >
        {mb07Preview && (
          <div className="space-y-4">
            <div>
              <p className="font-bold mb-1">I. Quân số và biến động trong kỳ</p>
              <table className="w-full border-collapse border border-slate-400 text-[11px]">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-400 p-1">Đơn vị</th>
                    <th className="border border-slate-400 p-1">Đầu kỳ</th>
                    <th className="border border-slate-400 p-1">Điều đến</th>
                    <th className="border border-slate-400 p-1">Chuyển lớp đến</th>
                    <th className="border border-slate-400 p-1">Điều đi</th>
                    <th className="border border-slate-400 p-1">Chuyển lớp đi</th>
                    <th className="border border-slate-400 p-1">Cuối kỳ</th>
                  </tr>
                </thead>
                <tbody>
                  {(mb07Preview.phan1QuanSoBienDong || []).map((r: any, i: number) => (
                    <tr key={i} className={!r.STT ? 'font-bold bg-slate-50' : ''}>
                      <td className="border border-slate-400 p-1">{r.DonVi}</td>
                      <td className="border border-slate-400 p-1 text-center">{r.QuanSoDauKy}</td>
                      <td className="border border-slate-400 p-1 text-center">{r.DieuDen}</td>
                      <td className="border border-slate-400 p-1 text-center">{r.ChuyenLopDen}</td>
                      <td className="border border-slate-400 p-1 text-center">{r.DieuDi}</td>
                      <td className="border border-slate-400 p-1 text-center">{r.ChuyenLopDi}</td>
                      <td className="border border-slate-400 p-1 text-center">{r.QuanSoCuoiKy}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div>
              <p className="font-bold mb-1">II. Tình hình vắng mặt theo sổ đăng ký trong kỳ</p>
              <table className="w-full border-collapse border border-slate-400 text-[11px]">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-400 p-1">Đơn vị</th>
                    <th className="border border-slate-400 p-1">Ra ngoài</th>
                    <th className="border border-slate-400 p-1">Về muộn</th>
                    <th className="border border-slate-400 p-1">Khám bệnh</th>
                    <th className="border border-slate-400 p-1">Vào viện</th>
                    <th className="border border-slate-400 p-1">Tiếp khách</th>
                    <th className="border border-slate-400 p-1">Nhiệm vụ đột xuất</th>
                  </tr>
                </thead>
                <tbody>
                  {(mb07Preview.phan2TinhHinhVangMat || []).map((r: any, i: number) => (
                    <tr key={i} className={!r.STT ? 'font-bold bg-slate-50' : ''}>
                      <td className="border border-slate-400 p-1">{r.DonVi}</td>
                      <td className="border border-slate-400 p-1 text-center">{r.LuotRaNgoai}</td>
                      <td className="border border-slate-400 p-1 text-center">{r.LuotVeMuon}</td>
                      <td className="border border-slate-400 p-1 text-center">{r.LuotKhamChuaBenh}</td>
                      <td className="border border-slate-400 p-1 text-center">{r.LuotVaoBXaBVien}</td>
                      <td className="border border-slate-400 p-1 text-center">{r.LuotTiepKhach}</td>
                      <td className="border border-slate-400 p-1 text-center">{r.LuotNhiemVuDotXuat}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div>
              <p className="font-bold mb-1">III. Danh sách biến động trong kỳ</p>
              <table className="w-full border-collapse border border-slate-400 text-[11px]">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-400 p-1">Họ và tên</th>
                    <th className="border border-slate-400 p-1">Cấp bậc</th>
                    <th className="border border-slate-400 p-1">Loại biến động</th>
                    <th className="border border-slate-400 p-1">Nội dung</th>
                    <th className="border border-slate-400 p-1">Số QĐ</th>
                    <th className="border border-slate-400 p-1">Ngày hiệu lực</th>
                  </tr>
                </thead>
                <tbody>
                  {(mb07Preview.phan3DanhSachBienDong || []).map((r: any, i: number) => (
                    <tr key={i}>
                      <td className="border border-slate-400 p-1">{r.HoTen}</td>
                      <td className="border border-slate-400 p-1">{r.CapBac}</td>
                      <td className="border border-slate-400 p-1">{r.LoaiBienDong}</td>
                      <td className="border border-slate-400 p-1">{r.NoiDung}</td>
                      <td className="border border-slate-400 p-1">{r.SoQuyetDinh}</td>
                      <td className="border border-slate-400 p-1">{r.NgayHieuLuc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </PrintModal>
    </div>
  );
}
