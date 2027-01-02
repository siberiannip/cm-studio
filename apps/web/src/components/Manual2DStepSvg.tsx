import type { ManualStep } from "../lib/flatPackManual";

interface Manual2DStepSvgProps {
  step: ManualStep;
}

function Defs() {
  return (
    <defs>
      <marker id="m2d-ar" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
        <path d="M0,1 L8,4 L0,7 Z" fill="#c2410c" />
      </marker>
      <marker id="m2d-ab" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
        <path d="M0,1 L8,4 L0,7 Z" fill="#0284c7" />
      </marker>
    </defs>
  );
}

/**
 * 2D Step Illustration SVGs ported from the bedside-nightstand 2D/3D manual
 * with universal fallback schematics for every catalog product.
 */
export function Manual2DStepSvg({ step }: Manual2DStepSvgProps) {
  switch (step.id) {
    case "bn-overview":
      return (
        <svg viewBox="0 0 520 190" className="h-auto w-full rounded-xl border border-wood-border bg-[#fffcf8]">
          <Defs />
          <rect x="14" y="14" width="84" height="72" fill="#e5c8a2" stroke="#241b14" strokeWidth="1.5" />
          <text x="56" y="54" textAnchor="middle" fontSize="11" fontWeight="700" fill="#241b14">A1–A2 (×2)</text>
          <rect x="110" y="14" width="88" height="72" fill="#efd8b8" stroke="#241b14" strokeWidth="1.5" />
          <text x="154" y="54" textAnchor="middle" fontSize="11" fontWeight="700" fill="#241b14">B1–B2 (×2)</text>
          <rect x="210" y="14" width="88" height="72" fill="#dfb988" stroke="#241b14" strokeWidth="1.5" />
          <text x="254" y="54" textAnchor="middle" fontSize="11" fontWeight="700" fill="#241b14">C ชั้นแบ่ง</text>
          <rect x="310" y="14" width="88" height="72" fill="#cfa97c" stroke="#241b14" strokeWidth="1.5" />
          <text x="354" y="54" textAnchor="middle" fontSize="11" fontWeight="700" fill="#241b14">D แผ่นหลัง</text>
          <path d="M412,24 L444,24 L444,32 L476,32 L476,24 L508,24 L508,76 L412,76 Z" fill="#d9b282" stroke="#241b14" strokeWidth="1.5" />
          <text x="460" y="56" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#241b14">H หน้าบาน</text>

          <rect x="14" y="102" width="112" height="34" fill="#d8b589" stroke="#241b14" strokeWidth="1.4" />
          <text x="70" y="123" textAnchor="middle" fontSize="10" fontWeight="700" fill="#241b14">E1–E4 ขา (×4)</text>
          <rect x="136" y="102" width="116" height="34" fill="#caa374" stroke="#241b14" strokeWidth="1.4" />
          <text x="194" y="123" textAnchor="middle" fontSize="10" fontWeight="700" fill="#241b14">F/G คานฐาน (×4)</text>
          <rect x="262" y="102" width="128" height="34" fill="#f3e2c4" stroke="#241b14" strokeWidth="1.4" />
          <text x="326" y="123" textAnchor="middle" fontSize="10" fontWeight="700" fill="#241b14">I, J1, J2, K ลิ้นชัก</text>
          <rect x="400" y="102" width="108" height="34" fill="#cbd5e1" stroke="#334155" strokeWidth="1.4" />
          <text x="454" y="123" textAnchor="middle" fontSize="10" fontWeight="700" fill="#1e293b">รางลูกปืน (1 คู่)</text>

          <rect x="14" y="148" width="494" height="30" rx="7" fill="#fff7ed" stroke="#fdba74" strokeWidth="1.2" />
          <text x="261" y="167" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#9a3412">
            เดือยไม้ Ø8×30mm (20+2) · สกรู M3.5×16 (12) · M4×30 (4) · กาวลาเท็กซ์ · สักหลาด (4)
          </text>
        </svg>
      );

    case "bn-step-1":
      return (
        <svg viewBox="0 0 520 185" className="h-auto w-full rounded-xl border border-wood-border bg-[#fffcf8]">
          <Defs />
          <rect x="120" y="24" width="280" height="54" fill="#efd8b8" stroke="#241b14" strokeWidth="1.6" />
          <text x="260" y="55" textAnchor="middle" fontSize="12" fontWeight="700" fill="#241b14">B1 แผ่นบน</text>
          <rect x="120" y="100" width="280" height="54" fill="#efd8b8" stroke="#241b14" strokeWidth="1.6" />
          <text x="260" y="131" textAnchor="middle" fontSize="12" fontWeight="700" fill="#241b14">B2 แผ่นล่าง</text>
          {[36, 66, 112, 142].map((y) => (
            <g key={y}>
              <rect x="64" y={y - 4} width="26" height="8" rx="2" fill="#8c5428" stroke="#241b14" strokeWidth="1" />
              <line x1="94" y1={y} x2="116" y2={y} stroke="#c2410c" strokeWidth="2" markerEnd="url(#m2d-ar)" />
              <circle cx="118" cy={y} r="4" fill="#ffffff" stroke="#0284c7" strokeWidth="1.5" />
              <rect x="430" y={y - 4} width="26" height="8" rx="2" fill="#8c5428" stroke="#241b14" strokeWidth="1" />
              <line x1="426" y1={y} x2="404" y2={y} stroke="#c2410c" strokeWidth="2" markerEnd="url(#m2d-ar)" />
              <circle cx="402" cy={y} r="4" fill="#ffffff" stroke="#0284c7" strokeWidth="1.5" />
            </g>
          ))}
          <text x="260" y="175" textAnchor="middle" fontSize="10" fill="#0369a1" fontWeight="700">
            หยอดกาวลาเท็กซ์ลงรู Ø8 · เสียบเดือย 8 ตัวทั้งสองฝั่ง
          </text>
        </svg>
      );

    case "bn-step-2":
      return (
        <svg viewBox="0 0 520 195" className="h-auto w-full rounded-xl border border-wood-border bg-[#fffcf8]">
          <Defs />
          <rect x="60" y="20" width="16" height="148" fill="#d8b589" stroke="#241b14" strokeWidth="1.6" />
          <text x="40" y="96" textAnchor="middle" fontSize="11" fontWeight="700" fill="#241b14">A1</text>
          <rect x="76" y="20" width="210" height="15" fill="#efd8b8" stroke="#241b14" strokeWidth="1.5" />
          <text x="181" y="31" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#241b14">B1 แผ่นบน</text>
          <rect x="71" y="80" width="220" height="15" fill="#dfb988" stroke="#b45309" strokeWidth="1.5" />
          <text x="181" y="91" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#7c2d12">C ชั้นแบ่ง (ร่อง Dado)</text>
          <rect x="76" y="153" width="210" height="15" fill="#efd8b8" stroke="#241b14" strokeWidth="1.5" />
          <text x="181" y="164" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#241b14">B2 แผ่นล่าง</text>
          <rect x="195" y="34" width="165" height="120" fill="#cfa97c" fillOpacity="0.72" stroke="#92400e" strokeWidth="1.6" strokeDasharray="5,3" />
          <text x="278" y="122" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#451a03">D แผ่นหลัง 9mm</text>
          <line x1="378" y1="108" x2="310" y2="108" stroke="#0284c7" strokeWidth="2.4" markerEnd="url(#m2d-ab)" />
          <rect x="435" y="20" width="16" height="148" fill="#d8b589" stroke="#241b14" strokeWidth="1.6" />
          <text x="470" y="96" textAnchor="middle" fontSize="11" fontWeight="700" fill="#241b14">A2</text>
          <line x1="428" y1="28" x2="392" y2="28" stroke="#c2410c" strokeWidth="2.2" markerEnd="url(#m2d-ar)" />
          <line x1="428" y1="160" x2="392" y2="160" stroke="#c2410c" strokeWidth="2.2" markerEnd="url(#m2d-ar)" />
          <text x="260" y="186" textAnchor="middle" fontSize="10" fill="#9a3412" fontWeight="700">
            สอดแผ่นหลัง D เข้าสุดร่อง 3 ด้านก่อนประกบ A2
          </text>
        </svg>
      );

    case "bn-step-3":
      return (
        <svg viewBox="0 0 520 185" className="h-auto w-full rounded-xl border border-wood-border bg-[#fffcf8]">
          <Defs />
          <rect x="95" y="24" width="38" height="38" fill="#d8b589" stroke="#241b14" strokeWidth="1.6" />
          <text x="114" y="47" textAnchor="middle" fontSize="10" fontWeight="700" fill="#241b14">E1</text>
          <rect x="387" y="24" width="38" height="38" fill="#d8b589" stroke="#241b14" strokeWidth="1.6" />
          <text x="406" y="47" textAnchor="middle" fontSize="10" fontWeight="700" fill="#241b14">E2</text>
          <rect x="95" y="122" width="38" height="38" fill="#d8b589" stroke="#241b14" strokeWidth="1.6" />
          <text x="114" y="145" textAnchor="middle" fontSize="10" fontWeight="700" fill="#241b14">E3</text>
          <rect x="387" y="122" width="38" height="38" fill="#d8b589" stroke="#241b14" strokeWidth="1.6" />
          <text x="406" y="145" textAnchor="middle" fontSize="10" fontWeight="700" fill="#241b14">E4</text>
          <rect x="155" y="35" width="210" height="16" fill="#caa374" stroke="#241b14" strokeWidth="1.4" />
          <text x="260" y="47" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#241b14">F1 คานหน้า</text>
          <rect x="155" y="133" width="210" height="16" fill="#caa374" stroke="#241b14" strokeWidth="1.4" />
          <text x="260" y="145" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#241b14">F2 คานหลัง</text>
          <rect x="106" y="74" width="16" height="36" fill="#caa374" stroke="#241b14" strokeWidth="1.4" />
          <rect x="398" y="74" width="16" height="36" fill="#caa374" stroke="#241b14" strokeWidth="1.4" />
          <text x="72" y="96" textAnchor="middle" fontSize="10" fontWeight="700" fill="#241b14">G1</text>
          <text x="448" y="96" textAnchor="middle" fontSize="10" fontWeight="700" fill="#241b14">G2</text>
          <line x1="152" y1="43" x2="136" y2="43" stroke="#c2410c" strokeWidth="2" markerEnd="url(#m2d-ar)" />
          <line x1="368" y1="43" x2="384" y2="43" stroke="#c2410c" strokeWidth="2" markerEnd="url(#m2d-ar)" />
          <line x1="152" y1="141" x2="136" y2="141" stroke="#c2410c" strokeWidth="2" markerEnd="url(#m2d-ar)" />
          <line x1="368" y1="141" x2="384" y2="141" stroke="#c2410c" strokeWidth="2" markerEnd="url(#m2d-ar)" />
          <circle cx="114" cy="32" r="4" fill="#8c5428" stroke="#fff" strokeWidth="1" />
          <circle cx="406" cy="32" r="4" fill="#8c5428" stroke="#fff" strokeWidth="1" />
          <circle cx="114" cy="130" r="4" fill="#8c5428" stroke="#fff" strokeWidth="1" />
          <circle cx="406" cy="130" r="4" fill="#8c5428" stroke="#fff" strokeWidth="1" />
          <text x="260" y="98" textAnchor="middle" fontSize="10.5" fill="#9a3412" fontWeight="700">
            เสียบเดือยหัวขา 4 ตัวเตรียมยึดใต้ B2
          </text>
        </svg>
      );

    case "bn-step-4":
      return (
        <svg viewBox="0 0 520 190" className="h-auto w-full rounded-xl border border-wood-border bg-[#fffcf8]">
          <Defs />
          <rect x="165" y="18" width="190" height="88" fill="#e5c8a2" stroke="#241b14" strokeWidth="1.6" />
          <text x="260" y="66" textAnchor="middle" fontSize="12" fontWeight="700" fill="#241b14">โครงตู้ที่ประกอบแล้ว</text>
          <circle cx="185" cy="106" r="4.5" fill="#fff" stroke="#0284c7" strokeWidth="1.6" />
          <circle cx="335" cy="106" r="4.5" fill="#fff" stroke="#0284c7" strokeWidth="1.6" />
          <rect x="175" y="138" width="18" height="42" fill="#d8b589" stroke="#241b14" strokeWidth="1.5" />
          <rect x="327" y="138" width="18" height="42" fill="#d8b589" stroke="#241b14" strokeWidth="1.5" />
          <rect x="193" y="138" width="134" height="14" fill="#caa374" stroke="#241b14" strokeWidth="1.4" />
          <rect x="181" y="126" width="6" height="12" fill="#8c5428" />
          <rect x="333" y="126" width="6" height="12" fill="#8c5428" />
          <line x1="184" y1="124" x2="184" y2="112" stroke="#c2410c" strokeWidth="2.2" markerEnd="url(#m2d-ar)" />
          <line x1="336" y1="124" x2="336" y2="112" stroke="#c2410c" strokeWidth="2.2" markerEnd="url(#m2d-ar)" />
          <text x="260" y="172" textAnchor="middle" fontSize="10.5" fill="#0369a1" fontWeight="700">
            สวมเดือย 4 หัวขาขึ้นตรงๆ ใต้แผ่นล่าง B2
          </text>
        </svg>
      );

    case "bn-step-5":
      return (
        <svg viewBox="0 0 520 185" className="h-auto w-full rounded-xl border border-wood-border bg-[#fffcf8]">
          <Defs />
          <rect x="80" y="20" width="360" height="126" fill="#faf3e8" stroke="#241b14" strokeWidth="1.6" />
          <rect x="80" y="20" width="360" height="15" fill="#e5c8a2" stroke="#241b14" strokeWidth="1.4" />
          <rect x="80" y="131" width="342" height="15" fill="#e5c8a2" stroke="#241b14" strokeWidth="1.4" />
          <rect x="102" y="88" width="308" height="26" fill="#94a3b8" stroke="#1e293b" strokeWidth="1.5" />
          <circle cx="132" cy="101" r="3.5" fill="#fff" stroke="#0f172a" strokeWidth="1.5" />
          <circle cx="256" cy="101" r="3.5" fill="#fff" stroke="#0f172a" strokeWidth="1.5" />
          <circle cx="380" cy="101" r="3.5" fill="#fff" stroke="#0f172a" strokeWidth="1.5" />
          <text x="256" y="72" textAnchor="middle" fontSize="10.5" fill="#9a3412" fontWeight="700">
            วางรางตัวนอกให้ตรงรูนำที่เจาะไว้แล้ว (ไม่ต้องวัดเพิ่ม)
          </text>
          <text x="256" y="170" textAnchor="middle" fontSize="10" fill="#0369a1" fontWeight="700">
            ขันสกรู M3.5×16 mm ข้างละ 3 ตัว (รวม 6 ตัว)
          </text>
        </svg>
      );

    case "bn-step-6":
      return (
        <svg viewBox="0 0 520 195" className="h-auto w-full rounded-xl border border-wood-border bg-[#fffcf8]">
          <Defs />
          <rect x="75" y="24" width="16" height="126" fill="#f3e2c4" stroke="#241b14" strokeWidth="1.6" />
          <rect x="275" y="24" width="16" height="126" fill="#f3e2c4" stroke="#241b14" strokeWidth="1.6" />
          <rect x="85" y="24" width="6" height="16" fill="#fdba74" stroke="#b45309" strokeWidth="1" />
          <rect x="275" y="24" width="6" height="16" fill="#fdba74" stroke="#b45309" strokeWidth="1" />
          <rect x="85" y="126" width="6" height="15" fill="#fdba74" stroke="#b45309" strokeWidth="1.2" />
          <rect x="275" y="126" width="6" height="15" fill="#fdba74" stroke="#b45309" strokeWidth="1.2" />
          <rect x="85" y="24" width="196" height="16" fill="#f3e2c4" stroke="#241b14" strokeWidth="1.6" />
          <path d="M88,150 L88,37 L278,37 L278,150" fill="none" stroke="#b45309" strokeWidth="2.4" strokeDasharray="4,2" />
          <text x="183" y="35" textAnchor="middle" fontSize="9" fontWeight="700" fill="#241b14">J1 สวมบังใบหน้า</text>
          <text x="56" y="88" textAnchor="middle" fontSize="10" fontWeight="700" fill="#241b14">I1</text>
          <text x="310" y="88" textAnchor="middle" fontSize="10" fontWeight="700" fill="#241b14">I2</text>
          <rect x="92" y="90" width="182" height="86" fill="#dfb988" fillOpacity="0.8" stroke="#92400e" strokeWidth="1.5" />
          <text x="183" y="130" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#451a03">K พื้นไม้อัด 6 mm</text>
          <line x1="183" y1="176" x2="183" y2="104" stroke="#c2410c" strokeWidth="2.4" markerEnd="url(#m2d-ar)" />
          <rect x="342" y="38" width="164" height="92" rx="8" fill="#fff7ed" stroke="#fdba74" strokeWidth="1.4" />
          <text x="424" y="60" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#9a3412">เสียบหลัง J2 ลงร่อง Dado</text>
          <text x="424" y="80" textAnchor="middle" fontSize="9.5" fill="#57534e">ทากาวในร่องแนวตั้ง 2 ฝั่ง</text>
          <text x="424" y="96" textAnchor="middle" fontSize="9.5" fill="#57534e">สวม J2 ลงเหนือพื้น K</text>
          <text x="424" y="114" textAnchor="middle" fontSize="9.5" fill="#0369a1" fontWeight="700">มีไหล่ไม้หลังล็อกกันหลุด</text>
        </svg>
      );

    case "bn-step-7":
      return (
        <svg viewBox="0 0 520 185" className="h-auto w-full rounded-xl border border-wood-border bg-[#fffcf8]">
          <Defs />
          <rect x="85" y="24" width="18" height="118" fill="#d9b282" stroke="#241b14" strokeWidth="1.6" />
          <text x="60" y="86" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#241b14">H</text>
          <rect x="103" y="36" width="290" height="94" fill="#f3e2c4" stroke="#241b14" strokeWidth="1.6" />
          <rect x="103" y="94" width="285" height="18" fill="#cbd5e1" stroke="#334155" strokeWidth="1.4" />
          <text x="245" y="107" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#0f172a">
            รางตัวใน · ทาบตรงรูนำ ขันข้างละ 3 ตัว
          </text>
          <line x1="146" y1="56" x2="108" y2="56" stroke="#0284c7" strokeWidth="2.2" markerEnd="url(#m2d-ab)" />
          <line x1="146" y1="82" x2="108" y2="82" stroke="#0284c7" strokeWidth="2.2" markerEnd="url(#m2d-ab)" />
          <text x="236" y="72" textAnchor="middle" fontSize="10" fill="#0369a1" fontWeight="700">
            สกรู M4×30 (4 ตัว) ยิงจากในกล่องเข้าหลัง H
          </text>
          <text x="260" y="168" textAnchor="middle" fontSize="10" fill="#9a3412" fontWeight="700">
            ด้านหน้าเรียบไร้หัวสกรูโชว์
          </text>
        </svg>
      );

    case "bn-step-8":
      return (
        <svg viewBox="0 0 520 185" className="h-auto w-full rounded-xl border border-wood-border bg-[#fffcf8]">
          <Defs />
          <rect x="230" y="20" width="200" height="136" fill="#e5c8a2" stroke="#241b14" strokeWidth="1.6" />
          <rect x="230" y="28" width="188" height="56" fill="#faf3e8" stroke="#57534e" strokeWidth="1.2" />
          <rect x="242" y="60" width="166" height="15" fill="#94a3b8" stroke="#1e293b" strokeWidth="1.2" />
          <rect x="70" y="32" width="14" height="52" fill="#d9b282" stroke="#241b14" strokeWidth="1.5" />
          <rect x="84" y="38" width="132" height="42" fill="#f3e2c4" stroke="#241b14" strokeWidth="1.4" />
          <line x1="150" y1="112" x2="222" y2="112" stroke="#c2410c" strokeWidth="2.6" markerEnd="url(#m2d-ar)" />
          <text x="150" y="134" textAnchor="middle" fontSize="10.5" fill="#9a3412" fontWeight="700">
            ดันตรงๆ จนล็อกคลิก
          </text>
          <text x="260" y="172" textAnchor="middle" fontSize="10" fill="#0369a1" fontWeight="700">
            ทดลองดึงเข้า–ออก 2–3 ครั้ง เช็กช่องไฟรอบด้าน
          </text>
        </svg>
      );

    case "bn-complete":
      return (
        <svg viewBox="0 0 520 190" className="h-auto w-full rounded-xl border border-wood-border bg-[#fffcf8]">
          <rect x="175" y="18" width="170" height="106" fill="#e5c8a2" stroke="#241b14" strokeWidth="1.8" />
          <path d="M183,26 L236,26 L236,34 L284,34 L284,26 L337,26 L337,66 L183,66 Z" fill="#d4ab79" stroke="#241b14" strokeWidth="1.5" />
          <rect x="183" y="74" width="154" height="42" fill="#f3e6d3" stroke="#241b14" strokeWidth="1.3" />
          <rect x="185" y="124" width="16" height="40" fill="#d8b589" stroke="#241b14" strokeWidth="1.5" />
          <rect x="319" y="124" width="16" height="40" fill="#d8b589" stroke="#241b14" strokeWidth="1.5" />
          <rect x="201" y="124" width="118" height="12" fill="#caa374" stroke="#241b14" strokeWidth="1.3" />
          <rect x="185" y="164" width="16" height="5" fill="#334155" />
          <rect x="319" y="164" width="16" height="5" fill="#334155" />
          <text x="260" y="182" textAnchor="middle" fontSize="10.5" fill="#166534" fontWeight="700">
            ติดแผ่นสักหลาดใต้ขาครบ 4 จุด พร้อมใช้งาน
          </text>
        </svg>
      );

    default: {
      // Universal crisp 2D schematic for open-cabinet, shoe-storage-bench, and other models
      const codes = step.partRefs.slice(0, 4).map((p) => p.code);
      return (
        <svg viewBox="0 0 520 140" className="h-auto w-full rounded-xl border border-wood-border bg-[#fffcf8]">
          <Defs />
          <rect x="148" y="18" width="224" height="98" rx="4" fill="#f6efe5" stroke="#241b14" strokeWidth="1.5" />
          <rect x="148" y="18" width="16" height="98" fill="#d8b589" stroke="#241b14" strokeWidth="1.3" />
          <rect x="356" y="18" width="16" height="98" fill="#d8b589" stroke="#241b14" strokeWidth="1.3" />
          <rect x="164" y="18" width="192" height="14" fill="#e8cfa9" stroke="#241b14" strokeWidth="1.2" />
          <rect x="164" y="58" width="192" height="13" fill="#dfb988" stroke="#9a3412" strokeWidth="1.4" />
          <rect x="164" y="102" width="192" height="14" fill="#e8cfa9" stroke="#241b14" strokeWidth="1.2" />
          {step.kind !== "complete" && (
            <>
              <line x1="116" y1="64" x2="144" y2="64" stroke="#c2410c" strokeWidth="2.2" markerEnd="url(#m2d-ar)" />
              <line x1="404" y1="64" x2="376" y2="64" stroke="#c2410c" strokeWidth="2.2" markerEnd="url(#m2d-ar)" />
            </>
          )}
          {codes.map((c, i) => (
            <g key={c} transform={`translate(${182 + i * 44}, 80)`}>
              <circle cx="10" cy="10" r="10" fill={i === 0 ? "#c25e00" : "#241b14"} />
              <text x="10" y="14" textAnchor="middle" fontSize="10" fontWeight="700" fill="#ffffff">
                {c}
              </text>
            </g>
          ))}
        </svg>
      );
    }
  }
}
