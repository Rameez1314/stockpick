import { useEffect, useState } from 'react';
import { api, formatDateTime } from '../services/api.js';
import Notice from '../components/Notice.jsx';
import MovementTable from '../components/MovementTable.jsx';
import StockBadge from '../components/StockBadge.jsx';
import JobStatusBadge, { JOB_STATUSES } from '../components/JobStatusBadge.jsx';

function Stat({ label, value, warning }) {
  return (
    <div className={`stat ${warning ? 'stat-warning' : ''}`}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
    </div>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => { api.get('/dashboard').then(setData).catch((err) => setError(err.message)); }, []);

  if (error) return <Notice type="error">{error}</Notice>;
  if (!data) return <p>Loading…</p>;

  return (
    <section>
      <header className="page-header"><h1>Dashboard</h1></header>

      <div className="cards">
        <Stat label="Total materials" value={data.total_materials} />
        <Stat label="Low-stock alerts" value={data.low_stock_count} warning={data.low_stock_count > 0} />
        <Stat label="Out of stock" value={data.out_of_stock_count} warning={data.out_of_stock_count > 0} />
        <Stat label="Open job orders" value={data.open_job_count} />
      </div>

      <div className="grid-2">
        <div className="card">
          <h2>Low-stock alerts</h2>
          {data.low_stock.length === 0 ? (
            <p className="empty">All materials are above their minimum stock level.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Material</th><th>Location</th><th className="num">Available</th><th className="num">Minimum</th></tr>
                </thead>
                <tbody>
                  {data.low_stock.map((m) => (
                    <tr key={m.id}>
                      <td>{m.material_code} – {m.name}</td>
                      <td>{m.storage_location}</td>
                      <td className="num"><strong>{m.quantity_on_hand}</strong> {m.unit}</td>
                      <td className="num">{m.minimum_stock_level} {m.unit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <h2>Job order status</h2>
          <div className="status-row">
            {JOB_STATUSES.map((s) => (
              <div key={s} className="status-count">
                <JobStatusBadge status={s} />
                <strong>{data.job_status_counts[s]}</strong>
              </div>
            ))}
          </div>
          {data.recent_jobs.length === 0 ? <p className="empty">No job orders yet.</p> : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Job ID</th><th>Description</th><th>Status</th><th>Last updated</th></tr></thead>
                <tbody>
                  {data.recent_jobs.map((j) => (
                    <tr key={j.id}>
                      <td>{j.job_code}</td>
                      <td>{j.description || <span className="muted">—</span>}</td>
                      <td><JobStatusBadge status={j.status} /></td>
                      <td>{formatDateTime(j.updated_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="card" style={{ marginTop: '1.25rem' }}>
        <h2>Recent stock movements</h2>
        <MovementTable movements={data.recent_movements} />
      </div>

      <div className="card">
        <h2>Current stock</h2>
        {data.current_stock.length === 0 ? <p className="empty">No materials yet.</p> : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Material</th><th>Location</th><th className="num">Available</th><th className="num">Minimum</th><th>Status</th></tr>
              </thead>
              <tbody>
                {data.current_stock.map((m) => (
                  <tr key={m.id}>
                    <td>{m.material_code} – {m.name}</td>
                    <td>{m.storage_location}</td>
                    <td className="num">{m.quantity_on_hand} {m.unit}</td>
                    <td className="num">{m.minimum_stock_level} {m.unit}</td>
                    <td><StockBadge material={m} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
