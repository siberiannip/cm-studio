const ENV_PROMPTPAY_ID = (
  (import.meta.env.VITE_PROMPTPAY_ID as string | undefined) ?? ""
).trim();
const ENV_PROMPTPAY_NAME = (
  (import.meta.env.VITE_PROMPTPAY_NAME as string | undefined) ?? ""
).trim();
const ENV_BANK_NAME = (
  (import.meta.env.VITE_BANK_NAME as string | undefined) ?? ""
).trim();
const ENV_BANK_ACCOUNT_NO = (
  (import.meta.env.VITE_BANK_ACCOUNT_NO as string | undefined) ?? ""
).trim();
const ENV_BANK_ACCOUNT_NAME = (
  (import.meta.env.VITE_BANK_ACCOUNT_NAME as string | undefined) ?? ""
).trim();

export const DEFAULT_PROMPTPAY_CONFIG = {
  promptPayId: ENV_PROMPTPAY_ID || "0800000000",
  accountName: ENV_PROMPTPAY_NAME || "CM Studio",
  isPlaceholder: ENV_PROMPTPAY_ID.length === 0,
};

export const DEFAULT_BANK_CONFIG = {
  bankName: ENV_BANK_NAME || "ธนาคารกสิกรไทย",
  accountNo: ENV_BANK_ACCOUNT_NO || "000-0-00000-0",
  accountName: ENV_BANK_ACCOUNT_NAME || "CM Studio",
  isPlaceholder: ENV_BANK_ACCOUNT_NO.length === 0,
};

function tlv(id: string, value: string): string {
  return `${id}${String(value.length).padStart(2, "0")}${value}`;
}

/** Standard CRC-16/CCITT-FALSE checksum used by EMVCo Thai PromptPay QR payloads. */
export function crc16CcittFalse(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function sanitizePromptPayTarget(raw: string): {
  tag: "01" | "02";
  value: string;
} {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 13) {
    return { tag: "02", value: digits };
  }
  if (digits.length === 10 && digits.startsWith("0")) {
    return { tag: "01", value: `0066${digits.slice(1)}` };
  }
  if (digits.length >= 11 && digits.startsWith("66")) {
    return { tag: "01", value: `00${digits}` };
  }
  return { tag: "01", value: `0066${digits}` };
}

/** Build a valid EMVCo PromptPay QR payload string (zero dependencies). */
export function buildPromptPayPayload(
  target: string,
  amountThb?: number
): string {
  const { tag, value } = sanitizePromptPayTarget(target);
  const merchantInfo = tlv("00", "A000000677010111") + tlv(tag, value);
  const hasAmount =
    typeof amountThb === "number" && Number.isFinite(amountThb) && amountThb > 0;

  let payload = "";
  payload += tlv("00", "01"); // Payload Format Indicator
  payload += tlv("01", hasAmount ? "12" : "11"); // Dynamic (with amount) / Static
  payload += tlv("29", merchantInfo); // PromptPay Merchant Account Info
  payload += tlv("53", "764"); // Currency: THB
  if (hasAmount) {
    payload += tlv("54", amountThb.toFixed(2));
  }
  payload += tlv("58", "TH"); // Country Code
  payload += "6304"; // CRC tag + length

  return payload + crc16CcittFalse(payload);
}
