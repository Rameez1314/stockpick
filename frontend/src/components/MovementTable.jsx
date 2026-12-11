import { formatDateTime } from '../services/api.js';

const TYPE_BADGES = { IN: 'badge-ok', OUT: 'badge-warning', PICKING: 'badge-info' };

export default function MovementTable({ movements, emptyText = 'No stock movements recorded yet.' }) {
  if (movements.length === 0) return <p className="empty">{emptyText}</p>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Date / time</th>
            <th>Material</th>
            <th>Type</th>
            <th className="num">Quantity</th>
            <th>Reference</th>
          </tr>
        </thead>
        <tbody>
          {movements.map((m) => (
            <tr key={m.id}>
              <td>{formatDateTime(m.created_at)}</td>
              <td>{m.material_code} – {m.material_name}</td>
              <td><span className={`badge ${TYPE_BADGES[m.movement_type]}`}>{m.movement_type}</span></td>
              <td className="num">{m.movement_type === 'IN' ? '+' : '−'}{m.quantity} {m.unit}</td>
              <td>{m.reference || <span className="muted">—</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
