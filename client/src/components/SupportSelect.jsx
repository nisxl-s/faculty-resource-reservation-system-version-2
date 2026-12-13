import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import './SupportSelect.css';
export default function SupportSelect({ id, label, name, value, onChange, options = [], disabled = false, icon, placeholder = 'Choose an option', className = '' }) {
  const menuId = useId();
  const root = useRef(null), trigger = useRef(null), menu = useRef(null);
  const [open, setOpen] = useState(false), [position, setPosition] = useState({ visibility: 'hidden' });
  const selected = options.find(option => option.value === value);
  const accessibleLabel = label || placeholder;
  useLayoutEffect(() => {
    if (!open) return;
    function place() {
      const rect = trigger.current.getBoundingClientRect();
      const visual = window.visualViewport;
      const viewTop = visual?.offsetTop || 0, viewLeft = visual?.offsetLeft || 0;
      const viewHeight = visual?.height || window.innerHeight, viewWidth = visual?.width || window.innerWidth;
      const gap = 8, edge = 10, topEdge = viewTop + edge, bottomEdge = viewTop + viewHeight - edge;
      if (rect.bottom < topEdge || rect.top > bottomEdge) { setOpen(false); return; }
      const width = Math.min(Math.max(rect.width, 180), viewWidth - edge * 2);
      const desired = Math.min(menu.current?.scrollHeight || 320, 320);
      const below = Math.max(0, bottomEdge - rect.bottom - gap), above = Math.max(0, rect.top - gap - topEdge);
      const up = below < desired && above > below;
      const available = up ? above : below;
      const height = Math.min(desired, available < 96 ? viewHeight - edge * 2 : available);
      const top = Math.max(topEdge, Math.min(up ? rect.top - gap - height : rect.bottom + gap, bottomEdge - height));
      setPosition({ position: 'fixed', left: Math.max(viewLeft + edge, Math.min(rect.left, viewLeft + viewWidth - width - edge)), top: `clamp(${topEdge}px, ${top}px, calc(100dvh - var(--frr-menu-size) - 10px))`, width: `min(${width}px, calc(100vw - 20px))`, '--frr-menu-size': `min(${Math.max(0, height)}px, calc(100dvh - 20px))`, maxHeight: 'var(--frr-menu-size)', visibility: 'visible', transformOrigin: up ? 'bottom center' : 'top center' });
    }
    const schedule = event => { if (!(event?.target instanceof Node) || !menu.current?.contains(event.target)) place(); };
    place();
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, true);
    window.visualViewport?.addEventListener('resize', schedule);
    window.visualViewport?.addEventListener('scroll', schedule);
    return () => { window.removeEventListener('resize', schedule); window.removeEventListener('scroll', schedule, true); window.visualViewport?.removeEventListener('resize', schedule); window.visualViewport?.removeEventListener('scroll', schedule); };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const close = event => { if (!root.current?.contains(event.target) && !menu.current?.contains(event.target)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    const frame = requestAnimationFrame(() => (menu.current?.querySelector('[aria-selected="true"]:not([aria-disabled])') || menu.current?.querySelector('[role="option"]:not([aria-disabled])'))?.focus({ preventScroll: true }));
    return () => { document.removeEventListener('pointerdown', close); cancelAnimationFrame(frame); };
  }, [open]);
  function pick(option) { if (option.disabled) return; onChange(option.value); setOpen(false); trigger.current?.focus({ preventScroll: true }); }
  function keys(event) {
    if (event.key === 'Escape' && open) { event.preventDefault(); event.stopPropagation(); setOpen(false); trigger.current?.focus(); }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      if (!open) { setOpen(true); return; }
      const items = [...menu.current.querySelectorAll('[role="option"]:not([aria-disabled])')];
      const index = items.indexOf(document.activeElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    }
    if (event.key === 'Tab') { setOpen(false); trigger.current?.focus(); }
  }
  return <div ref={root} className={'frr-select ' + className} onKeyDown={keys}>
    {name && <input type="hidden" name={name} value={value} />}
    <button ref={trigger} id={id} type="button" className="frr-select-trigger" disabled={disabled} aria-label={accessibleLabel} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? menuId : undefined} onClick={() => { if (!open) setPosition({ visibility: 'hidden' }); setOpen(!open); }}>
      {icon && <span className="frr-select-icon" aria-hidden="true">{icon}</span>}<span>{selected?.label || placeholder}</span><ChevronDown size={16} aria-hidden="true" className={open ? 'is-open' : ''} />
    </button>
    {open && createPortal(<ul ref={menu} id={menuId} role="listbox" aria-label={accessibleLabel} className="frr-select-menu" style={position} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget) && event.relatedTarget !== trigger.current) setOpen(false); }}>{options.map(option => <li key={option.value} role="option" tabIndex={-1} aria-selected={value === option.value} aria-disabled={option.disabled || undefined} onClick={() => pick(option)} onKeyDown={event => { if (['Enter', ' '].includes(event.key)) { event.preventDefault(); pick(option); } }}><span>{option.label}</span>{value === option.value && <Check size={16} aria-hidden="true" />}</li>)}</ul>, document.body)}
  </div>;
}



