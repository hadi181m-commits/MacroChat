import { useEffect, useRef, useState } from 'react';
import type { DbFood } from '../logic/types';
import { services } from '../state/store';
import { demoBarcode } from '../services/demo';
import { Button, Sheet } from '../ui/kit';

declare const BarcodeDetector: any;
/** Uses the phone's own barcode reader where there is one, and ZXing everywhere else. */
export function Scanner({ onFood, onManual, onClose }: { onFood: (f: DbFood) => void; onManual: (name: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null), [code, setCode] = useState(''), [cam, setCam] = useState<'starting' | 'on' | 'off'>('starting'), [state, setState] = useState<'idle' | 'busy' | 'notfound' | 'invalid' | 'nodata' | 'error'>('idle'), [name, setName] = useState('');
  const busy = useRef(false), lastBad = useRef('');
  const look = async (c: string) => {
    if (busy.current || !c) return; busy.current = true; setCode(c); setState('busy');
    try { const r = await services.foods.byBarcode(c); if (r.status === 'ok') { try { navigator.vibrate?.(40); } catch { /* no vibration */ } onFood(r.food); return; } if (r.status === 'nodata') setName(r.name); setState(r.status); } catch { setState('error'); }
    lastBad.current = c; busy.current = false;
  };
  useEffect(() => {
    let stop = false, stream: MediaStream | null = null, timer: ReturnType<typeof setTimeout>, zx: { reset(): void } | null = null;
    const hit = (c: string) => { if (c !== lastBad.current) look(c); };
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false });
        if (stop) return stream.getTracks().forEach((t) => t.stop());
        const v = video.current!; v.srcObject = stream; await v.play(); setCam('on');
        if ('BarcodeDetector' in window) {
          const d = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
          const loop = async () => { if (stop) return; try { const r = await d.detect(v); if (r[0]) hit(r[0].rawValue); } catch { /* next frame */ } timer = setTimeout(loop, 160); }; loop();
        } else {
          const { BrowserMultiFormatReader } = await import('@zxing/library'); if (stop) return;
          const r = new BrowserMultiFormatReader(); zx = r; r.decodeFromVideoElementContinuously(v, (res) => { if (res && !stop) hit(res.getText()); });
        }
      } catch { if (!stop) setCam('off'); }
    })();
    return () => { stop = true; clearTimeout(timer); zx?.reset(); stream?.getTracks().forEach((t) => t.stop()); };
  }, []);
  const msg = { idle: '', busy: '', notfound: 'That barcode isn’t in Open Food Facts. Enter the label by hand, or photograph it in the chat.', invalid: 'Barcodes have at least 6 digits.', nodata: `${name || 'That product'} is listed, but without nutrition values.`, error: 'Open Food Facts could not be reached. Check your connection and try again.' }[state];
  return <Sheet title="Scan a barcode" onClose={onClose}>
    {cam !== 'off' ? <div className="finder"><video ref={video} muted playsInline aria-label="Camera view" /><div className="reticle" /><p>{state === 'busy' ? 'Looking it up' : cam === 'on' ? 'Line up the barcode' : 'Starting the camera'}</p></div> : <div className="notice"><span>The camera isn’t available. Allow it in your browser’s site settings, or type the number under the barcode.</span></div>}
    <form className="row" style={{ alignItems: 'flex-end' }} onSubmit={(e) => { e.preventDefault(); lastBad.current = ''; look(code); }}>
      <label className="field grow"><span>Barcode number</span><input className="in num" inputMode="numeric" value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, '')); setState('idle'); }} placeholder="5012345678917" /></label>
      <Button type="submit" kind="primary" disabled={!code || state === 'busy'}>{state === 'busy' ? 'Looking' : 'Look up'}</Button></form>
    {msg && <div className="notice bad" role="alert"><span>{msg}</span></div>}
    {(state === 'notfound' || state === 'nodata') && <Button onClick={() => onManual(name)}>Enter by hand</Button>}
    {services.demo && state === 'idle' && <Button kind="ghost" onClick={() => look(demoBarcode)}>Try a sample barcode</Button>}
  </Sheet>;
}
