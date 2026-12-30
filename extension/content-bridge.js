// Bridges SellerKing Web Application <-> Chrome Extension MV3 Background
(function () {
  const isSellerKingApp =
    Boolean(document.querySelector('meta[name="sellerking-app"]')) ||
    location.hostname === "localhost" ||
    location.hostname === "127.0.0.1";

  if (!isSellerKingApp) return;

  window.addEventListener("message", (event) => {
    if (event.source !== window || event.origin !== location.origin) return;
    const data = event.data;
    if (!data || data.sellerking !== "ask") return;

    chrome.runtime.sendMessage(data, (response) => {
      const err = chrome.runtime.lastError;
      window.postMessage(
        {
          sellerking: "answer",
          id: data.id,
          data: err ? { ok: false, error: err.message } : response,
        },
        location.origin,
      );
    });
  });

  const extVersion = (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.getManifest && chrome.runtime.getManifest().version) || "1.3.0";
  document.documentElement.dataset.sellerkingExt = extVersion;

  // Announce presence cleanly
  window.postMessage({ sellerking: "ready", version: extVersion }, location.origin);
})();
