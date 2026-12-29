import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  ImagePlus,
  QrCode,
} from "lucide-react";
import type { FurnitureItem, MaterialOption } from "@cm-studio/shared";
import {
  applyCustomization,
  resolveDefaultMaterialId,
} from "../lib/customizer";
import { computeCutLayout } from "../lib/cutLayout";
import { summarizeEdgeBanding } from "../lib/edgeBanding";
import { ORDER_CONTACT_URL } from "../lib/featureFlags";
import {
  buildFlatPackOrderMessage,
  estimateFlatPackKitPrice,
} from "../lib/flatPackPricing";
import {
  calculateBudget,
  formatOverallSize,
  formatThb,
  getTotalCutPieces,
} from "../lib/format";
import {
  buildPromptPayPayload,
  DEFAULT_BANK_CONFIG,
  DEFAULT_PROMPTPAY_CONFIG,
} from "../lib/promptpay";
import {
  formatThaiFullAddress,
  loadThaiAddressIndex,
  type ThaiAddressIndex,
} from "../lib/thaiAddress";
import {
  buildOrderHash,
  resolveStorefrontCustomization,
  type FurnitureQueryParams,
} from "../lib/urlState";

type PaymentMethodKey = "promptpay" | "bank_transfer";

interface CheckoutPageProps {
  item: FurnitureItem;
  materials: MaterialOption[];
  initialQuery?: FurnitureQueryParams;
  onBackToOrder: (orderHash: string) => void;
  onBackToStore: () => void;
}

const INPUT_CLS =
  "w-full rounded-xl border border-wood-border bg-wood-bg/40 px-3 py-2.5 text-sm text-wood-text placeholder:text-wood-muted/70 focus:border-wood-accent focus:outline-none disabled:cursor-not-allowed disabled:border-stone-300 disabled:bg-stone-200/80 disabled:text-stone-400";

export function CheckoutPage({
  item,
  materials,
  initialQuery,
  onBackToOrder,
  onBackToStore,
}: CheckoutPageProps) {
  const defaultCustomization = useMemo(
    () => ({
      widthMm: item.overallSizeMm.widthMm,
      depthMm: item.overallSizeMm.depthMm,
      heightMm: item.overallSizeMm.heightMm,
      materialId: resolveDefaultMaterialId(item, materials) || null,
      finishId: item.defaultFinishId ?? null,
      loadDuty: "normal" as const,
      joineryMode: "standard" as const,
    }),
    [item, materials]
  );

  const customization = useMemo(
    () => resolveStorefrontCustomization(item, materials, initialQuery),
    [item, materials, initialQuery]
  );

  const customized = useMemo(
    () =>
      applyCustomization(
        item,
        item.tiers.beginner,
        customization,
        materials,
        []
      ),
    [item, customization, materials]
  );

  const displayItem = customized.item;
  const tierPlan = customized.tierPlan;
  const budget = useMemo(
    () => calculateBudget(tierPlan.shoppingList),
    [tierPlan.shoppingList]
  );
  const cutLayout = useMemo(
    () => computeCutLayout(tierPlan.cutList),
    [tierPlan.cutList]
  );
  const edgeSummary = useMemo(
    () => summarizeEdgeBanding(tierPlan.cutList, displayItem.slug),
    [tierPlan.cutList, displayItem.slug]
  );
  const totalPieces = useMemo(
    () => getTotalCutPieces(tierPlan.cutList),
    [tierPlan.cutList]
  );
  const pricing = useMemo(
    () =>
      estimateFlatPackKitPrice({
        materialMinThb: budget.minThb,
        materialMaxThb: budget.maxThb,
        totalSheets: cutLayout.totalSheets,
        totalEdgeMeters: edgeSummary.totalMeters,
        totalPieces,
      }),
    [budget.minThb, budget.maxThb, cutLayout.totalSheets, edgeSummary.totalMeters, totalPieces]
  );

  const orderHash = useMemo(
    () => buildOrderHash(item.slug, customization, defaultCustomization, materials),
    [item.slug, customization, defaultCustomization, materials]
  );

  const sizeLabelCm = formatOverallSize(
    displayItem.overallSizeMm.widthMm,
    displayItem.overallSizeMm.depthMm,
    displayItem.overallSizeMm.heightMm,
    "cm"
  );

  // Lazy-loaded Thai geography dataset
  const [addressIndex, setAddressIndex] = useState<ThaiAddressIndex | null>(null);
  const [addressLoadError, setAddressLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    loadThaiAddressIndex()
      .then((idx) => {
        if (active) setAddressIndex(idx);
      })
      .catch(() => {
        if (active) setAddressLoadError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Contact fields
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");

  // Cascading address fields
  const [houseNo, setHouseNo] = useState("");
  const [soi, setSoi] = useState("");
  const [road, setRoad] = useState("");
  const [province, setProvince] = useState("");
  const [district, setDistrict] = useState("");
  const [subdistrict, setSubdistrict] = useState("");
  const [postalCode, setPostalCode] = useState("");

  const districts = useMemo(
    () => (addressIndex && province ? addressIndex.getDistricts(province) : []),
    [addressIndex, province]
  );
  const subdistricts = useMemo(
    () =>
      addressIndex && province && district
        ? addressIndex.getSubdistricts(province, district)
        : [],
    [addressIndex, province, district]
  );

  // Payment & Slip state
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodKey>("promptpay");
  const [promptPaySvg, setPromptPaySvg] = useState<string | null>(null);
  const [copiedBank, setCopiedBank] = useState(false);
  const [copiedOrder, setCopiedOrder] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [slipFile, setSlipFile] = useState<File | null>(null);
  const [slipPreviewUrl, setSlipPreviewUrl] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  const [orderRef] = useState(
    () => `CM-${String(Math.floor(100000 + Math.random() * 900000))}`
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isContactValid =
    customerName.trim().length > 0 && customerPhone.trim().length > 0;
  const isAddressValid =
    houseNo.trim().length > 0 &&
    province.trim().length > 0 &&
    district.trim().length > 0 &&
    subdistrict.trim().length > 0 &&
    postalCode.trim().length > 0;
  const isFormReadyForPayment = isContactValid && isAddressValid;
  const isSelectedPaymentConfigured =
    paymentMethod === "promptpay"
      ? !DEFAULT_PROMPTPAY_CONFIG.isPlaceholder
      : !DEFAULT_BANK_CONFIG.isPlaceholder;
  const canComplete =
    isFormReadyForPayment && isSelectedPaymentConfigured && Boolean(slipFile);

  // Generate dynamic PromptPay QR only when real PromptPay ID is configured
  useEffect(() => {
    if (paymentMethod !== "promptpay" || DEFAULT_PROMPTPAY_CONFIG.isPlaceholder) {
      setPromptPaySvg(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const QRCode = await import("qrcode");
        const payload = buildPromptPayPayload(
          DEFAULT_PROMPTPAY_CONFIG.promptPayId,
          pricing.netPriceThb
        );
        const svg = await QRCode.toString(payload, {
          type: "svg",
          margin: 1,
          width: 210,
          color: { dark: "#1e1b18", light: "#ffffff" },
        });
        if (!cancelled) setPromptPaySvg(svg);
      } catch {
        if (!cancelled) setPromptPaySvg(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [paymentMethod, pricing.netPriceThb]);

  // Clean up object URL for uploaded slip preview
  useEffect(() => {
    return () => {
      if (slipPreviewUrl) URL.revokeObjectURL(slipPreviewUrl);
    };
  }, [slipPreviewUrl]);

  function handleProvinceChange(nextProvince: string) {
    setProvince(nextProvince);
    setDistrict("");
    setSubdistrict("");
    setPostalCode("");
  }

  function handleDistrictChange(nextDistrict: string) {
    setDistrict(nextDistrict);
    setSubdistrict("");
    setPostalCode("");
  }

  function handleSubdistrictChange(nextSub: string) {
    setSubdistrict(nextSub);
    const match = subdistricts.find((s) => s.name === nextSub);
    setPostalCode(match?.postalCode ?? "");
  }

  function handleSlipChange(file: File | null) {
    if (slipPreviewUrl) URL.revokeObjectURL(slipPreviewUrl);
    if (!file) {
      setSlipFile(null);
      setSlipPreviewUrl(null);
      return;
    }
    setSlipFile(file);
    setSlipPreviewUrl(URL.createObjectURL(file));
  }

  const fullAddress = useMemo(
    () =>
      formatThaiFullAddress({
        houseNo,
        soi,
        road,
        subdistrict,
        district,
        province,
        postalCode,
      }),
    [houseNo, soi, road, subdistrict, district, province, postalCode]
  );

  const paymentLabel =
    paymentMethod === "promptpay"
      ? `QR พร้อมเพย์ (${DEFAULT_PROMPTPAY_CONFIG.accountName})`
      : `โอนผ่านบัญชีธนาคาร (${DEFAULT_BANK_CONFIG.bankName} ${DEFAULT_BANK_CONFIG.accountNo})`;

  const fullOrderMessage = useMemo(
    () =>
      [
        `เลขอ้างอิง: ${orderRef}`,
        buildFlatPackOrderMessage({
          item: displayItem,
          selectedMaterial: customized.selectedMaterial,
          defaultThicknessMm: tierPlan.cutList[0]?.thicknessMm,
          loadDuty: customized.loadDuty,
          joineryMode: "standard",
          totalSheets: cutLayout.totalSheets,
          totalPieces,
          totalEdgeMeters: edgeSummary.totalMeters,
          pricing,
          customerName,
          customerPhone,
          customerEmail,
          shippingAddress: fullAddress,
          paymentMethod: paymentLabel,
          pricingMode: "order",
        }),
        slipFile ? `• ไฟล์สลิป: ${slipFile.name}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    [
      orderRef,
      displayItem,
      customized.selectedMaterial,
      tierPlan.cutList,
      customized.loadDuty,
      cutLayout.totalSheets,
      totalPieces,
      edgeSummary.totalMeters,
      pricing,
      customerName,
      customerPhone,
      customerEmail,
      fullAddress,
      paymentLabel,
      slipFile,
    ]
  );

  async function copyText(text: string, kind: "bank" | "order") {
    setCopyError(false);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      setCopyError(true);
      return;
    }
    if (kind === "bank") {
      setCopiedBank(true);
      window.setTimeout(() => setCopiedBank(false), 2200);
    } else {
      setCopiedOrder(true);
      window.setTimeout(() => setCopiedOrder(false), 2500);
    }
  }

  const promptPayDataUri = promptPaySvg
    ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(promptPaySvg)}`
    : null;

  if (completed) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <section className="rounded-3xl border border-wood-border bg-wood-surface p-6 text-center sm:p-8">
          <CheckCircle2
            className="mx-auto h-12 w-12 text-emerald-600"
            aria-hidden="true"
          />
          <h1 className="mt-3 text-2xl font-bold text-wood-text">
            บันทึกสรุปคำสั่งซื้อแล้ว
          </h1>
          <p className="mt-1 text-sm text-wood-muted">
            เลขอ้างอิงคำสั่งซื้อ <strong className="font-mono text-wood-text">{orderRef}</strong>
          </p>

          <div className="mt-6 space-y-2 rounded-2xl border border-wood-border bg-wood-bg/60 p-4 text-left text-xs leading-relaxed text-wood-text sm:text-sm">
            <p>
              <strong>สินค้า:</strong> {displayItem.nameTh} ({sizeLabelCm})
            </p>
            <p>
              <strong>ชนิดไม้:</strong>{" "}
              {customized.selectedMaterial
                ? `${customized.selectedMaterial.nameTh} (${customized.selectedMaterial.thicknessMm} mm)`
                : "ไม้ยางพาราประสาน"}
            </p>
            <p>
              <strong>ยอดชำระสุทธิ:</strong>{" "}
              <span className="font-bold text-wood-accent-dark">
                {formatThb(pricing.netPriceThb)}
              </span>
            </p>
            <p>
              <strong>ผู้รับ:</strong> {customerName} ({customerPhone})
              {customerEmail.trim() ? ` · ${customerEmail.trim()}` : ""}
            </p>
            <p>
              <strong>ที่อยู่จัดส่ง:</strong> {fullAddress}
            </p>
            <p>
              <strong>วิธีชำระเงิน:</strong> {paymentLabel}
            </p>
            {slipPreviewUrl && (
              <div className="pt-2">
                <p className="mb-1.5 text-xs font-semibold text-wood-muted">
                  สลิปการโอนเงินที่แนบ:
                </p>
                <img
                  src={slipPreviewUrl}
                  alt="สลิปการโอนเงิน"
                  className="max-h-52 rounded-xl border border-wood-border object-contain bg-white"
                />
              </div>
            )}
          </div>

          <p className="mt-4 text-xs text-wood-muted">
            ข้อมูลนี้ยังไม่ถูกส่งไปยังเซิร์ฟเวอร์อัตโนมัติ — กรุณากดคัดลอกรายละเอียดด้านล่างแล้วส่งให้ทางร้านพร้อมรูปสลิปเพื่อเริ่มผลิตกับโรงไม้
          </p>

          {copyError && (
            <p className="mt-3 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-900">
              ไม่สามารถคัดลอกลงคลิปบอร์ดได้อัตโนมัติ กรุณาตรวจสอบสิทธิ์ของเบราว์เซอร์แล้วลองใหม่
            </p>
          )}

          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => void copyText(fullOrderMessage, "order")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-wood-accent px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-wood-accent-dark"
            >
              {copiedOrder ? (
                <Check className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              {copiedOrder ? "คัดลอกแล้ว" : "คัดลอกรายละเอียดคำสั่งซื้อทั้งหมด"}
            </button>
            {ORDER_CONTACT_URL && (
              <a
                href={ORDER_CONTACT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-wood-border bg-wood-surface px-5 py-2.5 text-sm font-semibold text-wood-text transition hover:bg-wood-soft"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                ส่งคำสั่งซื้อให้ทางร้าน
              </a>
            )}
            <button
              type="button"
              onClick={onBackToStore}
              className="inline-flex items-center rounded-xl border border-wood-border bg-wood-bg px-5 py-2.5 text-sm font-semibold text-wood-text transition hover:bg-wood-soft"
            >
              กลับหน้าร้าน
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <button
        type="button"
        onClick={() => onBackToOrder(orderHash)}
        className="no-print inline-flex items-center gap-1.5 text-sm font-medium text-wood-muted hover:text-wood-text"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        กลับไปหน้าสรุปคำสั่งซื้อ
      </button>

      {/* Compact Order Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-wood-border bg-wood-surface px-5 py-4">
        <div>
          <h1 className="text-xl font-bold text-wood-text sm:text-2xl">
            ข้อมูลจัดส่งและการชำระเงิน
          </h1>
          <p className="mt-0.5 text-xs text-wood-muted">
            {displayItem.nameTh} · {sizeLabelCm}
            {customized.selectedMaterial ? ` · ${customized.selectedMaterial.nameTh}` : ""}
          </p>
        </div>
        <div className="text-left sm:text-right">
          <p className="text-[11px] text-wood-muted">ยอดชำระสุทธิ</p>
          <p className="text-xl font-bold text-wood-accent-dark">
            {formatThb(pricing.netPriceThb)}
          </p>
        </div>
      </header>

      {/* 1. Contact Info */}
      <section className="space-y-4 rounded-2xl border border-wood-border bg-wood-surface p-5 sm:p-6">
        <h2 className="text-base font-bold text-wood-text">1. ข้อมูลผู้รับ</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-wood-text">
              ชื่อ–นามสกุล <span className="text-rose-600">*</span>
            </span>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="กรอกชื่อ–นามสกุลผู้รับ"
              className={INPUT_CLS}
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-wood-text">
              เบอร์โทรศัพท์ <span className="text-rose-600">*</span>
            </span>
            <input
              type="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="08X-XXX-XXXX"
              className={INPUT_CLS}
            />
          </label>
          <label className="block space-y-1 sm:col-span-2">
            <span className="text-xs font-semibold text-wood-text">
              อีเมล <span className="font-normal text-wood-muted">(ถ้ามี)</span>
            </span>
            <input
              type="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="name@example.com"
              className={INPUT_CLS}
            />
          </label>
        </div>
      </section>

      {/* 2. Cascading Thai Shipping Address */}
      <section className="space-y-4 rounded-2xl border border-wood-border bg-wood-surface p-5 sm:p-6">
        <h2 className="text-base font-bold text-wood-text">2. ที่อยู่จัดส่ง</h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-wood-text">
              เลขที่บ้าน <span className="text-rose-600">*</span>
            </span>
            <input
              type="text"
              value={houseNo}
              onChange={(e) => setHouseNo(e.target.value)}
              placeholder="เช่น 123/45"
              className={INPUT_CLS}
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-wood-text">ซอย</span>
            <input
              type="text"
              value={soi}
              onChange={(e) => setSoi(e.target.value)}
              placeholder="เช่น ลาดพร้าว 10"
              className={INPUT_CLS}
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-wood-text">ถนน</span>
            <input
              type="text"
              value={road}
              onChange={(e) => setRoad(e.target.value)}
              placeholder="เช่น ถนนสุขุมวิท"
              className={INPUT_CLS}
            />
          </label>
        </div>

        {addressLoadError && (
          <p className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            ไม่สามารถโหลดข้อมูลจังหวัด–อำเภอ–ตำบลได้ กรุณารีเฟรชหน้าใหม่อีกครั้ง
          </p>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-wood-text">
              จังหวัด <span className="text-rose-600">*</span>
            </span>
            <select
              value={province}
              disabled={!addressIndex}
              onChange={(e) => handleProvinceChange(e.target.value)}
              className={INPUT_CLS}
            >
              <option value="">
                {addressIndex ? "— เลือกจังหวัด —" : "กำลังโหลดรายชื่อจังหวัด..."}
              </option>
              {(addressIndex?.provinces ?? []).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-wood-text">
              อำเภอ / เขต <span className="text-rose-600">*</span>
            </span>
            <select
              value={district}
              disabled={!province}
              onChange={(e) => handleDistrictChange(e.target.value)}
              className={INPUT_CLS}
            >
              <option value="">
                {province ? "— เลือกอำเภอ / เขต —" : "เลือกจังหวัดก่อน"}
              </option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-wood-text">
              ตำบล / แขวง <span className="text-rose-600">*</span>
            </span>
            <select
              value={subdistrict}
              disabled={!district}
              onChange={(e) => handleSubdistrictChange(e.target.value)}
              className={INPUT_CLS}
            >
              <option value="">
                {district ? "— เลือกตำบล / แขวง —" : "เลือกอำเภอ / เขตก่อน"}
              </option>
              {subdistricts.map((s) => (
                <option key={s.name} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-wood-text">
              รหัสไปรษณีย์
            </span>
            <input
              type="text"
              readOnly
              disabled={!subdistrict}
              value={postalCode}
              placeholder="กรอกอัตโนมัติเมื่อเลือกตำบล / แขวง"
              className={`${INPUT_CLS} font-mono`}
            />
          </label>
        </div>
      </section>

      {/* 3. Payment Method & Slip Upload */}
      <section
        className={`space-y-4 rounded-2xl border border-wood-border bg-wood-surface p-5 sm:p-6 transition ${
          isFormReadyForPayment ? "" : "opacity-60"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-wood-text">
            3. ชำระเงินและแนบสลิป
          </h2>
          {!isFormReadyForPayment && (
            <span className="text-xs text-wood-muted">
              กรุณากรอกข้อมูลผู้รับและที่อยู่ให้ครบก่อน
            </span>
          )}
        </div>

        <fieldset
          disabled={!isFormReadyForPayment}
          className="space-y-4 disabled:cursor-not-allowed"
        >
          {/* 2 Payment Options */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setPaymentMethod("promptpay")}
              aria-pressed={paymentMethod === "promptpay"}
              className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-left text-sm font-semibold transition ${
                paymentMethod === "promptpay"
                  ? "border-wood-accent bg-wood-soft/80 text-wood-accent-dark ring-1 ring-wood-accent/40"
                  : "border-wood-border bg-wood-bg/50 text-wood-text hover:bg-wood-bg"
              }`}
            >
              <QrCode className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
              QR พร้อมเพย์
            </button>
            <button
              type="button"
              onClick={() => setPaymentMethod("bank_transfer")}
              aria-pressed={paymentMethod === "bank_transfer"}
              className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-left text-sm font-semibold transition ${
                paymentMethod === "bank_transfer"
                  ? "border-wood-accent bg-wood-soft/80 text-wood-accent-dark ring-1 ring-wood-accent/40"
                  : "border-wood-border bg-wood-bg/50 text-wood-text hover:bg-wood-bg"
              }`}
            >
              <Building2 className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
              เลขบัญชีธนาคาร
            </button>
          </div>

          {/* Payment Detail Box */}
          {paymentMethod === "promptpay" ? (
            DEFAULT_PROMPTPAY_CONFIG.isPlaceholder ? (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-center text-xs text-amber-950">
                <p className="font-bold">ยังไม่เปิดรับชำระผ่าน QR พร้อมเพย์</p>
                <p className="mt-1 text-amber-900">
                  กรุณาตั้งค่าเบอร์หรือเลขพร้อมเพย์จริงผ่าน <code>VITE_PROMPTPAY_ID</code> ก่อนเปิดใช้งาน
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-wood-border bg-wood-bg/50 p-5 text-center">
                <div className="flex h-[226px] w-[226px] items-center justify-center rounded-2xl border border-wood-border bg-white p-2 shadow-xs">
                  {promptPayDataUri ? (
                    <img
                      src={promptPayDataUri}
                      alt="QR พร้อมเพย์สำหรับชำระเงิน"
                      width={210}
                      height={210}
                      className="h-[210px] w-[210px]"
                    />
                  ) : (
                    <p className="text-xs text-wood-muted">กำลังสร้าง QR พร้อมเพย์...</p>
                  )}
                </div>
                <div className="space-y-0.5 text-xs text-wood-text">
                  <p className="font-bold">{DEFAULT_PROMPTPAY_CONFIG.accountName}</p>
                  <p className="text-base font-bold text-wood-accent-dark">
                    {formatThb(pricing.netPriceThb)}
                  </p>
                </div>
              </div>
            )
          ) : DEFAULT_BANK_CONFIG.isPlaceholder ? (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-center text-xs text-amber-950">
              <p className="font-bold">ยังไม่เปิดรับโอนผ่านบัญชีธนาคาร</p>
              <p className="mt-1 text-amber-900">
                กรุณาตั้งค่าเลขบัญชีจริงผ่าน <code>VITE_BANK_ACCOUNT_NO</code> ก่อนเปิดใช้งาน
              </p>
            </div>
          ) : (
            <div className="space-y-3 rounded-2xl border border-wood-border bg-wood-bg/50 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-xs font-medium text-wood-muted">
                    {DEFAULT_BANK_CONFIG.bankName}
                  </p>
                  <p className="font-mono text-xl font-bold tracking-wide text-wood-text">
                    {DEFAULT_BANK_CONFIG.accountNo}
                  </p>
                  <p className="text-xs text-wood-text">
                    ชื่อบัญชี: {DEFAULT_BANK_CONFIG.accountName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      DEFAULT_BANK_CONFIG.accountNo.replace(/\D/g, ""),
                      "bank"
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-wood-accent px-4 py-2 text-xs font-semibold text-white transition hover:bg-wood-accent-dark"
                >
                  {copiedBank ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {copiedBank ? "คัดลอกแล้ว" : "คัดลอกเลขบัญชี"}
                </button>
              </div>
              {copyError && (
                <p className="text-xs text-rose-800">
                  ไม่สามารถคัดลอกเลขบัญชีได้อัตโนมัติ กรุณาคัดลอกจากหน้าจอโดยตรง
                </p>
              )}
            </div>
          )}

          {/* Payment Slip Upload */}
          <div className="space-y-2 border-t border-wood-border/70 pt-4">
            <p className="text-xs font-bold text-wood-text">
              แนบสลิปการโอนเงิน <span className="text-rose-600">*</span>
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => handleSlipChange(e.target.files?.[0] ?? null)}
              className="hidden"
            />
            {slipPreviewUrl && slipFile ? (
              <div className="flex flex-col items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3.5 sm:flex-row sm:items-center">
                <img
                  src={slipPreviewUrl}
                  alt="ตัวอย่างสลิปการโอนเงิน"
                  className="h-28 w-28 rounded-xl border border-wood-border bg-white object-cover"
                />
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-wood-text">
                    {slipFile.name}
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-lg border border-wood-border bg-white px-3 py-1.5 text-xs font-semibold text-wood-text hover:bg-wood-soft"
                  >
                    เปลี่ยนรูปสลิป
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-wood-border bg-wood-bg/40 px-4 py-6 text-sm font-semibold text-wood-muted transition hover:border-wood-accent/60 hover:bg-wood-soft/40 hover:text-wood-text disabled:cursor-not-allowed"
              >
                <ImagePlus className="h-5 w-5" aria-hidden="true" />
                เลือกรูปสลิปการโอนเงิน
              </button>
            )}
          </div>
        </fieldset>
      </section>

      {/* Bottom Actions */}
      <div className="flex items-center justify-end gap-3 pb-4">
        <button
          type="button"
          onClick={() => onBackToOrder(orderHash)}
          className="rounded-xl border border-wood-border bg-wood-surface px-5 py-2.5 text-sm font-semibold text-wood-text transition hover:bg-wood-soft"
        >
          ย้อนกลับ
        </button>
        <button
          type="button"
          disabled={!canComplete}
          onClick={() => setCompleted(true)}
          className="rounded-xl bg-wood-accent px-6 py-2.5 text-sm font-bold text-white transition hover:bg-wood-accent-dark disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-500"
        >
          เสร็จสิ้น
        </button>
      </div>
    </div>
  );
}
