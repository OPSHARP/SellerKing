import { useEffect } from "react";
import { buildMetadata } from "../services/seo";
import type { JsonLd, RouteDescriptor } from "../types/seo";

function setMetaByName(name: string, content: string) {
  let el = document.head.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute("name", name);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function setMetaByProperty(prop: string, content: string) {
  let el = document.head.querySelector(`meta[property="${prop}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute("property", prop);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function setCanonicalLink(href: string) {
  let el = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", "canonical");
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

export function useSeo(route: RouteDescriptor, schemas: JsonLd[] = []) {
  const schemaJson = JSON.stringify(schemas.length === 1 ? schemas[0] : schemas);
  const kwKey = (route.keywords || []).join("|");

  useEffect(() => {
    const meta = buildMetadata(route);
    document.title = meta.title;
    setMetaByName("description", meta.description);
    setMetaByName("keywords", meta.keywords);
    setMetaByName("robots", meta.robots);
    setCanonicalLink(meta.canonical);

    setMetaByProperty("og:type", meta.ogType);
    setMetaByProperty("og:site_name", meta.ogSiteName);
    setMetaByProperty("og:locale", meta.ogLocale);
    setMetaByProperty("og:title", meta.ogTitle);
    setMetaByProperty("og:description", meta.ogDescription);
    setMetaByProperty("og:url", meta.ogUrl);
    setMetaByProperty("og:image", meta.ogImage);

    setMetaByName("twitter:card", meta.twitterCard);
    setMetaByName("twitter:title", meta.twitterTitle);
    setMetaByName("twitter:description", meta.twitterDescription);
    setMetaByName("twitter:image", meta.twitterImage);

    let ld = document.getElementById("sellerking-jsonld") as HTMLScriptElement | null;
    if (!ld) {
      ld = document.createElement("script");
      ld.id = "sellerking-jsonld";
      ld.type = "application/ld+json";
      document.head.appendChild(ld);
    }
    ld.textContent = schemaJson;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.path, route.title, route.description, route.ogImage, route.indexable, kwKey, schemaJson]);
}
