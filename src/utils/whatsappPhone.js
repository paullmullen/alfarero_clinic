export const normalizeWhatsAppPhone = (value) =>
  value.trim().replace(/^\+/, "").replace(/[\s()-]/g, "");

export const isWhatsAppPhone = (value) => /^[1-9]\d{6,14}$/.test(value);
