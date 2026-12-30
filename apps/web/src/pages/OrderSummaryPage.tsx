import { useMemo, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Send,
} from "lucide-react";
import type { FurnitureItem, MaterialOption } from "@cm-studio/shared";
import { FurnitureThumbSvg } from "../components/FurnitureThumbSvg";
import {
  applyCustomization,
  resolveDefaultMaterialId,
} from "../lib/customizer";
import {
  ENABLE_CHECKOUT,
  ORDER_SHEET_WEBHOOK_URL,
} from "../lib/featureFlags";
import {
  buildFlatPackOrderMessage,
  computeFlatPackSummary,
} from "../lib/flatPackPricing";
import { formatOverallSize, formatThb } from "../lib/format";
import {
  resolveMaterialSwatch,
  resolveProductPhotoUrl,
} from "../lib/materialSwatches";
import {
  generateOrderLeadId,
  isValidEmail,
  submitOrderLead,
  THAI_PROVINCES,
  type OrderLeadRecord,
} from "../lib/orderSubmission";
import {
  buildCheckoutHash,
  buildFurnitureHash,
  resolveStorefrontCustomization,
  type FurnitureQueryParams,
} from "../lib/urlState";

interface OrderSummaryPageProps {
  item: FurnitureItem;
  materials: MaterialOption[];
  initialQuery?: FurnitureQueryParams;
  onBackToDetail: (detailHash: string) => void;
  onProceedToCheckout: (checkoutHash: string) => void;
}

export function OrderSummaryPage({
  item,
  materials,
  initialQuery,
  onBackToDetail,
  onProceedToCheckout,
}: OrderSummaryPageProps) {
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
  const { cutLayout, edgeSummary, totalPieces, usedAreaM2, pricing } = useMemo(
    () => computeFlatPackSummary(displayItem, tierPlan, customized.selectedMaterial),
    [displayItem, tierPlan, customized.selectedMaterial]
  );

  const detailHash = useMemo(
    () =>
      buildFurnitureHash(
        item.slug,
        customization,
        defaultCustomization,
        materials
      ),
    [item.slug, customization, defaultCustomization, materials]
  );
  const checkoutHash = useMemo(
    () =>
      buildCheckoutHash(
        item.slug,
        customization,
        defaultCustomization,
        materials
      ),
    [item.slug, customization, defaultCustomization, materials]
  );

  const [customerName, setCustomerName] = useState("");
  const [email, setEmail] = useState("");
  const [province, setProvince] = useState("กรุงเทพมหานคร");
  const [contactNote, setContactNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedRecord, setSubmittedRecord] = useState<OrderLeadRecord | null>(
    null
  );
  const [deliveryMode, setDeliveryMode] = useState<
    "google_sheet" | "local_only" | null
  >(null);
  const [copiedSpec, setCopiedSpec] = useState(false);
  const [copyError, setCopyError] = useState(false);

  const orderMessage = useMemo(
    () =>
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
        customerName: customerName.trim() || undefined,
        customerEmail: email.trim() || undefined,
        customerPhone: contactNote.trim() || undefined,
        shippingAddress: province || undefined,
        pricingMode: ENABLE_CHECKOUT ? "order" : "quote",
      }),
    [
      displayItem,
      customized.selectedMaterial,
      tierPlan.cutList,
      customized.loadDuty,
      cutLayout.totalSheets,
      totalPieces,
      edgeSummary.totalMeters,
      pricing,
      customerName,
      email,
      contactNote,
      province,
    ]
  );

  const sizeLabelCm = formatOverallSize(
    displayItem.overallSizeMm.widthMm,
    displayItem.overallSizeMm.depthMm,
    displayItem.overallSizeMm.heightMm,
    "cm"
  );
  const photoUrl = resolveProductPhotoUrl(displayItem.slug);
  const activeSwatch = resolveMaterialSwatch(customized.selectedMaterial?.code);

  async function handleSubmitLead(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    const trimmedName = customerName.trim();
    const trimmedEmail = email.trim();
    if (!trimmedName) {
      setFormError("กรุณากรอกชื่อ–นามสกุล");
      return;
    }
    if (!isValidEmail(trimmedEmail)) {
      setFormError("กรุณากรอกอีเมลให้ถูกต้อง (เช่น name@example.com)");
      return;
    }
    if (!province) {
      setFormError("กรุณาเลือกจังหวัด");
      return;
    }

    const record: OrderLeadRecord = {
      id: generateOrderLeadId(),
      createdAt: new Date().toISOString(),
      customerName: trimmedName,
      email: trimmedEmail,
      province,
      contactNote: contactNote.trim() || undefined,
      itemSlug: displayItem.slug,
      itemNameTh: displayItem.nameTh,
      dimensionsMm: { ...displayItem.overallSizeMm },
      materialCode: customized.selectedMaterial?.code ?? "melamine_mdf_18",
      materialNameTh:
        customized.selectedMaterial?.nameTh ?? "ไม้ MDF เคลือบเมลามีน",
      loadDuty: customized.loadDuty,
      usedAreaM2,
      estimatedPriceThb: pricing.netPriceThb,
      totalEdgeMeters: Number(edgeSummary.totalMeters.toFixed(1)),
      cutList: tierPlan.cutList,
      status: "new",
    };

    setSubmitting(true);
    try {
      const result = await submitOrderLead(record, ORDER_SHEET_WEBHOOK_URL);
      setSubmittedRecord(result.record);
      setDeliveryMode(result.delivery);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopySpec() {
    setCopyError(false);
    try {
      await navigator.clipboard.writeText(orderMessage);
    } catch {
      setCopyError(true);
      return;
    }
    setCopiedSpec(true);
    window.setTimeout(() => setCopiedSpec(false), 2500);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <button
        type="button"
        onClick={() => onBackToDetail(detailHash)}
        className="no-print inline-flex items-center gap-1.5 text-sm font-medium text-wood-muted hover:text-wood-text"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        กลับไปแก้ไขสเปกสินค้า
      </button>

      {/* Centered Bag Hero */}
      <section className="text-center">
        <h1 className="text-2xl font-bold tracking-tight text-wood-ink sm:text-3xl">
          {ENABLE_CHECKOUT ? "สรุปคำสั่งซื้อของคุณ" : "สรุปสเปกและขอราคาประเมิน"}
        </h1>
        {!ENABLE_CHECKOUT && (
          <p className="mt-1.5 text-xs text-wood-muted sm:text-sm">
            ส่งสเปกเพื่อขอประเมินราคาจริงได้ฟรี ยังไม่มีการเรียกเก็บเงิน
          </p>
        )}
      </section>

      {/* Line Item (Bag Style with Hairlines) */}
      <section className="border-y border-wood-border py-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <div className="w-full shrink-0 sm:w-44">
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt={displayItem.nameTh}
                  className="aspect-[4/3] w-full rounded-2xl border border-wood-border/60 bg-[#efe8dc] object-cover"
                />
              ) : (
                <FurnitureThumbSvg
                  item={displayItem}
                  materialCode={customized.selectedMaterial?.code}
                  className="h-28 w-full rounded-2xl border border-wood-border/60 bg-wood-surface p-2"
                />
              )}
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-wood-ink">
                {displayItem.nameTh}
              </h2>
              <p className="text-xs text-wood-muted">{displayItem.nameEn}</p>
              <ul className="space-y-1 pt-1 text-xs text-wood-text sm:text-sm">
                <li className="tabular-nums">ขนาดรวม: {sizeLabelCm}</li>
                <li>
                  สีและผิวไม้: {activeSwatch.colorLabelTh} ·{" "}
                  <span className="text-wood-muted">
                    {customized.selectedMaterial
                      ? `${customized.selectedMaterial.nameTh} (${customized.selectedMaterial.thicknessMm} mm)`
                      : "ไม้ MDF เคลือบเมลามีน (18 mm)"}
                  </span>
                </li>
                <li>
                  ระดับรับน้ำหนัก:{" "}
                  {customized.loadDuty === "heavy"
                    ? "เสริมความแข็งแรงพิเศษ"
                    : "ใช้งานทั่วไป"}
                </li>
                <li className="tabular-nums text-wood-muted">
                  ชุดชิ้นไม้พร้อมประกอบ ({totalPieces} ชิ้น) · จำนวน 1 ชุด
                </li>
              </ul>
            </div>
          </div>

          <div className="shrink-0 text-left sm:text-right">
            <p className="tabular-nums text-lg font-bold text-wood-ink sm:text-xl">
              {formatThb(pricing.netPriceThb)}
            </p>
            {!ENABLE_CHECKOUT && (
              <p className="mt-0.5 text-[11px] text-wood-muted">
                ราคาประเมินเบื้องต้น
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Price Summary + Zero-Login Lead Submission Form */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_1.15fr] md:items-start">
        {/* Left: Price Breakdown */}
        <section className="space-y-3 rounded-2xl border border-wood-border bg-wood-surface p-5">
          <h2 className="text-sm font-bold text-wood-ink">สรุปราคาประเมิน</h2>
          <div className="flex items-center justify-between text-sm text-wood-muted">
            <span>{ENABLE_CHECKOUT ? "ยอดรวมสินค้า" : "ราคาชุดพร้อมประกอบ"}</span>
            <span className="tabular-nums font-semibold text-wood-ink">
              {formatThb(pricing.netPriceThb)}
            </span>
          </div>
          <div className="flex items-center justify-between text-sm text-wood-muted">
            <span>ค่าจัดส่ง</span>
            <span className="text-xs text-wood-muted">
              คิดตามระยะจริง (แจ้งก่อนโอน)
            </span>
          </div>
          <div className="border-t border-wood-border pt-3">
            <div className="flex items-baseline justify-between">
              <span className="text-base font-bold text-wood-ink">
                {ENABLE_CHECKOUT ? "ยอดรวมสุทธิ" : "ราคาประเมินเบื้องต้น"}
              </span>
              <span className="tabular-nums text-2xl font-extrabold text-wood-ink">
                {formatThb(pricing.netPriceThb)}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-wood-muted">
              รวมชิ้นไม้พร้อมประกอบครบชุด สกรู ประแจหกเหลี่ยม และ QR คู่มือภาพ 3D ทีละขั้น
            </p>
          </div>

          {ENABLE_CHECKOUT && (
            <button
              type="button"
              onClick={() => onProceedToCheckout(checkoutHash)}
              className="mt-2 inline-flex w-full items-center justify-center rounded-xl bg-wood-ink px-6 py-3 text-sm font-bold text-wood-surface shadow-xs transition hover:bg-wood-ink-hover"
            >
              ดำเนินการชำระเงิน
            </button>
          )}
        </section>

        {/* Right: Zero-Login Google Sheet Lead Capture Form */}
        {!ENABLE_CHECKOUT && (
          <section className="rounded-2xl border border-wood-border bg-wood-surface p-5">
            {submittedRecord ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4">
                  <div className="flex items-center gap-2 text-emerald-800">
                    <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span className="text-sm font-bold">
                      บันทึกสเปกและคำขอประเมินราคาเรียบร้อยแล้ว!
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-emerald-950/90">
                    รหัสคำขอ:{" "}
                    <strong className="font-mono">{submittedRecord.id}</strong>{" "}
                    · ยังไม่มีการเรียกเก็บเงิน เจ้าหน้าที่จะตรวจคิวรอบตัดและติดต่อแจ้งราคาจริงทาง{" "}
                    <strong>{submittedRecord.email}</strong>
                  </p>
                  {deliveryMode === "local_only" && (
                    <p className="mt-2 rounded-lg bg-white/80 px-2.5 py-1.5 text-[11px] text-emerald-900">
                      บันทึกสเปกลงคิวทดลองเรียบร้อย (สามารถเปิดดูและจำลองตัดรวมแผ่นได้ที่หน้า{" "}
                      <code className="font-mono font-bold">#/admin</code>)
                    </p>
                  )}
                </div>

                <dl className="grid grid-cols-2 gap-2 rounded-xl border border-wood-border bg-wood-bg/50 p-3.5 text-xs">
                  <div>
                    <dt className="text-wood-muted">ผู้ติดต่อ</dt>
                    <dd className="mt-0.5 font-semibold text-wood-text">
                      {submittedRecord.customerName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-wood-muted">จังหวัด</dt>
                    <dd className="mt-0.5 font-semibold text-wood-text">
                      {submittedRecord.province}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-wood-muted">อีเมล</dt>
                    <dd className="mt-0.5 font-semibold text-wood-text">
                      {submittedRecord.email}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onBackToDetail(detailHash)}
                    className="flex-1 rounded-xl bg-wood-ink px-4 py-2.5 text-xs font-bold text-wood-surface transition hover:bg-wood-ink-hover"
                  >
                    กลับไปปรับสเปกเพิ่ม
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopySpec()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-wood-border bg-wood-bg px-4 py-2.5 text-xs font-semibold text-wood-text transition hover:bg-wood-soft"
                  >
                    {copiedSpec ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {copiedSpec ? "คัดลอกแล้ว" : "คัดลอกสรุปไว้ดูเอง"}
                  </button>
                </div>

                {copyError && (
                  <p className="text-xs text-rose-700">
                    ไม่สามารถคัดลอกลงคลิปบอร์ดอัตโนมัติได้
                  </p>
                )}

                <details className="group rounded-xl border border-wood-border/80 bg-wood-bg/40 p-3">
                  <summary className="flex cursor-pointer list-none items-center justify-between text-[11px] font-semibold text-wood-muted">
                    <span>ดูรายละเอียดสเปกที่บันทึกไว้</span>
                    <ChevronDown
                      className="h-3.5 w-3.5 transition group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>
                  <pre className="mt-2 max-h-44 overflow-auto whitespace-pre-wrap rounded-lg bg-wood-surface p-2.5 font-sans text-[11px] leading-relaxed text-wood-text select-all">
                    {orderMessage}
                  </pre>
                </details>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmitLead(e)} className="space-y-3.5" noValidate>
                <div>
                  <h2 className="text-sm font-bold text-wood-text">
                    บันทึกสเปกเพื่อขอประเมินราคาจริง
                  </h2>
                  <p className="mt-0.5 text-xs text-wood-muted">
                    ไม่ต้องสมัครสมาชิกหรือล็อกอิน · กรอกข้อมูลเพื่อรับใบยืนยันราคาและคิวรอบตัด
                  </p>
                </div>

                <label className="block text-xs">
                  <span className="font-semibold text-wood-text">
                    ชื่อ–นามสกุล <span className="text-rose-600">*</span>
                  </span>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="เช่น นภัสสร ใจดี"
                    className="mt-1 w-full rounded-xl border border-wood-border bg-wood-bg px-3 py-2 text-sm text-wood-text placeholder:text-wood-muted/65 focus:border-wood-accent focus:outline-none"
                  />
                </label>

                <label className="block text-xs">
                  <span className="font-semibold text-wood-text">
                    อีเมลสำหรับรับใบยืนยันราคา <span className="text-rose-600">*</span>
                  </span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="mt-1 w-full rounded-xl border border-wood-border bg-wood-bg px-3 py-2 text-sm text-wood-text placeholder:text-wood-muted/65 focus:border-wood-accent focus:outline-none"
                  />
                </label>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block text-xs">
                    <span className="font-semibold text-wood-text">
                      จังหวัดที่จัดส่ง <span className="text-rose-600">*</span>
                    </span>
                    <select
                      value={province}
                      onChange={(e) => setProvince(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-wood-border bg-wood-bg px-3 py-2 text-sm text-wood-text focus:border-wood-accent focus:outline-none"
                    >
                      {THAI_PROVINCES.map((prov) => (
                        <option key={prov} value={prov}>
                          {prov}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block text-xs">
                    <span className="font-semibold text-wood-text">
                      เบอร์โทร / LINE ID{" "}
                      <span className="font-normal text-wood-muted">(ไม่บังคับ)</span>
                    </span>
                    <input
                      type="text"
                      value={contactNote}
                      onChange={(e) => setContactNote(e.target.value)}
                      placeholder="เช่น 08x-xxx-xxxx"
                      className="mt-1 w-full rounded-xl border border-wood-border bg-wood-bg px-3 py-2 text-sm text-wood-text placeholder:text-wood-muted/65 focus:border-wood-accent focus:outline-none"
                    />
                  </label>
                </div>

                {formError && (
                  <p className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-900">
                    {formError}
                  </p>
                )}

                <div className="space-y-1.5 pt-1">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-wood-ink px-6 py-3 text-sm font-bold text-wood-surface shadow-xs transition hover:bg-wood-ink-hover disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    {submitting
                      ? "กำลังส่งข้อมูล..."
                      : "ส่งสเปกเพื่อขอประเมินราคาจริง"}
                  </button>
                  <p className="text-center text-[11px] text-wood-muted">
                    ยังไม่เสียค่าใช้จ่าย · บันทึกสเปกไว้เช็กราคาตัดจริงและคิวผลิตเท่านั้น
                  </p>
                </div>
              </form>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
