import React, { Suspense, lazy } from "react";
import { findTool } from "../data/catalog";
import { ToolShell } from "../components/ToolShell";

// Code-split every category module cleanly for fast initial load
const Shipping = {
  LabelCropperTool: lazy(() => import("./ShippingTools").then((m) => ({ default: m.LabelCropperTool }))),
  ShipmentReportTool: lazy(() => import("./ShippingTools").then((m) => ({ default: m.ShipmentReportTool }))),
  DispatchScanCheckerTool: lazy(() => import("./ShippingTools").then((m) => ({ default: m.DispatchScanCheckerTool }))),
  PackingVideoRecorderTool: lazy(() => import("./ShippingTools").then((m) => ({ default: m.PackingVideoRecorderTool }))),
  ReturnUnpackingVideoTool: lazy(() => import("./ShippingTools").then((m) => ({ default: m.ReturnUnpackingVideoTool }))),
  WarehouseOptimiserTool: lazy(() => import("./ShippingTools").then((m) => ({ default: m.WarehouseOptimiserTool }))),
  CourierSlipMakerTool: lazy(() => import("./ShippingTools").then((m) => ({ default: m.CourierSlipMakerTool }))),
  ShippingRateCalculatorTool: lazy(() => import("./ShippingTools").then((m) => ({ default: m.ShippingRateCalculatorTool }))),
  CourierComparisonTool: lazy(() => import("./ShippingTools").then((m) => ({ default: m.CourierComparisonTool }))),
  VolumetricWeightTool: lazy(() => import("./ShippingTools").then((m) => ({ default: m.VolumetricWeightTool }))),
  AddressPincodeCheckerTool: lazy(() => import("./ShippingTools").then((m) => ({ default: m.AddressPincodeCheckerTool }))),
  CodConfirmationTool: lazy(() => import("./ShippingTools").then((m) => ({ default: m.CodConfirmationTool }))),
  ExportCostCalculatorTool: lazy(() => import("./ShippingTools").then((m) => ({ default: m.ExportCostCalculatorTool }))),
};

const Packaging = {
  FragileStickerMakerTool: lazy(() => import("./PackagingTools").then((m) => ({ default: m.FragileStickerMakerTool }))),
  PolybagSizeCalculatorTool: lazy(() => import("./PackagingTools").then((m) => ({ default: m.PolybagSizeCalculatorTool }))),
  BoxSizeCalculatorTool: lazy(() => import("./PackagingTools").then((m) => ({ default: m.BoxSizeCalculatorTool }))),
  PackagingMaterialFinderTool: lazy(() => import("./PackagingTools").then((m) => ({ default: m.PackagingMaterialFinderTool }))),
};

const Tags = {
  MrpTagGeneratorTool: lazy(() => import("./TagTools").then((m) => ({ default: m.MrpTagGeneratorTool }))),
  SkuBarcodeLabelsTool: lazy(() => import("./TagTools").then((m) => ({ default: m.SkuBarcodeLabelsTool }))),
  SerialNumberStickerTool: lazy(() => import("./TagTools").then((m) => ({ default: m.SerialNumberStickerTool }))),
  FoodLabelMakerTool: lazy(() => import("./TagTools").then((m) => ({ default: m.FoodLabelMakerTool }))),
  SkuIdGeneratorTool: lazy(() => import("./TagTools").then((m) => ({ default: m.SkuIdGeneratorTool }))),
  WashCareLabelMakerTool: lazy(() => import("./TagTools").then((m) => ({ default: m.WashCareLabelMakerTool }))),
};

const Marketing = {
  ThankYouCardMakerTool: lazy(() => import("./MarketingTools").then((m) => ({ default: m.ThankYouCardMakerTool }))),
  FestivalPosterMakerTool: lazy(() => import("./MarketingTools").then((m) => ({ default: m.FestivalPosterMakerTool }))),
  WhatsappLinkGeneratorTool: lazy(() => import("./MarketingTools").then((m) => ({ default: m.WhatsappLinkGeneratorTool }))),
};

const Support = {
  TicketWriterTool: lazy(() => import("./SupportTools").then((m) => ({ default: m.TicketWriterTool }))),
  FakeEmailCheckerTool: lazy(() => import("./SupportTools").then((m) => ({ default: m.FakeEmailCheckerTool }))),
};

const Start = {
  EcommerceSetupEquipmentTool: lazy(() => import("./BusinessTools").then((m) => ({ default: m.EcommerceSetupEquipmentTool }))),
  ImportantWebsitesTool: lazy(() => import("./BusinessTools").then((m) => ({ default: m.ImportantWebsitesTool }))),
  BusinessRegistrationDocsTool: lazy(() => import("./BusinessTools").then((m) => ({ default: m.BusinessRegistrationDocsTool }))),
};

const Profit = {
  PaymentReconciliationTool: lazy(() => import("./ProfitTools").then((m) => ({ default: m.PaymentReconciliationTool }))),
  MarketplaceProfitCalculatorTool: lazy(() => import("./ProfitTools").then((m) => ({ default: m.MarketplaceProfitCalculatorTool }))),
  ReturnLossCalculatorTool: lazy(() => import("./ProfitTools").then((m) => ({ default: m.ReturnLossCalculatorTool }))),
  AdsReportAnalyzerTool: lazy(() => import("./ProfitTools").then((m) => ({ default: m.AdsReportAnalyzerTool }))),
  ReturnReportAnalyzerTool: lazy(() => import("./ProfitTools").then((m) => ({ default: m.ReturnReportAnalyzerTool }))),
  WeightDisputeCheckerTool: lazy(() => import("./ProfitTools").then((m) => ({ default: m.WeightDisputeCheckerTool }))),
  RoasCalculatorTool: lazy(() => import("./ProfitTools").then((m) => ({ default: m.RoasCalculatorTool }))),
  GarmentCostingTool: lazy(() => import("./ProfitTools").then((m) => ({ default: m.GarmentCostingTool }))),
  FabricCalculatorTool: lazy(() => import("./ProfitTools").then((m) => ({ default: m.FabricCalculatorTool }))),
  ChinaImportDutyTool: lazy(() => import("./ProfitTools").then((m) => ({ default: m.ChinaImportDutyTool }))),
};

const BillingCalc = {
  GstInvoiceGeneratorTool: lazy(() => import("./BillingCalcTools").then((m) => ({ default: m.GstInvoiceGeneratorTool }))),
  HsnCodeFinderTool: lazy(() => import("./BillingCalcTools").then((m) => ({ default: m.HsnCodeFinderTool }))),
  GstCalculatorTool: lazy(() => import("./BillingCalcTools").then((m) => ({ default: m.GstCalculatorTool }))),
  UpiQrGeneratorTool: lazy(() => import("./BillingCalcTools").then((m) => ({ default: m.UpiQrGeneratorTool }))),
  GoogleReviewQrTool: lazy(() => import("./BillingCalcTools").then((m) => ({ default: m.GoogleReviewQrTool }))),
  TdsTcsCalculatorTool: lazy(() => import("./BillingCalcTools").then((m) => ({ default: m.TdsTcsCalculatorTool }))),
  JobWorkChallanMakerTool: lazy(() => import("./BillingCalcTools").then((m) => ({ default: m.JobWorkChallanMakerTool }))),
  Gstr1Vs3bMismatchTool: lazy(() => import("./BillingCalcTools").then((m) => ({ default: m.Gstr1Vs3bMismatchTool }))),
};

const BillingDoc = {
  PdfEditorTool: lazy(() => import("./BillingDocTools").then((m) => ({ default: m.PdfEditorTool }))),
  ImageToPdfTool: lazy(() => import("./BillingDocTools").then((m) => ({ default: m.ImageToPdfTool }))),
  PdfToExcelConverterTool: lazy(() => import("./BillingDocTools").then((m) => ({ default: m.PdfToExcelConverterTool }))),
  LetterpadMakerTool: lazy(() => import("./BillingDocTools").then((m) => ({ default: m.LetterpadMakerTool }))),
  BusinessStampMakerTool: lazy(() => import("./BillingDocTools").then((m) => ({ default: m.BusinessStampMakerTool }))),
  ExcelViewerEditorTool: lazy(() => import("./BillingDocTools").then((m) => ({ default: m.ExcelViewerEditorTool }))),
};

const BillingBank = {
  IfscCodeFinderTool: lazy(() => import("./BillingBankTools").then((m) => ({ default: m.IfscCodeFinderTool }))),
  MinimumBalanceCalculatorTool: lazy(() => import("./BillingBankTools").then((m) => ({ default: m.MinimumBalanceCalculatorTool }))),
  BusinessLoanEmiTool: lazy(() => import("./BillingBankTools").then((m) => ({ default: m.BusinessLoanEmiTool }))),
  BankStatementAnalyserTool: lazy(() => import("./BillingBankTools").then((m) => ({ default: m.BankStatementAnalyserTool }))),
  BankStatementMergerTool: lazy(() => import("./BillingBankTools").then((m) => ({ default: m.BankStatementMergerTool }))),
  DuplicatePaymentDetectorTool: lazy(() => import("./BillingBankTools").then((m) => ({ default: m.DuplicatePaymentDetectorTool }))),
};

const Compliance = {
  GstVerificationTool: lazy(() => import("./ComplianceTools").then((m) => ({ default: m.GstVerificationTool }))),
  EwayBillCheckerTool: lazy(() => import("./ComplianceTools").then((m) => ({ default: m.EwayBillCheckerTool }))),
  EwayBillJsonGeneratorTool: lazy(() => import("./ComplianceTools").then((m) => ({ default: m.EwayBillJsonGeneratorTool }))),
  BrandAuthorizationLetterTool: lazy(() => import("./ComplianceTools").then((m) => ({ default: m.BrandAuthorizationLetterTool }))),
  TrademarkClassFinderTool: lazy(() => import("./ComplianceTools").then((m) => ({ default: m.TrademarkClassFinderTool }))),
  DocumentsToSellOnlineTool: lazy(() => import("./ComplianceTools").then((m) => ({ default: m.DocumentsToSellOnlineTool }))),
  Gstr1ReportMakerTool: lazy(() => import("./ComplianceTools").then((m) => ({ default: m.Gstr1ReportMakerTool }))),
};

const Listing = {
  AutoListingExtensionTool: lazy(() => import("./ListingTools").then((m) => ({ default: m.AutoListingExtensionTool }))),
  BulkListingMakerTool: lazy(() => import("./ListingTools").then((m) => ({ default: m.BulkListingMakerTool }))),
  ListingAnalyzerTool: lazy(() => import("./ListingTools").then((m) => ({ default: m.ListingAnalyzerTool }))),
  MeeshoShippingReducerTool: lazy(() => import("./ListingTools").then((m) => ({ default: m.MeeshoShippingReducerTool }))),
  MeeshoQualityScoreTool: lazy(() => import("./ListingTools").then((m) => ({ default: m.MeeshoQualityScoreTool }))),
  SizeChartMakerTool: lazy(() => import("./ListingTools").then((m) => ({ default: m.SizeChartMakerTool }))),
  ProductInfographicMakerTool: lazy(() => import("./ListingTools").then((m) => ({ default: m.ProductInfographicMakerTool }))),
  ProductPhotoResizerTool: lazy(() => import("./ListingTools").then((m) => ({ default: m.ProductPhotoResizerTool }))),
  ProductWeightSizeRecorderTool: lazy(() => import("./ListingTools").then((m) => ({ default: m.ProductWeightSizeRecorderTool }))),
};

const Research = {
  SalesDecoderTool: lazy(() => import("./ResearchLaunchTools").then((m) => ({ default: m.SalesDecoderTool }))),
  BsrSalesEstimatorTool: lazy(() => import("./ResearchLaunchTools").then((m) => ({ default: m.BsrSalesEstimatorTool }))),
  KeywordResearchTool: lazy(() => import("./ResearchLaunchTools").then((m) => ({ default: m.KeywordResearchTool }))),
  CategoryBrandInsightsTool: lazy(() => import("./ResearchLaunchTools").then((m) => ({ default: m.CategoryBrandInsightsTool }))),
  SupplierFinderTool: lazy(() => import("./ResearchLaunchTools").then((m) => ({ default: m.SupplierFinderTool }))),
  BrandMachineKitTool: lazy(() => import("./ResearchLaunchTools").then((m) => ({ default: m.BrandMachineKitTool }))),
  LaunchPlan90DayTool: lazy(() => import("./ResearchLaunchTools").then((m) => ({ default: m.LaunchPlan90DayTool }))),
  CountryTrendingFinderTool: lazy(() => import("./ResearchLaunchTools").then((m) => ({ default: m.CountryTrendingFinderTool }))),
};

function renderToolBody(slug: string, marketOverride?: "meesho" | "flipkart" | "amazon"): React.ReactNode {
  switch (slug) {
    // Shipping (13)
    case "label-cropper":
      return <Shipping.LabelCropperTool defaultMarket={marketOverride || "meesho"} />;
    case "shipment-report":
      return <Shipping.ShipmentReportTool />;
    case "dispatch-scan-checker":
      return <Shipping.DispatchScanCheckerTool />;
    case "packing-video-recorder":
      return <Shipping.PackingVideoRecorderTool />;
    case "return-unpacking-video-recorder":
      return <Shipping.ReturnUnpackingVideoTool />;
    case "ecommerce-warehouse-location-optimisation":
      return <Shipping.WarehouseOptimiserTool />;
    case "courier-slip-maker":
      return <Shipping.CourierSlipMakerTool />;
    case "shipping-rate-calculator":
      return <Shipping.ShippingRateCalculatorTool />;
    case "courier-aggregator-comparison":
      return <Shipping.CourierComparisonTool />;
    case "volumetric-weight-calculator":
      return <Shipping.VolumetricWeightTool />;
    case "address-pincode-checker":
      return <Shipping.AddressPincodeCheckerTool />;
    case "cod-confirmation-tool":
      return <Shipping.CodConfirmationTool />;
    case "export-cost-calculator":
      return <Shipping.ExportCostCalculatorTool />;

    // Packaging (4)
    case "fragile-sticker-maker":
      return <Packaging.FragileStickerMakerTool />;
    case "polybag-size-calculator":
      return <Packaging.PolybagSizeCalculatorTool />;
    case "box-size-calculator":
      return <Packaging.BoxSizeCalculatorTool />;
    case "ecommerce-packaging-material-finder":
      return <Packaging.PackagingMaterialFinderTool />;

    // Tags (6)
    case "mrp-tag-generator":
      return <Tags.MrpTagGeneratorTool />;
    case "sku-barcode-labels":
      return <Tags.SkuBarcodeLabelsTool />;
    case "serial-number-sticker-maker":
      return <Tags.SerialNumberStickerTool />;
    case "food-label-maker":
      return <Tags.FoodLabelMakerTool />;
    case "sku-id-generator":
      return <Tags.SkuIdGeneratorTool />;
    case "wash-care-label-maker":
      return <Tags.WashCareLabelMakerTool />;

    // Marketing (3)
    case "thank-you-card-maker":
      return <Marketing.ThankYouCardMakerTool />;
    case "festival-poster-maker":
      return <Marketing.FestivalPosterMakerTool />;
    case "whatsapp-link-generator":
      return <Marketing.WhatsappLinkGeneratorTool />;

    // Support (2)
    case "ticket-writer":
      return <Support.TicketWriterTool />;
    case "fake-email-checker":
      return <Support.FakeEmailCheckerTool />;

    // Start Business (3)
    case "ecommerce-setup-equipment":
      return <Start.EcommerceSetupEquipmentTool />;
    case "important-websites-for-business-owners":
      return <Start.ImportantWebsitesTool />;
    case "business-registration-documents":
      return <Start.BusinessRegistrationDocsTool />;

    // Fees & Profit (10)
    case "payment-reconciliation":
      return <Profit.PaymentReconciliationTool />;
    case "ecommerce-price-profit-calculator-india":
      return <Profit.MarketplaceProfitCalculatorTool />;
    case "return-loss-calculator":
      return <Profit.ReturnLossCalculatorTool />;
    case "ads-report-analyzer":
      return <Profit.AdsReportAnalyzerTool />;
    case "return-report-analyzer":
      return <Profit.ReturnReportAnalyzerTool />;
    case "weight-dispute-checker":
      return <Profit.WeightDisputeCheckerTool />;
    case "roas-calculator":
      return <Profit.RoasCalculatorTool />;
    case "garment-costing-calculator":
      return <Profit.GarmentCostingTool />;
    case "fabric-calculator":
      return <Profit.FabricCalculatorTool />;
    case "china-import-duty-calculator":
      return <Profit.ChinaImportDutyTool />;

    // Billing & Finance (20)
    case "gst-invoice-generator":
      return <BillingCalc.GstInvoiceGeneratorTool />;
    case "hsn-code-finder":
      return <BillingCalc.HsnCodeFinderTool />;
    case "gst-calculator":
      return <BillingCalc.GstCalculatorTool />;
    case "upi-qr-code-generator":
      return <BillingCalc.UpiQrGeneratorTool />;
    case "google-review-qr-code-generator":
      return <BillingCalc.GoogleReviewQrTool />;
    case "pdf-editor":
      return <BillingDoc.PdfEditorTool />;
    case "image-to-pdf":
      return <BillingDoc.ImageToPdfTool />;
    case "pdf-to-excel-converter":
      return <BillingDoc.PdfToExcelConverterTool />;
    case "tds-tcs-calculator":
      return <BillingCalc.TdsTcsCalculatorTool />;
    case "letterpad-maker":
      return <BillingDoc.LetterpadMakerTool />;
    case "business-stamp-maker":
      return <BillingDoc.BusinessStampMakerTool />;
    case "ifsc-code-finder":
      return <BillingBank.IfscCodeFinderTool />;
    case "current-account-minimum-balance-calculator":
      return <BillingBank.MinimumBalanceCalculatorTool />;
    case "business-loan-emi-calculator":
      return <BillingBank.BusinessLoanEmiTool />;
    case "bank-statement-analyser":
      return <BillingBank.BankStatementAnalyserTool />;
    case "excel-viewer-editor":
      return <BillingDoc.ExcelViewerEditorTool />;
    case "bank-statement-merger":
      return <BillingBank.BankStatementMergerTool />;
    case "duplicate-payment-detector":
      return <BillingBank.DuplicatePaymentDetectorTool />;
    case "job-work-challan-maker":
      return <BillingCalc.JobWorkChallanMakerTool />;
    case "gstr1-vs-gstr3b-mismatch-checker":
      return <BillingCalc.Gstr1Vs3bMismatchTool />;

    // Compliance (7)
    case "gst-verification":
      return <Compliance.GstVerificationTool />;
    case "e-way-bill-checker":
      return <Compliance.EwayBillCheckerTool />;
    case "e-way-bill-json-generator":
      return <Compliance.EwayBillJsonGeneratorTool />;
    case "brand-authorization-letter-maker":
      return <Compliance.BrandAuthorizationLetterTool />;
    case "trademark-class-finder":
      return <Compliance.TrademarkClassFinderTool />;
    case "documents-to-sell-online":
      return <Compliance.DocumentsToSellOnlineTool />;
    case "gstr1-report-maker":
      return <Compliance.Gstr1ReportMakerTool defaultMarket={marketOverride || "meesho"} />;

    // Listing & AI (9)
    case "amazon-meesho-flipkart-listing-ai-autofill":
      return <Listing.AutoListingExtensionTool />;
    case "meesho-bulk-listing-file-maker":
      return <Listing.BulkListingMakerTool defaultMarket={marketOverride === "flipkart" ? "flipkart" : "meesho"} />;
    case "listing-analyzer":
      return <Listing.ListingAnalyzerTool />;
    case "meesho-shipping-charge-reducer":
      return <Listing.MeeshoShippingReducerTool />;
    case "meesho-quality-score-calculator":
      return <Listing.MeeshoQualityScoreTool />;
    case "size-chart-maker":
      return <Listing.SizeChartMakerTool />;
    case "product-infographic-maker":
      return <Listing.ProductInfographicMakerTool />;
    case "ecommerce-product-photo-resizer":
      return <Listing.ProductPhotoResizerTool />;
    case "ecommerce-product-weight-size-recorder":
      return <Listing.ProductWeightSizeRecorderTool />;

    // Product Research & Brand Launch (MarketBaaz Free Suite)
    case "sales-decoder":
      return <Research.SalesDecoderTool />;
    case "bsr-sales-revenue-estimator":
      return <Research.BsrSalesEstimatorTool />;
    case "keyword-research-reverse-asin":
      return <Research.KeywordResearchTool />;
    case "category-brand-insights":
      return <Research.CategoryBrandInsightsTool />;
    case "supplier-finder-outreach":
      return <Research.SupplierFinderTool />;
    case "brand-machine-kit":
      return <Research.BrandMachineKitTool />;
    case "launch-plan-90-day":
      return <Research.LaunchPlan90DayTool />;
    case "country-trending-product-finder":
      return <Research.CountryTrendingFinderTool />;

    default:
      return null;
  }
}

export const ToolPageRenderer: React.FC<{ slug: string }> = ({ slug }) => {
  const resolved = findTool(slug);
  if (!resolved) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="card space-y-3 p-8">
          <h1 className="text-2xl font-black text-brand">Tool Not Found</h1>
          <p className="text-sm text-muted">The requested tool path &ldquo;{slug}&rdquo; could not be matched.</p>
        </div>
      </div>
    );
  }

  return (
    <ToolShell tool={resolved.tool} headingOverride={resolved.alias?.heading}>
      <Suspense fallback={<div className="card p-10 text-center text-sm font-bold text-muted">Loading tool workspace...</div>}>
        {renderToolBody(resolved.tool.slug, resolved.alias?.market)}
      </Suspense>
    </ToolShell>
  );
};
