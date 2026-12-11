import { useEffect, useState } from 'react';
import { api, formatDateTime, queryString } from '../services/api.js';
import Notice from '../components/Notice.jsx';
import MovementTable from '../components/MovementTable.jsx';
import StockBadge from '../components/StockBadge.jsx';
import JobStatusBadge, { JOB_STATUSES } from '../components/JobStatusBadge.jsx';

const REPORTS = [
  { id: 'stock', label: 'Stock report' },
  { id: 'movements', label: 'Movement report' },
  { id: 'jobs', label: 'Job order report' },
];

function StockReport({ materials }) {
  const [onlyLow, setOnlyLow] = useState(false);
  const rows = onlyLow ? materials.filter((m) => m.is_low_stock) : materials;
  return (
    <>
      <div className="toolbar">
        <label className="checkbox">
          <input type="checkbox" checked={onlyLow} onChange={(e) => setOnlyLow(e.target.checked)} />
          Show low-stock materials only
        </label>
      </div>
      <p className="muted">{rows.length} material(s) · low stock = available quantity at or below minimum level</p>
      {rows.length === 0 ? <p className="empty">No materials to show.</p> : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Material ID</th><th>Name</th><th>Location</th>
                <th className="num">Available</th><th className="num">Minimum</th><th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.id}>
                  <td>{m.material_code}</td>
                  <td>{m.name}</td>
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
    </>
  );
}

function MovementReport({ materials, onError }) {
  const [filters, setFilters] = useState({ material_id: '', type: '', from: '', to: '' });
  const [movements, setMovements] = useState([]);
  const set = (field) => (event) => setFilters({ ...filters, [field]: event.target.value });

  useEffect(() => {
    api.get(`/stock-movements${queryString(filters)}`).then(setMovements).catch((err) => onError(err.message));
  }, [filters]); // eslint-disable-line react-hooks/exhaustive-deps

  const totals = { IN: 0, OUT: 0, PICKING: 0 };
  movements.forEach((m) => { totals[m.movement_type] += 1; });

  return (
    <>
      <div className="toolbar">
        <label>
          Material
          <select value={filters.material_id} onChange={set('material_id')}>
            <option value="">All materials</option>
            {materials.map((m) => <option key={m.id} value={m.id}>{m.material_code} – {m.name}</option>)}
          </select>
        </label>
        <label>
          Type
          <select value={filters.type} onChange={set('type')}>
            <option value="">All types</option>
            <option value="IN">IN</option>
            <option value="OUT">OUT</option>
            <option value="PICKING">PICKING</option>
          </select>
        </label>
        <label>From<input type="date" value={filters.from} onChange={set('from')} /></label>
        <label>To<input type="date" value={filters.to} onChange={set('to')} /></label>
      </div>
      <p className="muted">
        {movements.length} movement(s): {totals.IN} IN · {totals.OUT} OUT · {totals.PICKING} PICKING
      </p>
      <MovementTable movements={movements} emptyText="No movements match the selected filters." />
    </>
  );
}

function JobReport({ onError }) {
  const [status, setStatus] = useState('');
  const [jobs, setJobs] = useState([]);

  useEffect(() => {
    api.get(`/job-orders${queryString({ status })}`).then(setJobs).catch((err) => onError(err.message));
  }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <div className="toolbar">
        <label>
          Status
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {JOB_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
      </div>
      <p className="muted">{jobs.length} job order(s)</p>
      {jobs.length === 0 ? <p className="empty">No job orders to show.</p> : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Job ID</th><th>Description</th><th>Status</th>
                <th className="num">Materials picked</th><th>Created</th><th>Last updated</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((j) => (
                <tr key={j.id}>
                  <td>{j.job_code}</td>
                  <td>{j.description || <span className="muted">—</span>}</td>
                  <td><JobStatusBadge status={j.status} /></td>
                  <td className="num">{j.picked_count} / {j.line_count}</td>
                  <td>{formatDateTime(j.created_at)}</td>
                  <td>{formatDateTime(j.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export default function ReportsPage() {
  const [report, setReport] = useState('stock');
  const [materials, setMaterials] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => { api.get('/materials').then(setMaterials).catch((err) => setError(err.message)); }, []);

  return (
    <section>
      <header className="page-header"><h1>Reports</h1></header>
      <Notice type="error" onClose={() => setError(null)}>{error}</Notice>

      <div className="tabs" role="tablist" aria-label="Report type">
        {REPORTS.map((r) => (
          <button
            key={r.id}
            type="button"
            role="tab"
            aria-selected={report === r.id}
            className={report === r.id ? 'tab tab-active' : 'tab'}
            onClick={() => setReport(r.id)}
          >
            {r.label}
          </button>
        ))}
      </div>

      <div className="card" role="tabpanel">
        {report === 'stock' && <StockReport materials={materials} />}
        {report === 'movements' && <MovementReport materials={materials} onError={setError} />}
        {report === 'jobs' && <JobReport onError={setError} />}
      </div>
    </section>
  );
}
