import { STANDARD_POLYBAGS } from "../data/shippingData";

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function calcVolumetric(
  length: number,
  breadth: number,
  height: number,
  unit: "cm" | "in",
  deadWeightGrams: number,
  divisor = 5000,
  boxes = 1,
) {
  const factor = unit === "in" ? 2.54 : 1;
  const l = Math.max(0, length) * factor;
  const b = Math.max(0, breadth) * factor;
  const h = Math.max(0, height) * factor;
  const perBoxVolKg = divisor > 0 ? (l * b * h) / divisor : 0;
  const perBoxDeadKg = Math.max(0, deadWeightGrams) / 1000;
  const perBoxChargeable = Math.max(perBoxVolKg, perBoxDeadKg);
  const roundedSlabKg = perBoxChargeable > 0 ? Math.ceil(perBoxChargeable * 2) / 2 : 0;
  const totalChargeable = roundedSlabKg * Math.max(1, boxes);
  const cft = (l * b * h) / 28316.8466;
  return {
    volKg: round2(perBoxVolKg),
    deadKg: round2(perBoxDeadKg),
    chargeableKg: round2(perBoxChargeable),
    roundedSlabKg: round2(roundedSlabKg),
    totalChargeableKg: round2(totalChargeable),
    cft: round2(cft),
  };
}

export function calcTransportVolumetric(
  length: number,
  breadth: number,
  height: number,
  unit: "cm" | "in",
  deadWeightKg: number,
  kgPerCft = 6,
  boxes = 1,
) {
  const toIn = unit === "cm" ? 1 / 2.54 : 1;
  const cft = (Math.max(0, length) * toIn * (Math.max(0, breadth) * toIn) * (Math.max(0, height) * toIn)) / 1728;
  const perBoxVolKg = cft * Math.max(1, kgPerCft);
  const safeBoxes = Math.max(1, boxes);
  const totalActual = Math.max(0, deadWeightKg) * safeBoxes;
  const totalVol = perBoxVolKg * safeBoxes;
  const chargeableKg = Math.ceil(Math.max(totalActual, totalVol));
  return {
    cftPerBox: round2(cft),
    volKgPerBox: round2(perBoxVolKg),
    totalActualKg: round2(totalActual),
    totalVolKg: round2(totalVol),
    chargeableKg,
  };
}

export function resolveShippingZone(originPin: string, destPin: string): {
  zone: "Local" | "Within State / Zone" | "Metro to Metro" | "Rest of India" | "NE / J&K / Special";
  multiplier: number;
} {
  if (originPin.slice(0, 3) === destPin.slice(0, 3)) return { zone: "Local", multiplier: 0.85 };
  const nePrefixes = ["19", "78", "79", "17", "18"];
  if (nePrefixes.some((p) => destPin.startsWith(p))) return { zone: "NE / J&K / Special", multiplier: 1.45 };
  if (originPin[0] === destPin[0]) return { zone: "Within State / Zone", multiplier: 1.0 };
  const metros = ["11", "40", "56", "60", "70", "50", "41", "38"];
  if (metros.some((m) => originPin.startsWith(m)) && metros.some((m) => destPin.startsWith(m))) {
    return { zone: "Metro to Metro", multiplier: 1.15 };
  }
  return { zone: "Rest of India", multiplier: 1.25 };
}

export function calcReturnLoss(
  customerReturnPct: number,
  rtoPct: number,
  reverseShipping: number,
  forwardShippingLoss: number,
  packagingDamagePerReturn: number,
  rtoShippingLoss?: number,
) {
  const ret = Math.max(0, customerReturnPct) / 100;
  const rto = Math.max(0, rtoPct) / 100;
  const deliveredFrac = 1 - ret - rto;
  if (deliveredFrac <= 0) {
    return {
      ok: false as const,
      perDeliveredOrder: null,
      deliveredPct: 0,
      message: "Returns + RTO add up to 100% or more — zero orders are delivered.",
    };
  }
  const effRtoShip = rtoShippingLoss ?? forwardShippingLoss;
  const perHundredLoss =
    ret * 100 * (reverseShipping + forwardShippingLoss + packagingDamagePerReturn) +
    rto * 100 * (effRtoShip + Math.round(packagingDamagePerReturn * 0.4));
  const deliveredCount = deliveredFrac * 100;
  return {
    ok: true as const,
    perDeliveredOrder: round2(perHundredLoss / deliveredCount),
    deliveredPct: round2(deliveredFrac * 100),
    monthlyDrainPer100Orders: round2(perHundredLoss),
  };
}

export function calcRoas(roas: number, sellingPrice: number, landedCost: number, returnPct = 0) {
  const sp = Math.max(0, sellingPrice);
  const cost = Math.max(0, landedCost);
  const ret = Math.max(0, Math.min(100, returnPct));
  const marginBeforeAds = sp * (1 - ret / 100) - cost;
  const adSpendPerOrder = roas > 0 ? sp / roas : Infinity;
  const netProfit = marginBeforeAds - adSpendPerOrder;
  const breakEvenRoas = marginBeforeAds > 0 ? round2(sp / marginBeforeAds) : Infinity;
  return {
    profitable: netProfit > 0,
    netProfitPerOrder: round2(netProfit),
    adSpendPerOrder: Number.isFinite(adSpendPerOrder) ? round2(adSpendPerOrder) : Infinity,
    breakEvenRoas,
    marginBeforeAds: round2(marginBeforeAds),
  };
}

export function roundSellingPricePsychological(raw: number): number {
  if (raw <= 0) return 0;
  const base = Math.ceil(raw);
  const last2 = base % 100;
  if (last2 <= 49) return base - last2 + 49;
  return base - last2 + 99;
}

export interface MarketplaceRateOverride {
  refPct?: number;
  otherPct?: number;
  closingFee?: number;
  shipBase?: number;
  shipAdd?: number;
  revShip?: number;
  rtoFee?: number;
  fwdLossPct?: number;
}

export interface MarketplaceQuote {
  marketplace: "Amazon.in" | "Flipkart" | "Meesho";
  referralPct: number;
  otherPct: number;
  closingFee: number;
  shippingFee: number;
  commissionAmt: number;
  otherFeeAmt: number;
  grossSettlement: number;
  breakEvenPrice: number;
  lowestPriceForGoal: number;
  suggestedPrice: number;
  profitAtSuggested: number;
  netGstPayable: number;
  outputGst: number;
  inputGstCredit: number;
  returnDrainPerDelivered: number;
  zeroDeliveryRate?: boolean;
}

function resolveAmazonClosingTier(price: number): number {
  if (price <= 250) return 4;
  if (price <= 500) return 9;
  if (price <= 1000) return 30;
  return 61;
}

export function calcMarketplaceProfit(params: {
  purchaseInclGst: number;
  gstPct: number;
  weightGrams: number;
  packagingCost: number;
  lengthCm: number;
  breadthCm: number;
  heightCm: number;
  desiredProfit: number;
  customSellingPrice?: number;
  adsMiscPct: number;
  returnPct: number;
  rtoPct: number;
  rtoPkgLoss: number;
  amazonClosingAutoTier?: boolean;
  flipkartCodMode?: boolean;
  meeshoZeroRto?: boolean;
  rateCards?: Partial<Record<"Amazon.in" | "Flipkart" | "Meesho", MarketplaceRateOverride>>;
}) {
  const purchaseInclGst = Math.max(0, params.purchaseInclGst);
  const gstPct = Math.max(0, Math.min(100, params.gstPct));
  const weightGrams = Math.max(0, params.weightGrams);
  const packagingCost = Math.max(0, params.packagingCost);
  const lengthCm = Math.max(0, params.lengthCm);
  const breadthCm = Math.max(0, params.breadthCm);
  const heightCm = Math.max(0, params.heightCm);
  const desiredProfit = Math.max(0, params.desiredProfit);
  const adsMiscPct = Math.max(0, params.adsMiscPct);
  const returnPct = Math.max(0, params.returnPct);
  const rtoPct = Math.max(0, params.rtoPct);
  const rtoPkgLoss = Math.max(0, params.rtoPkgLoss);

  const volGrams = ((lengthCm * breadthCm * heightCm) / 5000) * 1000;
  const billWeight = Math.max(weightGrams, volGrams);
  const slabs500g = Math.max(1, Math.ceil(billWeight / 500));
  const baseCostExclGst = purchaseInclGst / (1 + gstPct / 100);
  const inputGstCredit = purchaseInclGst - baseCostExclGst;

  const baseCards: Array<{
    name: "Amazon.in" | "Flipkart" | "Meesho";
    refPct: number;
    otherPct: number;
    closing: number;
    shipBase: number;
    shipAdd: number;
    revShip: number;
    rtoFee: number;
    fwdLossPct: number;
  }> = [
    { name: "Amazon.in", refPct: 12, otherPct: 0, closing: 25, shipBase: 68, shipAdd: 28, revShip: 110, rtoFee: 0, fwdLossPct: 50 },
    { name: "Flipkart", refPct: 13, otherPct: 0, closing: 20, shipBase: 64, shipAdd: 26, revShip: 115, rtoFee: 0, fwdLossPct: 50 },
    { name: "Meesho", refPct: 0, otherPct: 0, closing: 0, shipBase: 69, shipAdd: 25, revShip: 125, rtoFee: 0, fwdLossPct: 50 },
  ];

  return baseCards.map((def): MarketplaceQuote => {
    const ov = params.rateCards?.[def.name];
    const extraOtherPct = def.name === "Flipkart" && params.flipkartCodMode ? 2 : 0;
    const c = {
      name: def.name,
      refPct: ov?.refPct ?? def.refPct,
      otherPct: (ov?.otherPct ?? def.otherPct) + extraOtherPct,
      closing: ov?.closingFee ?? def.closing,
      shipBase: ov?.shipBase ?? def.shipBase,
      shipAdd: ov?.shipAdd ?? def.shipAdd,
      revShip: ov?.revShip ?? def.revShip,
      rtoFee: ov?.rtoFee ?? def.rtoFee,
      fwdLossPct: ov?.fwdLossPct ?? def.fwdLossPct,
    };

    const shipFee = c.shipBase + (slabs500g - 1) * c.shipAdd;
    const fwdLossAmt = shipFee * (c.fwdLossPct / 100) + c.rtoFee * 0.5;
    const rtoShipAmt = c.name === "Meesho" && params.meeshoZeroRto ? 0 : undefined;
    const retLoss = calcReturnLoss(returnPct, rtoPct, c.revShip, fwdLossAmt, rtoPkgLoss, rtoShipAmt);
    if (!retLoss.ok) {
      return {
        marketplace: c.name,
        referralPct: c.refPct,
        otherPct: c.otherPct,
        closingFee: c.closing,
        shippingFee: round2(shipFee),
        commissionAmt: 0,
        otherFeeAmt: round2(c.closing),
        grossSettlement: 0,
        breakEvenPrice: Infinity,
        lowestPriceForGoal: Infinity,
        suggestedPrice: 0,
        profitAtSuggested: -round2(purchaseInclGst + packagingCost + shipFee),
        netGstPayable: 0,
        outputGst: 0,
        inputGstCredit: round2(inputGstCredit),
        returnDrainPerDelivered: Infinity,
        zeroDeliveryRate: true,
      };
    }
    const returnDrain = retLoss.perDeliveredOrder;

    // Solve SP where SP - (ref+other+ads)%*SP - closing - ship - pkg - returnDrain - purchase - netGst = desiredProfit
    // Net GST = SP*(gst/(100+gst)) - inputGstCredit
    const gstFrac = gstPct / (100 + gstPct);
    const varFrac = (c.refPct + c.otherPct + adsMiscPct) / 100 + gstFrac;
    const denom = Math.max(0.15, 1 - varFrac);

    let effectiveClosing = c.closing;
    const solveForClosing = (cl: number) => {
      const fx = cl + shipFee + packagingCost + returnDrain + baseCostExclGst;
      const be = fx / denom;
      const raw = (fx + desiredProfit) / denom;
      const sp = params.customSellingPrice && params.customSellingPrice > 0
        ? params.customSellingPrice
        : roundSellingPricePsychological(raw);
      return { fx, be, raw, sp };
    };

    if (c.name === "Amazon.in" && params.amazonClosingAutoTier) {
      const first = solveForClosing(effectiveClosing);
      const nextClosing = resolveAmazonClosingTier(first.sp);
      if (nextClosing !== effectiveClosing) {
        effectiveClosing = nextClosing;
        const second = solveForClosing(effectiveClosing);
        effectiveClosing = resolveAmazonClosingTier(second.sp);
      } else {
        effectiveClosing = nextClosing;
      }
    }

    const { be: breakEven, raw: targetRaw, sp: suggested } = solveForClosing(effectiveClosing);

    if (c.name === "Amazon.in" && params.amazonClosingAutoTier) {
      effectiveClosing = resolveAmazonClosingTier(suggested);
    }

    const outputGst = suggested * gstFrac;
    const netGst = Math.max(0, outputGst - inputGstCredit);
    const commissionAmt = (suggested * c.refPct) / 100;
    const otherFeeAmt = (suggested * c.otherPct) / 100 + effectiveClosing;
    const adsAmt = (suggested * adsMiscPct) / 100;
    const grossSettlement = suggested - commissionAmt - otherFeeAmt - shipFee;
    const profitAtSuggested =
      suggested - commissionAmt - otherFeeAmt - adsAmt - shipFee - packagingCost - returnDrain - purchaseInclGst - netGst;

    return {
      marketplace: c.name,
      referralPct: c.refPct,
      otherPct: c.otherPct,
      closingFee: effectiveClosing,
      shippingFee: round2(shipFee),
      commissionAmt: round2(commissionAmt),
      otherFeeAmt: round2(otherFeeAmt),
      grossSettlement: round2(grossSettlement),
      breakEvenPrice: Math.ceil(breakEven),
      lowestPriceForGoal: Math.ceil(targetRaw),
      suggestedPrice: round2(suggested),
      profitAtSuggested: round2(profitAtSuggested),
      netGstPayable: round2(netGst),
      outputGst: round2(outputGst),
      inputGstCredit: round2(inputGstCredit),
      returnDrainPerDelivered: round2(returnDrain),
    };
  });
}

export function calcPolybagSize(
  length: number,
  breadth: number,
  height: number,
  unit: "cm" | "in",
  shape: "box" | "apparel" | "cylinder",
  flapIn = 2,
) {
  const f = unit === "cm" ? 1 / 2.54 : 1;
  const dims = [length * f, breadth * f, height * f].sort((a, b) => b - a);
  const L = dims[0];
  const B = dims[1];
  const H = dims[2];

  let minWidthIn = 0;
  let minLengthIn = 0;
  if (shape === "cylinder") {
    minWidthIn = (Math.PI * B) / 2 + 1;
    minLengthIn = L + B + flapIn;
  } else if (shape === "apparel") {
    minWidthIn = B + H * 0.7 + 0.8;
    minLengthIn = L + H * 0.7 + flapIn;
  } else {
    minWidthIn = B + H + 1.0;
    minLengthIn = L + H + flapIn;
  }

  const matched =
    STANDARD_POLYBAGS.find((p) => p.wIn >= minWidthIn && p.lIn >= minLengthIn) ||
    STANDARD_POLYBAGS[STANDARD_POLYBAGS.length - 1];

  return {
    minWidthIn: round2(minWidthIn),
    minLengthIn: round2(minLengthIn),
    recommended: matched,
  };
}

export function calcBoxSize(
  itemL: number,
  itemB: number,
  itemH: number,
  qty: number,
  paddingMm: number,
  unit: "cm" | "in",
) {
  const toCm = unit === "in" ? 2.54 : 1;
  const l = itemL * toCm;
  const b = itemB * toCm;
  const h = itemH * toCm;
  const padCm = (paddingMm / 10) * 2;
  const q = Math.max(1, Math.round(qty));

  let best = { nx: 1, ny: 1, nz: q, boxL: l + padCm, boxB: b + padCm, boxH: h * q + padCm, vol: Infinity };
  for (let nx = 1; nx <= q; nx++) {
    for (let ny = 1; ny <= Math.ceil(q / nx); ny++) {
      const nz = Math.ceil(q / (nx * ny));
      const boxL = l * nx + padCm;
      const boxB = b * ny + padCm;
      const boxH = h * nz + padCm;
      const vol = boxL * boxB * boxH;
      if (vol < best.vol) {
        best = { nx, ny, nz, boxL, boxB, boxH, vol };
      }
    }
  }
  const ply = best.vol > 18000 || q >= 6 ? "5-Ply Heavy Duty" : "3-Ply Standard Kraft";
  return {
    boxCm: [round2(best.boxL), round2(best.boxB), round2(best.boxH)],
    boxIn: [round2(best.boxL / 2.54), round2(best.boxB / 2.54), round2(best.boxH / 2.54)],
    stacking: `${best.nx} × ${best.ny} × ${best.nz}`,
    ply,
    volumetricKg: round2(best.vol / 5000),
  };
}

export function calcGst(amount: number, ratePct: number, mode: "exclusive" | "inclusive", supply: "intra" | "inter") {
  const a = Math.max(0, amount);
  const r = Math.max(0, Math.min(100, ratePct));
  const base = mode === "inclusive" ? (a * 100) / (100 + r) : a;
  const gst = mode === "inclusive" ? a - base : (a * r) / 100;
  const total = mode === "inclusive" ? a : a + gst;
  return {
    base: round2(base),
    gst: round2(gst),
    total: round2(total),
    cgst: supply === "intra" ? round2(gst / 2) : 0,
    sgst: supply === "intra" ? round2(gst / 2) : 0,
    igst: supply === "inter" ? round2(gst) : 0,
  };
}

export function calcLoanEmi(principal: number, annualRatePct: number, months: number, kind: "reducing" | "flat", procFeePct = 0, procFeeGstPct = 0) {
  const p = Math.max(0, principal);
  const n = Math.max(1, Math.round(months));
  const safeRate = Math.max(0, annualRatePct);
  const rMonth = safeRate / 12 / 100;
  const procFeeBase = (p * Math.max(0, Math.min(99, procFeePct))) / 100;
  const procFee = procFeeBase * (1 + Math.max(0, procFeeGstPct) / 100);

  let emi = 0;
  let totalInterest = 0;
  if (kind === "flat") {
    totalInterest = p * (safeRate / 100) * (n / 12);
    emi = (p + totalInterest) / n;
  } else {
    if (rMonth === 0) {
      emi = p / n;
      totalInterest = 0;
    } else {
      const pow = Math.pow(1 + rMonth, n);
      emi = (p * rMonth * pow) / (pow - 1);
      totalInterest = emi * n - p;
    }
  }

  // Solve effective reducing APR via binary search on EMI (including proc fee in net disbursed)
  const netDisbursed = Math.max(1, p - procFee);
  let lo = 0;
  let hi = 2.0;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    const rm = mid / 12;
    const estEmi = rm === 0 ? netDisbursed / n : (netDisbursed * rm * Math.pow(1 + rm, n)) / (Math.pow(1 + rm, n) - 1);
    if (estEmi < emi) lo = mid;
    else hi = mid;
  }
  const effectiveApr = round2(((lo + hi) / 2) * 100);

  // Equivalent reducing interest rate on full principal (excluding proc fee)
  let eqLo = 0;
  let eqHi = 2.0;
  for (let i = 0; i < 40; i++) {
    const mid = (eqLo + eqHi) / 2;
    const rm = mid / 12;
    const estEmi = rm === 0 ? p / n : (p * rm * Math.pow(1 + rm, n)) / (Math.pow(1 + rm, n) - 1);
    if (estEmi < emi) eqLo = mid;
    else eqHi = mid;
  }
  const equivalentReducingRate = round2(((eqLo + eqHi) / 2) * 100);

  const schedule: Array<{ month: number; opening: number; emi: number; principal: number; interest: number; closing: number }> = [];
  let bal = p;
  for (let m = 1; m <= n; m++) {
    const interest = kind === "flat" ? totalInterest / n : bal * rMonth;
    const prin = Math.min(bal, emi - interest);
    const closing = Math.max(0, bal - prin);
    schedule.push({
      month: m,
      opening: round2(bal),
      emi: round2(emi),
      principal: round2(prin),
      interest: round2(interest),
      closing: round2(closing),
    });
    bal = closing;
  }

  return {
    emi: round2(emi),
    totalInterest: round2(totalInterest),
    totalPayable: round2(p + totalInterest + procFee),
    procFee: round2(procFee),
    netDisbursed: round2(p - procFee),
    effectiveApr,
    equivalentReducingRate,
    schedule,
  };
}

export function calcMeeshoQuality(totalRatings: number, bad1And2Star: number, targetBadPct = 15) {
  if (totalRatings <= 0 || bad1And2Star < 0 || bad1And2Star > totalRatings) {
    return {
      ok: false as const,
      error: "Type whole numbers. 1 and 2 star ratings cannot exceed total ratings.",
    };
  }
  const pct = round2((bad1And2Star / totalRatings) * 100);
  const zone = pct <= 15 ? "Green" : pct <= 22 ? "Yellow" : pct <= 25 ? "Red" : "Blocked";
  const neededForTarget =
    pct <= targetBadPct ? 0 : Math.ceil((bad1And2Star * 100) / targetBadPct - totalRatings);
  const badBufferBeforeBlocked = pct > 25 ? 0 : Math.max(1, Math.floor((totalRatings * 0.25 - bad1And2Star) / 0.75) + 1);
  return {
    ok: true as const,
    badPct: pct,
    zone,
    neededForGreen: neededForTarget,
    badBufferBeforeBlocked,
  };
}

export function calcChinaImport(params: {
  unitFob: number;
  currency: "USD" | "RMB";
  fxRate: number;
  qty: number;
  freightInr: number;
  insurancePct?: number;
  bcdPct: number;
  igstPct: number;
  chaPortInr: number;
  claimItc: boolean;
}) {
  const safeQty = Math.max(1, params.qty);
  const fobTotalInr = Math.max(0, params.unitFob) * Math.max(0.01, params.fxRate) * safeQty;
  const insurance = round2((fobTotalInr * Math.max(0, params.insurancePct ?? 0)) / 100);
  const assessableValue = fobTotalInr + Math.max(0, params.freightInr) + insurance;
  const bcd = (assessableValue * Math.max(0, params.bcdPct)) / 100;
  const sws = bcd * 0.1; // 10% Social Welfare Surcharge
  const igstBase = assessableValue + bcd + sws;
  const igst = (igstBase * Math.max(0, params.igstPct)) / 100;
  const totalOutlay = assessableValue + bcd + sws + igst + Math.max(0, params.chaPortInr);
  const netCost = params.claimItc ? totalOutlay - igst : totalOutlay;
  return {
    fobTotalInr: round2(fobTotalInr),
    insurance,
    cifValue: round2(assessableValue),
    bcd: round2(bcd),
    sws: round2(sws),
    igst: round2(igst),
    totalCashOutlay: round2(totalOutlay),
    netLandedTotal: round2(netCost),
    perPieceLanded: round2(netCost / safeQty),
  };
}
