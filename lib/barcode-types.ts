const BARCODE_TYPES = [
  "ean-13",
  "upc-a",
  "ean-8",
  "upc-e",
  "code-128",
  "qr",
  "code-93",
] as const;

export type BarcodeType = (typeof BARCODE_TYPES)[number];

// used until the connected firm's own list is known, same as the API's defaults
export const DEFAULT_BARCODE_TYPES: BarcodeType[] = [
  "ean-13",
  "upc-a",
  "ean-8",
  "upc-e",
  "code-128",
  "qr",
];

/**
 * Keeps the types this app version can scan, the API may know newer ones
 * @returns `null` if there are none
 */
export function parseBarcodeTypes(value: unknown): BarcodeType[] | null {
  if (!Array.isArray(value)) return null;

  const types = BARCODE_TYPES.filter((type) => value.includes(type));

  return types.length > 0 ? types : null;
}
