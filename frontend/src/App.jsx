import { useEffect, useState } from 'react';
import DashboardPage from './pages/DashboardPage.jsx';
import MaterialsPage from './pages/MaterialsPage.jsx';
import StockMovementsPage from './pages/StockMovementsPage.jsx';
import JobOrdersPage from './pages/JobOrdersPage.jsx';
import PickingPage from './pages/PickingPage.jsx';
import ReportsPage from './pages/ReportsPage.jsx';

// Simple hash-based navigation (#materials, #stock, ...) keeps the app
// free of a routing library while still supporting browser back/forward.
const PAGES = [
  { id: 'dashboard', label: 'Dashboard', component: DashboardPage },
  { id: 'materials', label: 'Materials', component: MaterialsPage },
  { id: 'stock', label: 'Stock Movements', component: StockMovementsPage },
  { id: 'jobs', label: 'Job Orders', component: JobOrdersPage },
  { id: 'picking', label: 'Material Picking', component: PickingPage },
  { id: 'reports', label: 'Reports', component: ReportsPage },
];

function currentPageId() {
  const id = window.location.hash.replace('#', '');
  return PAGES.some((p) => p.id === id) ? id : PAGES[0].id;
}

export default function App() {
  const [pageId, setPageId] = useState(currentPageId);

  useEffect(() => {
    const onHashChange = () => setPageId(currentPageId());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const Page = PAGES.find((p) => p.id === pageId).component;

  return (
    <div className="layout">
      <nav className="sidebar" aria-label="Main navigation">
        <div className="brand">
          StockPick
          <small>Inventory &amp; Picking</small>
        </div>
        <ul>
          {PAGES.map((p) => (
            <li key={p.id}>
              <a href={`#${p.id}`} aria-current={p.id === pageId ? 'page' : undefined}>{p.label}</a>
            </li>
          ))}
        </ul>
        <p className="demo-note">Demo data only – not real business data</p>
      </nav>
      <main className="content">
        <Page key={pageId} />
      </main>
    </div>
  );
}
