import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import { API_BASE_URL } from '../services/api';
import { 
  BarChart3, 
  AlertTriangle, 
  CheckCircle, 
  XCircle, 
  ClipboardList, 
  Package, 
  TrendingUp,
  Activity,
  ArrowDownToLine
} from 'lucide-react';

const Dashboard = () => {
  const { user } = useContext(AuthContext);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const userInfo = JSON.parse(localStorage.getItem('userInfo'));

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/dashboard`, {
        headers: { 'Authorization': `Bearer ${userInfo?.token}` }
      });
      if (res.ok) {
        setData(await res.json());
      }
    } catch (error) {
      console.error('Lỗi tải Dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <div style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
          <Activity size={48} style={{ animation: 'pulse 1.5s ease-in-out infinite', opacity: 0.5, marginBottom: '1rem' }} />
          <p>Đang tải dữ liệu...</p>
        </div>
      </div>
    );
  }

  const khsx = data?.khsxCount || {};
  const qaqc = data?.qaqcStats || {};
  const tonKhoThap = data?.tonKhoThap || [];
  const soMucCanhBao = data?.soMucCanhBao ?? tonKhoThap.filter(i => i.soLuong < i.toiThieu).length;

  const tongKHSX = (khsx.DANG_LAP || 0) + (khsx.CHO_DUYET || 0) + (khsx.DA_DUYET || 0) + (khsx.HOAN_THANH || 0);

  // Tính phần trăm cho thanh bar QA
  const tyLeDat = qaqc.tongKiemTra > 0 ? ((qaqc.tongDat / qaqc.tongKiemTra) * 100).toFixed(1) : 0;
  const tyLeLoi = qaqc.tyLeLoi || 0;

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <BarChart3 size={24} color="var(--accent-primary)" /> Tổng Quan Hệ Thống
        </h2>
        <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
          Xin chào, <strong style={{ color: 'var(--text-primary)' }}>{user?.hoTen}</strong> — Vai trò: <span style={{ color: 'var(--accent-primary)' }}>{user?.vaiTro}</span>
        </p>
      </div>

      {/* Stat Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
        {/* Card: Tổng KHSX */}
        <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: '12px', borderLeft: '4px solid #3b82f6' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Kế hoạch SX</p>
              <p style={{ fontSize: '2rem', fontWeight: 'bold', lineHeight: 1 }}>{tongKHSX}</p>
            </div>
            <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(59, 130, 246, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ClipboardList size={20} color="#3b82f6" />
            </div>
          </div>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.75rem' }}>
            Chờ duyệt: <span style={{ color: '#f59e0b', fontWeight: 'bold' }}>{khsx.CHO_DUYET || 0}</span> · Đã duyệt: <span style={{ color: '#10b981', fontWeight: 'bold' }}>{khsx.DA_DUYET || 0}</span>
          </p>
        </div>

        {/* Card: Tỷ Lệ Đạt QA */}
        <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: '12px', borderLeft: '4px solid #10b981' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Tỷ Lệ Đạt QA</p>
              <p style={{ fontSize: '2rem', fontWeight: 'bold', lineHeight: 1, color: '#10b981' }}>{tyLeDat}%</p>
            </div>
            <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <CheckCircle size={20} color="#10b981" />
            </div>
          </div>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.75rem' }}>
            Đã kiểm: <strong>{qaqc.tongKiemTra || 0}</strong> · Lỗi: <span style={{ color: '#ef4444', fontWeight: 'bold' }}>{qaqc.tongLoi || 0}</span>
          </p>
        </div>

        {/* Card: Tỷ Lệ Lỗi */}
        <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: '12px', borderLeft: `4px solid ${Number(tyLeLoi) > 5 ? '#ef4444' : '#f59e0b'}` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Tỷ Lệ Lỗi</p>
              <p style={{ fontSize: '2rem', fontWeight: 'bold', lineHeight: 1, color: Number(tyLeLoi) > 5 ? '#ef4444' : '#f59e0b' }}>{tyLeLoi}%</p>
            </div>
            <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: `rgba(${Number(tyLeLoi) > 5 ? '239,68,68' : '245,158,11'}, 0.15)`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <XCircle size={20} color={Number(tyLeLoi) > 5 ? '#ef4444' : '#f59e0b'} />
            </div>
          </div>
          <div style={{ marginTop: '0.75rem', background: 'rgba(255,255,255,0.05)', borderRadius: '99px', height: '6px', overflow: 'hidden' }}>
            <div style={{ width: `${Math.min(Number(tyLeLoi), 100)}%`, height: '100%', background: Number(tyLeLoi) > 5 ? '#ef4444' : '#f59e0b', borderRadius: '99px', transition: 'width 0.8s ease' }}></div>
          </div>
        </div>

        {/* Card: Cảnh Báo Tồn Kho */}
        <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: '12px', borderLeft: `4px solid ${soMucCanhBao > 0 ? '#ef4444' : '#10b981'}` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Cảnh Báo Kho</p>
              <p style={{ fontSize: '2rem', fontWeight: 'bold', lineHeight: 1, color: soMucCanhBao > 0 ? '#ef4444' : '#10b981' }}>{soMucCanhBao}</p>
            </div>
            <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: `rgba(${soMucCanhBao > 0 ? '239,68,68' : '16,185,129'}, 0.15)`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {soMucCanhBao > 0 ? <AlertTriangle size={20} color="#ef4444" /> : <CheckCircle size={20} color="#10b981" />}
            </div>
          </div>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.75rem' }}>
            {soMucCanhBao > 0 ? `${soMucCanhBao} mặt hàng dưới mức tồn tối thiểu` : 'Tồn kho ổn định'}
          </p>
        </div>
      </div>

      {/* 2 Columns: Tồn Kho Thấp & Tiến độ KHSX */}
      <div className="grid-2">
        {/* Top 10 Tồn Kho */}
        <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: '12px' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 'bold', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', borderBottom: '1px solid var(--glass-border)', paddingBottom: '0.75rem' }}>
            <Package size={18} color="#3b82f6" /> Top 10 Tồn Kho
          </h3>
          {tonKhoThap.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
              <Package size={40} style={{ opacity: 0.2, marginBottom: '0.5rem' }} />
              <p>Chưa có dữ liệu tồn kho.</p>
            </div>
          ) : (() => {
            const maxSoLuong = Math.max(...tonKhoThap.map(i => i.soLuong), 1);
            const typeColor = { THANH_PHAM: '#10b981', BAN_THANH_PHAM: '#f59e0b', VAT_TU: '#3b82f6' };
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                {tonKhoThap.map((item, idx) => {
                  const pct = Math.max((item.soLuong / maxSoLuong) * 100, 2);
                  const color = typeColor[item.loaiHangHoa] || '#64748b';
                  const isThieu = item.toiThieu > 0 && item.soLuong < item.toiThieu;
                  return (
                    <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <div style={{ width: '115px', flexShrink: 0 }}>
                        <div style={{ fontSize: '0.78rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: isThieu ? '#ef4444' : 'inherit' }} title={item.tenHangHoa}>
                          {isThieu && <AlertTriangle size={10} style={{ marginRight: '3px', verticalAlign: 'middle' }} />}
                          {item.tenHangHoa}
                        </div>
                        <div style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>{item.maHangHoa}</div>
                      </div>
                      <div style={{ flex: 1, height: '26px', borderRadius: '5px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)', overflow: 'hidden' }}>
                        <div style={{
                          width: `${pct}%`, height: '100%',
                          background: isThieu ? '#ef4444' : color,
                          display: 'flex', alignItems: 'center', justifyContent: 'flex-end', paddingRight: '0.4rem',
                          fontSize: '0.7rem', color: 'white', fontWeight: 700,
                          transition: 'width 1s ease',
                        }}>
                          {pct > 20 ? item.soLuong.toLocaleString('vi-VN') : ''}
                        </div>
                      </div>
                      <div style={{ width: '42px', textAlign: 'right', flexShrink: 0, fontSize: '0.82rem', fontWeight: 700, color: isThieu ? '#ef4444' : color }}>
                        {item.soLuong.toLocaleString('vi-VN')}
                      </div>
                    </div>
                  );
                })}
                <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem', fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
                  {[['#10b981','Thành phẩm'],['#f59e0b','Bán TP'],['#3b82f6','Vật tư'],['#ef4444','Thiếu ngưỡng']].map(([c,l]) => (
                    <div key={l} style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <div style={{ width: '8px', height: '8px', borderRadius: '2px', background: c }} />{l}
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>

        {/* Tiến Độ KHSX */}
        <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: '12px' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 'bold', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem', borderBottom: '1px solid var(--glass-border)', paddingBottom: '0.75rem' }}>
            <TrendingUp size={18} color="#3b82f6" /> Tiến Độ Kế Hoạch Sản Xuất
          </h3>
          {tongKHSX === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
              <ClipboardList size={40} style={{ opacity: 0.2, marginBottom: '0.5rem' }} />
              <p>Chưa có kế hoạch sản xuất nào.</p>
            </div>
          ) : (() => {
            const stages = [
              { label: 'Đang lập',   value: khsx.DANG_LAP    || 0, color: '#94a3b8', rgb: '148,163,184' },
              { label: 'Chờ duyệt', value: khsx.CHO_DUYET   || 0, color: '#f59e0b', rgb: '245,158,11'  },
              { label: 'Đã duyệt',  value: khsx.DA_DUYET    || 0, color: '#3b82f6', rgb: '59,130,246'  },
              { label: 'Hoàn thành',value: khsx.HOAN_THANH  || 0, color: '#10b981', rgb: '16,185,129'  },
            ];
            return (
              <>
                {/* Pipeline cards */}
                <div style={{ display: 'flex', alignItems: 'stretch', gap: '0.4rem', marginBottom: '1.25rem' }}>
                  {stages.map((s, idx) => (
                    <React.Fragment key={s.label}>
                      <div style={{
                        flex: 1,
                        padding: '0.85rem 0.5rem',
                        borderRadius: '10px',
                        background: s.value > 0 ? `rgba(${s.rgb},0.12)` : 'rgba(255,255,255,0.03)',
                        border: `1px solid ${s.value > 0 ? `rgba(${s.rgb},0.4)` : 'rgba(255,255,255,0.07)'}`,
                        textAlign: 'center',
                        transition: 'all 0.3s',
                      }}>
                        <div style={{ fontSize: '1.75rem', fontWeight: 700, lineHeight: 1, color: s.value > 0 ? s.color : 'rgba(255,255,255,0.2)' }}>
                          {s.value}
                        </div>
                        <div style={{ fontSize: '0.68rem', marginTop: '0.35rem', color: s.value > 0 ? 'var(--text-primary)' : 'var(--text-secondary)', lineHeight: 1.3 }}>
                          {s.label}
                        </div>
                      </div>
                      {idx < stages.length - 1 && (
                        <div style={{ display: 'flex', alignItems: 'center', color: 'var(--text-secondary)', flexShrink: 0 }}>
                          <ArrowDownToLine size={14} style={{ transform: 'rotate(-90deg)', opacity: 0.4 }} />
                        </div>
                      )}
                    </React.Fragment>
                  ))}
                </div>

                {/* Stacked bar showing proportions */}
                <div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>Phân bổ theo trạng thái</div>
                  <div style={{ height: '10px', borderRadius: '99px', overflow: 'hidden', display: 'flex', gap: '2px', background: 'rgba(255,255,255,0.05)' }}>
                    {stages.map(s => (
                      <div key={s.label} style={{
                        flex: s.value || 0,
                        height: '100%',
                        background: s.color,
                        transition: 'flex 0.8s ease',
                        minWidth: s.value > 0 ? '6px' : '0',
                      }} />
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: '1rem', marginTop: '0.6rem', flexWrap: 'wrap' }}>
                    {stages.filter(s => s.value > 0).map(s => (
                      <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.72rem' }}>
                        <div style={{ width: '8px', height: '8px', borderRadius: '2px', background: s.color, flexShrink: 0 }} />
                        <span style={{ color: 'var(--text-secondary)' }}>{s.label}</span>
                        <span style={{ fontWeight: 600, color: s.color }}>{((s.value / tongKHSX) * 100).toFixed(0)}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            );
          })()}
        </div>
      </div>

      {/* QA-QC Visual */}
      {qaqc.tongKiemTra > 0 && (
        <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: '12px', marginTop: '2rem' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 'bold', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', borderBottom: '1px solid var(--glass-border)', paddingBottom: '0.75rem' }}>
            <Activity size={18} color="#10b981" /> Tổng Hợp Kiểm Định Chất Lượng
          </h3>
          <div style={{ display: 'flex', gap: '3rem', alignItems: 'center', justifyContent: 'center' }}>
            {/* Biểu đồ tròn đơn giản bằng CSS */}
            <div style={{ position: 'relative', width: '140px', height: '140px' }}>
              <svg viewBox="0 0 36 36" style={{ width: '100%', height: '100%', transform: 'rotate(-90deg)' }}>
                <circle cx="18" cy="18" r="15.915" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="3" />
                <circle cx="18" cy="18" r="15.915" fill="none" stroke="#10b981" strokeWidth="3"
                  strokeDasharray={`${tyLeDat} ${100 - tyLeDat}`}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dasharray 1s ease' }}
                />
              </svg>
              <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', textAlign: 'center' }}>
                <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#10b981' }}>{tyLeDat}%</div>
                <div style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>Đạt</div>
              </div>
            </div>

            {/* Chi tiết */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ width: '12px', height: '12px', borderRadius: '3px', background: '#3b82f6' }}></div>
                <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Tổng kiểm tra:</span>
                <span style={{ fontWeight: 'bold' }}>{qaqc.tongKiemTra}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ width: '12px', height: '12px', borderRadius: '3px', background: '#10b981' }}></div>
                <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Đạt:</span>
                <span style={{ fontWeight: 'bold', color: '#10b981' }}>{qaqc.tongDat}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ width: '12px', height: '12px', borderRadius: '3px', background: '#ef4444' }}></div>
                <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Lỗi:</span>
                <span style={{ fontWeight: 'bold', color: '#ef4444' }}>{qaqc.tongLoi}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 0.3; }
          50% { opacity: 1; }
        }
      `}</style>
    </div>
  );
};

export default Dashboard;
