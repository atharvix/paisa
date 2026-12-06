import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/**
 * Real, scannable QR for the signed ticket payload ("VTX1|<ticketNumber>|<hmac>").
 * The same payload is embedded in the Apple / Google Wallet passes.
 */
export const QrCode: React.FC<{ value: string; size?: number; muted?: boolean; label?: string }> = ({ value, size = 196, muted, label }) => {
  const [svg, setSvg] = useState<string>('');
  useEffect(() => {
    let alive = true;
    QRCode.toString(value, { type: 'svg', errorCorrectionLevel: 'M', margin: 0, color: { dark: '#131517', light: '#FFFFFF' } })
      .then((s) => { if (alive) setSvg(s); })
      .catch(() => { if (alive) setSvg(''); });
    return () => { alive = false; };
  }, [value]);
  return (
    <div className="qr-frame" role="img" aria-label={label || 'Check-in QR code'}>
      <div className={muted ? 'qr-void' : ''} style={{ width: size, height: size }}
           dangerouslySetInnerHTML={{ __html: svg.replace('<svg ', `<svg width="${size}" height="${size}" `) }} />
    </div>
  );
};

export const ticketQrPayload = (ticketNumber: string, signature: string) => `VTX1|${ticketNumber}|${signature}`;
