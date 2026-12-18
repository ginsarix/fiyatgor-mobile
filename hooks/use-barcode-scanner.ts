import { Platform } from "react-native";
import { type Code, useCodeScanner } from "react-native-vision-camera";
import { useEffect, useMemo, useRef, useState } from "react";
import type { BarcodeType } from "@/lib/barcode-types";
import { createCodeSelector } from "@/lib/code-selector";

export type Bounds = {
  origin: { x: number; y: number };
  size: { width: number; height: number };
};

type Options = {
  codeTypes: BarcodeType[];
  isActive: boolean;
};

// UPC-A barcodes are padded to 13 digits with a leading 0 by AVFoundation (iOS).
// Strip it to get the canonical 12-digit UPC-A value.
function canonicalValue({ type, value = "" }: Code) {
  return (type === "upc-a" || type === "ean-13") &&
    value.length === 13 &&
    value.startsWith("0")
    ? value.slice(1)
    : value;
}

export function useBarcodeScanner(
  onScan: (args: { data: string; isQr: boolean }) => void,
  { codeTypes, isActive }: Options,
) {
  const cameraCardSizeRef = useRef({ width: 0, height: 0 });
  const [barcodeBounds, setBarcodeBounds] = useState<Bounds | null>(null);
  const boundsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const barcodeBoundsRef = useRef<Bounds | null>(null);

  // Always call the latest onScan without re-creating the scanner.
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const waitForBarcode = codeTypes.includes("qr") && codeTypes.length > 1;
  const codeSelector = useMemo(
    () =>
      createCodeSelector<Code>({
        waitForBarcode,
        onSelect: (code) =>
          onScanRef.current({
            data: canonicalValue(code),
            isQr: code.type === "qr",
          }),
      }),
    [waitForBarcode],
  );

  // a QR code still waiting must not be looked up after scanning stops or the firm changes
  useEffect(
    () => () => codeSelector.cancel(),
    [codeSelector, codeTypes, isActive],
  );

  const isBarcodeInFrame = (bounds: Bounds) => {
    const { width, height } = cameraCardSizeRef.current;
    if (!width || !height) return true;
    const frameX = width * 0.07;
    const frameY = height * 0.14;
    const frameW = width * 0.86;
    const frameH = height * 0.72;
    const cx = bounds.origin.x + bounds.size.width / 2;
    const cy = bounds.origin.y + bounds.size.height / 2;
    return (
      cx >= frameX &&
      cx <= frameX + frameW &&
      cy >= frameY &&
      cy <= frameY + frameH
    );
  };

  const codeScanner = useCodeScanner({
    codeTypes,
    onCodeScanned: (codes, frame) => {
      codeSelector.handle(codes);

      // highlight the code that will be used
      const readable = codes.filter((c) => c.value);
      const code = readable.find((c) => c.type !== "qr") ?? readable[0];
      if (!code) return;

      if (code.frame) {
        const { width: vw, height: vh } = cameraCardSizeRef.current;
        const fw = frame.width;
        const fh = frame.height;

        let normalized: Bounds;
        if (fw > fh) {
          if (Platform.OS === "ios") {
            // iOS (AVFoundation): code.frame is in raw landscape sensor space → 90° CW rotation + cover scale.
            const scale = vw / fh;
            const yOffset = (fw * scale - vh) / 2;
            normalized = {
              origin: {
                x: (fh - code.frame.y - code.frame.height) * scale,
                y: code.frame.x * scale - yOffset,
              },
              size: {
                width: code.frame.height * scale,
                height: code.frame.width * scale,
              },
            };
          } else {
            // Android (ML Kit): code.frame is already portrait/display-oriented.
            // Swap fw/fh to get the effective portrait frame dimensions, then cover scale.
            const pfW = fh;
            const pfH = fw;
            const scale = vw / pfW;
            const yOffset = (pfH * scale - vh) / 2;
            normalized = {
              origin: {
                x: code.frame.x * scale,
                y: code.frame.y * scale - yOffset,
              },
              size: {
                width: code.frame.width * scale,
                height: code.frame.height * scale,
              },
            };
          }
        } else {
          // Portrait sensor frame: cover scale + x crop offset.
          const scale = vh / fh;
          const xOffset = (fw * scale - vw) / 2;
          normalized = {
            origin: {
              x: code.frame.x * scale - xOffset,
              y: code.frame.y * scale,
            },
            size: {
              width: code.frame.width * scale,
              height: code.frame.height * scale,
            },
          };
        }

        if (isBarcodeInFrame(normalized)) {
          barcodeBoundsRef.current = normalized;
          setBarcodeBounds(normalized);
          if (boundsTimerRef.current) clearTimeout(boundsTimerRef.current);
          boundsTimerRef.current = setTimeout(() => {
            barcodeBoundsRef.current = null;
            setBarcodeBounds(null);
          }, 400);
        } else {
          if (barcodeBoundsRef.current !== null) {
            barcodeBoundsRef.current = null;
            setBarcodeBounds(null);
          }
        }
      }
    },
  });

  const onCameraLayout = (width: number, height: number) => {
    cameraCardSizeRef.current = { width, height };
  };

  return { codeScanner, barcodeBounds, onCameraLayout };
}
