# Inventory, Attachments, and Mobile Document Capture — Implementation Plan

## 1. Decisions and scope

This plan implements inventory management and attachments in IRLog with these agreed decisions:

- Store attachment bytes in PostgreSQL `BYTEA`, accessed through Prisma `Bytes`; do **not** use MinIO or a mounted media folder.
- Use `sharp` on the server as the authoritative image normalisation and compression layer.
- Use OpenCV.js in the PWA for document edge detection, perspective correction, and optional auto-capture.
- Support receipts and bills for inventory transactions, and bills and procedure screenshots for `ProcedureLog` records.
- Target approximately 800 procedures/year. This is a modest attachment volume for PostgreSQL when file size and attachment counts are bounded.
- Do not support video, DICOM, unbounded original camera files, HEIC uploads, or arbitrary office documents in this phase.

### Storage policy

| Content | Accepted input | Stored master | Limits |
|---|---|---|---|
| Receipt / bill photo | JPEG, PNG, WebP | WebP | 1920 px long edge; max 2 MiB final master |
| Procedure screenshot | JPEG, PNG, WebP | WebP | 1920 px long edge; max 2 MiB final master |
| Bill PDF | PDF | Original PDF (no image transform) | max 5 MiB |
| Preview | generated server-side | WebP thumbnail | 320 px long edge |

Start with a maximum of ten attachments per procedure and ten per inventory receipt. Make those limits configurable only after usage is measured.

## 2. Current-state findings to account for

- `SystemSettings.appLogoData` already uses Prisma `Bytes` / PostgreSQL `BYTEA`; `pages/api/upload-logo.ts` and `pages/api/logo.ts` establish the basic pattern.
- Legacy MinIO helpers and procedure upload routes exist, but Docker Compose does not run MinIO. The current upload handler returns a URL without persisting it against a procedure.
- `ProcedureLog.procedureNotesFilePath` exists but there is no complete attachment UI around it. Replace this incomplete path-based design instead of extending it.
- `pages/api/backup.ts` currently streams a plain `.sql` `pg_dump`. This is not suitable as the primary attachment backup once binary data grows; replace it with a custom archive (`pg_dump -Fc`) scheduled on the host/server.
- The production image is `node:20-alpine`. `sharp` must be verified in a clean Docker build on this image before its use is merged.

## 3. Data model

### 3.1 Generic database attachment model

Create an `Attachment` model rather than adding binary fields to procedure or inventory tables. This prevents procedure and inventory list queries from loading binary data.

```prisma
model Attachment {
  id                String   @id @default(uuid())
  kind              String   // INVENTORY_RECEIPT | PROCEDURE_BILL | PROCEDURE_SCREENSHOT
  fileName          String?
  contentType       String   // image/webp | application/pdf
  byteSize          Int
  sha256            String   @db.Char(64)
  width             Int?
  height            Int?
  data              Bytes
  thumbnailData     Bytes?
  procedureLogId    Int?
  stockMovementId   Int?
  createdById       Int
  createdAt         DateTime @default(now())
  deletedAt         DateTime?

  procedureLog      ProcedureLog? @relation(fields: [procedureLogId], references: [procedureID], onDelete: Cascade)
  stockMovement     StockMovement? @relation(fields: [stockMovementId], references: [id], onDelete: Cascade)
  createdBy         User @relation(fields: [createdById], references: [userID])

  @@index([procedureLogId, createdAt])
  @@index([stockMovementId, createdAt])
  @@index([sha256])
}
```

Add inverse relations to `ProcedureLog`, `StockMovement`, and `User`. Add a hand-written SQL `CHECK` constraint in the migration so exactly one of `procedureLogId` and `stockMovementId` is present. The API must also enforce this rule.

`data` and `thumbnailData` must never be returned from generic list APIs. API projections must explicitly select metadata only.

Do not write binary buffers into `AuditLog.dataBefore` or `AuditLog.dataAfter`. Audit attachment metadata only: ID, kind, content type, final byte size, checksum, target record, actor, and timestamp.

### 3.2 Inventory models

Add these models using `Decimal` for money and quantities (not `Float`):

- `InventoryItem`: SKU, name, category, base unit, reorder level, active state.
- `StockLocation`: IR store, procedure room, trolley, etc.
- `StockLot`: item, batch/lot number, expiry date, unit cost.
- `StockBalance`: current quantity by item + location + optional lot; this is a fast read model.
- `StockMovement`: immutable receipt, issue, return, adjustment, transfer in/out, wastage, or expiry event.
- `Supplier`: optional receipt supplier master data.

Each `StockMovement` includes a unique `idempotencyKey`, creator, timestamp, optional `procedureId`, optional lot, receipt/invoice number, notes, and signed quantity. Stock receipts can therefore own receipt/bill attachments through `Attachment.stockMovementId`.

Add these relationships:

- `ProcedureLog.stockMovements` for consumables issued against a procedure.
- `StockMovement.attachments` for inventory bills/receipts.
- `ProcedureLog.attachments` for bills and screenshots.

The initial migration must add appropriate unique and query indexes, especially:

```text
InventoryItem.sku (unique)
StockLot(itemId, lotNumber) (unique)
StockBalance(itemId, locationId, lotId) (unique)
StockMovement(itemId, locationId, createdAt)
StockMovement(procedureId)
Attachment(procedureLogId, createdAt)
Attachment(stockMovementId, createdAt)
```

### 3.3 Permissions

Add `editInventory Boolean @default(false)` to `Permission`.

- Authenticated users can view inventory and allowed attachment metadata/content.
- `editInventory` is required for item/location/supplier maintenance and for stock receipt, issue, return, transfer, or stock-take adjustments.
- Existing procedure create/edit permissions continue to control procedure attachments: create permission for adding to a new procedure and edit permission for modifying an existing procedure's attachments.
- `manageUsers` is required to assign `editInventory`.

Update the Prisma schema/migration, `pages/user-management.tsx`, user API allowlists, and every permission check consistently.

## 4. Backend implementation

### 4.1 Dependencies and Docker verification

1. Add `sharp` to production dependencies.
2. Install dependencies using the project lockfile update; do not add a second image-processing backend.
3. Build the existing Dockerfile from a clean state and run a smoke test that imports `sharp`, reads image metadata, and encodes WebP. If Alpine compatibility causes an issue, use the supported sharp prebuilt package or change the runtime base image deliberately; do not silently disable server-side processing.
4. Add `@types` only where required. Keep OpenCV.js browser-only and out of server bundles.

### 4.2 Attachment upload API

Create `pages/api/attachments/index.ts` with `bodyParser: false` and `formidable`.

`POST /api/attachments`

Required multipart fields:

```text
file
kind
procedureLogId OR stockMovementId
```

Server flow:

1. Authenticate with the standard NextAuth session and load current permissions.
2. Confirm the target parent record exists and authorise according to attachment context.
3. Enforce a pre-processing upload cap to prevent memory/disk abuse.
4. Read the temporary upload, validate the file signature rather than trusting browser MIME type, and always delete the temporary file in a `finally` block.
5. For images: use `sharp(buffer).rotate()` to honour orientation and strip metadata, reject excessive pixel count, resize without enlargement to 1920 px, encode WebP, and generate a 320 px WebP thumbnail.
6. For PDFs: validate the PDF signature and maximum size; do not pass PDFs through `sharp` in this phase.
7. Calculate SHA-256 from the final stored master. Optionally deduplicate only within the same parent record; do not deduplicate across patients/procedures in a way that leaks existence.
8. Save the attachment row in a Prisma transaction and write metadata-only audit data.
9. Return metadata and URLs, never binary data or a database representation of bytes.

Use explicit errors for unsupported type, too many pages/too-large PDF if page inspection is implemented, too-large image dimensions, and attachment limit reached.

### 4.3 Attachment read and delete APIs

Create:

```text
GET    /api/attachments/[id]            master bytes
GET    /api/attachments/[id]/thumbnail  thumbnail bytes
GET    /api/attachments?procedureLogId=...
GET    /api/attachments?stockMovementId=...
DELETE /api/attachments/[id]
```

Rules:

- Every endpoint authenticates and authorises against the attachment's parent record; IDs alone must not grant access.
- Byte endpoints select only the requested byte column, set `Content-Type`, `Content-Length`, `Content-Disposition: inline`, and `Cache-Control: private, no-store`.
- Metadata endpoints select no `data` or `thumbnailData` fields.
- Delete is a soft delete first (`deletedAt`) unless local retention rules require hard deletion. A controlled purge job can hard-delete expired soft-deleted records later.
- Audit creation/deletion and never log buffer contents.

### 4.4 Inventory API

Implement API routes under `pages/api/inventory/`:

```text
GET/POST    /api/inventory/items
GET/PATCH   /api/inventory/items/[id]
GET/POST    /api/inventory/locations
GET/POST    /api/inventory/suppliers
GET         /api/inventory/balances
GET         /api/inventory/movements
POST        /api/inventory/receipts
POST        /api/inventory/issues
POST        /api/inventory/returns
POST        /api/inventory/transfers
POST        /api/inventory/stock-takes
GET         /api/inventory/alerts
```

Each mutating route must perform these operations in one database transaction:

1. Validate input with Zod.
2. Reject an already used `idempotencyKey` by returning its original result.
3. Atomically update the associated `StockBalance` row. An issue must fail if the resulting balance would become negative.
4. Insert an immutable `StockMovement` record.
5. Write a compact audit event.

Use an atomic conditional database update or a row lock for stock issues; never read a balance, calculate in JavaScript, then separately write it. Transfers create linked outbound and inbound movements under the same transfer reference.

## 5. Frontend and PWA implementation

### 5.1 Inventory UI

Add:

- `/inventory` dashboard: search, category/location filters, current quantity, low-stock and expiry alerts.
- Item detail page/modal: metadata, balances by lot/location, movement history, reorder level, and optional item photos later.
- Receive stock modal: item, supplier, invoice number, lot, expiry, quantity, unit cost, receipt/bill attachments.
- Issue stock modal: item, lot, location, quantity, optional procedure, notes.
- Stock-take modal: counted amount and mandatory adjustment reason.
- Settings views for item catalogue, locations, categories, and suppliers.

Add an Inventory navigation entry in `components/layout/NavBar.tsx` and ensure the mobile navigation has an equivalent route.

### 5.2 Procedure attachment UI

Update `components/modals/ProcedureLogModal.tsx`:

- Add an Attachments section in create/edit/view modes.
- Show thumbnails/cards with kind, filename, upload actor/date, and delete action where permitted.
- Offer explicit attachment kinds: `Procedure bill` and `Procedure screenshot`.
- For a newly created procedure, first save the procedure, then upload queued attachments to the returned procedure ID.
- Show attachment upload failures independently; do not discard a successfully saved procedure because an optional image failed.

### 5.3 Camera capture and image compression

Build a client-only `DocumentScanner` component. It must not be server-rendered because it accesses camera/browser APIs.

1. Request the rear camera with `navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })`.
2. Provide a regular `<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" capture="environment">` fallback for denied permission or unsupported devices.
3. Draw the stream in a preview element with a document outline overlay.
4. Load OpenCV.js locally/bundled in a client-only worker where possible.
5. For sampled frames: downscale, grayscale, blur, run Canny edge detection, find contours, select the largest plausible four-corner polygon, and require stability across several frames.
6. On capture, compute a perspective transform into a flat rectangular scan. Provide manual corner adjustment whenever the automatic result is wrong.
7. Offer Original, Enhanced, and Black-and-white previews. The user must choose the final result before upload.
8. Compress the selected image client-side using canvas/`OffscreenCanvas`: 1920 px max long edge, WebP quality around 0.78 with JPEG fallback, and a 320 px preview. This is bandwidth optimisation only; the server repeats validation/compression.
9. Use `FormData` to upload the compressed master. Queue only short-lived, size-capped pending uploads in IndexedDB when offline, and clearly label them as not yet attached.
10. Release camera tracks and OpenCV matrices when the modal closes to avoid battery/memory leaks.

Do not add attachment byte endpoints to `public/sw.js`'s data cache. Attachment responses are sensitive and should be `no-store`.

## 6. Migration and cutover order

1. Add `sharp`, validate the Docker build, and add server image-processing tests.
2. Add Prisma models, inverse relations, permissions, indexes, and custom SQL constraints in a migration.
3. Implement metadata-only attachment API plus tests.
4. Implement byte-serving and delete endpoints plus authorisation tests.
5. Build attachment components using ordinary file uploads first.
6. Integrate attachments into procedure logs and inventory receipt flow.
7. Implement inventory catalogue, ledger, balances, and transactional stock movement APIs.
8. Add inventory pages, permissions, navigation, and audit display labels.
9. Add `DocumentScanner` with manual capture first, then OpenCV auto-detection and perspective correction.
10. Replace/remove legacy MinIO upload/file routes and `minio` dependencies only after confirming there are no live MinIO objects to migrate.
11. Replace the existing browser-streamed plain SQL backup with a scheduled, encrypted custom-format database backup and a tested restore process.

Deploy database migrations before the application version that requires the new tables. Rollback must preserve attachment data: disable new UI/API paths first, then roll back code; do not drop populated tables as part of rollback.

## 7. Backup, retention, and monitoring

Because attachments are stored in PostgreSQL, a PostgreSQL backup contains both metadata and bytes atomically.

- Schedule custom-format backups with `pg_dump -Fc`; retain an encrypted off-host copy.
- Add a regular restore test to an isolated environment, including a sampled attachment download and checksum verification.
- Retain at least daily backups for the operationally required period and document who can restore them.
- Monitor database size, `Attachment` total bytes/count, backup duration, backup success, disk free space, WAL growth, and failed upload/compression counts.
- Add a monthly capacity report using attachment count/size by kind and year.
- Start with at least 50 GB available for the database volume and alert at 70–80% capacity. Revisit after three months of real attachment data.

## 8. Security and privacy requirements

- Require HTTPS for camera access and all application traffic.
- Keep attachment APIs authenticated and parent-resource authorised.
- Strip image EXIF/GPS metadata with `sharp.rotate()` plus re-encoding.
- Validate magic bytes, content type, byte size, image pixel count, and PDF signature server-side.
- Generate server-side IDs; never use the supplied filename as a path or identifier.
- Return `Cache-Control: private, no-store` for attachment bytes and avoid service-worker caching.
- Encrypt database backups and restrict database/backup access to authorised operators.
- Record attachment metadata in the audit trail without including patient images or bills.

## 9. Verification and acceptance criteria

### Attachments

- A mobile user can photograph a receipt, see a crop/preview, and attach it to a stock receipt.
- A user can attach a bill or screenshot to an existing procedure according to their permissions.
- Generated image master is WebP, orientation is correct, EXIF is absent, and thumbnail displays without loading the master.
- A malformed image, spoofed MIME type, oversized payload, oversized pixel dimensions, and unauthorised parent ID are rejected.
- A user cannot retrieve an attachment outside their permitted procedure/inventory access.
- Procedure and inventory lists do not include binary attachment fields.

### Inventory

- Concurrent issues cannot cause negative balances.
- Repeating a request with the same idempotency key does not duplicate stock movement.
- Every balance-affecting action has a corresponding immutable movement and audit record.
- Receipt bill attachment remains accessible from movement history.
- Low-stock and expired/near-expiry alerts correctly reflect balances/lots.

### Operations

- `npm run build` succeeds locally and in the existing Docker image with `sharp`.
- Prisma migrations apply cleanly to a copy of production-like data.
- A custom-format backup restores successfully and a restored attachment hash matches the original.
- Camera scanner gracefully falls back to file upload if camera permission is unavailable.

