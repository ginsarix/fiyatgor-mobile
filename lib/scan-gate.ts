type Scan = { isQr: boolean };

/**
 * Lets one product lookup run at a time, followed by a cooldown. A regular barcode may take over
 * from a QR code's lookup, check {@link isCurrent} before using a lookup's result.
 */
export function createScanGate(cooldownMs: number) {
  let current: Scan | null = null;
  let lastCode = "";
  let lastAt = -Infinity;

  /** @returns `null` if the scan should be ignored */
  const start = (code: string, { isQr }: Scan): Scan | null => {
    const now = Date.now();

    if (code === lastCode && now - lastAt < cooldownMs) return null;
    if (current && !(current.isQr && !isQr)) return null;

    lastCode = code;
    lastAt = now;
    current = { isQr };

    return current;
  };

  const isCurrent = (scan: Scan) => scan === current;

  const finish = (scan: Scan) => {
    setTimeout(() => {
      if (isCurrent(scan)) current = null;
    }, cooldownMs);
  };

  return { start, isCurrent, finish };
}
