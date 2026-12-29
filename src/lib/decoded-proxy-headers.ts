/**
 * fetch() decompresses gzip and br bodies, but the Response headers still
 * describe the compressed payload. Copying those headers onto the decoded
 * body makes Safari fail with "cannot decode raw data".
 */
export function headersForDecodedProxyBody(source: HeadersInit): Headers {
  const headers = new Headers(source)
  headers.delete('content-encoding')
  headers.delete('content-length')
  headers.delete('transfer-encoding')
  return headers
}
