import { useEffect, useState } from "react";
import {
  getMaterialOrderPoView,
  materialOrderScopeLabel,
  type MaterialOrderPoView,
} from "../../lib/materialOrderPo";

type Props = {
  poId: string;
  poNumber: string;
  receivedField: boolean;
  completed: boolean;
  trackingBusy?: boolean;
  onToggleReceived: (next: boolean) => void;
  onToggleCompleted: (next: boolean) => void;
  onClose: () => void;
};

function formatSubmittedAt(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function MaterialOrderPoViewModal({
  poId,
  poNumber,
  receivedField,
  completed,
  trackingBusy,
  onToggleReceived,
  onToggleCompleted,
  onClose,
}: Props) {
  const [order, setOrder] = useState<MaterialOrderPoView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void getMaterialOrderPoView(poId)
      .then((data) => {
        if (!cancelled) setOrder(data);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not load order.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [poId]);

  const items = order?.orderedItems ?? [];

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal card stack field-tools-order-modal"
        role="dialog"
        aria-labelledby="material-order-po-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="row-between wrap">
          <div>
            <h3 id="material-order-po-title">PO# {poNumber}</h3>
            {order && (
              <p className="muted small">
                {order.jobNumber}
                {order.jobName ? ` — ${order.jobName}` : ""} · {materialOrderScopeLabel(order.scope)}
              </p>
            )}
          </div>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
        </div>

        {loading && <p className="muted">Loading order…</p>}
        {error && <div className="banner banner-error">{error}</div>}

        <div className="field-tools-order-tracking">
          <label className="field-tools-order-tracking-check">
            <input
              type="checkbox"
              checked={receivedField}
              disabled={trackingBusy}
              onChange={(e) => onToggleReceived(e.target.checked)}
            />
            <span>Received Field</span>
          </label>
          <label className="field-tools-order-tracking-check">
            <input
              type="checkbox"
              checked={completed}
              disabled={trackingBusy}
              onChange={(e) => onToggleCompleted(e.target.checked)}
            />
            <span>Completed</span>
          </label>
        </div>

        {order && !loading && (
          <>
            <div className="field-tools-order-meta">
              <p className="muted small">
                Submitted {formatSubmittedAt(order.createdAt)} by {order.createdByName || "—"}
              </p>
            </div>

            <div className="field-tools-order-details">
              {order.vendorLabel ? (
                <div className="field-tools-order-detail-row">
                  <div className="field-tools-order-detail-label">Vendor</div>
                  <div className="field-tools-order-detail-value">{order.vendorLabel}</div>
                </div>
              ) : null}
              {order.deliveryAddress ? (
                <div className="field-tools-order-detail-row">
                  <div className="field-tools-order-detail-label">Delivery</div>
                  <div className="field-tools-order-detail-value">{order.deliveryAddress}</div>
                </div>
              ) : null}
            </div>

            {items.length > 0 ? (
              <div className="field-tools-order-cart">
                <p className="field-tools-order-cart-title">
                  Line items · {items.length} item{items.length !== 1 ? "s" : ""}
                </p>
                {order.itemsFromCurrentOrder ? (
                  <p className="muted small">These items are from the material order.</p>
                ) : null}
                <div className="field-tools-order-group">
                  <div className="field-tools-order-group-title">{materialOrderScopeLabel(order.scope)}</div>
                  {items.map((item, index) => (
                    <div key={`${item.name}-${index}`} className="field-tools-order-line">
                      <div className="field-tools-order-line-main">
                        <div className="field-tools-order-line-name">{item.name}</div>
                        {item.detail ? <div className="muted small">{item.detail}</div> : null}
                      </div>
                      {item.quantity ? <div className="field-tools-order-line-qty">{item.quantity}</div> : null}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="muted">No line items recorded for this order.</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
