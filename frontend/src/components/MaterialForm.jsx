import { useState } from 'react';

const EMPTY = {
  material_code: '', name: '', unit: 'pcs', quantity_on_hand: '0', storage_location: '', minimum_stock_level: '0',
};

// Used for both "Add material" and "Edit material". When editing, the stock
// quantity is read-only: it may only change through stock movements or picking.
export default function MaterialForm({ material, onSubmit, onCancel }) {
  const isEdit = Boolean(material);
  const [values, setValues] = useState(() => (isEdit
    ? { ...material, quantity_on_hand: String(material.quantity_on_hand), minimum_stock_level: String(material.minimum_stock_level) }
    : EMPTY));
  const [saving, setSaving] = useState(false);

  const change = (event) => setValues({ ...values, [event.target.name]: event.target.value });

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSubmit(values);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card form" onSubmit={submit}>
      <h2>{isEdit ? `Edit material ${material.material_code}` : 'Add material'}</h2>
      <div className="form-grid">
        <label>
          Material ID *
          <input name="material_code" value={values.material_code} onChange={change} required maxLength={30} />
        </label>
        <label>
          Name *
          <input name="name" value={values.name} onChange={change} required maxLength={100} />
        </label>
        <label>
          Unit *
          <input name="unit" value={values.unit} onChange={change} required maxLength={20} placeholder="pcs, box, can..." />
        </label>
        <label>
          Storage location *
          <input name="storage_location" value={values.storage_location} onChange={change} required maxLength={50} />
        </label>
        <label>
          {isEdit ? 'Available quantity' : 'Initial quantity *'}
          <input
            name="quantity_on_hand"
            type="number"
            min="0"
            step="1"
            value={values.quantity_on_hand}
            onChange={change}
            required
            disabled={isEdit}
            aria-describedby={isEdit ? 'qty-help' : undefined}
          />
          {isEdit && <small id="qty-help">Change stock through Stock Movements or Picking.</small>}
        </label>
        <label>
          Minimum stock level *
          <input name="minimum_stock_level" type="number" min="0" step="1" value={values.minimum_stock_level} onChange={change} required />
        </label>
      </div>
      <div className="form-actions">
        <button type="submit" className="button-primary" disabled={saving}>
          {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add material'}
        </button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
