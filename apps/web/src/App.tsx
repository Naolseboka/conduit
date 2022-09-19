import React from 'react';
import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom';
import { DashboardPage } from './pages/DashboardPage';
import { WorkflowsPage } from './pages/WorkflowsPage';
import { ExecutionsPage } from './pages/ExecutionsPage';
import { SchedulesPage } from './pages/SchedulesPage';

const navStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 4,
};

const linkStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  padding: '9px 14px',
  borderRadius: 8,
  fontSize: 14,
  fontWeight: 500,
  color: '#94a3b8',
  textDecoration: 'none',
  transition: 'all 0.15s',
};

const activeLinkStyle: React.CSSProperties = {
  ...linkStyle,
  background: '#1e3a5f',
  color: '#60a5fa',
};

const navLinks = [
  { to: '/', label: 'Dashboard', icon: '⬡' },
  { to: '/workflows', label: 'Workflows', icon: '◈' },
  { to: '/executions', label: 'Executions', icon: '▶' },
  { to: '/schedules', label: 'Schedules', icon: '◷' },
];

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <div style={{ display: 'flex', minHeight: '100vh' }}>
        {/* Sidebar */}
        <aside style={{
          width: 220,
          background: '#0f172a',
          borderRight: '1px solid #1e293b',
          padding: '24px 16px',
          flexShrink: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: 32,
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 8px', marginBottom: 4 }}>
              <div style={{ width: 28, height: 28, borderRadius: 8, background: '#4f46e5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}>
                ⚡
              </div>
              <span style={{ fontSize: 16, fontWeight: 700, color: '#f1f5f9' }}>Conduit</span>
            </div>
            <div style={{ fontSize: 11, color: '#475569', padding: '0 8px' }}>Workflow Engine v1.0</div>
          </div>

          <nav style={navStyle}>
            {navLinks.map(({ to, label, icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                style={({ isActive }) => isActive ? activeLinkStyle : linkStyle}
              >
                <span style={{ fontSize: 16 }}>{icon}</span>
                {label}
              </NavLink>
            ))}
          </nav>

          <div style={{ marginTop: 'auto', padding: '0 8px', fontSize: 12, color: '#334155' }}>
            <div>© 2024 Conduit</div>
          </div>
        </aside>

        {/* Main content */}
        <main style={{ flex: 1, overflow: 'auto', background: '#0f172a' }}>
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/workflows" element={<WorkflowsPage />} />
            <Route path="/executions" element={<ExecutionsPage />} />
            <Route path="/schedules" element={<SchedulesPage />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
};
