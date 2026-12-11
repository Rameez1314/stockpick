import { useEffect, useRef, useState } from 'react';
import { api, formatDateTime } from '../services/api.js';
import Notice from '../components/Notice.jsx';
import JobStatusBadge from '../components/JobStatusBadge.jsx';

// One row of the picking list with its own confirm controls.
function PickingRow({ line, disabled, onConfirm }) {
  const [quantity, setQuantity] = useState('');
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const shortBy = line.required_quantity - line.quantity_on_hand;

  async function confirm() {
    setBusy(true);
    try {
      await onConfirm(line, quantity);
    } finally {
      setBusy(false);
    }
  }

  return (
    <tr>
      <td>{line.material_code} – {line.material_name}</td>
      <td><strong>{line.storage_location}</strong></td>
      <td className="num">{line.required_quantity} {line.unit}</td>
      <td className="num">{line.picked ? '—' : `${line.quantity_on_hand} ${line.unit}`}</td>
      <td>
        {line.picked ? (
          <span className="badge badge-ok">Picked {line.picked_quantity} {line.unit} · {formatDateTime(line.picked_at)}</span>
        ) : !line.enough_stock ? (
          <span className="badge badge-error">Insufficient stock (short {shortBy} {line.unit})</span>
        ) : (
          <span className="badge badge-neutral">Ready to pick</span>
        )}
      </td>
      <td>
        {!line.picked && (
          <div className="pick-controls">
            <label>
              <span className="visually-hidden">Picked quantity for {line.material_code}</span>
              <input
                type="number"
                min="1"
                step="1"
                placeholder={String(line.required_quantity)}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                disabled={disabled || !line.enough_stock}
              />
            </label>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => setChecked(e.target.checked)}
                disabled={disabled || !line.enough_stock}
              />
              Picked from {line.storage_location}
            </label>
            <button
              type="button"
              className="button-primary button-small"
              onClick={confirm}
              disabled={disabled || busy || !checked || quantity === '' || !line.enough_stock}
            >
              {busy ? 'Confirming…' : 'Confirm pick'}
            </button>
          </div>
        )}
      </td>
    </tr>
  );
}

export default function PickingPage() {
  const [jobs, setJobs] = useState([]);
  const [jobId, setJobId] = useState('');
  const [job, setJob] = useState(null);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  // One confirmation key per line, reused for retries so a repeated request
  // is recognised by the server and never deducts stock twice.
  const confirmationKeys = useRef({});

  const loadJobs = () => api.get('/job-orders').then(setJobs);

  useEffect(() => { loadJobs().catch((err) => setError(err.message)); }, []);

  useEffect(() => {
    setJob(null);
    if (!jobId) return;
    api.get(`/job-orders/${jobId}`).then(setJob).catch((err) => setError(err.message));
  }, [jobId]);

  async function confirmLine(line, quantity) {
    setError(null);
    setMessage(null);
    confirmationKeys.current[line.id] ??= crypto.randomUUID();
    try {
      const result = await api.post('/picking/confirm', {
        job_order_material_id: line.id,
        picked_quantity: quantity,
        confirmation_key: confirmationKeys.current[line.id],
      });
      setJob(result.job);
      setMessage(result.already_confirmed
        ? `${line.material_code} was already confirmed – stock was not deducted again.`
        : `Picked ${result.picking.quantity} ${line.unit} of ${line.material_code}. Stock updated.`);
      await loadJobs();
    } catch (err) {
      setError(err.message);
      // Refresh so the list shows current stock after a rejected confirmation.
      setJob(await api.get(`/job-orders/${jobId}`).catch(() => job));
    }
  }

  const openJobs = jobs.filter((j) => j.status !== 'Completed');
  const completedJobs = jobs.filter((j) => j.status === 'Completed');
  const isCompleted = job?.status === 'Completed';
  const allPicked = job && job.line_count > 0 && job.picked_count === job.line_count;

  return (
    <section>
      <header className="page-header"><h1>Material Picking</h1></header>

      <Notice type="success" onClose={() => setMessage(null)}>{message}</Notice>
      <Notice type="error" onClose={() => setError(null)}>{error}</Notice>

      <div className="card">
        <div className="toolbar">
          <label className="search">
            Job order
            <select value={jobId} onChange={(e) => { setJobId(e.target.value); setMessage(null); setError(null); }}>
              <option value="">Select a job order…</option>
              <optgroup label="Open">
                {openJobs.map((j) => (
                  <option key={j.id} value={j.id}>{j.job_code} – {j.status} ({j.picked_count}/{j.line_count} picked)</option>
                ))}
              </optgroup>
              {completedJobs.length > 0 && (
                <optgroup label="Completed">
                  {completedJobs.map((j) => <option key={j.id} value={j.id}>{j.job_code} – Completed</option>)}
                </optgroup>
              )}
            </select>
          </label>
        </div>
        <p className="muted">
          Pick each material in full from its storage location, enter the picked quantity, tick the check box and confirm.
          Stock is deducted only after a successful confirmation.
        </p>
      </div>

      {job && (
        <div className="card">
          <h2>
            Picking list for {job.job_code} <JobStatusBadge status={job.status} />
          </h2>
          {job.description && <p>{job.description}</p>}
          {isCompleted && <p className="muted">This job order is completed. Picking is closed.</p>}
          {allPicked && !isCompleted && (
            <p className="muted">All materials are picked. You can mark the job as Completed on the Job Orders page.</p>
          )}
          {job.materials.length === 0 ? (
            <p className="empty">This job order has no materials assigned.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Material</th>
                    <th>Location</th>
                    <th className="num">Required</th>
                    <th className="num">Available</th>
                    <th>Status</th>
                    <th>Confirm</th>
                  </tr>
                </thead>
                <tbody>
                  {job.materials.map((line) => (
                    <PickingRow key={line.id} line={line} disabled={isCompleted} onConfirm={confirmLine} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
