import { useEffect, useRef, useState } from "react";

/** How long a checked note stays on the open list so the check mark can be seen. */
export const NOTE_DONE_HOLD_MS = 800;

export function waitForNoteDoneHold() {
  return new Promise((resolve) => {
    window.setTimeout(resolve, NOTE_DONE_HOLD_MS);
  });
}

export function useNoteDoneHold() {
  const [heldIds, setHeldIds] = useState(() => new Set());
  const timers = useRef(new Map());

  function add(id) {
    setHeldIds((current) => {
      if (current.has(id)) return current;
      const next = new Set(current);
      next.add(id);
      return next;
    });
  }

  function hold(id) {
    const existing = timers.current.get(id);
    if (existing != null) window.clearTimeout(existing);
    timers.current.delete(id);
    add(id);
  }

  function holdThenRelease(id) {
    add(id);
    const existing = timers.current.get(id);
    if (existing != null) window.clearTimeout(existing);
    const timer = window.setTimeout(() => {
      timers.current.delete(id);
      setHeldIds((current) => {
        if (!current.has(id)) return current;
        const next = new Set(current);
        next.delete(id);
        return next;
      });
    }, NOTE_DONE_HOLD_MS);
    timers.current.set(id, timer);
  }

  function release(id) {
    const existing = timers.current.get(id);
    if (existing != null) window.clearTimeout(existing);
    timers.current.delete(id);
    setHeldIds((current) => {
      if (!current.has(id)) return current;
      const next = new Set(current);
      next.delete(id);
      return next;
    });
  }

  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const timer of pending.values()) window.clearTimeout(timer);
      pending.clear();
    };
  }, []);

  return { heldIds, hold, holdThenRelease, release };
}
