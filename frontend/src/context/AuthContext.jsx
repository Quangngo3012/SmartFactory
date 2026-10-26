import React, { createContext, useState, useEffect } from 'react';
import { API_BASE_URL } from '../services/api';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Giả lập check token từ localStorage khi load trang
    const storedUser = localStorage.getItem('userInfo');
    if (storedUser) {
      setUser(JSON.parse(storedUser));
    }
    setLoading(false);
  }, []);

  // Token hết hạn / bị vô hiệu (đổi JWT_SECRET, tài khoản bị khóa...)
  // → backend trả 401 → tự đăng xuất, ProtectedRoute sẽ đá về /login.
  // Loại trừ /api/auth/login vì 401 ở đó nghĩa là sai email/mật khẩu.
  useEffect(() => {
    const origFetch = window.fetch;
    window.fetch = async (...args) => {
      const res = await origFetch(...args);
      const url = typeof args[0] === 'string' ? args[0] : (args[0]?.url || '');
      if (
        res.status === 401 &&
        url.startsWith(API_BASE_URL) &&
        !url.includes('/api/auth/login')
      ) {
        localStorage.removeItem('userInfo');
        setUser(null);
      }
      return res;
    };
    return () => { window.fetch = origFetch; };
  }, []);

  const login = (userData) => {
    setUser(userData);
    localStorage.setItem('userInfo', JSON.stringify(userData));
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('userInfo');
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
