import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import HangHoaPage from './pages/HangHoaPage';
import BOMPage from './pages/BOMPage';
import UsersPage from './pages/UsersPage';
import TonKhoPage from './pages/TonKhoPage';
import ProductionPage from './pages/ProductionPage';
import QAQCPage from './pages/QAQCPage';
import WarehousePage from './pages/WarehousePage';
import CatalogPage from './pages/CatalogPage';
import PhieuDeNghiPage from './pages/PhieuDeNghiPage';
import SettingsPage from './pages/SettingsPage';
import './index.css';

// Placeholder cho các trang chưa làm
const PlaceholderPage = ({ title }) => (
  <div>
    <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>{title}</h2>
    <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>Trang này đang được xây dựng (Giai đoạn tiếp theo)</p>
  </div>
);

const App = () => {
  return (
    <AuthProvider>
      <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          
          {/* Routes được bảo vệ bởi Layout và Auth */}
          <Route path="/" element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route index element={<Dashboard />} />
              
              <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'THU_KHO', 'QUAN_DOC', 'QA_QC']} />}>
                <Route path="hanghoa" element={<HangHoaPage />} />
                <Route path="inventory" element={<TonKhoPage />} />
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'THU_KHO', 'QUAN_DOC']} />}>
                <Route path="bom" element={<BOMPage />} />
                <Route path="warehouse" element={<WarehousePage />} />
                <Route path="phieudenghi" element={<PhieuDeNghiPage />} />
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'QUAN_DOC', 'THU_KHO', 'QA_QC']} />}>
                <Route path="production" element={<ProductionPage />} />
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'QA_QC']} />}>
                <Route path="qaqc" element={<QAQCPage />} />
              </Route>
              
              <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
                <Route path="users" element={<UsersPage />} />
                <Route path="catalog" element={<CatalogPage />} />
                <Route path="settings" element={<SettingsPage />} />
              </Route>

              <Route path="unauthorized" element={<PlaceholderPage title="403 - KHÔNG CÓ QUYỀN TRUY CẬP" />} />
            </Route>
          </Route>
          
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
