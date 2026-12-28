import { useEffect, useRef } from 'react';
import { toast } from '../state/store';

/* One stack for everything that Back should close: sheets, dialogs, the workout, non-home tabs.
   Each open overlay owns one history entry. History calls are async, so they run one at a time. */
interface Layer { id: number; close: () => void }
const layers: Layer[] = [], queue: ('push' | 'back')[] = [];
let ids = 0, waiting = false, ours = false, ready = false, lastBack = 0, finish: (() => void) | null = null;
const attempt = (f: () => void) => { try { f(); return true; } catch { return false; } };

function run() {
  if (waiting) return;
  const job = queue.shift();
  if (!job) return;
  if (job === 'push') { attempt(() => history.pushState({ mc: 1 }, '')); return run(); }
  // An open right after a close cancels out: no need to touch history at all.
  if (queue[0] === 'push') { queue.shift(); return run(); }
  waiting = ours = true;
  const end = () => { if (!waiting) return; waiting = ours = false; finish = null; run(); };
  finish = end; setTimeout(end, 400);
  if (!attempt(() => history.back())) end();
}
function onPop() {
  if (ours) { finish?.(); return; }
  const top = layers.pop();
  if (top) { top.close(); return; }
  if (Date.now() - lastBack < 2000) { history.back(); return; }
  lastBack = Date.now(); toast('Press back again to leave', { ms: 1900 });
  attempt(() => history.pushState({ mc: 0 }, ''));
}
export function startOverlays() {
  if (ready) return; ready = true;
  attempt(() => { history.replaceState({ mc: 'root' }, ''); history.pushState({ mc: 0 }, ''); });
  addEventListener('popstate', onPop);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && layers.length) { e.preventDefault(); layers[layers.length - 1].close(); } });
}
/** While `open`, the Back button (and Esc) calls `close`. */
export function useBack(open: boolean, close: () => void) {
  const ref = useRef(close); ref.current = close;
  useEffect(() => {
    if (!open) return;
    const l = { id: ++ids, close: () => ref.current() };
    layers.push(l); queue.push('push'); queueMicrotask(run);
    return () => { const i = layers.indexOf(l); if (i >= 0) { layers.splice(i, 1); queue.push('back'); queueMicrotask(run); } };
  }, [open]);
}

const isText = (e: Element | null): e is HTMLElement => !!e && (e.tagName === 'TEXTAREA' || (e.tagName === 'INPUT' && !/^(date|file|checkbox|radio|range|color)$/.test((e as HTMLInputElement).type)));
/** Publishes the keyboard height as --kb. Browsers that shrink the page themselves report 0, and need nothing.
    Inside another app's frame (the preview) the keyboard is drawn over the page and nothing is reported at all,
    so there a focused text field on a touch screen counts as "keyboard up", at about half the height. */
export function startKeyboard() {
  const v = window.visualViewport, el = document.documentElement; if (!v) return;
  let framed = false; try { framed = window.self !== window.top; } catch { framed = true; }
  const silent = framed && matchMedia('(pointer:coarse)').matches;
  let tallest = v.height, since = 0;
  const f = () => {
    const a = document.activeElement, typing = isText(a); tallest = Math.max(tallest, v.height);
    let kb = Math.round(innerHeight - v.height - v.offsetTop); if (kb <= 80) kb = 0;
    const shrunk = tallest - v.height > 140;
    if (silent && typing && !kb && !shrunk && Date.now() - since > 250) kb = Math.round(innerHeight * 0.5);
    const up = kb > 0 || (typing && shrunk);
    el.style.setProperty('--kb', `${kb}px`); el.toggleAttribute('data-kb', up);
    // Only scroll when the field is really covered, or a pinned search box would push its own results away.
    if (typing && up) requestAnimationFrame(() => { const r = a.getBoundingClientRect(), b = a.closest('.sheet-body,.scroll')?.getBoundingClientRect(); if (b && (r.top < b.top || r.bottom > b.bottom)) a.scrollIntoView({ block: 'center' }); });
  };
  v.addEventListener('resize', f); v.addEventListener('scroll', f); addEventListener('resize', f);
  // Moving between fields, or leaving them, changes the answer without any resize.
  document.addEventListener('focusin', () => { if (!el.hasAttribute('data-kb')) since = Date.now(); setTimeout(f, 60); setTimeout(f, 320); });
  document.addEventListener('focusout', () => setTimeout(f, 60));
  addEventListener('orientationchange', () => { tallest = 0; setTimeout(f, 300); });
}
