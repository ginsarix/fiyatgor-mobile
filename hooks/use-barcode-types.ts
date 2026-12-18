import { useEffect, useState } from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  type BarcodeType,
  DEFAULT_BARCODE_TYPES,
  parseBarcodeTypes,
} from "@/lib/barcode-types";
import { getFirmSettings } from "@/services/api";

type Params = {
  serverCode: string;
  firmCode: string;
  connectionMode: "firm" | "server";
};

// the codes change with every key press while the user is typing them
const TYPING_DELAY_MS = 750;

async function readCachedTypes(key: string) {
  try {
    const cached = await AsyncStorage.getItem(key);
    return cached ? parseBarcodeTypes(JSON.parse(cached)) : null;
  } catch {
    return null;
  }
}

/** The barcode types the connected firm wants scanned */
export function useBarcodeTypes({
  serverCode,
  firmCode,
  connectionMode,
}: Params): BarcodeType[] {
  const [barcodeTypes, setBarcodeTypes] = useState(DEFAULT_BARCODE_TYPES);

  const code = (connectionMode === "firm" ? firmCode : serverCode).trim();

  useEffect(() => {
    if (!code) return;

    const cacheKey = `barcode-types:${connectionMode}:${code}`;
    const abortController = new AbortController();
    // set once the connection changes, so the previous firm's response is never applied
    let stale = false;

    const refresh = async () => {
      const settings = await getFirmSettings(
        connectionMode === "firm" ? { firmCode: code } : { serverCode: code },
        abortController.signal,
      );
      const types = parseBarcodeTypes(settings?.barcodeTypes);
      if (stale || !types) return;

      setBarcodeTypes(types);
      AsyncStorage.setItem(cacheKey, JSON.stringify(types)).catch(
        console.error,
      );
    };

    const timer = setTimeout(async () => {
      const cachedTypes = await readCachedTypes(cacheKey);
      if (stale) return;

      setBarcodeTypes(cachedTypes ?? DEFAULT_BARCODE_TYPES);
      await refresh();
    }, TYPING_DELAY_MS);

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });

    return () => {
      stale = true;
      clearTimeout(timer);
      abortController.abort();
      subscription.remove();
    };
  }, [connectionMode, code]);

  return barcodeTypes;
}
