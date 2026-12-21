import { Injectable } from '@angular/core';
import { Capacitor, registerPlugin } from '@capacitor/core';

/** Native side: android/app/src/main/java/tn/flousi/app/vault/FlousiVaultPlugin.java */
interface FlousiVaultPlugin {
  get(options: { key: string }): Promise<{ value: string | null }>;
  set(options: { key: string; value: string }): Promise<void>;
  remove(options: { key: string }): Promise<void>;
}

const FlousiVault = registerPlugin<FlousiVaultPlugin>('FlousiVault');

/**
 * Small secrets (the Gemini API key), apart from the budget data.
 * On Android they are encrypted with a key kept in the Android Keystore.
 * In a desktop browser (ng serve) they stay in memory only and are gone after a reload,
 * so a key is never written in clear to the browser's storage.
 */
@Injectable({ providedIn: 'root' })
export class Vault {
  private readonly memory = new Map<string, string>();
  private readonly native = Capacitor.getPlatform() === 'android';

  async get(key: string): Promise<string | null> {
    if (!this.native) return this.memory.get(key) ?? null;
    return (await FlousiVault.get({ key })).value;
  }

  async set(key: string, value: string): Promise<void> {
    if (!this.native) {
      this.memory.set(key, value);
      return;
    }
    await FlousiVault.set({ key, value });
  }

  async remove(key: string): Promise<void> {
    if (!this.native) {
      this.memory.delete(key);
      return;
    }
    await FlousiVault.remove({ key });
  }
}
