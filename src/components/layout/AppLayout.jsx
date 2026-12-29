// Sidebar + top navigation bar around every logged-in page.
import {
  Bell, ClipboardList, FilePlus2, FolderTree, GitCompareArrows, LayoutDashboard, LogOut, Menu,
  PackageCheck, PackagePlus, PanelLeft, Search, Send, ShieldCheck, Sparkles, User, Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { api } from '../../services/api.js';
import { Modal } from '../common/ui.jsx';

const USER_LINKS = [
  ['/dashboard', 'Dashboard', LayoutDashboard],
  ['/report/lost', 'Report Lost', FilePlus2],
  ['/report/found', 'Report Found', PackagePlus],
  ['/browse', 'Browse Items', Search],
  ['/my-reports', 'My Reports', ClipboardList],
  ['/matches', 'Matches', Sparkles],
  ['/claims', 'Claims', ShieldCheck],
  ['/notifications', 'Notifications', Bell],
  ['/profile', 'Profile', User],
];

const ADMIN_LINKS = [
  ['/admin', 'Analytics', LayoutDashboard],
  ['/admin/reports', 'Reports', ClipboardList],
  ['/admin/claims', 'Claim Requests', ShieldCheck],
  ['/admin/matches', 'Matching Records', GitCompareArrows],
  ['/admin/returns', 'Returned Items', PackageCheck],
  ['/admin/users', 'Users', Users],
  ['/admin/categories', 'Categories', FolderTree],
  ['/admin/notifications', 'Send Notices', Send],
];

export default function AppLayout() {
  const { user, isAdmin, logout } = useAuth();
  const [open, setOpen] = useState(false); // phone: sidebar slid in
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('findback-sidebar') === 'collapsed'); // desktop: icons only
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [unread, setUnread] = useState(0);
  const [search, setSearch] = useState('');
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    const load = () => api.get('/notifications?limit=1').then((d) => setUnread(d.unread)).catch(() => {});
    load();
    const timer = setInterval(load, 30000);
    window.addEventListener('notifications-changed', load);
    return () => {
      clearInterval(timer);
      window.removeEventListener('notifications-changed', load);
    };
  }, [pathname]);

  const toggleSidebar = () => {
    if (window.matchMedia('(max-width: 900px)').matches) return setOpen(true);
    localStorage.setItem('findback-sidebar', collapsed ? 'expanded' : 'collapsed');
    setCollapsed(!collapsed);
  };

  const links = (list) => list.map(([to, label, Icon]) => (
    <NavLink key={to} to={to} end={to === '/admin'} title={label}>
      <Icon size={17} /> <span className="label">{label}</span>
      {to === '/notifications' && unread > 0 && <span className="count">{unread}</span>}
    </NavLink>
  ));

  return (
    <div className={`shell${collapsed ? ' collapsed' : ''}`}>
      <aside className={`sidebar${open ? ' open' : ''}`}>
        <Link to="/dashboard" className="brand" title="FindBack"><Search size={20} /> <span className="label">FindBack</span></Link>
        <nav>
          {links(USER_LINKS)}
          {isAdmin && (
            <>
              <h4><span className="label">Administration</span></h4>
              {links(ADMIN_LINKS)}
            </>
          )}
        </nav>
        <button className="logout" title="Log out" onClick={() => setConfirmLogout(true)}><LogOut size={17} /> <span className="label">Log out</span></button>
      </aside>
      {open && <div className="backdrop" onClick={() => setOpen(false)} />}

      <div className="main">
        <header className="navbar">
          <button className="icon-btn" onClick={toggleSidebar} aria-label="Toggle sidebar" title="Expand or collapse the sidebar">
            <PanelLeft size={19} className="desktop-only" />
            <Menu size={20} className="mobile-only" />
          </button>
          <form
            className="search"
            onSubmit={(e) => { e.preventDefault(); navigate(`/browse?q=${encodeURIComponent(search)}`); }}
          >
            <Search size={16} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search found items..." aria-label="Search" />
          </form>
          <Link to="/notifications" className="icon-btn bell" aria-label="Notifications">
            <Bell size={20} />
            {unread > 0 && <span className="count">{unread}</span>}
          </Link>
          <Link to="/profile" className="who">
            <span className="avatar">{user.name[0].toUpperCase()}</span>
            <span className="who-text"><strong>{user.name}</strong><small>{user.role}</small></span>
          </Link>
        </header>
        <main className="content"><Outlet /></main>
      </div>

      {confirmLogout && (
        <Modal title="Log out" onClose={() => setConfirmLogout(false)}>
          <p>Are you sure you want to logout?</p>
          <div className="actions end">
            <button className="btn ghost" autoFocus onClick={() => setConfirmLogout(false)}>Cancel</button>
            <button className="btn danger" onClick={() => { logout(); navigate('/login'); }}>Log out</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
