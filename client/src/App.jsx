import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AccessibilityProvider } from './context/AccessibilityContext';
import ProtectedRoute from './routes/ProtectedRoute';
import Navbar from './components/Navbar';
import Breadcrumbs from './components/Breadcrumbs';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import VerifyEmail from './pages/VerifyEmail';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import ChangePassword from './pages/ChangePassword';
import CitizenDashboard from './pages/CitizenDashboard';
import CommunityIssues from './pages/CommunityIssues';
import NewComplaint from './pages/NewComplaint';
import ComplaintDetail from './pages/ComplaintDetail';
import OfficialDashboard from './pages/OfficialDashboard';
import AdminDashboard from './pages/AdminDashboard';
import ManageOfficials from './pages/ManageOfficials';
import AuditLogs from './pages/AuditLogs';
import PolicyPage from './pages/PolicyPage';
import NotFound from './pages/NotFound';

function AppLayout() {
  const location = useLocation();

  return (
    <div className="app-shell">
      <Navbar />
      <main id="main-content" className="container main-content" tabIndex={-1}>
        <Breadcrumbs />
        <div key={location.pathname} className="page-transition">
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Navigate to="/" replace />} />
            <Route path="/login/citizen" element={<Login portal="citizen" />} />
            <Route path="/login/admin" element={<Login portal="admin" />} />
            <Route path="/register" element={<Register />} />
            <Route path="/verify-email" element={<VerifyEmail />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />

            {/* Authenticated Account Security */}
            <Route element={<ProtectedRoute allowedRoles={['citizen', 'official', 'admin']} />}>
              <Route path="/change-password" element={<ChangePassword />} />
            </Route>

            {/* Public Policy & Help Pages */}
            <Route path="/privacy-policy" element={<PolicyPage pageKey="privacy" />} />
            <Route path="/terms" element={<PolicyPage pageKey="terms" />} />
            <Route path="/accessibility" element={<PolicyPage pageKey="accessibility" />} />
            <Route path="/contact" element={<PolicyPage pageKey="contact" />} />

            {/* Citizen Area */}
            <Route element={<ProtectedRoute allowedRoles={['citizen']} />}>
              <Route path="/citizen" element={<CitizenDashboard />} />
              <Route path="/citizen/community" element={<CommunityIssues />} />
              <Route path="/citizen/new" element={<NewComplaint />} />
              <Route path="/citizen/complaints/:id" element={<ComplaintDetail />} />
            </Route>

            {/* Official Area */}
            <Route element={<ProtectedRoute allowedRoles={['official']} />}>
              <Route path="/official" element={<OfficialDashboard />} />
            </Route>

            {/* Admin Area */}
            <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/admin/officials" element={<ManageOfficials />} />
              <Route path="/admin/audit-logs" element={<AuditLogs />} />
            </Route>

            {/* Staff Detail View */}
            <Route element={<ProtectedRoute allowedRoles={['official', 'admin']} />}>
              <Route path="/complaints/:id" element={<ComplaintDetail />} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </div>
      </main>

      <footer className="site-footer">
        <div className="container">
          <div className="footer-columns">
            <div>
              <h2 className="footer-heading">Quick Links</h2>
              <ul className="footer-links">
                <li>
                  <Link to="/">Home</Link>
                </li>
                <li>
                  <Link to="/login/citizen">Citizen Sign In</Link>
                </li>
                <li>
                  <Link to="/register">Create Citizen Account</Link>
                </li>
                <li>
                  <Link to="/login/admin">Staff &amp; Ward Official Sign In</Link>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="footer-heading">Help &amp; Accessibility</h2>
              <ul className="footer-links">
                <li>
                  <Link to="/contact">Contact &amp; Citizen Support</Link>
                </li>
                <li>
                  <Link to="/accessibility">Accessibility Statement</Link>
                </li>
                <li>
                  <span>Helpline (Academic Demo): support@nammafix.example</span>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="footer-heading">Portal Policies</h2>
              <ul className="footer-links">
                <li>
                  <Link to="/privacy-policy">Privacy Policy</Link>
                </li>
                <li>
                  <Link to="/terms">Terms of Use</Link>
                </li>
                <li>
                  <span className="mono" style={{ fontSize: '0.8rem' }}>
                    Last updated: 10 Dec 2026
                  </span>
                </li>
              </ul>
            </div>
          </div>

          <div className="footer-bottom">
            <p className="footer-disclaimer">
              NammaFix is an academic project and is not an official service of any government body.
            </p>
            <span className="mono" style={{ fontSize: '0.78rem' }}>
              Bengaluru Ward Grievance Tracker · All BBMP Wards
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AccessibilityProvider>
        <ToastProvider>
          <AuthProvider>
            <AppLayout />
          </AuthProvider>
        </ToastProvider>
      </AccessibilityProvider>
    </BrowserRouter>
  );
}
