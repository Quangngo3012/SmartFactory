import React, { useContext } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';

const ProtectedRoute = ({ allowedRoles }) => {
  const { user } = useContext(AuthContext);

  // Nếu chưa đăng nhập, đá về trang Login
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Nếu có truyền mảng allowedRoles và role của user không nằm trong đó -> Từ chối
  if (allowedRoles && !allowedRoles.includes(user.vaiTro)) {
    return <Navigate to="/unauthorized" replace />;
  }

  // Nếu hợp lệ, render component con (thông qua Outlet)
  return <Outlet />;
};

export default ProtectedRoute;
