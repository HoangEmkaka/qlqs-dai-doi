import { useEffect, useState } from 'react';
type Person = { MaQN: number; HoTen: string; CapBac: string; DoiTuong: string; TenDV: string; TrangThaiQuanLy: string };
export function App() {
  const [health, setHealth] = useState('Đang kết nối...');
  const [people, setPeople] = useState<Person[]>([]);
  const [message, setMessage] = useState('');
  useEffect(() => {
    fetch('/api/health').then(r => r.json()).then(() => setHealth('API hoạt động'))
      .catch(() => setHealth('Chưa bật backend'));
    fetch('/api/quan-nhan').then(async r => { const data = await r.json(); if (!r.ok) throw new Error(data.error); return data; })
      .then(data => setPeople(data.data)).catch(err => setMessage(err.message));
  }, []);
  return <main>
    <header><p className="eyebrow">BỘ KHUNG HỌC PHẦN · DỮ LIỆU GIẢ LẬP</p><h1>Quản lý quân số cấp Đại đội</h1><p>Trạng thái: <strong>{health}</strong></p></header>
    <section><h2>5 phân hệ dự kiến</h2><div className="tiles">{['Hồ sơ & biên chế','Sổ đăng ký MB01–MB03','Nhiệm vụ đột xuất','Báo cáo quân số MB04','Ca trực MB05'].map((v,i) => <div className="tile" key={v}><span>0{i+1}</span><h3>{v}</h3><small>{i===0?'Có API đọc demo':'Chưa lập trình'}</small></div>)}</div></section>
    <section><h2>Danh sách quân nhân (demo)</h2>{message && <p className="warning">{message}</p>}
      <table><thead><tr><th>Mã</th><th>Họ tên</th><th>Cấp bậc</th><th>Đối tượng</th><th>Đơn vị</th><th>Trạng thái</th></tr></thead>
      <tbody>{people.map(p => <tr key={p.MaQN}><td>{p.MaQN}</td><td>{p.HoTen}</td><td>{p.CapBac}</td><td>{p.DoiTuong}</td><td>{p.TenDV}</td><td>{p.TrangThaiQuanLy}</td></tr>)}</tbody></table>
      {!people.length && !message && <p>Chưa có dữ liệu mẫu trong CSDL.</p>}
    </section><footer>Starter v0.1 · Không dùng cho dữ liệu thật hoặc triển khai thực tế</footer>
  </main>;
}
