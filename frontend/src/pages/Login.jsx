import React, { useContext, useState } from 'react';
import { AuthContext } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../services/api';
import logoLHU from '../assets/logo-lhu.png';

const Login = () => {
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [matKhau, setMatKhau] = useState('');
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      setError('');
      const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, matKhau }),
      });
      const data = await res.json();
      if (res.ok) {
        login(data);
        navigate('/');
      } else {
        setError(data.message || 'Đăng nhập thất bại');
      }
    } catch (err) {
      setError('Lỗi kết nối máy chủ');
    }
  };



  return (
    <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', padding: '1rem', boxSizing: 'border-box' }}>
      <div className="glass-panel" style={{ width: '400px', padding: '2.5rem', borderRadius: '16px', textAlign: 'center' }}>
        {/* Logo có nền trắng (chữ xanh / đỏ đô) → đặt trên thẻ trắng để đọc rõ trên giao diện tối */}
        <div style={{ background: '#fff', borderRadius: '12px', padding: '0.75rem 1rem', margin: '0 auto 1.5rem', maxWidth: '220px' }}>
          <img src={logoLHU} alt="Logo Đại học Lạc Hồng" style={{ display: 'block', width: '100%', height: 'auto' }} />
        </div>
        <h2 style={{ marginBottom: '0.5rem', fontSize: '1.5rem', fontWeight: 'bold' }}>SmartFactory</h2>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>Đăng nhập hệ thống nội bộ</p>
        
        {error && <div style={{ color: 'var(--danger)', marginBottom: '1rem', padding: '0.5rem', background: 'rgba(239, 68, 68, 0.1)', borderRadius: '8px' }}>{error}</div>}

        <form onSubmit={handleLogin}>
          <div style={{ marginBottom: '1rem', textAlign: 'left' }}>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem' }}>Email</label>
            <input 
              type="email" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              style={{ width: '100%', padding: '0.875rem', borderRadius: '10px', background: 'rgba(0, 0, 0, 0.2)', border: '1px solid var(--glass-border)', color: 'white', outline: 'none' }}
            />
          </div>
          <div style={{ marginBottom: '1.5rem', textAlign: 'left' }}>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem' }}>Mật khẩu</label>
            <input 
              type="password" 
              value={matKhau}
              onChange={(e) => setMatKhau(e.target.value)}
              required
              style={{ width: '100%', padding: '0.875rem', borderRadius: '10px', background: 'rgba(0, 0, 0, 0.2)', border: '1px solid var(--glass-border)', color: 'white', outline: 'none' }}
            />
          </div>
          
          <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '0.875rem', fontSize: '1rem', marginBottom: '1.5rem', justifyContent: 'center' }}>
            Đăng nhập
          </button>
        </form>


      </div>
    </div>
  );
};

export default Login;
