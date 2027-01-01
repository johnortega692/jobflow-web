import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { createPortal } from "react-dom";

export type ProductPickerOption = {
  id: string;
  name: string;
  vendor: string;
};

type Props = {
  options: ProductPickerOption[];
  value: string;
  onChange: (id: string) => void;
  ownVendor: string;
  label: string;
  emptyLabel?: string;
  disabled?: boolean;
};

type VendorChip = { id: string; label: string; count: number };

function vendorKey(value: string): string {
  return value.trim().toLowerCase();
}

function optionMatches(option: ProductPickerOption, query: string): boolean {
  if (!query) return true;
  return option.name.toLowerCase().includes(query);
}

function highlightName(name: string, query: string) {
  if (!query) return name;
  const lower = name.toLowerCase();
  const at = lower.indexOf(query);
  if (at < 0) return name;
  return (
    <>
      {name.slice(0, at)}
      <mark className="product-picker-mark">{name.slice(at, at + query.length)}</mark>
      {name.slice(at + query.length)}
    </>
  );
}

function groupedOptions(options: ProductPickerOption[], ownVendor: string): { vendor: string; items: ProductPickerOption[] }[] {
  const groups = new Map<string, ProductPickerOption[]>();
  for (const option of options) {
    const vendor = option.vendor.trim() || "Other";
    const key = vendorKey(vendor);
    const list = groups.get(key) ?? [];
    list.push(option);
    groups.set(key, list);
  }
  const own = vendorKey(ownVendor);
  return [...groups.entries()]
    .map(([key, items]) => ({
      vendor: items[0]?.vendor.trim() || "Other",
      key,
      items: [...items].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" })),
    }))
    .sort((a, b) => {
      if (a.key === own) return -1;
      if (b.key === own) return 1;
      return a.vendor.localeCompare(b.vendor, undefined, { sensitivity: "base" });
    })
    .map(({ vendor, items }) => ({ vendor, items }));
}

export function ProductPicker({
  options,
  value,
  onChange,
  ownVendor,
  label,
  emptyLabel = "None",
  disabled = false,
}: Props) {
  const listId = useId();
  const searchId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [vendorFilter, setVendorFilter] = useState("all");
  const [activeId, setActiveId] = useState("");
  const [panelPos, setPanelPos] = useState<{ top: number; left: number; width: number; maxHeight: number } | null>(null);

  const selected = options.find((option) => option.id === value);
  const search = query.trim().toLowerCase();
  const own = vendorKey(ownVendor);
  const ownHasOptions = options.some((option) => vendorKey(option.vendor) === own);

  const searched = useMemo(
    () => options.filter((option) => optionMatches(option, search)),
    [options, search],
  );

  const chips = useMemo<VendorChip[]>(() => {
    const counts = new Map<string, { label: string; count: number }>();
    for (const option of searched) {
      const labelText = option.vendor.trim() || "Other";
      const key = vendorKey(labelText);
      const current = counts.get(key);
      counts.set(key, { label: current?.label ?? labelText, count: (current?.count ?? 0) + 1 });
    }
    const vendors = [...counts.entries()]
      .map(([id, row]) => ({ id, label: row.label, count: row.count }))
      .sort((a, b) => {
        if (a.id === own) return -1;
        if (b.id === own) return 1;
        return a.label.localeCompare(b.label, undefined, { sensitivity: "base" });
      });
    return [{ id: "all", label: "All", count: searched.length }, ...vendors];
  }, [own, searched]);

  const visible = useMemo(() => {
    if (vendorFilter === "all") return searched;
    return searched.filter((option) => vendorKey(option.vendor || "Other") === vendorFilter);
  }, [searched, vendorFilter]);

  const groups = useMemo(() => groupedOptions(visible, ownVendor), [ownVendor, visible]);
  const flat = useMemo(() => groups.flatMap((group) => group.items), [groups]);

  function close(restoreFocus: boolean) {
    setOpen(false);
    setQuery("");
    setPanelPos(null);
    if (restoreFocus) triggerRef.current?.focus();
  }

  function openPicker() {
    if (disabled) return;
    setQuery("");
    const selectedVendor = vendorKey(options.find((option) => option.id === value)?.vendor ?? "");
    const openOnOwn = ownHasOptions && (!value || !selectedVendor || selectedVendor === own);
    setVendorFilter(openOnOwn ? own : "all");
    setActiveId(value || "");
    setOpen(true);
  }

  function choose(id: string) {
    onChange(id);
    close(true);
  }

  useLayoutEffect(() => {
    if (!open) return;
    function place() {
      const trigger = triggerRef.current;
      const panel = panelRef.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const width = Math.max(rect.width, 280);
      const height = panel?.offsetHeight ?? 320;
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
      const below = window.innerHeight - rect.bottom - 8;
      const above = rect.top - 8;
      const openUp = below < Math.min(height, 240) && above > below;
      const maxHeight = Math.max(180, Math.min(360, openUp ? above : below));
      const top = openUp ? Math.max(8, rect.top - Math.min(height, maxHeight) - 4) : rect.bottom + 4;
      setPanelPos({ top, left, width, maxHeight });
    }
    place();
    const frame = window.requestAnimationFrame(place);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, groups, query, vendorFilter]);

  useEffect(() => {
    if (!open) return;
    searchRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (activeId && flat.some((option) => option.id === activeId)) return;
    setActiveId(flat[0]?.id ?? "");
  }, [activeId, flat, open]);

  useEffect(() => {
    if (!open || !activeId) return;
    panelRef.current?.querySelector<HTMLElement>(`[data-option-id="${CSS.escape(activeId)}"]`)?.scrollIntoView({
      block: "nearest",
    });
  }, [activeId, open]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      close(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function onSearchKey(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      const index = flat.findIndex((option) => option.id === activeId);
      setActiveId(flat[Math.min(flat.length - 1, index + 1)]?.id ?? "");
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const index = flat.findIndex((option) => option.id === activeId);
      setActiveId(flat[Math.max(0, index - 1)]?.id ?? "");
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (activeId) choose(activeId);
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    }
  }

  return (
    <div className="product-picker">
      <button
        ref={triggerRef}
        type="button"
        className="product-picker-trigger"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        disabled={disabled}
        onClick={() => (open ? close(true) : openPicker())}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            if (!open) openPicker();
          }
        }}
      >
        <span className={selected ? "product-picker-name" : "product-picker-empty"}>
          {selected?.name ?? emptyLabel}
        </span>
        <span className="product-picker-trigger-end">
          {selected?.vendor ? <span className="product-picker-vendor">{selected.vendor}</span> : null}
          <span className="product-picker-caret" aria-hidden="true" />
        </span>
      </button>
      {open
        ? createPortal(
            <div
              ref={panelRef}
              className="product-picker-panel"
              style={
                panelPos
                  ? { top: panelPos.top, left: panelPos.left, width: panelPos.width, maxHeight: panelPos.maxHeight }
                  : { visibility: "hidden" }
              }
            >
              <input
                ref={searchRef}
                id={searchId}
                className="product-picker-search"
                type="search"
                role="combobox"
                aria-label={label}
                aria-expanded="true"
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={activeId ? `${listId}-${activeId}` : undefined}
                placeholder="Search all vendors"
                value={query}
                onChange={(event) => {
                  const next = event.target.value;
                  setQuery(next);
                  if (next.trim()) setVendorFilter("all");
                  else setVendorFilter(ownHasOptions ? own : "all");
                }}
                onKeyDown={onSearchKey}
              />
              <div className="product-picker-vendors" role="toolbar" aria-label="Vendors">
                {chips.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    className={`product-picker-chip${vendorFilter === chip.id ? " is-active" : ""}`}
                    aria-pressed={vendorFilter === chip.id}
                    onClick={() => setVendorFilter(chip.id)}
                  >
                    {chip.label} {chip.count}
                  </button>
                ))}
              </div>
              <div id={listId} className="product-picker-list" role="listbox" aria-label={label}>
                {groups.length ? (
                  groups.map((group) => (
                    <div key={group.vendor} className="product-picker-group">
                      <div className="product-picker-heading">{group.vendor}</div>
                      {group.items.map((option) => {
                        const active = option.id === activeId;
                        const picked = option.id === value;
                        return (
                          <button
                            key={option.id}
                            id={`${listId}-${option.id}`}
                            type="button"
                            role="option"
                            data-option-id={option.id}
                            aria-selected={picked}
                            className={`product-picker-option${active ? " is-active" : ""}${picked ? " is-picked" : ""}`}
                            onMouseEnter={() => setActiveId(option.id)}
                            onClick={() => choose(option.id)}
                          >
                            <span>{highlightName(option.name, search)}</span>
                            {picked ? <span className="product-picker-check" aria-hidden="true">✓</span> : null}
                          </button>
                        );
                      })}
                    </div>
                  ))
                ) : (
                  <p className="product-picker-empty-list">No match here. Try All or a shorter word.</p>
                )}
              </div>
              {value ? (
                <button type="button" className="product-picker-clear" onClick={() => choose("")}>
                  Clear selection
                </button>
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
