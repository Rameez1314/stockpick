const STATUS_BADGES = { Planned: 'badge-neutral', 'In Progress': 'badge-info', Completed: 'badge-ok' };

export const JOB_STATUSES = Object.keys(STATUS_BADGES);

export default function JobStatusBadge({ status }) {
  return <span className={`badge ${STATUS_BADGES[status]}`}>{status}</span>;
}
