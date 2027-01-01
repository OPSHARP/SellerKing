type AIProvider = "gemini" | "openai" | "anthropic" | "none";

function detectProvider(): { provider: AIProvider; key: string } {
  if (process.env.GEMINI_API_KEY?.trim()) return { provider: "gemini", key: process.env.GEMINI_API_KEY.trim() };
  if (process.env.OPENAI_API_KEY?.trim()) return { provider: "openai", key: process.env.OPENAI_API_KEY.trim() };
  if (process.env.ANTHROPIC_API_KEY?.trim()) return { provider: "anthropic", key: process.env.ANTHROPIC_API_KEY.trim() };
  return { provider: "none", key: "" };
}

export async function callLLMJson<T>(
  systemPrompt: string,
  userPrompt: string,
  imageBase64?: { mimeType: string; data: string },
): Promise<{ ok: true; data: T; provider: AIProvider } | { ok: false; provider: AIProvider; reason: string }> {
  const { provider, key } = detectProvider();
  if (provider === "none") {
    return { ok: false, provider: "none", reason: "No AI API key configured in .env" };
  }

  try {
    if (provider === "gemini") {
      const parts: Array<Record<string, unknown>> = [{ text: `${systemPrompt}\n\n${userPrompt}` }];
      if (imageBase64) {
        parts.push({ inline_data: { mime_type: imageBase64.mimeType, data: imageBase64.data } });
      }
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.25 },
          }),
          signal: AbortSignal.timeout(25000),
        },
      );
      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        error?: { message?: string };
      };
      if (!res.ok) {
        return { ok: false, provider, reason: json?.error?.message || `Gemini HTTP ${res.status}` };
      }
      const txt = json.candidates?.[0]?.content?.parts?.[0]?.text || "";
      return { ok: true, data: JSON.parse(txt) as T, provider };
    }

    if (provider === "openai") {
      const content: Array<Record<string, unknown>> = [{ type: "text", text: userPrompt }];
      if (imageBase64) {
        content.push({
          type: "image_url",
          image_url: { url: `data:${imageBase64.mimeType};base64,${imageBase64.data}` },
        });
      }
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content },
          ],
          temperature: 0.25,
        }),
        signal: AbortSignal.timeout(25000),
      });
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        error?: { message?: string };
      };
      if (!res.ok) {
        return { ok: false, provider, reason: json?.error?.message || `OpenAI HTTP ${res.status}` };
      }
      const txt = json.choices?.[0]?.message?.content || "{}";
      return { ok: true, data: JSON.parse(txt) as T, provider };
    }

    // Anthropic Claude
    const content: Array<Record<string, unknown>> = [];
    if (imageBase64) {
      content.push({
        type: "image",
        source: { type: "base64", media_type: imageBase64.mimeType, data: imageBase64.data },
      });
    }
    content.push({ type: "text", text: `${userPrompt}\n\nReturn valid JSON only.` });

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "claude-3-5-haiku-latest",
        max_tokens: 1800,
        system: systemPrompt,
        messages: [{ role: "user", content }],
      }),
      signal: AbortSignal.timeout(25000),
    });
    const json = (await res.json()) as {
      content?: Array<{ text?: string }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      return { ok: false, provider, reason: json?.error?.message || `Anthropic HTTP ${res.status}` };
    }
    const rawText = json.content?.[0]?.text || "{}";
    const stripped = rawText.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    return { ok: true, data: JSON.parse(stripped) as T, provider };
  } catch (err) {
    return { ok: false, provider, reason: err instanceof Error ? err.message : "AI call failed" };
  }
}

export interface TicketInput {
  marketplace: "meesho" | "flipkart" | "amazon";
  category: string;
  issue: string;
  orderId?: string;
  awb?: string;
  sku?: string;
  amount?: string;
}

const PORTAL_PATHS: Record<string, Record<string, { where: string; path: string }>> = {
  meesho: {
    return: {
      where: "Meesho Supplier Panel > Support",
      path: "Orders & Delivery > Wrong / Damaged Return Claim",
    },
    payment: {
      where: "Meesho Supplier Panel > Support",
      path: "Payments & Penalty > Payment Not Received / Deduction Query",
    },
    order: {
      where: "Meesho Supplier Panel > Support",
      path: "Orders & Delivery > Pickup Not Done / Delayed Dispatch",
    },
    listing: {
      where: "Meesho Supplier Panel > Support",
      path: "Catalog & Pricing > Catalog Suppressed / Blocked",
    },
    account: {
      where: "Meesho Supplier Panel > Support",
      path: "Account & KYC > GST / Bank Verification",
    },
    other: {
      where: "Meesho Supplier Panel > Support",
      path: "General Queries > Raise a Ticket",
    },
  },
  flipkart: {
    return: {
      where: "Flipkart Seller Hub > Seller Support",
      path: "Orders & Returns > SPF (Seller Protection Fund) Claim",
    },
    payment: {
      where: "Flipkart Seller Hub > Seller Support",
      path: "Payments > Settlement Discrepancy / Overcharge",
    },
    order: {
      where: "Flipkart Seller Hub > Seller Support",
      path: "Orders > Logistics / Pickup Escalation",
    },
    listing: {
      where: "Flipkart Seller Hub > Seller Support",
      path: "Listings & Catalog > Listing Inactive / Quality Hold",
    },
    account: {
      where: "Flipkart Seller Hub > Seller Support",
      path: "Account > Seller Verification / Brand Approval",
    },
    other: {
      where: "Flipkart Seller Hub > Seller Support",
      path: "General Support > Create New Ticket",
    },
  },
  amazon: {
    return: {
      where: "Amazon Seller Central > Help > Get Support",
      path: "Selling on Amazon > Orders > SAFE-T Claim / Customer Return Issue",
    },
    payment: {
      where: "Amazon Seller Central > Help > Get Support",
      path: "Payments & Disbursements > Missing Settlement / Fee Reimbursement",
    },
    order: {
      where: "Amazon Seller Central > Help > Get Support",
      path: "Easy Ship / FBA > Missed Pickup / Carrier Issue",
    },
    listing: {
      where: "Amazon Seller Central > Help > Get Support",
      path: "Products, Listings, or Inventory > Fix Suppressed / Blocked ASIN",
    },
    account: {
      where: "Amazon Seller Central > Help > Get Support",
      path: "Your Account > Identity / Tax Verification",
    },
    other: {
      where: "Amazon Seller Central > Help > Get Support",
      path: "Selling on Amazon > Other Account Issues",
    },
  },
};

export async function generateSupportTicket(input: TicketInput) {
  const mkt = PORTAL_PATHS[input.marketplace] ? input.marketplace : "meesho";
  const cat = PORTAL_PATHS[mkt][input.category] ? input.category : "other";
  const portal = PORTAL_PATHS[mkt][cat];

  const sys = `You are an expert Indian e-commerce seller support specialist for Amazon India, Flipkart, and Meesho.
Convert the seller's Hindi, Hinglish, or English note into a crisp, escalation-ready formal support ticket.
Return JSON with keys: subject (string), description (string), checklist (string[] of proofs to attach), priorityNote (string).`;

  const usr = `Marketplace: ${mkt.toUpperCase()}
Category: ${cat}
Order ID: ${input.orderId || "[ORDER_ID]"}
AWB: ${input.awb || "[AWB_NUMBER]"}
SKU: ${input.sku || "[SKU]"}
Amount: ${input.amount || "[AMOUNT_INR]"}
Seller description: ${input.issue}`;

  const aiRes = await callLLMJson<{
    subject: string;
    description: string;
    checklist: string[];
    priorityNote: string;
  }>(sys, usr);

  if (aiRes.ok) {
    return { mode: `ai:${aiRes.provider}`, portal, ...aiRes.data };
  }

  const mktLabel = mkt === "amazon" ? "Amazon Seller Support" : mkt === "flipkart" ? "Flipkart Seller Support" : "Meesho Supplier Support";
  const ord = input.orderId?.trim() || "[INSERT ORDER ID]";
  const awb = input.awb?.trim() || "[INSERT AWB / TRACKING NO]";
  const sku = input.sku?.trim() || "[INSERT SKU / ASIN / FSN]";
  const amt = input.amount?.trim() ? `₹${input.amount.trim()}` : "[INSERT AMOUNT ₹]";

  const templates: Record<string, { subject: string; body: string; checklist: string[] }> = {
    return: {
      subject: `Claim Request: Wrong / Damaged Customer Return Received — Order ${ord} (${awb})`,
      body: `Dear ${mktLabel} Team,

I am raising a claim regarding a return received for Order ID: ${ord} (AWB: ${awb}, SKU: ${sku}, Value: ${amt}).

Issue Details:
${input.issue.trim()}

Upon opening the returned parcel under continuous CCTV/timestamped unboxing video, the product inside does not match the original item dispatched by us / arrived in damaged condition.

Requested Action:
Please review the attached unpacking video, shipping label photos, and approve full seller protection / claim reimbursement for ${amt} at the earliest.`,
      checklist: [
        "Continuous timestamped unpacking video clearly showing AWB barcode",
        "Front & back photos of the shipping label and outer tamper-proof polybag",
        "Clear close-up photo of the wrong/damaged item received",
        "Original packing video / dispatch weight photo if available",
      ],
    },
    payment: {
      subject: `Settlement Discrepancy / Pending Payout Escalation — Order ${ord}`,
      body: `Dear ${mktLabel} Team,

We are writing to report a payment/settlement discrepancy for Order ID: ${ord} (SKU: ${sku}, Expected Amount: ${amt}).

Issue Summary:
${input.issue.trim()}

As per our order & delivery records, this shipment was delivered / eligible for settlement, yet the expected amount has not been credited or an incorrect deduction was applied.

Requested Action:
Please share the order-level settlement breakdown and release the pending payout / reverse the excess deduction.`,
      checklist: [
        "Order summary screenshot showing Delivered status",
        "Payment / Settlement report row exported from Seller Panel",
        "Tax invoice PDF for the order",
      ],
    },
    order: {
      subject: `Urgent Pickup / Dispatch Escalation — Order ${ord} (AWB: ${awb})`,
      body: `Dear ${mktLabel} Team,

Our order(s) are packed and ready for dispatch, but courier pickup has not been completed within the scheduled SLA.

Details:
- Order ID: ${ord}
- AWB / Tracking Number: ${awb}
- Seller Note: ${input.issue.trim()}

Requested Action:
Please arrange immediate courier pickup and ensure SLA breach / late dispatch penalties are waived since the delay is from the logistics partner.`,
      checklist: [
        "Screenshot of Ready-to-Ship manifest & scheduled pickup slot",
        "Photo of packed parcel(s) with printed shipping label",
      ],
    },
    listing: {
      subject: `Catalog / Listing Reactivation & Review Request — SKU ${sku}`,
      body: `Dear ${mktLabel} Team,

Our listing (${sku}) has been suppressed / deactivated in the seller panel.

Issue Details:
${input.issue.trim()}

All catalog details, MRP, brand declarations, and product images comply with marketplace guidelines.

Requested Action:
Please review the attached product compliance proof and reactivate the listing, or specify the exact attribute correction required.`,
      checklist: [
        "Real product photos showing MRP tag & front/back packaging",
        "Brand Authorization Letter or Trademark Certificate (if applicable)",
        "Catalog sheet screenshot / error message screenshot",
      ],
    },
    account: {
      subject: `Account / KYC Verification Assistance Request — Order/Ref ${ord}`,
      body: `Dear ${mktLabel} Team,

We need assistance regarding our seller account / KYC compliance update.

Details:
${input.issue.trim()}

Requested Action:
Please verify our updated documents and restore normal account operations.`,
      checklist: ["GST Certificate PDF", "Cancelled Cheque / Bank Statement", "PAN Card copy"],
    },
    other: {
      subject: `Seller Support Request — ${ord} / ${sku}`,
      body: `Dear ${mktLabel} Team,

Please assist with the following issue on our seller account:

${input.issue.trim()}

Reference Details:
- Order ID: ${ord}
- AWB: ${awb}
- SKU: ${sku}

Kindly investigate and update us with the resolution.`,
      checklist: ["Relevant seller panel screenshot", "Invoice / manifest copy if applicable"],
    },
  };

  const slaNote =
    mkt === "amazon"
      ? "SLA Rule: File Amazon SAFE-T Claim within 7-15 days of return receipt with clear 4-side photo & <=20 MB unpacking video showing tracking ID."
      : mkt === "flipkart"
        ? "SLA Rule: Raise Flipkart SPF Claim within 14 days of return/RTO delivery with shipping label + intact outer polybag proof."
        : "SLA Rule: File Meesho Return/RTO claim within 7 days with continuous unpacking video (<=25 MB) + 8-side parcel photos. Reopen bot-closed tickets within 48h.";

  const t = templates[cat] || templates.other;
  return {
    mode: "smart-template",
    portal,
    subject: t.subject,
    description: t.body,
    checklist: t.checklist,
    priorityNote: slaNote,
  };
}
