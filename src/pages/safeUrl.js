function schemeOf(value) {
  const colonIndex = value.indexOf(":");
  if (colonIndex < 0) return "";
  let scheme = "";
  for (let index = 0; index < colonIndex; index += 1) {
    const character = value.charCodeAt(index);
    if (character > 0x20 && character !== 0x7f) {
      scheme += value[index];
    }
  }
  return scheme.toLowerCase();
}

export function safeImageUrl(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  const url = value.trim();
  if (schemeOf(url) === "javascript") return "";
  return url;
}

export function safeExternalUrl(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  const url = value.trim();
  if (schemeOf(url) === "javascript") return "";
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? url : "";
  } catch {
    return "";
  }
}
