import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useLetterhead } from "../../contexts/LetterheadContext";
import {
  DEFAULT_EMAIL_SIGNATURE,
  resolveEmailSignatureLogoUrl,
  type EmailSignatureSettings,
} from "../../lib/emailSignature";
import {
  composeEmailButtonLabel,
  loadPaintUserSettings,
  type ComposeEmailMethod,
} from "../../lib/paintUserSettings";
import { copyHtmlToClipboard, openGmailComposeWithHtml } from "../../lib/paintVendorEmail";
import {
  buildWcSampleOrderHtmlBody,
  buildWcSampleOrderPlainBody,
  buildWcSampleOrderSubject,
  type WcSampleOrderItem,
} from "../../lib/wcSampleOrderEmail";
import type { MaterialVendor } from "../../types/contactDirectory";

type Props = {
  jobNumber: string;
  jobName: string;
  jobLocation: string;
  architect: string;
  /** From Job Setup architect address fields. */
  specifierAddress?: string;
  /** ICBI PM from Job Setup. */
  pmName?: string;
  items: WcSampleOrderItem[];
  vendors: MaterialVendor[];
  onOrderChange: (sourceIndexes: number[], order: boolean) => void;
  onClose: () => void;
};

function itemMark(item: WcSampleOrderItem, index: number): string {
  if (item.scope === "FRP" && item.qtyOrLabel.trim()) return item.qtyOrLabel.trim();
  return String(index + 1);
}

function itemName(item: WcSampleOrderItem): string {
  return item.color.trim() || item.product.trim() || "Item";
}

function itemMeta(item: WcSampleOrderItem): string {
  const bits = [item.manufacturer.trim(), item.product.trim()].filter(Boolean);
  if (item.scope === "FRP") bits.unshift("FRP");
  if (item.scope === "Wallcovering" && item.qtyOrLabel.trim()) bits.push(`Qty ${item.qtyOrLabel.trim()}`);
  return bits.join(" · ") || "No product";
}

export function WcOrderSamplesModal({
  jobNumber,
  jobName,
  jobLocation,
  architect,
  specifierAddress = "",
  pmName = "",
  items,
  vendors,
  onOrderChange,
  onClose,
}: Props) {
  const { user } = useAuth();
  const { settings, branding } = useLetterhead();
  const companyAddress = (settings.company_address || branding.companyAddress || "")
    .trim()
    .replace(/\s*\n\s*/g, ", ");
  const [vendorIdx, setVendorIdx] = useState<number | "">("");
  const [address, setAddress] = useState(companyAddress);
  const [qty, setQty] = useState(6);
  const [selected, setSelected] = useState<Set<number>>(
    () => new Set(items.flatMap((item, index) => (item.order ? [index] : []))),
  );
  const [includeSignature, setIncludeSignature] = useState(false);
  const [signature, setSignature] = useState<EmailSignatureSettings>(DEFAULT_EMAIL_SIGNATURE);
  const [composeEmailMethod, setComposeEmailMethod] = useState<ComposeEmailMethod>("gmail");
  const [message, setMessage] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    if (companyAddress && !address.trim()) setAddress(companyAddress);
  }, [companyAddress, address]);

  useEffect(() => {
    if (!user?.id) return;
    void loadPaintUserSettings(user.id).then((saved) => {
      setComposeEmailMethod(saved.compose_email_method);
      setSignature(saved.signature);
    });
  }, [user?.id]);

  const vendor = vendorIdx === "" ? undefined : vendors[vendorIdx];
  const chosenCount = items.filter((_, index) => selected.has(index)).length;
  const activeSignature = includeSignature ? signature : undefined;
  const logoUrl = resolveEmailSignatureLogoUrl(signature, "", settings.logo_url, branding.logoUrl);
  const subject = buildWcSampleOrderSubject(jobNumber, jobName);

  const email = useMemo(() => {
    const picked = items.filter((_, index) => selected.has(index));
    if (!vendor || !picked.length) return null;
    const params = {
      vendor: vendor.name || vendor.products || "Team",
      jobNumber: jobNumber.trim(),
      jobName: jobName.trim(),
      jobLocation: jobLocation.trim(),
      architect: architect.trim(),
      specifierAddress: specifierAddress.trim(),
      shippingAddress: address,
      pmName: pmName.trim(),
      items: picked,
      qty,
      signature: activeSignature,
      logoUrl,
    };
    return {
      plain: buildWcSampleOrderPlainBody(params),
      html: buildWcSampleOrderHtmlBody(params),
    };
  }, [
    vendor,
    items,
    selected,
    jobNumber,
    jobName,
    jobLocation,
    architect,
    specifierAddress,
    address,
    pmName,
    qty,
    activeSignature,
    logoUrl,
  ]);

  function setOrder(index: number, order: boolean) {
    const item = items[index];
    if (!item) return;
    setSelected((current) => {
      const next = new Set(current);
      if (order) next.add(index);
      else next.delete(index);
      return next;
    });
    onOrderChange([item.sourceIndex], order);
  }

  function toggle(index: number) {
    setOrder(index, !selected.has(index));
  }

  function setAllOrders(order: boolean) {
    setSelected(order ? new Set(items.map((_, index) => index)) : new Set());
    onOrderChange(
      items.map((item) => item.sourceIndex),
      order,
    );
  }

  async function copyHtml() {
    if (!email) return;
    await copyHtmlToClipboard(email.html, email.plain);
    setMessage("HTML copied — paste into your email body.");
  }

  async function openCompose() {
    if (!vendor || !email) return;
    setOpening(true);
    setMessage(null);
    try {
      const to = vendor.email.trim() ? [vendor.email.trim()] : [];
      await openGmailComposeWithHtml({
        to,
        cc: [],
        subject,
        htmlBody: email.html,
        plainFallback: email.plain,
        logoUrl: includeSignature ? logoUrl : undefined,
        logoMaxWidthPx: includeSignature ? signature.logo_max_width_px : undefined,
        method: composeEmailMethod,
      });
      setMessage(
        composeEmailMethod === "mailto"
          ? "Opened in your mail app — paste HTML into the body if needed."
          : "Gmail opened — paste HTML into the body (Ctrl+V).",
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not open compose.");
    } finally {
      setOpening(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal card ob-dialog"
        role="dialog"
        aria-labelledby="wc-samples-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="ob-head">
          <div>
            <h2 id="wc-samples-title">Order samples</h2>
            <p>{[jobName.trim() || "Project", "Mailed samples"].join(" · ")}</p>
          </div>
          <button type="button" className="ob-close" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="ob-field">
          <span>To</span>
          <select
            value={vendorIdx}
            disabled={!vendors.length}
            aria-label="Vendor"
            onChange={(event) => {
              const next = event.target.value;
              setVendorIdx(next === "" ? "" : Number(next));
            }}
          >
            <option value="">{vendors.length ? "Select vendor…" : "No material vendors in Settings"}</option>
            {vendors.map((row, index) => (
              <option key={`${row.email}-${row.name}-${index}`} value={index}>
                {row.name}
                {row.products.trim() ? ` (${row.products.trim()})` : ""}
                {row.email.trim() ? ` — ${row.email.trim()}` : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="ob-field">
          <span>Ship</span>
          <input
            aria-label="Ship samples to"
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            placeholder="Office address"
          />
        </div>

        <div className="ob-field">
          <span>Qty</span>
          <input
            aria-label="Samples of each item"
            type="number"
            min={1}
            value={qty}
            onChange={(event) => setQty(Math.max(1, Number(event.target.value) || 1))}
          />
        </div>

        <section className="ob-colors">
          <div className="ob-colors-head">
            <p>
              <strong>Items</strong>
              <span>
                {chosenCount} of {items.length} selected
              </span>
            </p>
            <div className="ob-colors-actions">
              <button type="button" onClick={() => setAllOrders(true)}>
                Select all
              </button>
              <button type="button" onClick={() => setAllOrders(false)}>
                None
              </button>
            </div>
          </div>
          <div className="ob-color-list" role="list">
            {items.length === 0 ? (
              <p className="muted small">No items on this list yet.</p>
            ) : (
              items.map((item, index) => (
                <label key={`wc-sample-${index}`} className="ob-color" role="listitem">
                  <input type="checkbox" checked={selected.has(index)} onChange={() => toggle(index)} />
                  <span className="ob-letter">{itemMark(item, index)}</span>
                  <span className="ob-color-copy">
                    <span className="ob-color-name">{itemName(item)}</span>
                    <span className="ob-color-meta">{itemMeta(item)}</span>
                  </span>
                </label>
              ))
            )}
          </div>
        </section>

        <div className="ob-sign-row">
          <button
            type="button"
            role="switch"
            className={`sched-toggle${includeSignature ? " is-on" : ""}`}
            aria-checked={includeSignature}
            aria-label="Include my email signature"
            onClick={() => setIncludeSignature((on) => !on)}
          >
            <span className="sched-toggle-knob" />
          </button>
          <span>Include my email signature</span>
          <Link to="/settings" state={{ tab: "email-signature" }} className="ob-edit-link" onClick={onClose}>
            Edit signature
          </Link>
        </div>

        {message ? <div className="banner banner-ok">{message}</div> : null}

        <div className="ob-actions">
          <button type="button" className="btn btn-secondary" disabled={!email} onClick={() => void copyHtml()}>
            Copy HTML
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" disabled={!email || opening} onClick={() => void openCompose()}>
            {opening ? "Opening…" : composeEmailButtonLabel(composeEmailMethod)}
          </button>
        </div>
      </div>
    </div>
  );
}
