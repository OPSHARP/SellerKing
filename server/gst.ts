const GSTIN_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export const STATE_CODES: Record<string, string> = {
  "01": "Jammu and Kashmir",
  "02": "Himachal Pradesh",
  "03": "Punjab",
  "04": "Chandigarh",
  "05": "Uttarakhand",
  "06": "Haryana",
  "07": "Delhi",
  "08": "Rajasthan",
  "09": "Uttar Pradesh",
  "10": "Bihar",
  "11": "Sikkim",
  "12": "Arunachal Pradesh",
  "13": "Nagaland",
  "14": "Manipur",
  "15": "Mizoram",
  "16": "Tripura",
  "17": "Meghalaya",
  "18": "Assam",
  "19": "West Bengal",
  "20": "Jharkhand",
  "21": "Odisha",
  "22": "Chhattisgarh",
  "23": "Madhya Pradesh",
  "24": "Gujarat",
  "25": "Dadra and Nagar Haveli and Daman and Diu",
  "26": "Dadra and Nagar Haveli and Daman and Diu",
  "27": "Maharashtra",
  "28": "Andhra Pradesh",
  "29": "Karnataka",
  "30": "Goa",
  "31": "Lakshadweep",
  "32": "Kerala",
  "33": "Tamil Nadu",
  "34": "Puducherry",
  "35": "Andaman and Nicobar Islands",
  "36": "Telangana",
  "37": "Andhra Pradesh",
  "38": "Ladakh",
  "97": "Other Territory",
  "99": "Centre Jurisdiction",
};

const HOLDER_TYPES: Record<string, string> = {
  P: "Individual / Proprietorship",
  C: "Company",
  F: "Firm / LLP",
  H: "Hindu Undivided Family (HUF)",
  A: "Association of Persons (AOP)",
  T: "Trust",
  B: "Body of Individuals (BOI)",
  L: "Local Authority",
  J: "Artificial Juridical Person",
  G: "Government",
};

export function computeGstinCheckDigit(first14: string): string {
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const val = GSTIN_CHARS.indexOf(first14[i]);
    const prod = val * (i % 2 === 1 ? 2 : 1);
    sum += Math.floor(prod / 36) + (prod % 36);
  }
  return GSTIN_CHARS[(36 - (sum % 36)) % 36];
}

export function validateGstinLocal(raw: string) {
  const gstin = String(raw || "")
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, "");

  if (gstin.length !== 15) {
    return {
      ok: false as const,
      gstin,
      error: "A GSTIN must be exactly 15 alphanumeric characters.",
    };
  }
  const stateCode = gstin.slice(0, 2);
  const state = STATE_CODES[stateCode];
  if (!state) {
    return {
      ok: false as const,
      gstin,
      error: `“${stateCode}” is not a valid GST state/UT code.`,
    };
  }
  const pan = gstin.slice(2, 12);
  if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(pan)) {
    return {
      ok: false as const,
      gstin,
      error: "Characters 3–12 of a GSTIN must form a valid PAN (e.g. ABCDE1234F).",
    };
  }
  if (!/^[1-9A-Z]Z[0-9A-Z]$/.test(gstin.slice(12))) {
    return {
      ok: false as const,
      gstin,
      error: "Characters 13–15 must match entity code + 'Z' + check digit.",
    };
  }
  const expected = computeGstinCheckDigit(gstin.slice(0, 14));
  if (expected !== gstin[14]) {
    return {
      ok: false as const,
      gstin,
      error: `Invalid GSTIN check digit (expected '${expected}', got '${gstin[14]}').`,
    };
  }

  return {
    ok: true as const,
    gstin,
    stateCode,
    state,
    pan,
    entityType: HOLDER_TYPES[pan[3]] || "Registered Entity",
  };
}

export async function lookupGstinLive(gstinRaw: string) {
  const local = validateGstinLocal(gstinRaw);
  if (!local.ok) {
    return { statusCode: 400, payload: local };
  }

  const apiUrlTemplate = process.env.GST_VERIFY_API_URL?.trim();
  const apiKey = process.env.GST_VERIFY_API_KEY?.trim();

  if (!apiUrlTemplate || !apiKey) {
    return {
      statusCode: 200,
      payload: {
        ...local,
        liveRegistry: {
          available: false,
          status: "unconfigured",
          message:
            "Syntax, PAN, State, and Mod-36 check digit verified. To enable live GST portal status/trade-name lookup, configure GST_VERIFY_API_URL and GST_VERIFY_API_KEY in .env.",
        },
      },
    };
  }

  try {
    const endpoint = apiUrlTemplate.includes("{gstin}")
      ? apiUrlTemplate.replace("{gstin}", encodeURIComponent(local.gstin))
      : `${apiUrlTemplate.replace(/\/$/, "")}/${encodeURIComponent(local.gstin)}`;

    const res = await fetch(endpoint, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "x-api-key": apiKey,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(10000),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok || !data) {
      return {
        statusCode: 502,
        payload: {
          ...local,
          liveRegistry: {
            available: false,
            status: "upstream_error",
            message: `Upstream GST provider returned HTTP ${res.status}.`,
          },
        },
      };
    }

    return {
      statusCode: 200,
      payload: {
        ...local,
        liveRegistry: {
          available: true,
          status: "ok",
          data,
        },
      },
    };
  } catch (err) {
    return {
      statusCode: 502,
      payload: {
        ...local,
        liveRegistry: {
          available: false,
          status: "network_error",
          message: err instanceof Error ? err.message : "Failed to reach GST provider.",
        },
      },
    };
  }
}

export async function lookupIfscLive(rawCode: string) {
  const code = String(rawCode || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(code)) {
    return {
      statusCode: 400,
      payload: {
        ok: false,
        error: "Invalid IFSC format. Must be 11 characters: 4 letters + '0' + 6 branch characters (e.g. SBIN0000691).",
      },
    };
  }
  try {
    const res = await fetch(`https://ifsc.razorpay.com/${encodeURIComponent(code)}`, {
      signal: AbortSignal.timeout(8000),
    });
    if (res.status === 404) {
      return { statusCode: 404, payload: { ok: false, error: `IFSC ${code} not found in RBI/NPCI registry.` } };
    }
    if (!res.ok) {
      return { statusCode: 502, payload: { ok: false, error: `IFSC lookup upstream HTTP ${res.status}` } };
    }
    const data = await res.json();
    return { statusCode: 200, payload: { ok: true, data } };
  } catch (err) {
    return {
      statusCode: 502,
      payload: { ok: false, error: err instanceof Error ? err.message : "IFSC lookup failed" },
    };
  }
}
