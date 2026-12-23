export const enTrust = {
  "notFound.title": "Page Not Found",
  "notFound.heading": "Page not found",
  "notFound.description":
    "The page you are looking for is not available or has been moved.",
  "notFound.backHome": "Back to Home",
  "notFound.provinceTitle": "Province not found",
  "notFound.provinceDesc": "Data for this province is not available.",
  "notFound.backToList": "Back to province list",
  "meta.defaultTitle": "Latest Fuel Prices in Indonesia",
  "meta.defaultDescription":
    "Latest Indonesian fuel prices and a directory of SPBU, LPG, EV, and Bright outlets nationwide. Prices for 40 provinces and 9 products, refreshed regularly.",
  "notFound.searchLabel": "Search provinces",
  "notFound.searchPlaceholder": "Type a province name…",
  "notFound.searchSubmit": "Search",
  "notFound.searchNoMatch":
    "No province matches. Try another name or pick a popular destination below.",
  "notFound.popularTitle": "Popular destinations",
  "notFound.reportBrokenLink": "Report a broken link",
  "footer.navLabel": "Explore Pertamindex",
  "footer.aboutData": "About the data",
  "footer.data": "Download data",
  "footer.changelog": "Release notes",
  "aboutData.title": "About our data",
  "aboutData.lede":
    "How prices are set, how snapshots are produced, and what this data cannot claim — collected on one page.",
  "aboutData.priceSettingTitle": "Who sets the prices?",
  "aboutData.priceSettingBody":
    "Retail fuel prices are set by Pertamina and published through the MyPertamina feed. Pertamindex only copies that snapshot into static JSON; we never set, alter, or guess prices. If a price here differs from the pump, the pump price wins.",
  "aboutData.effectiveTitle": "Effective date vs last checked",
  "aboutData.effectiveBody":
    "Do not mix two different times: pertamina_updated_at is the publisher's effective date and may stay unchanged for weeks. synced_at and generated_at are when our pipeline checked the source and built the snapshot — compare both before calling data stale.",
  "aboutData.ftzTitle": "FTZ Sabang and Batam",
  "aboutData.ftzBody":
    "Free Trade Zone (FTZ) Sabang and FTZ Batam are listed as province-level entries because their prices genuinely are set separately. Neither is a province, and neither is merged into its parent province.",
  "aboutData.coverageTitle": "Pipeline coverage gate",
  "aboutData.coverageBody":
    "A new snapshot is published only if it passes checks: at least 38 provinces, and at least 50% of product entries must carry a price. Products that simply are not sold in a province stay visible as “not sold here” instead of disappearing.",
  "aboutData.noCoordsTitle": "No coordinates, no distances",
  "aboutData.noCoordsBody":
    "The source feeds provide no latitude/longitude. The location directory is therefore text-first: addresses open a Google Maps search, and we compute no distance, route, or nearest station. We never invent a pin.",
  "aboutData.staleTitle": "When is data stale?",
  "aboutData.staleBody":
    "The scheduled sync runs every 6 hours. Price pages show relative times for data under 7 days old and absolute dates after that. The Status page shows each component's snapshot age explicitly.",
  "aboutData.correctionsTitle": "Corrections and reports",
  "aboutData.correctionsBody":
    "Do not hand-edit generated JSON — the next sync overwrites it. Report a wrong price, broken link, or missing data through a GitHub issue with the province, product, observed price, and time of observation.",
  "aboutData.sourcesTitle": "Sources and related documents",
  "aboutData.readmeDataShape": "Data Shape section in the README",
  "aboutData.readmeApi": "Public API section in the README",
  "aboutData.pipelineConfig": "Pipeline configuration code",
  "aboutData.viewStatus": "See the current data status",
  "aboutData.viewPrices": "See current prices",
  "status.title": "Data status",
  "status.lede":
    "Health of the snapshot currently being served, per component. This page reads the same files as the price and location pages.",
  "status.overallOperational": "All components operational",
  "status.overallDegraded": "Some components are degraded",
  "status.overallDown": "A component is unavailable",
  "status.pricesTitle": "Fuel prices",
  "status.historyTitle": "Price history",
  "status.locationsTitle": "Location directory",
  "status.stateOperational": "Operational",
  "status.stateDegraded": "Degraded — fallback snapshot",
  "status.stateDown": "Unavailable",
  "status.lastSync": "Last synced: {time}",
  "status.effectiveSince": "Effective since: {time}",
  "status.sourceStatus": "Source status: {status}",
  "status.provincesProducts": "{provinces} provinces · {products} products",
  "status.historyPoints": "{count} recorded change points",
  "status.historyPoints_one": "{count} recorded change point",
  "status.historyPoints_other": "{count} recorded change points",
  "status.locationsNote":
    "The location catalog carries no timestamp of its own, so the sync time below is the synced_at of the price snapshot in the same summary.",
  "status.familyCounts": "SPBU {spbu} · LPG {lpg} · EV {ev} · Bright {bright}",
  "status.validationOk": "Location cross-check: everything matches",
  "status.validationBad": "Location cross-check: differences found",
  "status.last90Title": "Recorded changes — last 90 days",
  "status.last90Hint":
    "Counted back from the newest event date in the history feed, not from today, so the window always contains data.",
  "status.noHistory90": "No recorded changes in this window.",
  "status.incidentsTitle": "Incident log",
  "status.incidentsEmpty":
    "No incidents in the snapshot currently being served. This log only reflects the deployed snapshot, not a hosting incident archive.",
  "status.incidentFallback":
    "The price snapshot is using the last fallback because fetching the source failed ({time}).",
  "status.incidentValidation":
    "The location cross-check shows differences in this snapshot.",
  "status.incidentFetchFailed":
    "{component} could not be loaded when this page was opened.",
  "status.componentPrices": "Prices",
  "status.componentHistory": "History",
  "status.componentLocations": "Locations",
  "status.rss": "Subscribe to the status RSS feed",
  "status.rssHint":
    "A static feed generated with the site. No email, account, or tracking.",
  "status.viewAboutData": "How this data is produced",
  "apiRef.title": "API documentation",
  "apiRef.lede":
    "The same public JSON endpoints this dashboard uses. Pick an endpoint, try it live, or copy its curl command.",
  "apiRef.endpointsTitle": "Endpoints",
  "apiRef.groupPrices": "Prices",
  "apiRef.groupHistory": "History",
  "apiRef.groupLocations": "Locations",
  "apiRef.tryIt": "Try it",
  "apiRef.tryButton": "Send request",
  "apiRef.copyCurl": "Copy curl command",
  "apiRef.copied": "curl command copied",
  "apiRef.copyFailed": "Could not copy the command",
  "apiRef.paramLabel": "Slug / parameter",
  "apiRef.responseTitle": "Response",
  "apiRef.loading": "Loading…",
  "apiRef.errorHttp": "Request failed (HTTP {status}).",
  "apiRef.openJson": "Open example JSON",
  "apiRef.cacheTitle": "Caching and updates",
  "apiRef.cacheBody":
    "Every response is a static JSON file at a stable URL. The pipeline refreshes the contents every 6 hours; compare generated_at or synced_at for freshness. Cache headers are controlled by the host (GitHub Pages), not the project, so a stable URL never means stable contents.",
  "apiRef.snippetCurl": "curl",
  "apiRef.snippetFetch": "fetch (JS)",
  "apiRef.copySnippet": "Copy example",
  "apiRef.snippetCopied": "Example copied",
  "apiRef.presetTitle": "Quick presets",
  "apiRef.presetProvince": "Province prices",
  "apiRef.presetProduct": "National product ranking",
  "apiRef.presetHistory": "Province history",
  "dataDownloads.presetsTitle": "Download presets",
  "dataDownloads.presetsHint": "Pick a province/product, then download the relevant JSON files.",
  "dataDownloads.presetProvinceLabel": "Province",
  "dataDownloads.presetProductLabel": "Product",
  "dataDownloads.presetDownloadProvince": "Download province JSON",
  "dataDownloads.presetDownloadHistory": "Download province history",
  "dataDownloads.presetDownloadNational": "Download national snapshot",
  "dataDownloads.presetOpenProduct": "Open product page",
  "dataDownloads.presetAllProvinceHistory": "All province history (no ZIP - download per file)",
  "apiRef.contractNote":
    "The endpoint contract is the JSON file itself — examples on this page are real responses from this same deployment.",
  "apiRef.epIndex":
    "Province index with product counts, file sizes, and freshness metadata.",
  "apiRef.epNational":
    "Complete national payload for every province in one file.",
  "apiRef.epProvince": "Fuel prices for one province.",
  "apiRef.epHistoryIndex":
    "Index of provinces that have recorded price history.",
  "apiRef.epHistoryFeed":
    "Aggregate feed of every price change for the /perubahan page.",
  "apiRef.epHistoryProvince":
    "Price-change history for one province, per product.",
  "apiRef.epCatalog": "Location family catalog with totals.",
  "apiRef.epSummary":
    "Location summary and cross-check results against the source.",
  "apiRef.epSpbuIndex": "SPBU index by province and city.",
  "apiRef.epLpgIndex": "LPG agent/outlet index by province.",
  "apiRef.epEvIndex": "EV charging station index by province.",
  "apiRef.epBrightIndex": "Bright Store & Cafe index by city.",
  "apiRef.epSpbuCity": "SPBU list for one city/regency.",
  "apiRef.epLpgProvince": "LPG list for one province.",
  "apiRef.epEvProvince": "EV station list for one province.",
  "apiRef.epBrightCity": "Bright list for one city.",
  "dataDownloads.title": "Download data",
  "dataDownloads.lede":
    "The same JSON files this site serves, with sizes and SHA-256 checksums computed at build time.",
  "dataDownloads.tableFile": "File",
  "dataDownloads.tableSize": "Size",
  "dataDownloads.tableSha": "SHA-256",
  "dataDownloads.tableDownload": "Download",
  "dataDownloads.manifestNote":
    "Checksums are computed from the files served by this build (data-manifest.json), so they match the deployed files.",
  "dataDownloads.manifestUnavailable":
    "The checksum manifest is not available in this environment; sizes still come from the API index when present.",
  "dataDownloads.copySha": "Copy SHA-256",
  "dataDownloads.copied": "Checksum copied",
  "dataDownloads.licenseTitle": "License and attribution",
  "dataDownloads.licenseBody":
    "Project code is MIT licensed. Price and location data come from MyPertamina feeds and are served as-is; Pertamindex is an independent project not affiliated with PT Pertamina. Please credit the source when reusing the data.",
  "dataDownloads.builtWith": "Snapshot built at {time}",
  "dataDownloads.viewApi": "API documentation",
  "accessibility.title": "Accessibility",
  "accessibility.lede":
    "Our target, what is already in place, and the gaps that remain — stated honestly.",
  "accessibility.targetTitle": "Our target",
  "accessibility.targetBody":
    "We target WCAG 2.2 AA on public pages: complete keyboard navigation, visible focus, adequate touch targets, text alternatives for charts, and qualifying contrast.",
  "accessibility.featuresTitle": "Already in place",
  "accessibility.featureKeyboard":
    "Skip-to-content link, a sensible tab order, a visible focus ring, and focus management in the location sheet.",
  "accessibility.featureChart":
    "The price-history chart has a short label and an optional per-series data table.",
  "accessibility.featureMotion":
    "Animation follows prefers-reduced-motion, and loading and error states are announced correctly.",
  "accessibility.knownTitle": "Known gaps",
  "accessibility.gapChart":
    "Every date on the chart is still its own tab stop, and the companion table currently shows only the first selected product series.",
  "accessibility.gapLocale":
    "English is a client-side view via ?lang=en on top of an Indonesian shell, so English screen readers hear the initial shell in Indonesian before the app loads.",
  "accessibility.gapMap":
    "There is no map or distance feature: the source data has no coordinates, so locations are text-only. That is a data decision, not a missing feature.",
  "accessibility.contactTitle": "Contact us",
  "accessibility.contactBody":
    "Found an accessibility barrier on any page? Report it through a GitHub issue — include the page, device/assistive technology, and steps to reproduce.",
  "accessibility.reportIssue": "Report an accessibility issue",
  "accessibility.reviewed": "Last reviewed: December 14, 2026",
  "changelog.title": "Release notes",
  "changelog.lede":
    "The deployed app release and recorded schema/API changes. The newest entry always matches the version being served.",
  "changelog.currentTitle": "Deployed release",
  "changelog.versionLabel": "App version {version}",
  "changelog.apiVersion": "API version {version}",
  "changelog.snapshotAt": "Data snapshot {time}",
  "changelog.sourceHash": "Source hash {hash}",
  "changelog.historyTitle": "Change history",
  "changelog.entryRebrandTitle": "Rebrand to Pertamindex",
  "changelog.entryRebrandBody":
    "The bensin-api repository slug is kept so existing API URLs stay stable; the project's public name changed.",
  "changelog.entryAssuranceTitle": "Effective date vs last checked",
  "changelog.entryAssuranceBody":
    "Freshness metadata (source_status, generated_at, source_hash) is shown as-is and pertamina_updated_at is explained as the effective date.",
  "changelog.entryRelayTitle": "Sync through the Indonesian relay",
  "changelog.entryRelayBody":
    "The scheduled workflow fetches feeds through a relay because the origin rejects requests from outside Indonesia; the last snapshot keeps being served while the relay is down.",
  "changelog.entryInitialTitle": "API v1 published",
  "changelog.entryInitialBody":
    "Static price snapshots for 40 provinces and the text location directory were published from MyPertamina payloads.",
  "changelog.manifestUnavailable":
    "The release manifest is not available in this environment; the snapshot date still comes from the API index.",
  "aboutData.privacyTitle": "Privacy on your device",
  "aboutData.privacyBody":
    "There are no accounts, analytics, or trackers. Theme, language, bookmarks, and saved views are stored only in this device's localStorage (bbm-* keys). Addresses or commands are copied only when you press the button. Maps links open a Google Maps search in a new tab, so address text goes to Google only when you tap it. Prices and locations are fetched from static JSON files on the same origin as this site.",
} as const;
