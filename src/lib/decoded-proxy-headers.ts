
export function headersForDecodedProxyBody(source: HeadersInit): Headers {
  const headers = new Headers(source)
  headers.delete('content-encoding')
  headers.delete('content-length')
  headers.delete('transfer-encoding')
  return headers
}
