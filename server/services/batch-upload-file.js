/**
 * Validates and returns the Multer temporary-file descriptor attached to a
 * parsed batch entry. The descriptor must remain available until persistence
 * completes; callers remove its temporary path in the route's finally block.
 */
export function requireBatchUploadedFile(entry) {
  const file = entry?.file;
  if (!file || typeof file.path !== 'string' || !file.path.trim()) {
    const fileName = String(entry?.fileName || 'Fail RPT');
    throw new Error(
      `Fail sementara untuk "${fileName}" tidak ditemui selepas proses bacaan. ` +
      'Sila pratonton semula dan muat naik kumpulan RPT sekali lagi.'
    );
  }
  return file;
}
