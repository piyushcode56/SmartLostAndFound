// All pages and who may open them.
import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout.jsx';
import { useAuth } from './context/AuthContext.jsx';
import Analytics from './pages/admin/Analytics.jsx';
import Categories from './pages/admin/Categories.jsx';
import AdminClaims from './pages/admin/Claims.jsx';
import AdminMatches from './pages/admin/Matches.jsx';
import Notices from './pages/admin/Notices.jsx';
import Reports from './pages/admin/Reports.jsx';
import Returns from './pages/admin/Returns.jsx';
import Users from './pages/admin/Users.jsx';
import Auth from './pages/Auth.jsx';
import Browse from './pages/Browse.jsx';
import Claims from './pages/Claims.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Home from './pages/Home.jsx';
import ItemDetail from './pages/ItemDetail.jsx';
import Matches from './pages/Matches.jsx';
import MyReports from './pages/MyReports.jsx';
import Notifications from './pages/Notifications.jsx';
import Profile from './pages/Profile.jsx';
import ReportForm from './pages/ReportForm.jsx';

// Only for logged-in users. Remembers where they wanted to go.
function Protected() {
  const { user } = useAuth();
  const location = useLocation();
  return user ? <Outlet /> : <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
}

function AdminOnly() {
  const { isAdmin } = useAuth();
  return isAdmin ? <Outlet /> : <Navigate to="/dashboard" replace />;
}

// Login/register pages: once logged in, go on to the wanted page
function GuestOnly() {
  const { user } = useAuth();
  const { state } = useLocation();
  return user ? <Navigate to={state?.from || '/dashboard'} replace /> : <Outlet />;
}

export default function App() {
  const { ready } = useAuth();
  if (!ready) return <div className="spinner" aria-label="Loading" />;

  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<Auth mode="login" />} />
        <Route path="/register" element={<Auth mode="register" />} />
      </Route>
      <Route element={<Protected />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/report/:type" element={<ReportForm />} />
          <Route path="/reports/:type/:id/edit" element={<ReportForm />} />
          <Route path="/browse" element={<Browse />} />
          <Route path="/items/:type/:id" element={<ItemDetail />} />
          <Route path="/my-reports" element={<MyReports />} />
          <Route path="/matches" element={<Matches />} />
          <Route path="/claims" element={<Claims />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/profile" element={<Profile />} />
          <Route element={<AdminOnly />}>
            <Route path="/admin" element={<Analytics />} />
            <Route path="/admin/users" element={<Users />} />
            <Route path="/admin/categories" element={<Categories />} />
            <Route path="/admin/reports" element={<Reports />} />
            <Route path="/admin/matches" element={<AdminMatches />} />
            <Route path="/admin/claims" element={<AdminClaims />} />
            <Route path="/admin/returns" element={<Returns />} />
            <Route path="/admin/notifications" element={<Notices />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<div className="empty"><h1>404</h1><p>Page not found.</p><Link className="btn" to="/">Go home</Link></div>} />
    </Routes>
  );
}
