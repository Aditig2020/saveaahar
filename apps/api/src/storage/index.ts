import type { Config } from "../config.js";
import { LocalStorage } from "./local.js";
import { S3Storage } from "./s3.js";

/** Where uploaded photos live. The API only ever stores the returned public path on listings. */
export interface StorageDriver {
  readonly kind: "local" | "s3";
  /** Store bytes under key (e.g. "a1b2c3.jpg") and return the path/URL clients should load. */
  put(key: string, body: Buffer, contentType: string): Promise<string>;
  /** Local driver only: read a stored file back for GET /uploads/*. */
  get?(key: string): Promise<Buffer | null>;
  /** Readiness probe for the storage backend. */
  check?(): Promise<void>;
}

export function createStorage(config: Config): StorageDriver {
  if (config.STORAGE_DRIVER === "s3") {
    return new S3Storage({
      endpoint: config.S3_ENDPOINT,
      region: config.S3_REGION,
      bucket: config.S3_BUCKET!,
      accessKeyId: config.S3_ACCESS_KEY_ID!,
      secretAccessKey: config.S3_SECRET_ACCESS_KEY!,
      publicUrl: config.S3_PUBLIC_URL!,
    });
  }
  return new LocalStorage(config.UPLOAD_DIR);
}
