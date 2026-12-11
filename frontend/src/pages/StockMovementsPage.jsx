import { useEffect, useState } from 'react';
import { api, queryString } from '../services/api.js';
import Notice from '../components/Notice.jsx';
import MovementTable from '../components/MovementTable.jsx';

const EMPTY_FORM = { material_id: '', movement_type: 'IN', quantity: '', reference: '' };

export default function StockMovementsPage() {
  const [materials, setMaterials] = useState([]);
  const [movements, setMovements] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [filters, setFilters] = useState({ material_id: '', type: '' });
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadMaterials = async () => setMaterials(await api.get('/materials'));
  const loadMovements = async () => setMovements(await api.get(`/stock-movements${queryString(filters)}`));

  useEffect(() => { loadMaterials().catch((err) => setError(err.message)); }, []);
  useEffect(() => { loadMovements().catch((err) => setError(err.message)); }, [filters]); // eslint-disable-line react-hooks/exhaustive-deps

  const selected = materials.find((m) => String(m.id) === form.material_id);
  const change = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  async function submit(event) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setSaving(true);
    try {
      const saved = await api.post('/stock-movements', form);
      setMessage(`Recorded ${saved.movement_type} of ${saved.quantity} ${saved.unit} for ${saved.material_code}.`);
      setForm({ ...EMPTY_FORM, movement_type: form.movement_type });
      await Promise.all([loadMaterials(), loadMovements()]);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <header className="page-header"><h1>Stock Movements</h1></header>

      <Notice type="success" onClose={() => setMessage(null)}>{message}</Notice>
      <Notice type="error" onClose={() => setError(null)}>{error}</Notice>

      <form className="card form" onSubmit={submit}>
        <h2>Record stock movement</h2>
        <div className="form-grid">
          <label>
            Movement type *
            <select name="movement_type" value={form.movement_type} onChange={change}>
              <option value="IN">IN – incoming stock</option>
              <option value="OUT">OUT – outgoing stock</option>
            </select>
          </label>
          <label>
            Material *
            <select name="material_id" value={form.material_id} onChange={change} required>
              <option value="">Select material…</option>
              {materials.map((m) => (
                <option key={m.id} value={m.id}>{m.material_code} – {m.name}</option>
              ))}
            </select>
            {selected && (
              <small>Available: {selected.quantity_on_hand} {selected.unit} · Location {selected.storage_location}</small>
            )}
          </label>
          <label>
            Quantity *
            <input
              name="quantity"
              type="number"
              min="1"
              step="1"
              max={form.movement_type === 'OUT' && selected ? selected.quantity_on_hand : undefined}
              value={form.quantity}
              onChange={change}
              required
            />
          </label>
          <label>
            Reference / note
            <input name="reference" value={form.reference} onChange={change} maxLength={100} placeholder="e.g. delivery note PO-1001" />
          </label>
        </div>
        <div className="form-actions">
          <button type="submit" className="button-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Record movement'}
          </button>
        </div>
      </form>

      <div className="card">
        <h2>Movement history</h2>
        <div className="toolbar">
          <label>
            Material
            <select value={filters.material_id} onChange={(e) => setFilters({ ...filters, material_id: e.target.value })}>
              <option value="">All materials</option>
              {materials.map((m) => <option key={m.id} value={m.id}>{m.material_code} – {m.name}</option>)}
            </select>
          </label>
          <label>
            Type
            <select value={filters.type} onChange={(e) => setFilters({ ...filters, type: e.target.value })}>
              <option value="">All types</option>
              <option value="IN">IN</option>
              <option value="OUT">OUT</option>
              <option value="PICKING">PICKING</option>
            </select>
          </label>
        </div>
        <MovementTable movements={movements} emptyText="No movements match the selected filters." />
      </div>
    </section>
  );
}
