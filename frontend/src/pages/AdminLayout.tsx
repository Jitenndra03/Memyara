import { useEffect } from 'react';
import {
  Boxes,
  FolderTree,
  History,
  LayoutDashboard,
  LogOut,
  Package,
  Store,
} from 'lucide-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { fetchAdminMe, logoutAdmin } from '../lib/api';
import { useAuthStore } from '../store/authStore';

export default function AdminLayout() {
  const navigate = useNavigate();
  const { admin, checked, setAdmin, clear } = useAuthStore();

  useEffect(() => {
    let active = true;
    fetchAdminMe()
      .then((profile) => {
        if (active) setAdmin(profile);
      })
      .catch(() => {
        if (active) {
          clear();
          navigate('/admin/login', { replace: true });
        }
      });
    return () => {
      active = false;
    };
  }, [clear, navigate, setAdmin]);

  async function handleLogout() {
    try {
      await logoutAdmin(admin?.csrf_token ?? null);
    } finally {
      clear();
      navigate('/admin/login', { replace: true });
    }
  }

  if (!checked || !admin) {
    return <div className="admin-auth-shell state-box">Verifying session…</div>;
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <Link to="/admin">Memyara Admin</Link>
          <span className="admin-user-email">{admin.email}</span>
        </div>

        <nav className="admin-nav" aria-label="Admin navigation">
          <NavLink to="/admin" end>
            <LayoutDashboard size={16} /> Overview
          </NavLink>
          <NavLink to="/admin/products">
            <Package size={16} /> Products
          </NavLink>
          <NavLink to="/admin/categories">
            <FolderTree size={16} /> Categories
          </NavLink>
          <NavLink to="/admin/inventory">
            <Boxes size={16} /> Inventory
          </NavLink>
          <NavLink to="/admin/movements">
            <History size={16} /> Movements
          </NavLink>
        </nav>

        <div className="admin-sidebar-footer">
          <Link to="/" className="admin-footer-link">
            <Store size={15} /> View storefront
          </Link>
          <button type="button" className="admin-footer-link" onClick={handleLogout}>
            <LogOut size={15} /> Sign out
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <Outlet />
      </main>
    </div>
  );
}
