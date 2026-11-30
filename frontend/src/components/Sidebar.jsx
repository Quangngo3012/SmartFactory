import React, { useContext } from 'react';
import { NavLink } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import {
  LayoutDashboard,
  Package,
  ClipboardList,
  CheckSquare,
  Users,
  Settings,
  Layers,
  Archive,
  FileText,
  Activity
} from 'lucide-react';

const Sidebar = ({ isOpen, onClose }) => {
  const { user } = useContext(AuthContext);

  // Cấu hình menu theo phân quyền
  const menuItems = [
    { name: 'Tổng quan', path: '/', icon: <LayoutDashboard size={20} />, roles: ['ADMIN', 'THU_KHO', 'QUAN_DOC', 'QA_QC'] },
    { name: 'Hàng Hoá', path: '/hanghoa', icon: <Package size={20} />, roles: ['ADMIN', 'THU_KHO', 'QUAN_DOC', 'QA_QC'] },
    { name: 'Định mức BOM', path: '/bom', icon: <Layers size={20} />, roles: ['ADMIN', 'THU_KHO', 'QUAN_DOC'] },
    { name: 'Tồn Kho', path: '/inventory', icon: <ClipboardList size={20} />, roles: ['ADMIN', 'THU_KHO', 'QUAN_DOC', 'QA_QC'] },
    { name: 'Xuất / Nhập Kho', path: '/warehouse', icon: <Archive size={20} />, roles: ['ADMIN', 'THU_KHO', 'QUAN_DOC'] },
    { name: 'Tiến Độ Tổ', path: '/tien-do-to', icon: <Activity size={20} />, roles: ['ADMIN', 'QUAN_DOC', 'TO_TRUONG'] },
    { name: 'Phiếu Đề Nghị', path: '/phieudenghi', icon: <FileText size={20} />, roles: ['ADMIN', 'THU_KHO', 'QUAN_DOC', 'TO_TRUONG'] },
    { name: 'Sản Xuất', path: '/production', icon: <ClipboardList size={20} />, roles: ['ADMIN', 'QUAN_DOC', 'THU_KHO', 'QA_QC'] },
    { name: 'Kiểm Định (QA-QC)', path: '/qaqc', icon: <CheckSquare size={20} />, roles: ['ADMIN', 'QA_QC'] },
    { name: 'Nhân Sự', path: '/users', icon: <Users size={20} />, roles: ['ADMIN'] },
    { name: 'Danh Mục', path: '/catalog', icon: <ClipboardList size={20} />, roles: ['ADMIN', 'THU_KHO'] },
    { name: 'Cài Đặt', path: '/settings', icon: <Settings size={20} />, roles: ['ADMIN'] },
  ];

  const allowedMenus = menuItems.filter(item => item.roles.includes(user?.vaiTro));

  return (
    <div className={`sidebar glass-panel ${isOpen ? 'open' : ''}`}>
      <div className="sidebar-header">
        <div style={{ width: '32px', height: '32px', background: 'var(--accent-primary)', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 'bold', fontSize: '0.85rem' }}>SF</div>
        <h1>SmartFactory</h1>
      </div>
      <div className="sidebar-nav">
        {allowedMenus.map((item, index) => (
          <NavLink 
            key={index} 
            to={item.path} 
            className={({ isActive }) => isActive ? "nav-item active" : "nav-item"}
            onClick={() => onClose && onClose()}
          >
            {item.icon}
            <span>{item.name}</span>
          </NavLink>
        ))}
      </div>
    </div>
  );
};

export default Sidebar;
