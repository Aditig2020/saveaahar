import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { StorageDriver } from "./index.js";

const SAFE_KEY = /^[A-Za-z0-9_-]{8,64}\.(jpg|png|webp)$/;

/** Files in a local directory (a PersistentVolume in Kubernetes), served by the API at /uploads/<key>. */
export class LocalStorage implements StorageDriver {
  readonly kind = "local" as const;
  private readonly dir: string;
  private ready: Promise<void> | null = null;

  constructor(dir: string) {
    this.dir = path.resolve(dir);
  }

  private ensureDir() {
    this.ready ??= mkdir(this.dir, { recursive: true }).then(() => undefined);
    return this.ready;
  }

  static isSafeKey(key: string) {
    return SAFE_KEY.test(key);
  }

  async put(key: string, body: Buffer): Promise<string> {
    if (!LocalStorage.isSafeKey(key)) throw new Error(`unsafe storage key: ${key}`);
    await this.ensureDir();
    await writeFile(path.join(this.dir, key), body, { flag: "wx" });
    return `/uploads/${key}`;
  }

  async get(key: string): Promise<Buffer | null> {
    if (!LocalStorage.isSafeKey(key)) return null;
    try {
      return await readFile(path.join(this.dir, key));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw err;
    }
  }

  async check() {
    await this.ensureDir();
  }
}
