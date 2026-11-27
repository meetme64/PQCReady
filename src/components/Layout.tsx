import { NavLink, Outlet } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';

const NAV_ITEMS = [
  { to: '/import', label: 'Import' },
  { to: '/inventory', label: 'Inventory' },
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/priority', label: 'Priority Matrix' },
  { to: '/methodology', label: 'Methodology' }
];

export function Layout() {
  const systemCount = useLiveQuery(() => db.systems.count(), [], 0);

  return (
    <>
      <header className="app-header">
        <div className="title">
          <h1>PQCReady</h1>
          <span>Phase 1 (Assess) readiness — CyberSecurity Malaysia PQC Migration Framework</span>
        </div>
        <div style={{ fontSize: 13, color: '#d7e2f3' }}>{systemCount ?? 0} system(s) loaded</div>
      </header>
      <nav className="app-nav">
        {NAV_ITEMS.map((item) => (
          <NavLink key={item.to} to={item.to} className={({ isActive }) => (isActive ? 'active' : '')}>
            {item.label}
          </NavLink>
        ))}
      </nav>
      <main className="app-main">
        <Outlet />
      </main>
    </>
  );
}
