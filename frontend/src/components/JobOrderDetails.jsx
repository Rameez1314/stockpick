import { useState } from 'react';
import JobStatusBadge, { JOB_STATUSES } from './JobStatusBadge.jsx';
import { formatDateTime } from '../services/api.js';

// Shows one job order: its materials, a form to add more, and status control.
export default function JobOrderDetails({ job, materials, onAddMaterial, onRemoveMaterial, onChangeStatus, onClose }) {
  const [newLine, setNewLine] = useState({ material_id: '', required_quantity: '' });
  const [status, setStatus] = useState(job.status);
  const isCompleted = job.status === 'Completed';
  const usedIds = job.materials.map((l) => l.material_id);

  async function addMaterial(event) {
    event.preventDefault();
    if (await onAddMaterial(newLine)) setNewLine({ material_id: '', required_quantity: '' });
  }

  return (
    <div className="card">
      <div className="page-header">
        <h2>
          {job.job_code} <JobStatusBadge status={job.status} />
        </h2>
        <button type="button" className="button-small" onClick={onClose}>Close</button>
      </div>
      <p>{job.description || <span className="muted">No description</span>}</p>
      <p className="muted">Created {formatDateTime(job.created_at)} · {job.picked_count} of {job.line_count} materials picked</p>

      <div className="toolbar">
        <label>
          Job status
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {JOB_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <button type="button" onClick={() => onChangeStatus(status)} disabled={status === job.status}>
          Update status
        </button>
      </div>

      {job.materials.length === 0 ? (
        <p className="empty">No materials assigned yet.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Material</th>
                <th>Location</th>
                <th className="num">Required</th>
                <th className="num">Available</th>
                <th>Picking</th>
                <th><span className="visually-hidden">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {job.materials.map((line) => (
                <tr key={line.id}>
                  <td>{line.material_code} – {line.material_name}</td>
                  <td>{line.storage_location}</td>
                  <td className="num">{line.required_quantity} {line.unit}</td>
                  <td className="num">{line.quantity_on_hand} {line.unit}</td>
                  <td>
                    {line.picked
                      ? <span className="badge badge-ok">Picked</span>
                      : <span className="badge badge-neutral">Not picked</span>}
                  </td>
                  <td>
                    {!line.picked && !isCompleted && (
                      <button type="button" className="button-small button-danger" onClick={() => onRemoveMaterial(line)}>
                        Remove
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!isCompleted && (
        <form className="toolbar add-line" onSubmit={addMaterial}>
          <label>
            Add material
            <select value={newLine.material_id} onChange={(e) => setNewLine({ ...newLine, material_id: e.target.value })} required>
              <option value="">Select material…</option>
              {materials.filter((m) => !usedIds.includes(m.id)).map((m) => (
                <option key={m.id} value={m.id}>{m.material_code} – {m.name}</option>
              ))}
            </select>
          </label>
          <label>
            Required quantity
            <input
              type="number"
              min="1"
              step="1"
              value={newLine.required_quantity}
              onChange={(e) => setNewLine({ ...newLine, required_quantity: e.target.value })}
              required
            />
          </label>
          <button type="submit">Add to job</button>
        </form>
      )}
    </div>
  );
}
