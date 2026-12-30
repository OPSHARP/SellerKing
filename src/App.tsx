import React from "react";
import { BrowserRouter, Navigate, Route, Routes, useParams } from "react-router-dom";
import { Layout } from "./components/Layout";
import { HomePage } from "./pages/HomePage";
import { MarketplaceHubPage } from "./pages/MarketplaceHubPage";
import { AboutPage, ContactPage, PrivacyPage } from "./pages/StaticPages";
import { ToolPageRenderer } from "./tools/Registry";
import { findTool } from "./data/catalog";

const ToolRoute: React.FC = () => {
  const { slug = "" } = useParams();
  return <ToolPageRenderer slug={slug} />;
};

const RootSlugOrHome: React.FC = () => {
  const { slug = "" } = useParams();
  const clean = slug.replace(/^\/|\/$/g, "");
  if (findTool(clean)) {
    return <ToolPageRenderer slug={clean} />;
  }
  return <Navigate to="/" replace />;
};

export const App: React.FC = () => {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Layout>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/tools/:slug" element={<ToolRoute />} />
          <Route path="/marketplace/:market" element={<MarketplaceHubPage />} />
          <Route path="/meesho-seller-tools" element={<MarketplaceHubPage fixedMarket="meesho" />} />
          <Route path="/flipkart-seller-tools" element={<MarketplaceHubPage fixedMarket="flipkart" />} />
          <Route path="/amazon-seller-tools" element={<MarketplaceHubPage fixedMarket="amazon" />} />
          <Route path="/shopify-seller-tools" element={<MarketplaceHubPage fixedMarket="shopify" />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/privacy-policy" element={<PrivacyPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/:slug" element={<RootSlugOrHome />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
};

export default App;
