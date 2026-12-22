#!/usr/bin/env node
/**
 * Verify Cloudflare R2 / S3 storage configuration end-to-end:
 *   1. Env vars present
 *   2. Read access (HeadBucket + ListObjectsV2)
 *   3. Write access (PutObject)
 *   4. Public read URL / R2 Dev URL (`S3_PUBLIC_URL`)
 *   5. Cleanup (DeleteObject)
 *
 * Usage:
 *   pnpm --filter backend-api check-r2       # checks .env.pro
 *   pnpm --filter backend-api check-r2:dev   # checks .env.dev
 */
import {
  DeleteObjectCommand,
  HeadBucketCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

function env(name) {
  return (process.env[name] || "").trim();
}

const endpoint = env("S3_ENDPOINT");
const bucket = env("S3_BUCKET");
const publicUrl = env("S3_PUBLIC_URL").replace(/\/+$/, "");
const accessKeyId = env("S3_ACCESS_KEY_ID");
const secretAccessKey = env("S3_SECRET_ACCESS_KEY");
const region = env("S3_REGION") || "auto";
const forcePathStyle =
  env("S3_FORCE_PATH_STYLE") === "true" || env("S3_FORCE_PATH_STYLE") === "1";

console.log("[check-r2] Configuration:");
console.log(`  STORAGE_DRIVER  = ${env("STORAGE_DRIVER") || "(auto)"}`);
console.log(`  S3_ENDPOINT     = ${endpoint || "(missing)"}`);
console.log(`  S3_BUCKET       = ${bucket || "(missing)"}`);
console.log(`  S3_PUBLIC_URL   = ${publicUrl || "(missing)"}`);
console.log(
  `  S3_ACCESS_KEY_ID = ${accessKeyId ? `set (${accessKeyId.length} chars)` : "(missing)"}`,
);
console.log(
  `  S3_SECRET_ACCESS_KEY = ${secretAccessKey ? `set (${secretAccessKey.length} chars)` : "(missing)"}`,
);

if (!endpoint || !bucket || !publicUrl || !accessKeyId || !secretAccessKey) {
  console.error("\n[check-r2] FAILED: Missing required S3_* variables.");
  process.exit(1);
}

const s3 = new S3Client({
  region,
  endpoint,
  forcePathStyle,
  credentials: { accessKeyId, secretAccessKey },
  requestChecksumCalculation: "WHEN_REQUIRED",
  responseChecksumValidation: "WHEN_REQUIRED",
});

let readOk = false;
try {
  await s3.send(new HeadBucketCommand({ Bucket: bucket }));
  const list = await s3.send(
    new ListObjectsV2Command({ Bucket: bucket, MaxKeys: 5 }),
  );
  readOk = true;
  console.log(
    `\n[check-r2] 1/3 READ OK — bucket "${bucket}" reachable (${list.KeyCount ?? 0} sample object(s)).`,
  );
} catch (e) {
  console.error(
    `\n[check-r2] 1/3 READ FAILED (${e.Code || e.name}): ${e.message}`,
  );
  process.exit(1);
}

const probeKey = `_healthcheck/r2-check-${Date.now()}.txt`;
const probeBody = "wpseemol-r2-ok";

try {
  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: probeKey,
      Body: Buffer.from(probeBody),
      ContentType: "text/plain",
    }),
  );
  console.log(`[check-r2] 2/3 WRITE OK — uploaded ${probeKey}.`);
} catch (e) {
  const code = e.Code || e.name || "Error";
  console.error(`\n[check-r2] 2/3 WRITE FAILED (${code}): ${e.message}`);
  if (readOk && (code === "AccessDenied" || e.$metadata?.httpStatusCode === 403)) {
    console.error(`
Why this happened:
  READ succeeded, but PutObject returned 403 AccessDenied.
  Your Cloudflare R2 API token only has "Object Read only" permission!
  (Enabling R2 Public Development URL / Cloudflare Dev Mode only affects public GET reads, not S3 API writes.)

How to fix in Cloudflare Dashboard:
  1. Go to R2 Object Storage -> Overview -> Manage R2 API Tokens.
  2. Create API Token (or edit the token):
     - Permissions: select "Object Read & Write" (NOT "Object Read only")
     - Specify bucket(s): "${bucket}" (or All buckets)
     - Client IP Address Filtering: leave blank (Vercel uses dynamic egress IPs)
  3. Copy the new Access Key ID & Secret Access Key into:
     - backend-api/.env.dev and backend-api/.env.pro (S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY)
     - Vercel -> backend-api -> Settings -> Environment Variables -> Redeploy
`);
  }
  process.exit(1);
}

try {
  const url = `${publicUrl}/${probeKey}`;
  const res = await fetch(url);
  const text = await res.text();
  if (res.ok && text === probeBody) {
    console.log(`[check-r2] 3/3 PUBLIC URL OK — ${url} returned 200.`);
  } else {
    console.error(
      `[check-r2] 3/3 PUBLIC URL FAILED — ${url} returned HTTP ${res.status}. Enable Public Development URL (r2.dev) or connect a Custom Domain on bucket "${bucket}".`,
    );
    process.exitCode = 1;
  }
} finally {
  await s3
    .send(new DeleteObjectCommand({ Bucket: bucket, Key: probeKey }))
    .catch(() => {});
}
