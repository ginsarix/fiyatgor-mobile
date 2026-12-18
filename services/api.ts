import { API_URL } from "@/constants/api";

export type Product = {
  name: string;
  price: string;
  currency: string;
  discountedPrice: string | null;
  discountStartsAt: string | null;
  discountEndsAt: string | null;
  discountDetail: string | null;
  discountActive: boolean;
};

export type ProductResponse = {
  product?: Product;
  message: string;
};

type Identifier =
  | { serverCode: string; firmCode?: never }
  | { serverCode?: never; firmCode: string };

export type FirmSettingsResponse = {
  barcodeTypes?: unknown;
};

function identifierPath({ serverCode, firmCode }: Identifier) {
  return serverCode
    ? `servers/${encodeURIComponent(serverCode)}`
    : `firms/${encodeURIComponent(firmCode!)}`;
}

/** @returns `undefined` if the settings couldn't be fetched */
export async function getFirmSettings(
  identifier: Identifier,
  signal?: AbortSignal,
): Promise<FirmSettingsResponse | undefined> {
  try {
    const res = await fetch(
      `${API_URL}/${identifierPath(identifier)}/settings`,
      { signal },
    );
    if (!res.ok) return undefined;

    return (await res.json()) as FirmSettingsResponse;
  } catch {
    return undefined;
  }
}

type getProductByBarcodeProps = Identifier & { barcode: string };

export async function getProductByBarcode({
  serverCode,
  firmCode,
  barcode,
}: getProductByBarcodeProps) {
  if (!serverCode && !firmCode) {
    throw new Error("Sunucu kodu veya firma kodu girilmelidir");
  }

  try {
    const identifierResource = identifierPath(
      serverCode ? { serverCode } : { firmCode: firmCode! },
    );

    const res = await fetch(
      `${API_URL}/${identifierResource}/products/${encodeURIComponent(barcode)}`,
    );

    const text = await res.text(); // önce text al

    console.log(text);

    if (!res.ok) {
      throw new Error(`Server Error: ${text}`);
    }

    // JSON parse etmeyi biz kontrol edelim
    try {
      const json = JSON.parse(text);

      return json as ProductResponse;
    } catch {
      throw new Error("Server JSON dönmüyor");
    }
  } catch (error) {
    console.error("Fetch error:", error);
    return undefined;
  }
}
