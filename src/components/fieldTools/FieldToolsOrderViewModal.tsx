import { useEffect, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { FieldOrderInvoiceEditor } from "./FieldOrderInvoiceEditor";
import { LastMinAmountEditor } from "./LastMinAmountEditor";
import type { FieldOrderMoney } from "../../lib/fieldToolsPoTracker";
import { LastMinPaintEditor } from "./LastMinPaintEditor";
import { ReceiptImageViewer } from "./ReceiptImageViewer";
import {
  deleteOrderReceiptImage,
  getFieldToolsOrder,
  listOrderReceiptImages,
  setOrderPaperReceipt,
  type OrderReceiptImage,
} from "../../lib/fieldToolsPoTracker";
import {
  buildOrderDetailGroups,
  buildOrderDetailRows,
  countCartGroups,
  orderHaulOffPhotoSrc,
  orderTypeLabel,
  resolvePoViewScope,
} from "../../lib/fieldToolsOrderView";
import type { FieldToolsOrder } from "../../types/fieldToolsOrder";

type Props = {
  orderId: string;
  poNumber: string;
  dispatchType: string;
  vendorLabel: string;
  receivedField: boolean;
  completed: boolean;
  hasReceipt: boolean;
  trackingBusy?: boolean;
  onToggleReceived: (next: boolean) => void;
  onToggleCompleted: (next: boolean) => void;
  onClose: () => void;
  onReceiptCount?: (count: number) => void;
  onPaperReceipt?: (paperReceiptAt: string | null, paperReceiptBy: string) => void;
  projectId?: string;
  canEditPaint?: boolean;
  onPaintSaved?: (entered: boolean) => void;
  onAmountSaved?: () => void;
  onFieldInvoiceSaved?: (money: FieldOrderMoney) => void;
};

const RECEIPT_ORDER_TYPES = new Set(["field_request", "job_scope_kit", "last_min"]);

function formatSubmittedAt(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function FieldToolsOrderViewModal({
  orderId,
  poNumber,
  dispatchType,
  vendorLabel,
  receivedField,
  completed,
  hasReceipt,
  trackingBusy,
  onToggleReceived,
  onToggleCompleted,
  onClose,
  onReceiptCount,
  onPaperReceipt,
  projectId,
  canEditPaint = false,
  onPaintSaved,
  onAmountSaved,
  onFieldInvoiceSaved,
}: Props) {
  const { isAdmin } = useAuth();
  const [order, setOrder] = useState<FieldToolsOrder | null>(null);
  const [paperBusy, setPaperBusy] = useState(false);
  const [paperError, setPaperError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [receipts, setReceipts] = useState<OrderReceiptImage[]>([]);
  const [receiptsLoading, setReceiptsLoading] = useState(false);
  const [receiptsError, setReceiptsError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void getFieldToolsOrder(orderId)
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
  }, [orderId]);

  const isLastMin = order?.order_type === "last_min";
  const isFieldOrder = order?.order_type === "field_request" || order?.order_type === "pm_order";
  const expectReceipt = isLastMin || hasReceipt;

  useEffect(() => {
    let cancelled = false;
    setReceipts([]);
    setReceiptsLoading(true);
    setReceiptsError(null);
    void listOrderReceiptImages(orderId)
      .then((rows) => {
        if (!cancelled) setReceipts(rows);
      })
      .catch((e) => {
        if (!cancelled) setReceiptsError(e instanceof Error ? e.message : "Could not load the receipt.");
      })
      .finally(() => {
        if (!cancelled) setReceiptsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [orderId]);

  async function togglePaperReceipt(next: boolean) {
    if (!order || paperBusy) return;
    setPaperBusy(true);
    setPaperError(null);
    try {
      const saved = await setOrderPaperReceipt(order.id, next);
      setOrder((current) =>
        current ? { ...current, paper_receipt_at: saved.paperReceiptAt, paper_receipt_by: saved.paperReceiptBy } : current,
      );
      onPaperReceipt?.(saved.paperReceiptAt, saved.paperReceiptBy);
    } catch (e) {
      setPaperError(e instanceof Error ? e.message : "Could not update the paper receipt.");
    } finally {
      setPaperBusy(false);
    }
  }

  async function deleteReceipt(receiptId: string) {
    await deleteOrderReceiptImage(receiptId);
    const next = receipts.filter((row) => row.id !== receiptId);
    setReceipts(next);
    onReceiptCount?.(next.length);
  }

  const scope = order
    ? resolvePoViewScope({ dispatchType, vendorLabel, payload: order.payload ?? {} })
    : "all";
  const groups = order ? buildOrderDetailGroups(order, scope) : [];
  const detailRows = order ? buildOrderDetailRows(order, scope) : [];
  const totalItems = countCartGroups(groups);
  const haulOffPhoto = order && (scope === "all" || scope === "haul_off") ? orderHaulOffPhotoSrc(order) : null;

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className={`modal card stack field-tools-order-modal${expectReceipt || receipts.length > 0 ? " field-tools-order-modal-wide" : ""}`}
        role="dialog"
        aria-labelledby="field-tools-order-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="row-between wrap">
          <div>
            <h3 id="field-tools-order-title">PO# {poNumber}</h3>
            {order && (
              <p className="muted small">
                {order.job_number}
                {order.job_name ? ` — ${order.job_name}` : ""} · {orderTypeLabel(order.order_type)}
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
          {order && RECEIPT_ORDER_TYPES.has(order.order_type) ? (
            <label className="field-tools-order-tracking-check" title="The worker turned in the paper receipt instead of uploading a photo">
              <input
                type="checkbox"
                checked={Boolean(order.paper_receipt_at)}
                disabled={paperBusy}
                onChange={(e) => void togglePaperReceipt(e.target.checked)}
              />
              <span>Paper receipt at office</span>
            </label>
          ) : null}
        </div>
        {order?.paper_receipt_at ? (
          <p className="muted small field-tools-paper-receipt-note">
            Paper receipt marked {formatSubmittedAt(order.paper_receipt_at)}
            {order.paper_receipt_by ? ` by ${order.paper_receipt_by}` : ""}. No receipt photo reminders for this order.
          </p>
        ) : null}
        {paperError ? <div className="banner banner-error">{paperError}</div> : null}

        {order && !loading && isFieldOrder ? (
          <FieldOrderInvoiceEditor
            key={order.id}
            orderId={order.id}
            jobNumber={order.job_number}
            canEdit={canEditPaint}
            onSaved={(money) => onFieldInvoiceSaved?.(money)}
          />
        ) : null}

        {order && !loading && isLastMin && canEditPaint ? (
          <LastMinAmountEditor
            key={order.id}
            orderId={order.id}
            payload={order.payload}
            canEdit={canEditPaint}
            onSaved={(amount) => {
              setOrder((current) => {
                if (!current) return current;
                const placed =
                  typeof current.payload.placedAmount === "string" && current.payload.placedAmount.trim()
                    ? current.payload.placedAmount
                    : typeof current.payload.amount === "string"
                      ? current.payload.amount
                      : amount;
                return { ...current, payload: { ...current.payload, amount, placedAmount: placed } };
              });
              onAmountSaved?.();
            }}
          />
        ) : null}

        {order && !loading && isLastMin && projectId && canEditPaint ? (
          <LastMinPaintEditor
            orderId={order.id}
            projectId={projectId}
            payload={order.payload}
            canEdit={canEditPaint}
            onSaved={(lines) => {
              setOrder((current) => {
                if (!current) return current;
                const lists =
                  current.payload.lists && typeof current.payload.lists === "object" && !Array.isArray(current.payload.lists)
                    ? { ...(current.payload.lists as Record<string, unknown>) }
                    : {};
                lists.paint = lines;
                const paint = lines
                  .map((line) =>
                    line && typeof line === "object" && "raw" in line ? String((line as { raw?: unknown }).raw ?? "") : "",
                  )
                  .filter(Boolean);
                return { ...current, paint, payload: { ...current.payload, lists } };
              });
              onPaintSaved?.(lines.length > 0);
            }}
          />
        ) : null}

        {order && !loading && (
          <>
            <div className="field-tools-order-meta">
              <p className="muted small">
                Submitted {formatSubmittedAt(order.created_at)} by {order.submitted_by_name || "—"}
                {order.email_status ? ` · Email ${order.email_status}` : ""}
              </p>
            </div>

            {detailRows.length > 0 && (
              <div className="field-tools-order-details">
                {detailRows.map((row) => (
                  <div key={row.label} className="field-tools-order-detail-row">
                    <div className="field-tools-order-detail-label">{row.label}</div>
                    <div className="field-tools-order-detail-value">{row.value}</div>
                  </div>
                ))}
              </div>
            )}

            {groups.length > 0 ? (
              <div className="field-tools-order-cart">
                <p className="field-tools-order-cart-title">
                  Line items · {totalItems} item{totalItems !== 1 ? "s" : ""}
                </p>
                {groups.map((group) => (
                  <div key={group.section} className="field-tools-order-group">
                    <div className="field-tools-order-group-title">{group.section}</div>
                    {group.items.map((item) => (
                      <div key={item.id} className="field-tools-order-line">
                        <div className="field-tools-order-line-main">
                          <div className="field-tools-order-line-name">{item.name}</div>
                          {item.detail && <div className="muted small">{item.detail}</div>}
                        </div>
                        {item.quantity && <div className="field-tools-order-line-qty">{item.quantity}</div>}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ) : isLastMin ? null : (
              <p className="muted">No line items recorded for this order.</p>
            )}

            {(expectReceipt || receipts.length > 0 || receiptsError) && (
              <div className="field-tools-order-cart">
                <p className="field-tools-order-cart-title">
                  Receipt{receipts.length > 1 ? "s" : ""}
                </p>
                {expectReceipt && receiptsLoading && <p className="muted small">Loading receipt…</p>}
                {receiptsError && <div className="banner banner-error">{receiptsError}</div>}
                {expectReceipt && !receiptsLoading && !receiptsError && receipts.length === 0 && (
                  <p className="muted small">
                    {order.paper_receipt_at
                      ? "The paper receipt is at the office."
                      : "No receipt was uploaded in Field Tools for this order."}
                  </p>
                )}
                <ReceiptImageViewer
                  receipts={receipts}
                  poNumber={poNumber}
                  onDelete={isAdmin ? deleteReceipt : undefined}
                />
              </div>
            )}

            {haulOffPhoto ? (
              <div className="field-tools-order-cart">
                <p className="field-tools-order-cart-title">Haul Out photo</p>
                <img
                  src={haulOffPhoto}
                  alt="Haul out location"
                  style={{ width: "100%", maxHeight: 320, objectFit: "contain", borderRadius: "var(--radius)" }}
                />
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
