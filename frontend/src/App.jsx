import './App.css';
import { Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import { ToastProvider } from './components/Toast.jsx';
import { useAuth } from './context/AuthContext.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import NewPost from './pages/NewPost.jsx';
import PostPage from './pages/PostPage.jsx';
import EditPost from './pages/EditPost.jsx';
import Products from './pages/Products.jsx';
import ProductPage from './pages/ProductPage.jsx';
import PublicProfile from './pages/PublicProfile.jsx';
import MyKit from './pages/MyKit.jsx';
import Collections from './pages/Collections.jsx';
import CollectionPage from './pages/CollectionPage.jsx';
import Notifications from './pages/Notifications.jsx';
import Appeals from './pages/Appeals.jsx';
import BanAppeal from './pages/BanAppeal.jsx';
import Admin from './pages/Admin.jsx';

const isStaffRole = (user) => ['admin', 'moderator'].includes(user?.role);

function StaffOnly({ children }) {
  const { user } = useAuth();
  return isStaffRole(user) ? children : <Navigate to="/" replace />;
}

// Visitors who are not logged in see only these screens, with no sidebar
function GuestRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Login />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/appeal-ban" element={<div className="page"><BanAppeal /></div>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

// Logged-in users get the sidebar. Staff only get the pages that make sense for them.
function MemberRoutes() {
  const { user } = useAuth();
  const staff = isStaffRole(user);
  const home = staff ? '/admin' : '/';
  const memberOnly = (page) => (staff ? <Navigate to="/admin" replace /> : page);

  // /profile opens your own public profile. Editing happens in a pop-up on top of it.
  const MyProfile = () => <PublicProfile username={user.username} />;

  return (
    <div className="shell">
      <Navbar />
      <main className="page">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Navigate to={home} replace />} />
          <Route path="/register" element={<Navigate to={home} replace />} />
          <Route path="/forgot-password" element={<Navigate to={home} replace />} />
          <Route path="/reset-password" element={<Navigate to={home} replace />} />
          <Route path="/post/:id" element={<PostPage />} />
          <Route path="/post/:id/edit" element={memberOnly(<EditPost />)} />
          <Route path="/new" element={memberOnly(<NewPost />)} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/:id" element={<ProductPage />} />
          <Route path="/profile" element={memberOnly(<MyProfile />)} />
          <Route path="/u/:username" element={<PublicProfile />} />
          <Route path="/kit" element={memberOnly(<MyKit />)} />
          <Route path="/collections" element={memberOnly(<Collections />)} />
          <Route path="/collections/:id" element={memberOnly(<CollectionPage />)} />
          <Route path="/notifications" element={memberOnly(<Notifications />)} />
          <Route path="/appeals" element={memberOnly(<Appeals />)} />
          <Route path="/admin" element={<StaffOnly><Admin /></StaffOnly>} />
          <Route path="*" element={<p className="muted">Page not found.</p>} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  const { user, loading } = useAuth();

  return (
    <ToastProvider>
      {loading ? (
        <div className="flex min-h-screen items-center justify-center"><p className="muted">Loading…</p></div>
      ) : user ? <MemberRoutes /> : <GuestRoutes />}
    </ToastProvider>
  );
}