/* ============================================================
   provider-data (Netlify Function)

   Fetches the three published Google Sheet CSVs server-side and hands
   them back to the browser as one JSON payload, so visitors' browsers
   never talk to docs.google.com directly. This exists because some
   workplace networks (clinics/hospitals in particular) block consumer
   Google domains outright, which broke the directory entirely for
   anyone on one of those networks even though the site itself loaded
   fine -- only the live data fetch failed.

   This still serves live data: nothing here is cached beyond the single
   request, and the response tells the browser not to cache it either.
   The URLs and column layout mirror app.js -- see that file's comments
   for the full explanation of the three-feed setup (main roster, legacy
   import, attestation). Keep these two files' URLs in sync if a sheet is
   ever re-published under a new link.
   ============================================================ */

const SHEET_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vSr7fJ8DueekLf9xh672BYHJ_8BUH26reOsA6GC1V7SSYG-2A-idNzu7r9JLQJhP7FlMd3iwvXCzbDE/pub?gid=53413515&single=true&output=csv";
const LEGACY_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vSr7fJ8DueekLf9xh672BYHJ_8BUH26reOsA6GC1V7SSYG-2A-idNzu7r9JLQJhP7FlMd3iwvXCzbDE/pub?gid=1584016534&single=true&output=csv";
const ATTESTATION_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vT4ADkkAjmT1fdA9q_EClvII0AAd3nQhvFlzf1H2wIJx2bJ_0qWaBQHLPOfdURXvmZdcypEQ-Arfrzf/pub?output=csv";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

async function fetchTextOrEmpty(url, label) {
  try {
    const res = await fetch(url);
    if (!res.ok) {
      console.error(label + " fetch failed with status " + res.status);
      return "";
    }
    return await res.text();
  } catch (err) {
    console.error(label + " fetch failed:", err);
    return "";
  }
}

exports.handler = async function () {
  // The main roster feed is treated as required -- if it can't be
  // fetched, there's nothing to show, and app.js already knows how to
  // display a "couldn't load" message when this endpoint fails. Legacy
  // and attestation are each optional/best-effort, same as before.
  let mainText;
  try {
    const res = await fetch(SHEET_CSV_URL);
    if (!res.ok) {
      return {
        statusCode: 502,
        headers: { ...NO_STORE_HEADERS, "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Failed to load provider data: " + res.status })
      };
    }
    mainText = await res.text();
  } catch (err) {
    return {
      statusCode: 502,
      headers: { ...NO_STORE_HEADERS, "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Failed to load provider data: " + String(err) })
    };
  }

  const [legacyText, attestationText] = await Promise.all([
    fetchTextOrEmpty(LEGACY_CSV_URL, "Legacy import"),
    fetchTextOrEmpty(ATTESTATION_CSV_URL, "Attestation")
  ]);

  return {
    statusCode: 200,
    headers: { ...NO_STORE_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify({ main: mainText, legacy: legacyText, attestation: attestationText })
  };
};
