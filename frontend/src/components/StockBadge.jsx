export default function StockBadge({ material }) {
  return material.is_low_stock
    ? <span className="badge badge-warning">Low stock</span>
    : <span className="badge badge-ok">OK</span>;
}
