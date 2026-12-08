import { useEffect, useRef, useState } from 'react';

/** Camera barcode scanner (zxing; iOS Safari has no BarcodeDetector). */
export function Scanner({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState<string | null>(null);
  const done = useRef(false);
  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;
    (async () => {
      try {
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        const reader = new BrowserMultiFormatReader();
        const controls = await reader.decodeFromConstraints({ video: { facingMode: 'environment' } }, video.current!, (res) => {
          if (res && !done.current) { done.current = true; onCode(res.getText()); }
        });
        if (cancelled) controls.stop(); else stop = () => controls.stop();
      } catch {
        setErr('Não foi possível aceder à câmara. Permite o acesso à câmara nas definições do Safari.');
      }
    })();
    return () => { cancelled = true; stop?.(); };
  }, [onCode]);
  return (
    <div>
      <div style={{ position: 'relative', borderRadius: 22, overflow: 'hidden', background: '#000', aspectRatio: '3/4', border: '1px solid var(--line)' }}>
        <video ref={video} playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        <div style={{ position: 'absolute', left: '12%', right: '12%', top: '38%', height: '24%', border: '2px solid var(--acc)', borderRadius: 16, boxShadow: '0 0 0 2000px rgba(0,0,0,.35)' }} />
      </div>
      <p className="mut" style={{ fontSize: 13, textAlign: 'center', marginTop: 10 }}>{err ?? 'Aponta para o código de barras do produto.'}</p>
    </div>
  );
}
