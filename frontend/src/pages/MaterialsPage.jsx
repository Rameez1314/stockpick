import { useEffect, useState } from 'react';
import { api, queryString } from '../services/api.js';
import MaterialForm from '../components/MaterialForm.jsx';
import Notice from '../components/Notice.jsx';
import StockBadge from '../components/StockBadge.jsx';

export default function MaterialsPage() {
  const [materials, setMaterials] = useState([]);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null); // null = closed, 'new' or a material
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  async function load(term = search) {
    try {
      setMaterials(await api.get(`/materials${queryString({ search: term })}`));
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => load(search), 250);
    return () => clearTimeout(timer);
  }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save(values) {
    setError(null);
    try {
      const saved = editing === 'new'
        ? await api.post('/materials', values)
        : await api.put(`/materials/${editing.id}`, values);
      setMessage(`Material ${saved.material_code} ${editing === 'new' ? 'added' : 'updated'}.`);
      setEditing(null);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section>
      <header className="page-header">
        <h1>Materials</h1>
        {!editing && (
          <button type="button" className="button-primary" onClick={() => { setMessage(null); setEditing('new'); }}>
            + Add material
          </button>
        )}
      </header>

      <Notice type="success" onClose={() => setMessage(null)}>{message}</Notice>
      <Notice type="error" onClose={() => setError(null)}>{error}</Notice>

      {editing && (
        <MaterialForm
          key={editing === 'new' ? 'new' : editing.id}
          material={editing === 'new' ? null : editing}
          onSubmit={save}
          onCancel={() => { setEditing(null); setError(null); }}
        />
      )}

      <div className="card">
        <div className="toolbar">
          <label className="search">
            Search materials
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Material ID or name"
            />
          </label>
        </div>

        {loading ? <p>Loading…</p> : materials.length === 0 ? (
          <p className="empty">{search ? 'No materials match your search.' : 'No materials yet. Add the first one.'}</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Material ID</th>
                  <th>Name</th>
                  <th>Unit</th>
                  <th className="num">Available</th>
                  <th className="num">Minimum</th>
                  <th>Location</th>
                  <th>Status</th>
                  <th><span className="visually-hidden">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {materials.map((m) => (
                  <tr key={m.id}>
                    <td>{m.material_code}</td>
                    <td>{m.name}</td>
                    <td>{m.unit}</td>
                    <td className="num">{m.quantity_on_hand}</td>
                    <td className="num">{m.minimum_stock_level}</td>
                    <td>{m.storage_location}</td>
                    <td><StockBadge material={m} /></td>
                    <td>
                      <button type="button" className="button-small" onClick={() => { setMessage(null); setEditing(m); }}>
                        Edit
                      </button>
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
