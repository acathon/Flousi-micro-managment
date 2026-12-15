import { Injectable } from '@angular/core';
import { Camera } from '@capacitor/camera';
import { Capacitor } from '@capacitor/core';
import { Script, TextRecognition } from '@capacitor-mlkit/text-recognition';
import { parseReceipt, ReceiptDraft } from './receipt-parser';

export interface ScanResult {
  draft: ReceiptDraft;
  /** for an <img src>, shown on the confirm screen */
  photo?: string;
}

/**
 * Takes a photo of a receipt and reads it on the phone with ML Kit.
 * Nothing is uploaded: the text never leaves the device.
 */
@Injectable({ providedIn: 'root' })
export class ScannerService {
  get available(): boolean {
    return Capacitor.isNativePlatform();
  }

  async scan(): Promise<ScanResult> {
    const photo = await Camera.takePhoto({ quality: 85, correctOrientation: true });
    if (!photo.uri) throw new Error('no photo');
    // Tunisian receipts are printed in French: the Latin model reads them.
    const { text } = await TextRecognition.processImage({ path: photo.uri, script: Script.Latin });
    return { draft: parseReceipt(text), photo: photo.webPath };
  }
}
