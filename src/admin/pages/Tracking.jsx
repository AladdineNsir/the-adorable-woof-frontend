import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Check,
  Download,
  RefreshCw,
  Search,
  Save,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

import AdminPageHeader from "../components/AdminPageHeader";
import { API_BASE_URL, authHeaders } from "../../config/api";

const emptyConfig = {
  enabled: false,
  googleAnalyticsId: "",
  metaPixelId: "",
  googleSiteVerification: "",
};

const statusLabel = (value) => (value ? "Configuré" : "Non configuré");
const formatRevenue = (value) => `${Math.floor(Number(value || 0))} DT`;
const formatPercent = (value) => `${Number(value || 0).toFixed(1)}%`;
const changePercent = (current, previous) => {
  if (!previous) return current ? 100 : 0;
  return ((current - previous) / previous) * 100;
};

export default function Tracking() {
  const [config, setConfig] = useState(emptyConfig);
  const [analytics, setAnalytics] = useState(null);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [period, setPeriod] = useState("30");
  const [error, setError] = useState("");
  const [analyticsError, setAnalyticsError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [sourceFilter, setSourceFilter] = useState("all");
  const [campaignFilter, setCampaignFilter] = useState("");
  const [visitorQuery, setVisitorQuery] = useState("");
  const [visitorPage, setVisitorPage] = useState(1);
  const [productQuery, setProductQuery] = useState("");
  const [productSort, setProductSort] = useState("views");
  const [lastUpdated, setLastUpdated] = useState(null);

  useEffect(() => {
    let active = true;
    const loadConfig = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/tracking/admin/config`, {
          ...authHeaders(),
          credentials: "include",
        });
        if (!response.ok) throw new Error("Impossible de charger la configuration.");
        const data = await response.json();
        if (active) setConfig({ ...emptyConfig, ...data });
      } catch (loadError) {
        if (active) setError(loadError.message);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadConfig();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const loadAnalytics = async () => {
      setAnalyticsLoading(true);
      setAnalyticsError("");
      const query = new URLSearchParams();
      if (period !== "all") {
        const end = new Date();
        const start = new Date(end.getTime() - Number(period) * 24 * 60 * 60 * 1000);
        query.set("start", start.toISOString());
        query.set("end", end.toISOString());
      }

      try {
        const queryString = query.toString();
        const response = await fetch(
          `${API_BASE_URL}/tracking/admin/analytics${queryString ? `?${queryString}` : ""}`,
          { ...authHeaders(), credentials: "include" }
        );
        if (!response.ok) throw new Error("Impossible de charger les statistiques marketing.");
        const data = await response.json();
        if (active) {
          setAnalytics(data);
          setLastUpdated(new Date());
        }
      } catch (loadError) {
        if (active) setAnalyticsError(loadError.message);
      } finally {
        if (active) setAnalyticsLoading(false);
      }
    };
    loadAnalytics();
    return () => { active = false; };
  }, [period, refreshKey]);

  useEffect(() => {
    setVisitorPage(1);
  }, [sourceFilter, visitorQuery, period]);

  const update = (name, value) => setConfig((current) => ({ ...current, [name]: value }));

  const save = async (event) => {
    event.preventDefault();
    setError("");
    setSaved(false);
    try {
      const response = await fetch(`${API_BASE_URL}/tracking/admin/config`, {
        method: "PUT",
        ...authHeaders(),
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(config),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Impossible d'enregistrer.");
      setConfig({ ...emptyConfig, ...data });
      setSaved(true);
    } catch (saveError) {
      setError(saveError.message);
    }
  };

  const sourceRows = analytics?.sources || [];
  const visitorRows = analytics?.visitorDetails || [];
  const productRows = analytics?.products || [];
  const pageRows = analytics?.topPages || [];
  const timeseries = analytics?.timeseries || [];
  const previous = analytics?.previous;

  const sourceNames = useMemo(
    () => ["all", ...new Set(sourceRows.map((row) => row.source || "inconnu"))],
    [sourceRows]
  );
  const filteredSources = sourceRows.filter((row) => {
    const sourceMatch = sourceFilter === "all" || (row.source || "inconnu") === sourceFilter;
    const campaign = row.campaign && row.campaign !== "(not set)" ? row.campaign : "";
    return sourceMatch && (!campaignFilter || campaign.toLowerCase().includes(campaignFilter.toLowerCase()));
  });
  const filteredVisitors = visitorRows.filter((row) => {
    const sourceMatch = sourceFilter === "all" || (row.source || "direct") === sourceFilter;
    const label = `V-${String(row.sessionId || "").slice(0, 8)} ${row.visitorName || ""} ${row.source || "direct"} ${row.campaign || ""} ${row.entryPage || ""}`;
    return sourceMatch && label.toLowerCase().includes(visitorQuery.toLowerCase());
  });
  const visitorPageSize = 7;
  const visitorPageCount = Math.max(1, Math.ceil(filteredVisitors.length / visitorPageSize));
  const currentVisitorPage = Math.min(visitorPage, visitorPageCount);
  const paginatedVisitors = filteredVisitors.slice(
    (currentVisitorPage - 1) * visitorPageSize,
    currentVisitorPage * visitorPageSize
  );
  const filteredProducts = productRows
    .filter((product) => (product.name || "Produit").toLowerCase().includes(productQuery.toLowerCase()))
    .sort((a, b) => Number(b[productSort] || 0) - Number(a[productSort] || 0));

  const funnelSteps = [
    ["Pages vues", analytics?.pageViews || 0],
    ["Vues produits", analytics?.productViews || 0],
    ["Ajouts panier", analytics?.addToCart || 0],
    ["Checkouts", analytics?.checkouts || 0],
    ["Commandes", analytics?.orders || 0],
  ];

  const kpis = [
    { key: "visitors", label: "Visiteurs", value: analytics?.visitors || 0, previous: previous?.visitors, format: String },
    { key: "pageViews", label: "Pages vues", value: analytics?.pageViews || 0, previous: previous?.pageViews, format: String },
    { key: "addToCart", label: "Ajouts panier", value: analytics?.addToCart || 0, previous: previous?.addToCart, format: String },
    { key: "checkouts", label: "Checkouts", value: analytics?.checkouts || 0, previous: previous?.checkouts, format: String },
    { key: "orders", label: "Commandes", value: analytics?.orders || 0, previous: previous?.orders, format: String },
    { key: "revenue", label: "Chiffre d'affaires", value: analytics?.revenue || 0, previous: previous?.revenue, format: formatRevenue },
    { key: "productViews", label: "Vues produits", value: analytics?.productViews || 0, previous: previous?.productViews, format: String },
    { key: "conversion", label: "Conversion", value: analytics?.conversionRate || 0, previous: previous?.conversionRate, format: formatPercent },
  ];

  const bestSource = [...sourceRows].sort((a, b) => (b.revenue || 0) - (a.revenue || 0))[0];
  const bestProduct = [...productRows].sort((a, b) => (b.revenue || 0) - (a.revenue || 0))[0];

  const exportCsv = () => {
    const lines = [
      ["Type", "Source", "Campagne", "Contenu", "Visiteurs", "Pages vues", "Paniers", "Commandes", "CA"].join(";"),
      ...filteredSources.map((row) => [
        "Source", row.source || "inconnu", row.campaign || "", row.content || "",
        row.visitors || 0, row.pageViews || 0, row.addToCart || 0, row.purchases || 0, row.revenue || 0,
      ].join(";")),
      ...filteredProducts.map((product) => [
        "Produit", product.name || "Produit", "", "", "", product.views || 0,
        product.addToCart || 0, product.orders || 0, product.revenue || 0,
      ].join(";")),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `velora-tracking-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const chartWidth = 720;
  const chartHeight = 220;
  const chartPadding = 20;
  const maxValue = Math.max(
    1,
    ...timeseries.map((row) => Math.max(row.visitors || 0, row.orders || 0, row.pageViews || 0))
  );
  const pointString = (field) => timeseries.map((row, index) => {
    const x = timeseries.length === 1 ? chartWidth / 2 : chartPadding + (index * (chartWidth - chartPadding * 2)) / (timeseries.length - 1);
    const y = chartHeight - chartPadding - ((row[field] || 0) / maxValue) * (chartHeight - chartPadding * 2);
    return `${x},${y}`;
  }).join(" ");

  if (loading) return <div className="py-12 text-sm text-velora-textGray">Chargement du tracking...</div>;

  return (
    <section className="w-full min-w-0">
      <AdminPageHeader title="Tracking" description="" />

      <form onSubmit={save} className="mt-6 w-full min-w-0 max-w-6xl space-y-5">
        <div className="min-w-0 border border-[#E7DED2] bg-white p-4 shadow-sm sm:p-6">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#FFF4E8] text-velora-gold"><BarChart3 size={19} /></div>
            <div>
              <h2 className="text-base font-semibold text-[#A94F1D]">État du tracking</h2>
              <p className="mt-1 text-sm leading-6 text-velora-textGray">Les scripts sont chargés uniquement lorsque le tracking est activé et que le visiteur consent.</p>
            </div>
          </div>

          <label className="mt-6 flex items-center justify-between gap-4 border border-[#E7DED2] p-4">
            <span>
              <span className="block text-sm font-semibold text-velora-dark">{config.enabled ? "Tracking activé" : "Tracking désactivé"}</span>
              <span className="mt-1 block text-xs text-velora-textGray">{config.enabled ? "Les visiteurs consentants peuvent être mesurés." : "Aucun script analytics n'est chargé."}</span>
            </span>
            <input type="checkbox" checked={config.enabled} onChange={(event) => update("enabled", event.target.checked)} className="h-5 w-5 shrink-0 accent-[#C96A26]" />
          </label>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="block"><span className="mb-2 block text-xs font-semibold text-velora-dark">Google Analytics 4 Measurement ID</span><input value={config.googleAnalyticsId} onChange={(event) => update("googleAnalyticsId", event.target.value.toUpperCase())} placeholder="G-XXXXXXXXXX" className="h-11 w-full rounded-lg border border-[#E7DED2] px-3 text-sm outline-none focus:border-velora-gold" /><span className="mt-1 block text-xs text-velora-textGray">{statusLabel(config.googleAnalyticsId)}</span></label>
            <label className="block"><span className="mb-2 block text-xs font-semibold text-velora-dark">Meta Pixel ID</span><input value={config.metaPixelId} onChange={(event) => update("metaPixelId", event.target.value.replace(/\D/g, ""))} placeholder="123456789012345" className="h-11 w-full rounded-lg border border-[#E7DED2] px-3 text-sm outline-none focus:border-velora-gold" /><span className="mt-1 block text-xs text-velora-textGray">{statusLabel(config.metaPixelId)}</span></label>
          </div>

          <label className="mt-4 block"><span className="mb-2 block text-xs font-semibold text-velora-dark">Google Search Console Verification</span><input value={config.googleSiteVerification} onChange={(event) => update("googleSiteVerification", event.target.value)} placeholder="Code de vérification" className="h-11 w-full rounded-lg border border-[#E7DED2] px-3 text-sm outline-none focus:border-velora-gold" /><span className="mt-1 block text-xs text-velora-textGray">{statusLabel(config.googleSiteVerification)}</span></label>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button type="submit" className="inline-flex h-11 items-center gap-2 rounded-lg bg-velora-gold px-5 text-sm font-semibold text-white transition hover:bg-velora-goldHover">{saved ? <Check size={16} /> : <Save size={16} />}{saved ? "Enregistré" : "Enregistrer"}</button>
      </form>

      <section className="mt-8 w-full min-w-0 max-w-6xl border border-[#E7DED2] bg-white p-3 shadow-sm sm:p-5 lg:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#A94F1D]">Tableau de bord marketing</h2>
            <p className="mt-1 text-sm text-velora-textGray">
              {lastUpdated ? `Dernière mise à jour : ${lastUpdated.toLocaleTimeString("fr-FR")}` : "Chargement des statistiques"}
            </p>
          </div>
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
            <button type="button" onClick={() => setRefreshKey((value) => value + 1)} className="inline-flex h-10 min-w-0 items-center justify-center gap-2 rounded-lg border border-[#E7DED2] px-2 text-xs font-semibold text-velora-dark hover:bg-[#F7F3EC] sm:px-3"><RefreshCw size={14} />Actualiser</button>
            <button type="button" onClick={exportCsv} className="inline-flex h-10 min-w-0 items-center justify-center gap-2 rounded-lg border border-[#E7DED2] px-2 text-xs font-semibold text-velora-dark hover:bg-[#F7F3EC] sm:px-3"><Download size={14} />Exporter CSV</button>
            <select value={period} onChange={(event) => setPeriod(event.target.value)} className="col-span-2 h-10 w-full rounded-lg border border-[#E7DED2] bg-white px-3 text-sm text-velora-dark outline-none focus:border-velora-gold sm:col-span-1 sm:w-auto">
              <option value="7">7 derniers jours</option>
              <option value="30">30 derniers jours</option>
              <option value="all">Depuis le début</option>
            </select>
          </div>
        </div>

        {analyticsError && (
          <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <span>{analyticsError}</span><button type="button" onClick={() => setRefreshKey((value) => value + 1)} className="font-semibold underline">Réessayer</button>
          </div>
        )}

        {analyticsLoading ? (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">{Array.from({ length: 8 }).map((_, index) => <div key={index} className="h-24 animate-pulse rounded-lg bg-[#F7F3EC]" />)}</div>
        ) : (
          <>
            <div className="mt-5 grid grid-cols-2 gap-2 sm:gap-3 sm:grid-cols-4">
              {kpis.map((kpi) => {
                const variation = kpi.previous === undefined || kpi.previous === null ? null : changePercent(kpi.value, kpi.previous);
                const positive = variation === null ? true : variation >= 0;
                return (
                  <button type="button" key={kpi.key} onClick={() => document.getElementById(kpi.key === "revenue" || kpi.key === "orders" ? "sources" : "funnel")?.scrollIntoView({ behavior: "smooth" })} className="min-w-0 border border-[#E7DED2] p-2.5 text-left transition hover:border-[#C96A26] sm:p-3">
                    <span className="block text-[10px] font-semibold uppercase tracking-[0.1em] text-velora-textGray">{kpi.label}</span>
                    <strong className="mt-2 block break-words text-base text-velora-dark sm:text-lg">{kpi.format(kpi.value)}</strong>
                    {variation !== null && (
                      <span className={`mt-2 flex flex-wrap items-center gap-1 text-[10px] font-semibold sm:text-[11px] ${positive ? "text-emerald-700" : "text-red-600"}`}>
                        {positive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                        {variation >= 0 ? "+" : ""}{variation.toFixed(1)}% vs période précédente
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-8 grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">
              <div className="min-w-0 border border-[#E7DED2] p-3 sm:p-4">
                <h3 className="text-sm font-semibold text-[#A94F1D]">Évolution</h3>
                {timeseries.length ? (
                  <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="mt-4 h-[220px] w-full" role="img" aria-label="Graphique des visites, commandes et pages vues">
                    {[0, 1, 2, 3, 4].map((line) => <line key={line} x1="20" x2={chartWidth - 20} y1={20 + line * 45} y2={20 + line * 45} stroke="#EEE7DE" />)}
                    <polyline fill="none" stroke="#C96A26" strokeWidth="3" points={pointString("visitors")} />
                    <polyline fill="none" stroke="#6B8E23" strokeWidth="2" points={pointString("orders")} />
                    <polyline fill="none" stroke="#8A6A4D" strokeWidth="2" strokeDasharray="5 5" points={pointString("pageViews")} />
                  </svg>
                ) : <div className="flex h-[220px] items-center justify-center text-xs text-velora-textGray">Aucune donnée sur cette période</div>}
                <div className="flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-velora-textGray"><span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#C96A26]" />Visiteurs</span><span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#6B8E23]" />Commandes</span><span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#8A6A4D]" />Pages vues</span></div>
              </div>
              <div className="space-y-3">
                <div className="border border-[#E7DED2] p-4"><span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-velora-textGray">Meilleure source</span><strong className="mt-2 block text-sm text-velora-dark">{bestSource?.source || "Aucune donnée"}</strong><span className="mt-1 block text-xs text-velora-textGray">{bestSource ? formatRevenue(bestSource.revenue) : "—"}</span></div>
                <div className="border border-[#E7DED2] p-4"><span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-velora-textGray">Meilleur produit</span><strong className="mt-2 block text-sm text-velora-dark">{bestProduct?.name || "Aucun produit"}</strong><span className="mt-1 block text-xs text-velora-textGray">{bestProduct ? formatRevenue(bestProduct.revenue) : "—"}</span></div>
              </div>
            </div>

            <div id="funnel" className="mt-8 rounded-2xl border border-[#E7DED2] bg-white p-4 shadow-[0_8px_28px_rgba(17,17,17,0.035)] sm:p-5">
              <h3 className="text-sm font-semibold text-[#A94F1D]">Parcours d'achat</h3>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 xl:grid-cols-5">
                {funnelSteps.map(([label, value], index) => {
                  const previousValue = index === 0 ? 0 : funnelSteps[index - 1]?.[1] || 0;
                  const rate = previousValue ? (value / previousValue) * 100 : null;
                  return (
                    <div key={label} className="border border-[#E7DED2] p-3">
                      <span className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-velora-textGray">{label}</span>
                      <strong className="mt-2 block text-lg text-velora-dark">{value}</strong>
                      {rate !== null && <><div className="mt-2 h-1.5 overflow-hidden rounded bg-[#EEE7DE]"><div className="h-full rounded bg-[#C96A26]" style={{ width: `${Math.min(100, rate)}%` }} /></div><span className="mt-1 block text-[10px] text-velora-textGray">{rate.toFixed(1)}% de l'étape précédente</span></>}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-8 rounded-2xl border border-[#E7DED2] bg-white p-4 shadow-[0_8px_28px_rgba(17,17,17,0.035)] sm:p-5">
              <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[#A94F1D]">Visiteurs individuels</h3>
                  <p className="mt-1 text-xs text-velora-textGray">Source de chaque session. Les identifiants sont masqués dans l'interface.</p>
                </div>
                <label className="relative w-full sm:w-56">
                  <Search size={13} className="absolute left-2 top-2.5 text-velora-textGray" />
                  <input
                    value={visitorQuery}
                    onChange={(event) => setVisitorQuery(event.target.value)}
                    placeholder="Rechercher une visite"
                    className="h-9 w-full rounded-lg border border-[#E7DED2] pl-7 pr-2 text-xs"
                  />
                </label>
              </div>
              <div className="mt-3 min-w-0 overflow-x-auto overscroll-x-contain">
                <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E7DED2] text-velora-textGray">
                      <th className="px-3 py-2 font-semibold">Visiteur</th>
                      <th className="px-3 py-2 font-semibold">Source</th>
                      <th className="px-3 py-2 font-semibold">Campagne</th>
                      <th className="px-3 py-2 font-semibold">Page d'entrée</th>
                      <th className="px-3 py-2 font-semibold">Vues</th>
                      <th className="px-3 py-2 font-semibold">Paniers</th>
                      <th className="px-3 py-2 font-semibold">Commande</th>
                      <th className="px-3 py-2 font-semibold">Dernière activité</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedVisitors.map((row, index) => {
                      const source = row.source || "direct";
                      const campaign = row.campaign && row.campaign !== "(not set)" ? row.campaign : "—";
                      const lastSeen = row.lastSeen ? new Date(row.lastSeen).toLocaleString("fr-FR") : "—";
                      return (
                        <tr key={row.sessionId || index} className="border-b border-[#F0E9E0] last:border-0">
                          <td className="px-3 py-3">
                            {row.visitorName ? (
                              <span className="font-semibold text-velora-dark">{row.visitorName}</span>
                            ) : (
                              <span className="font-semibold text-velora-dark">V-{String(row.sessionId || "").slice(0, 8).toUpperCase()}</span>
                            )}
                          </td>
                          <td className="px-3 py-3"><span className="rounded-full bg-[#FFF4E8] px-2 py-1 font-semibold text-[#A94F1D]">{source}</span></td>
                          <td className="max-w-[180px] truncate px-3 py-3" title={campaign}>{campaign}</td>
                          <td className="max-w-[180px] truncate px-3 py-3" title={row.entryPage}>{row.entryPage || "/"}</td>
                          <td className="px-3 py-3">{row.pageViews || 0}</td>
                          <td className="px-3 py-3">{row.addToCart || 0}</td>
                          <td className="px-3 py-3">{row.purchases ? formatRevenue(row.revenue) : "—"}</td>
                          <td className="px-3 py-3 whitespace-nowrap">{lastSeen}</td>
                        </tr>
                      );
                    })}
                    {!filteredVisitors.length && (
                      <tr><td colSpan="8" className="px-3 py-6 text-center text-velora-textGray">Aucune visite trouvée pour ces filtres.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              {filteredVisitors.length > visitorPageSize && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-velora-textGray">
                    {((currentVisitorPage - 1) * visitorPageSize) + 1}-{Math.min(currentVisitorPage * visitorPageSize, filteredVisitors.length)} sur {filteredVisitors.length}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={currentVisitorPage === 1}
                      onClick={() => setVisitorPage((page) => Math.max(1, page - 1))}
                      className="h-9 rounded-lg border border-[#E7DED2] px-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Précédent
                    </button>
                    <button
                      type="button"
                      disabled={currentVisitorPage === visitorPageCount}
                      onClick={() => setVisitorPage((page) => Math.min(visitorPageCount, page + 1))}
                      className="h-9 rounded-lg border border-[#E7DED2] px-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Suivant
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div id="sources" className="mt-8 rounded-2xl border border-[#E7DED2] bg-white p-4 shadow-[0_8px_28px_rgba(17,17,17,0.035)] sm:p-5">
              <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div><h3 className="text-sm font-semibold text-[#A94F1D]">Sources et campagnes</h3><p className="mt-1 text-xs text-velora-textGray">Facebook, Instagram, TikTok et liens UTM.</p></div>
                <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:w-auto"><select value={sourceFilter} onChange={(event) => setSourceFilter(event.target.value)} className="h-9 min-w-0 rounded-lg border border-[#E7DED2] px-2 text-xs sm:w-40"><option value="all">Toutes les sources</option>{sourceNames.filter((name) => name !== "all").map((name) => <option key={name} value={name}>{name}</option>)}</select><input value={campaignFilter} onChange={(event) => setCampaignFilter(event.target.value)} placeholder="Filtrer campagne" className="h-9 w-full min-w-0 rounded-lg border border-[#E7DED2] px-2 text-xs sm:w-36" /></div>
              </div>
              <div className="mt-3 min-w-0 overflow-x-auto overscroll-x-contain">
                <table className="w-full min-w-[800px] border-collapse text-left text-xs">
                  <thead><tr className="border-b border-[#E7DED2] text-velora-textGray"><th className="px-3 py-2 font-semibold">Source / campagne</th><th className="px-3 py-2 font-semibold">Contenu</th><th className="px-3 py-2 font-semibold">Visiteurs</th><th className="px-3 py-2 font-semibold">Pages vues</th><th className="px-3 py-2 font-semibold">Paniers</th><th className="px-3 py-2 font-semibold">Commandes</th><th className="px-3 py-2 font-semibold">Conversion</th><th className="px-3 py-2 font-semibold">CA</th></tr></thead>
                  <tbody>
                    {filteredSources.map((row) => {
                      const conversionRate = row.visitors ? (row.purchases / row.visitors) * 100 : 0;
                      return <tr key={`${row.source}:${row.medium}:${row.campaign}:${row.content}`} className="border-b border-[#F0E9E0]"><td className="px-3 py-3"><span className="block font-semibold text-velora-dark">{row.source || "inconnu"}</span><span className="mt-1 block text-velora-textGray">{row.medium || "(non défini)"} · {row.campaign && row.campaign !== "(not set)" ? row.campaign : "sans campagne"}</span></td><td className="px-3 py-3">{row.content && row.content !== "(not set)" ? row.content : "non identifié"}</td><td className="px-3 py-3">{row.visitors}</td><td className="px-3 py-3">{row.pageViews}</td><td className="px-3 py-3">{row.addToCart}</td><td className="px-3 py-3">{row.purchases}</td><td className="px-3 py-3 font-semibold">{conversionRate.toFixed(1)}%</td><td className="px-3 py-3">{formatRevenue(row.revenue)}</td></tr>;
                    })}
                    {!filteredSources.length && <tr><td colSpan="8" className="px-3 py-6 text-center text-velora-textGray">Aucune donnée pour ces filtres.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-8 grid min-w-0 gap-4 lg:grid-cols-2 lg:gap-5">
              <div className="min-w-0 rounded-2xl border border-[#E7DED2] bg-white p-4 shadow-[0_8px_28px_rgba(17,17,17,0.035)] sm:p-5">
                <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><h3 className="text-sm font-semibold text-[#A94F1D]">Produits</h3><div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-2 sm:w-auto"><label className="relative min-w-0"><Search size={13} className="absolute left-2 top-2.5 text-velora-textGray" /><input value={productQuery} onChange={(event) => setProductQuery(event.target.value)} placeholder="Rechercher" className="h-9 w-full min-w-0 rounded-lg border border-[#E7DED2] pl-7 pr-2 text-xs" /></label><select value={productSort} onChange={(event) => setProductSort(event.target.value)} className="h-9 min-w-0 rounded-lg border border-[#E7DED2] px-2 text-xs"><option value="views">Vues</option><option value="addToCart">Paniers</option><option value="orders">Commandes</option><option value="revenue">CA</option></select></div></div>
                <div className="mt-3 min-w-0 overflow-x-auto overscroll-x-contain"><table className="w-full min-w-[440px] border-collapse text-left text-xs"><thead><tr className="border-b border-[#E7DED2] text-velora-textGray"><th className="px-3 py-2">Produit</th><th className="px-3 py-2">Vues</th><th className="px-3 py-2">Paniers</th><th className="px-3 py-2">Commandes</th><th className="px-3 py-2">Conversion</th><th className="px-3 py-2">CA</th></tr></thead><tbody>{filteredProducts.map((product) => <tr key={product.productId || product.name} className="border-b border-[#F0E9E0]"><td className="px-3 py-3 font-medium">{product.name || "Produit"}</td><td className="px-3 py-3">{product.views}</td><td className="px-3 py-3">{product.addToCart}</td><td className="px-3 py-3">{product.orders}</td><td className="px-3 py-3">{product.views ? ((product.orders / product.views) * 100).toFixed(1) : "0.0"}%</td><td className="px-3 py-3">{formatRevenue(product.revenue)}</td></tr>)}</tbody></table></div>
              </div>
              <div className="min-w-0 rounded-2xl border border-[#E7DED2] bg-white p-4 shadow-[0_8px_28px_rgba(17,17,17,0.035)] sm:p-5">
                <h3 className="text-sm font-semibold text-[#A94F1D]">Pages d'entrée les plus fréquentes</h3>
                <div className="mt-3 min-w-0 overflow-x-auto overscroll-x-contain"><table className="w-full border-collapse text-left text-xs"><thead><tr className="border-b border-[#E7DED2] text-velora-textGray"><th className="px-3 py-2">Page</th><th className="px-3 py-2">Sessions arrivées</th></tr></thead><tbody>{pageRows.map((page) => <tr key={page.path} className="border-b border-[#F0E9E0]"><td className="max-w-[200px] truncate px-3 py-3 font-medium" title={page.path}>{page.path || "/"}</td><td className="px-3 py-3">{page.visits}</td></tr>)}</tbody></table></div>
              </div>
            </div>
          </>
        )}
      </section>
    </section>
  );
}
