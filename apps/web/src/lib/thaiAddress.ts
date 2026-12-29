export interface ThaiSubdistrictOption {
  name: string;
  postalCode: string;
}

export interface ThaiAddressIndex {
  provinces: string[];
  getDistricts: (province: string) => string[];
  getSubdistricts: (province: string, district: string) => ThaiSubdistrictOption[];
}

interface RawThaiDb {
  data: Array<[string | number, Array<[string | number, Array<[string | number, string | string[]]>]>]>;
  lookup?: string;
  words?: string;
}

function decodeDb(raw: RawThaiDb): ThaiAddressIndex {
  const lookup = raw.lookup ? raw.lookup.split("|") : [];
  const words = raw.words ? raw.words.split("|") : [];
  const useLookup = lookup.length > 0 && words.length > 0;

  const decodeText = (token: string | number): string => {
    if (!useLookup) return String(token);
    const str = typeof token === "number" ? lookup[token] ?? "" : token;
    return str.replace(/[A-Z]/gi, (ch) => {
      const code = ch.charCodeAt(0);
      return words[code < 97 ? code - 65 : 26 + code - 97] ?? ch;
    });
  };

  const provinceMap = new Map<string, Map<string, Map<string, string>>>();

  for (const provEntry of raw.data) {
    const provinceName = decodeText(provEntry[0]).trim();
    if (!provinceName) continue;
    let districtMap = provinceMap.get(provinceName);
    if (!districtMap) {
      districtMap = new Map();
      provinceMap.set(provinceName, districtMap);
    }

    for (const amphoeEntry of provEntry[1]) {
      const districtName = decodeText(amphoeEntry[0]).trim();
      if (!districtName) continue;
      let subMap = districtMap.get(districtName);
      if (!subMap) {
        subMap = new Map();
        districtMap.set(districtName, subMap);
      }

      for (const subEntry of amphoeEntry[1]) {
        const subName = decodeText(subEntry[0]).trim();
        if (!subName) continue;
        const zipRaw = Array.isArray(subEntry[1]) ? subEntry[1][0] : subEntry[1];
        const postalCode = String(zipRaw ?? "").trim();
        if (!subMap.has(subName)) {
          subMap.set(subName, postalCode);
        }
      }
    }
  }

  const provinces = [...provinceMap.keys()].sort((a, b) => a.localeCompare(b, "th"));

  return {
    provinces,
    getDistricts(province: string) {
      const map = provinceMap.get(province);
      if (!map) return [];
      return [...map.keys()].sort((a, b) => a.localeCompare(b, "th"));
    },
    getSubdistricts(province: string, district: string) {
      const map = provinceMap.get(province)?.get(district);
      if (!map) return [];
      return [...map.entries()]
        .map(([name, postalCode]) => ({ name, postalCode }))
        .sort((a, b) => a.name.localeCompare(b.name, "th"));
    },
  };
}

let cachedPromise: Promise<ThaiAddressIndex> | null = null;

/** Lazily load and decode Thailand province -> district -> subdistrict -> postcode dataset. */
export function loadThaiAddressIndex(): Promise<ThaiAddressIndex> {
  if (!cachedPromise) {
    cachedPromise = import("thai-address-database/database/db.json").then((mod) =>
      decodeDb((mod.default ?? mod) as RawThaiDb)
    );
  }
  return cachedPromise;
}

export function formatThaiFullAddress(addr: {
  houseNo: string;
  soi?: string;
  road?: string;
  subdistrict: string;
  district: string;
  province: string;
  postalCode: string;
}): string {
  const isBangkok = addr.province.trim() === "กรุงเทพมหานคร";
  const parts: string[] = [];
  if (addr.houseNo.trim()) parts.push(addr.houseNo.trim());
  if (addr.soi?.trim()) parts.push(`ซอย${addr.soi.trim().replace(/^ซอย\s*/, "")}`);
  if (addr.road?.trim()) parts.push(`ถนน${addr.road.trim().replace(/^ถนน\s*/, "")}`);
  if (addr.subdistrict.trim()) {
    parts.push(`${isBangkok ? "แขวง" : "ต."}${addr.subdistrict.trim()}`);
  }
  if (addr.district.trim()) {
    parts.push(`${isBangkok ? "เขต" : "อ."}${addr.district.trim()}`);
  }
  if (addr.province.trim()) {
    parts.push(isBangkok ? addr.province.trim() : `จ.${addr.province.trim()}`);
  }
  if (addr.postalCode.trim()) parts.push(addr.postalCode.trim());
  return parts.join(" ");
}
