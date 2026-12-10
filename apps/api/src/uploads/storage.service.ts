import { BadRequestException, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HeadObjectCommand, PutObjectCommand, DeleteObjectCommand, GetObjectCommand, ListObjectsV2Command, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'node:crypto';

// Allow-list, not a block-list: anything not named here is refused. SVG is
// deliberately absent - it is a script-carrying document, not just an image, and
// serving one from your own origin is a stored-XSS vector.
const ALLOWED_MIME: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/avif': 'avif',
};

const MAX_BYTES = 5 * 1024 * 1024;

export interface PresignResult {
    uploadUrl: string;
    key: string;
    expiresIn: number;
    maxBytes: number;
    requiredHeaders: Record<string, string>;
}

@Injectable()
export class StorageService implements OnModuleInit {
    private readonly logger = new Logger(StorageService.name);
    private client?: S3Client;
    private bucket?: string;
    private publicBaseUrl?: string;

    constructor(private readonly config: ConfigService) {}

    onModuleInit() {
        this.bucket = this.config.get<string>('S3_BUCKET');
        this.publicBaseUrl = this.config.get<string>('S3_PUBLIC_BASE_URL');

        const region = this.config.get<string>('S3_REGION') ?? 'us-east-1';
        const endpoint = this.config.get<string>('S3_ENDPOINT');
        const accessKeyId = this.config.get<string>('S3_ACCESS_KEY_ID');
        const secretAccessKey = this.config.get<string>('S3_SECRET_ACCESS_KEY');

        if (!this.bucket || !accessKeyId || !secretAccessKey) {
            this.logger.warn('S3 is not configured - image endpoints will return 400');
            return;
        }

        this.client = new S3Client({
            region,
            // an explicit endpoint plus path-style addressing is what makes R2,
            // Backblaze and MinIO work with the same code as AWS
            ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
            credentials: { accessKeyId, secretAccessKey },
        });
    }

    private assertConfigured(): { client: S3Client; bucket: string } {
        if (!this.client || !this.bucket) {
            throw new BadRequestException(
                'Image storage is not configured on this server (set S3_BUCKET and credentials)',
            );
        }
        return { client: this.client, bucket: this.bucket };
    }

    // A random key, never the client's filename. A caller-supplied name invites
    // traversal, collisions and overwrites of somebody else's object; the original
    // name is not useful once the row carries an alt text.
    buildKey(prefix: string, mimeType: string) {
        const extension = ALLOWED_MIME[mimeType];
        if (!extension) {
            throw new BadRequestException(
                `Unsupported image type "${mimeType}". Allowed: ${Object.keys(ALLOWED_MIME).join(', ')}`,
            );
        }
        return `${prefix}/${randomUUID()}.${extension}`;
    }

    // The presigned PUT pins both the content type and the exact byte length, so the
    // signature cannot be reused to upload something larger or of another type. S3
    // rejects a mismatch itself, which is the only check we can actually trust - the
    // browser is not a participant we control.
    async presignUpload(prefix: string, mimeType: string, bytes: number): Promise<PresignResult> {
        const { client, bucket } = this.assertConfigured();

        if (!Number.isInteger(bytes) || bytes <= 0) {
            throw new BadRequestException('bytes must be a positive integer');
        }
        if (bytes > MAX_BYTES) {
            throw new BadRequestException(
                `Image is ${bytes} bytes; the limit is ${MAX_BYTES} (5 MiB)`,
            );
        }

        const key = this.buildKey(prefix, mimeType);
        const expiresIn = 300;

        const uploadUrl = await getSignedUrl(
            client,
            new PutObjectCommand({
                Bucket: bucket,
                Key: key,
                ContentType: mimeType,
                ContentLength: bytes,
            }),
            { expiresIn },
        );

        return {
            uploadUrl,
            key,
            expiresIn,
            maxBytes: MAX_BYTES,
            // the browser MUST send these or the signature will not match
            requiredHeaders: { 'Content-Type': mimeType, 'Content-Length': String(bytes) },
        };
    }

    // Called before the database row is written. Without it a client could skip the
    // upload entirely and still register a key, leaving rows that point at nothing.
    async statObject(key: string): Promise<{ bytes: number; mimeType?: string }> {
        const { client, bucket } = this.assertConfigured();

        try {
            const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
            return { bytes: head.ContentLength ?? 0, mimeType: head.ContentType };
        } catch {
            throw new BadRequestException(
                `No uploaded object found for key "${key}". Upload to the presigned URL first.`,
            );
        }
    }

    async delete(key: string): Promise<void> {
        if (StorageService.isExternal(key)) return;
        const { client, bucket } = this.assertConfigured();
        try {
            await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
        } catch (error) {
            // the row is already gone by now; a stranded object is a cleanup job's
            // problem, not a reason to fail the caller's delete
            this.logger.warn(`failed to delete ${key}: ${(error as Error).message}`);
        }
    }

    isConfigured(): boolean {
        return Boolean(this.client && this.bucket);
    }

    // Every object under a prefix, following continuation tokens. Used by the
    // cleanup job only, never on a request path.
    async listObjects(prefix: string): Promise<{ key: string; lastModified: Date }[]> {
        const { client, bucket } = this.assertConfigured();
        const objects: { key: string; lastModified: Date }[] = [];
        let token: string | undefined;
        do {
            const page = await client.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: prefix, ContinuationToken: token }));
            for (const item of page.Contents ?? []) {
                if (item.Key) objects.push({ key: item.Key, lastModified: item.LastModified ?? new Date(0) });
            }
            token = page.IsTruncated ? page.NextContinuationToken : undefined;
        } while (token);
        return objects;
    }

    // An image row may hold an absolute URL instead of a bucket key: catalogue
    // imported from elsewhere, or the demo seed's hosted photos. Those are served
    // as they are and never signed or deleted from our bucket.
    static isExternal(key: string): boolean {
        return /^https?:\/\//i.test(key);
    }

    // For read paths that must never fail a whole page over one image: listings
    // and product pages. Null when the key is a bucket key and no bucket is set up.
    async displayUrl(key: string): Promise<string | null> {
        if (StorageService.isExternal(key) || this.publicBaseUrl) return this.urlFor(key);
        if (!this.client || !this.bucket) return null;
        return this.urlFor(key);
    }

    // A CDN in front of a public bucket needs no signing, so S3_PUBLIC_BASE_URL
    // short-circuits this. Without one the bucket stays private and each read gets
    // a short-lived signed GET instead.
    async urlFor(key: string): Promise<string> {
        if (StorageService.isExternal(key)) return key;
        if (this.publicBaseUrl) return `${this.publicBaseUrl.replace(/\/$/, '')}/${key}`;

        const { client, bucket } = this.assertConfigured();
        return getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key }), {
            expiresIn: 3600,
        });
    }
}
