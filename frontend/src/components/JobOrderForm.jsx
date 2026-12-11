import { useState } from 'react';

const emptyLine = () => ({ key: crypto.randomUUID(), material_id: '', required_quantity: '' });

// Form for creating a job order together with its required materials.
export default function JobOrderForm({ materials, onSubmit, onCancel }) {
  const [jobCode, setJobCode] = useState('');
  const [description, setDescription] = useState('');
  const [lines, setLines] = useState([emptyLine()]);
  const [saving, setSaving] = useState(false);

  const updateLine = (key, field, value) => setLines(lines.map((l) => (l.key === key ? { ...l, [field]: value } : l)));
  const chosenIds = lines.map((l) => l.material_id);

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSubmit({
        job_code: jobCode,
        description,
        materials: lines
          .filter((l) => l.material_id !== '')
          .map(({ material_id, required_quantity }) => ({ material_id, required_quantity })),
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card form" onSubmit={submit}>
      <h2>New job order</h2>
      <div className="form-grid">
        <label>
          Job ID *
          <input value={jobCode} onChange={(e) => setJobCode(e.target.value)} required maxLength={30} placeholder="e.g. JOB-1004" />
        </label>
        <label>
          Description
          <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={255} />
        </label>
      </div>

      <h3 className="subheading">Required materials</h3>
      {lines.map((line, index) => (
        <div className="line-row" key={line.key}>
          <label>
            Material {index + 1}
            <select value={line.material_id} onChange={(e) => updateLine(line.key, 'material_id', e.target.value)}>
              <option value="">Select material…</option>
              {materials.map((m) => (
                <option
                  key={m.id}
                  value={m.id}
                  disabled={chosenIds.includes(String(m.id)) && line.material_id !== String(m.id)}
                >
                  {m.material_code} – {m.name} ({m.quantity_on_hand} {m.unit} available)
                </option>
              ))}
            </select>
          </label>
          <label>
            Required quantity
            <input
              type="number"
              min="1"
              step="1"
              value={line.required_quantity}
              onChange={(e) => updateLine(line.key, 'required_quantity', e.target.value)}
              required={line.material_id !== ''}
            />
          </label>
          <button
            type="button"
            className="button-small button-danger"
            onClick={() => setLines(lines.length > 1 ? lines.filter((l) => l.key !== line.key) : [emptyLine()])}
            aria-label={`Remove material ${index + 1}`}
          >
            Remove
          </button>
        </div>
      ))}
      <button type="button" className="button-small" onClick={() => setLines([...lines, emptyLine()])}>
        + Add another material
      </button>

      <div className="form-actions">
        <button type="submit" className="button-primary" disabled={saving}>{saving ? 'Saving…' : 'Create job order'}</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
