import { useEffect, useState } from 'react';
import { api, formatDateTime, queryString } from '../services/api.js';
import Notice from '../components/Notice.jsx';
import JobOrderForm from '../components/JobOrderForm.jsx';
import JobOrderDetails from '../components/JobOrderDetails.jsx';
import JobStatusBadge, { JOB_STATUSES } from '../components/JobStatusBadge.jsx';

export default function JobOrdersPage() {
  const [jobs, setJobs] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState(null);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  const loadJobs = async () => setJobs(await api.get(`/job-orders${queryString({ status: statusFilter })}`));

  useEffect(() => { api.get('/materials').then(setMaterials).catch((err) => setError(err.message)); }, []);
  useEffect(() => { loadJobs().catch((err) => setError(err.message)); }, [statusFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  // Runs an API action, shows the result, refreshes the list and the open job.
  async function run(action, successText) {
    setError(null);
    setMessage(null);
    try {
      const job = await action();
      setMessage(successText(job));
      setSelected(job);
      await loadJobs();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  }

  async function open(job) {
    setMessage(null);
    setCreating(false);
    try {
      setSelected(await api.get(`/job-orders/${job.id}`));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section>
      <header className="page-header">
        <h1>Job Orders</h1>
        {!creating && (
          <button type="button" className="button-primary" onClick={() => { setCreating(true); setSelected(null); setMessage(null); }}>
            + New job order
          </button>
        )}
      </header>

      <Notice type="success" onClose={() => setMessage(null)}>{message}</Notice>
      <Notice type="error" onClose={() => setError(null)}>{error}</Notice>

      {creating && (
        <JobOrderForm
          materials={materials}
          onCancel={() => { setCreating(false); setError(null); }}
          onSubmit={async (values) => {
            if (await run(() => api.post('/job-orders', values), (job) => `Job order ${job.job_code} created.`)) setCreating(false);
          }}
        />
      )}

      {selected && (
        <JobOrderDetails
          key={`${selected.id}-${selected.status}`}
          job={selected}
          materials={materials}
          onClose={() => setSelected(null)}
          onAddMaterial={(line) => run(() => api.post(`/job-orders/${selected.id}/materials`, line), () => 'Material added to job order.')}
          onRemoveMaterial={(line) => run(
            () => api.del(`/job-orders/${selected.id}/materials/${line.id}`),
            () => `${line.material_code} removed from job order.`,
          )}
          onChangeStatus={(status) => run(
            () => api.patch(`/job-orders/${selected.id}/status`, { status }),
            (job) => `Status of ${job.job_code} changed to ${job.status}.`,
          )}
        />
      )}

      <div className="card">
        <div className="toolbar">
          <label>
            Status
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All statuses</option>
              {JOB_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
        </div>
        {jobs.length === 0 ? (
          <p className="empty">{statusFilter ? 'No job orders with this status.' : 'No job orders yet.'}</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Job ID</th>
                  <th>Description</th>
                  <th>Status</th>
                  <th className="num">Materials picked</th>
                  <th>Created</th>
                  <th><span className="visually-hidden">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => (
                  <tr key={job.id}>
                    <td>{job.job_code}</td>
                    <td>{job.description || <span className="muted">—</span>}</td>
                    <td><JobStatusBadge status={job.status} /></td>
                    <td className="num">{job.picked_count} / {job.line_count}</td>
                    <td>{formatDateTime(job.created_at)}</td>
                    <td>
                      <button type="button" className="button-small" onClick={() => open(job)}>View</button>
                    </td>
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
