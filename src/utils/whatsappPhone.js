export const normalizeWhatsAppPhone = (value) =>
  value.trim().replace(/^\+/, "").replace(/[\s()-]/g, "");

export const isWhatsAppPhone = (value) => /^[1-9]\d{6,14}$/.test(value);

export function formatWhatsAppPhone(value) {
  if (!isWhatsAppPhone(value)) return "";

  const northAmerican = /^1(\d{3})(\d{3})(\d{4})$/.exec(value);
  if (northAmerican) {
    const [, area, exchange, line] = northAmerican;
    return `+1 ${area}-${exchange}-${line}`;
  }

  const guatemalan = /^502(\d{4})(\d{4})$/.exec(value);
  if (guatemalan) {
    const [, prefix, line] = guatemalan;
    return `+502 ${prefix}-${line}`;
  }

  return `+${value}`;
}
