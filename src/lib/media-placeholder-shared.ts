export function isBlurDataURL(value: string | null | undefined): boolean {
  return Boolean(value && /^data:image\/(?:webp|jpeg|jpg|png);base64,[A-Za-z0-9+/=]+$/.test(value))
}

export function isDominantColor(value: string | null | undefined): boolean {
  return Boolean(value && /^#[0-9A-Fa-f]{6}$/.test(value))
}
