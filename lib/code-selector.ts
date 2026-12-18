// how long a QR code waits for a regular barcode to show up before it's used
export const QR_WAIT_MS = 300;
// after a regular barcode was read, QR codes are ignored until none has been in view for this long,
// so the packaging's QR code doesn't replace the product that was just found
export const QR_HOLD_AFTER_BARCODE_MS = 1500;

type ScannedCode = { type: string; value?: string };

type Options<T> = {
  /** `false` when the firm only reads QR codes, so there is no barcode to wait for */
  waitForBarcode: boolean;
  onSelect: (code: T) => void;
};

/**
 * Picks which of the detected codes to look up. Packaging often has a marketing QR code near the
 * barcode, so a regular barcode always wins over a QR code.
 */
export function createCodeSelector<T extends ScannedCode>({
  waitForBarcode,
  onSelect,
}: Options<T>) {
  let waitingQr: ReturnType<typeof setTimeout> | null = null;
  let holdUntil = -Infinity;

  const cancel = () => {
    if (waitingQr) clearTimeout(waitingQr);
    waitingQr = null;
  };

  const handle = (codes: T[]) => {
    const readable = codes.filter((code) => code.value);
    const barcode = readable.find((code) => code.type !== "qr");

    if (barcode) {
      cancel();
      holdUntil = Date.now() + QR_HOLD_AFTER_BARCODE_MS;
      onSelect(barcode);
      return;
    }

    const qr = readable[0];
    if (!qr) return;

    if (!waitForBarcode) {
      onSelect(qr);
      return;
    }

    if (waitingQr) return;
    if (Date.now() < holdUntil) {
      holdUntil = Date.now() + QR_HOLD_AFTER_BARCODE_MS;
      return;
    }

    waitingQr = setTimeout(() => {
      waitingQr = null;
      onSelect(qr);
    }, QR_WAIT_MS);
  };

  return { handle, cancel };
}
