const RAW_ENABLE_CHECKOUT = (
  (import.meta.env.VITE_ENABLE_CHECKOUT as string | undefined) ?? ""
)
  .trim()
  .toLowerCase();

const RAW_ORDER_CONTACT_URL = (
  (import.meta.env.VITE_ORDER_CONTACT_URL as string | undefined) ?? ""
).trim();

const RAW_SHOW_ALL_CATALOG = (
  (import.meta.env.VITE_SHOW_ALL_CATALOG as string | undefined) ?? ""
)
  .trim()
  .toLowerCase();

/**
 * Phase 0 Freeze Flag:
 * Keep CheckoutPage (PromptPay QR, bank transfer, cascading Thai address, slip upload)
 * disabled by default until Phase 0 woodshop validation + prototype + real payment env vars are ready.
 */
export const ENABLE_CHECKOUT = RAW_ENABLE_CHECKOUT === "true";

/**
 * Phase 0 Hero Focus Flag:
 * Show only the 2 Phase 0 Hero Products on the public catalog by default
 * (set VITE_SHOW_ALL_CATALOG=true to show all 8 catalog models).
 */
export const SHOW_ALL_CATALOG = RAW_SHOW_ALL_CATALOG === "true";

const RAW_ORDER_SHEET_WEBHOOK_URL = (
  (import.meta.env.VITE_ORDER_SHEET_WEBHOOK_URL as string | undefined) ?? ""
).trim();

/** Optional external contact link (e.g. chat/order form) for Phase 0 quote inquiries. */
export const ORDER_CONTACT_URL = RAW_ORDER_CONTACT_URL;

/**
 * Optional Google Apps Script Web App URL to log Phase 0 order/quote leads into Google Sheets.
 * See scripts/google-apps-script-orders.gs for setup.
 */
export const ORDER_SHEET_WEBHOOK_URL = RAW_ORDER_SHEET_WEBHOOK_URL;
