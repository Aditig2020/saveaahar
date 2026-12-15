import { HeadBucketCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import type { StorageDriver } from "./index.js";

export interface S3StorageOptions {
  /** e.g. https://<account>.r2.cloudflarestorage.com or http://minio:9000. Omit for AWS S3. */
  endpoint?: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  /** Public base URL the bucket is served from, e.g. https://photos.saveaahar.in */
  publicUrl: string;
}

/** S3-compatible object storage: Cloudflare R2, MinIO or AWS S3. Photos are served straight from the bucket's public URL. */
export class S3Storage implements StorageDriver {
  readonly kind = "s3" as const;
  private readonly client: S3Client;

  constructor(private readonly opts: S3StorageOptions) {
    this.client = new S3Client({
      region: opts.region,
      endpoint: opts.endpoint,
      // R2 and MinIO want path-style addressing when a custom endpoint is used.
      forcePathStyle: Boolean(opts.endpoint),
      credentials: { accessKeyId: opts.accessKeyId, secretAccessKey: opts.secretAccessKey },
    });
  }

  async put(key: string, body: Buffer, contentType: string): Promise<string> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.opts.bucket,
        Key: `uploads/${key}`,
        Body: body,
        ContentType: contentType,
        CacheControl: "public, max-age=31536000, immutable",
      }),
    );
    return `${this.opts.publicUrl.replace(/\/+$/, "")}/uploads/${key}`;
  }

  async check() {
    await this.client.send(new HeadBucketCommand({ Bucket: this.opts.bucket }));
  }
}
