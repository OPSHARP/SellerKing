import QRCode from "qrcode";

// Full Code128-B bar patterns (ASCII 32..126 -> value 0..94, Start B = 104, Stop = 106)
const CODE128_PATTERNS = [
  "212222","222122","222221","121223","121322","131222","122213","122312","132212","221213",
  "221312","231212","112232","122132","122231","113222","123122","123221","223211","221132",
  "221231","213212","223112","312131","311222","321122","321221","312212","322112","322211",
  "212123","212321","232121","111323","131123","131321","112313","132113","132311","211313",
  "231113","231311","112133","112331","132131","113123","113321","133121","313121","211331",
  "231131","213113","213311","213131","311123","311321","331121","312113","312311","332111",
  "314111","221411","431111","111224","111422","121124","121421","141122","141221","112214",
  "112412","122114","122411","142112","142211","241211","221114","413111","241112","134111",
  "111242","121142","121241","114212","124112","124211","411212","421112","421211","212141",
  "214121","412121","111143","111341","131141","114113","114311","411113","411311","113141",
  "114131","311141","411131","211412","211214","211232","2331112",
];

export function encodeCode128Bars(text: string): number[] {
  const clean = text.replace(/[^\x20-\x7e]/g, "") || "SKU001";
  const values: number[] = [104]; // Start Code B
  let checksum = 104;
  for (let i = 0; i < clean.length; i++) {
    const val = clean.charCodeAt(i) - 32;
    values.push(val);
    checksum += val * (i + 1);
  }
  values.push(checksum % 103);
  values.push(106); // Stop

  const modules: number[] = [];
  for (const v of values) {
    const pat = CODE128_PATTERNS[v];
    for (let i = 0; i < pat.length; i++) {
      const w = Number(pat[i]);
      const isBar = i % 2 === 0;
      for (let k = 0; k < w; k++) modules.push(isBar ? 1 : 0);
    }
  }
  return modules;
}

export function validateEan13(code: string): { ok: boolean; normalized: string; error?: string } {
  const digits = code.replace(/\D/g, "");
  if (digits.length === 12) {
    let sum = 0;
    for (let i = 0; i < 12; i++) sum += Number(digits[i]) * (i % 2 === 0 ? 1 : 3);
    const chk = (10 - (sum % 10)) % 10;
    return { ok: true, normalized: digits + String(chk) };
  }
  if (digits.length === 13) {
    let sum = 0;
    for (let i = 0; i < 12; i++) sum += Number(digits[i]) * (i % 2 === 0 ? 1 : 3);
    const chk = (10 - (sum % 10)) % 10;
    if (String(chk) !== digits[12]) {
      return { ok: false, normalized: digits, error: `EAN-13 check digit should be ${chk} (got ${digits[12]}).` };
    }
    return { ok: true, normalized: digits };
  }
  return { ok: false, normalized: digits, error: "EAN-13 requires 12 digits (auto check-digit) or 13 digits." };
}

const EAN_L = ["0001101","0011001","0010011","0111101","0100011","0110001","0101111","0111011","0110111","0001011"];
const EAN_G = ["0100111","0110011","0011011","0100001","0011101","0111001","0000101","0010001","0001001","0010111"];
const EAN_R = ["1110010","1100110","1101100","1000010","1011100","1001110","1010000","1000100","1001000","1110100"];
const EAN_PARITY = ["LLLLLL","LLGLGG","LLGGLG","LLGGGL","LGLLGG","LGGLLG","LGGGLL","LGLGLG","LGLGGL","LGGLGL"];

export function encodeEan13Bars(code13: string): number[] {
  const parity = EAN_PARITY[Number(code13[0])];
  let bits = "101";
  for (let i = 1; i <= 6; i++) {
    const d = Number(code13[i]);
    bits += parity[i - 1] === "L" ? EAN_L[d] : EAN_G[d];
  }
  bits += "01010";
  for (let i = 7; i <= 12; i++) {
    bits += EAN_R[Number(code13[i])];
  }
  bits += "101";
  return [...bits].map(Number);
}

export function barsToSvg(bars: number[], height = 46): string {
  const width = bars.length + 12;
  const rects = bars
    .map((b, i) => (b ? `<rect x="${i + 6}" y="0" width="1" height="${height}" fill="#0f172a"/>` : ""))
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">${rects}</svg>`;
}

export async function makeQrDataUrl(text: string, width = 280): Promise<string> {
  return QRCode.toDataURL(text || "https://sellerking.local", {
    width,
    margin: 1,
    errorCorrectionLevel: "M",
  });
}
