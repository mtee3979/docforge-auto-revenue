import crypto from "crypto";
import fs from "fs";
import path from "path";
import { appConfig } from "./config";
import type { QualifiedOpportunity, SixSigmaSpcRecord, OpportunityStatus } from "./sixsigma-hunter";

export interface OrderRecord {
  order_code: string;
  product_id: string;
  product_name: string;
  market: "VN" | "GLOBAL" | "SOLANA_DEVNET";
  currency: "VND" | "USD" | "USDC";
  amount: number;
  customer_email?: string;
  customer_name?: string;
  payment_method: "VIETQR_CASSO" | "GUMROAD" | "PAYPAL" | "SOLANA_DEVNET_USDC" | "SANDBOX";
  status: "PENDING" | "PAID" | "FAILED";
  license_key?: string;
  provider_tx_id?: string;
  utm_source?: string;
  created_at: string;
  paid_at?: string;
}

export interface LicenseRecord {
  license_key: string;
  product_id: string;
  order_code: string;
  customer_email?: string;
  active: boolean;
  created_at: string;
}

export interface AnalyticsEvent {
  event_type: "pageview" | "tool_run" | "ai_chat" | "checkout_open" | "purchase";
  tool_name?: string;
  locale?: string;
  utm_source?: string;
  path?: string;
  created_at: string;
}

export interface LeadRecord {
  id: string;
  source: string;
  title: string;
  url: string;
  snippet?: string;
  matched_tool: string;
  draft_reply: string;
  status: "NEW" | "APPROVED" | "DISMISSED";
  discovered_at: string;
}

export interface AutomationRun {
  runId: string;
  timestamp: string;
  mode: string;
  topicsDiscovered: number;
  seoPostsCreated: number;
  socialPostsPublished: number;
  leadsFound: number;
  status: string;
  notes?: string;
}

export interface FeedbackRecord {
  id: string;
  tool_name: string;
  category: "BUG" | "FEATURE" | "UX" | "AUTO_ERROR";
  rating?: number;
  message: string;
  locale?: string;
  status: "OPEN" | "RESOLVED";
  created_at: string;
}

export interface EvolutionRecord {
  cycleId: string;
  timestamp: string;
  trigger: string;
  mode: string;
  openFeedbackCount: number;
  auditStatus: string;
  proSourcesStudied: string[];
  issuesDetected: string[];
  improvementShipped: {
    targetModule: string;
    summary: string;
    userImpact: string;
    verification: string;
  };
  nextCycleHypothesis: string;
}

export interface SubscriberRecord {
  email: string;
  locale: string;
  utm_source: string;
  created_at: string;
}

export interface SeedingPack {
  packId: string;
  createdAt: string;
  toolFocus: string;
  theme: string;
  engine: string;
  fbGroupVi: string;
  linkedinThreadsEn: string;
  tiktok30sScriptVi: string;
  ctaUrl: string;
}

interface LocalDbShape {
  orders: OrderRecord[];
  licenses: LicenseRecord[];
  events: AnalyticsEvent[];
  leadStatuses: Record<string, "NEW" | "APPROVED" | "DISMISSED">;
  feedback: FeedbackRecord[];
  subscribers: SubscriberRecord[];
  opportunityStatuses: Record<string, OpportunityStatus>;
}

function hasSupabase(): boolean {
  return Boolean(appConfig.supabase.url && appConfig.supabase.serviceRoleKey);
}

export function isCloudStorageEnabled(): boolean {
  return hasSupabase();
}

async function supabaseFetch(
  table: string,
  options: { method?: string; query?: string; body?: unknown; prefer?: string } = {}
) {
  const url = `${appConfig.supabase.url}/rest/v1/${table}${options.query ? `?${options.query}` : ""}`;
  const res = await fetch(url, {
    method: options.method || "GET",
    headers: {
      apikey: appConfig.supabase.serviceRoleKey,
      Authorization: `Bearer ${appConfig.supabase.serviceRoleKey}`,
      "Content-Type": "application/json",
      ...(options.prefer ? { Prefer: options.prefer } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Supabase error (${res.status}): ${text}`);
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

function resolveLocalDbPath(): string {
  const localPath = path.join(process.cwd(), "data", "runtime-db.json");
  try {
    fs.mkdirSync(path.dirname(localPath), { recursive: true });
    fs.accessSync(path.dirname(localPath), fs.constants.W_OK);
    return localPath;
  } catch {
    return path.join("/tmp", "docforge-runtime-db.json");
  }
}

function readLocalDb(): LocalDbShape {
  const dbPath = resolveLocalDbPath();
  if (!fs.existsSync(dbPath)) {
    return { orders: [], licenses: [], events: [], leadStatuses: {}, feedback: [], subscribers: [], opportunityStatuses: {} };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(dbPath, "utf8"));
    return {
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      licenses: Array.isArray(parsed.licenses) ? parsed.licenses : [],
      events: Array.isArray(parsed.events) ? parsed.events : [],
      leadStatuses: parsed.leadStatuses && typeof parsed.leadStatuses === "object" ? parsed.leadStatuses : {},
      feedback: Array.isArray(parsed.feedback) ? parsed.feedback : [],
      subscribers: Array.isArray(parsed.subscribers) ? parsed.subscribers : [],
      opportunityStatuses:
        parsed.opportunityStatuses && typeof parsed.opportunityStatuses === "object"
          ? parsed.opportunityStatuses
          : {},
    };
  } catch {
    return { orders: [], licenses: [], events: [], leadStatuses: {}, feedback: [], subscribers: [], opportunityStatuses: {} };
  }
}

function writeLocalDb(data: LocalDbShape): void {
  const dbPath = resolveLocalDbPath();
  const payload = JSON.stringify(data, null, 2);
  const tmpPath = `${dbPath}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  try {
    // Atomic write-then-rename prevents truncated/corrupted JSON under concurrent requests
    fs.writeFileSync(tmpPath, payload, "utf8");
    try {
      fs.renameSync(tmpPath, dbPath);
    } catch {
      // Fallback for Windows antivirus/file-handle lock on rename target
      fs.writeFileSync(dbPath, payload, "utf8");
      try {
        fs.unlinkSync(tmpPath);
      } catch {}
    }
  } catch {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {}
    // Ignore write failure on strictly read-only environments
  }
}

function pruneLocalOrders(orders: OrderRecord[], maxPending = 500): OrderRecord[] {
  // Always keep every PAID order intact so anti-replay provider_tx_id history is never lost
  let pendingKept = 0;
  return orders.filter((o) => {
    if (o.status === "PAID") return true;
    pendingKept++;
    return pendingKept <= maxPending;
  });
}

export async function createOrder(order: OrderRecord): Promise<OrderRecord> {
  if (hasSupabase()) {
    await supabaseFetch("orders", {
      method: "POST",
      body: order,
      prefer: "return=representation",
    });
    return order;
  }
  const db = readLocalDb();
  const code = order.order_code.trim().toUpperCase();
  if (!db.orders.some((o) => o.order_code.toUpperCase() === code)) {
    db.orders.unshift(order);
    db.orders = pruneLocalOrders(db.orders);
    writeLocalDb(db);
  }
  return order;
}

/**
 * Inserts an order only if no record exists for `order_code` yet (conflict-safe in both
 * Supabase and LOCAL_JSON). Never overwrites an existing order (preserving PAID status & replay history).
 */
export async function ensureOrderIfMissing(order: OrderRecord): Promise<OrderRecord> {
  const code = order.order_code.trim().toUpperCase();
  const existing = await getOrderByCode(code);
  if (existing) return existing;

  if (hasSupabase()) {
    try {
      await supabaseFetch("orders", {
        method: "POST",
        body: { ...order, order_code: code },
        prefer: "resolution=ignore-duplicates,return=representation",
      });
    } catch {
      // Fall through to authoritative read-back on concurrent insert race
    }
    return (await getOrderByCode(code)) || { ...order, order_code: code };
  }

  const db = readLocalDb();
  const found = db.orders.find((o) => o.order_code.toUpperCase() === code);
  if (found) return found;
  const normalized = { ...order, order_code: code };
  db.orders.unshift(normalized);
  db.orders = pruneLocalOrders(db.orders);
  writeLocalDb(db);
  return normalized;
}

/**
 * In LOCAL_JSON mode only (never when Supabase cloud DB is configured), rehydrates a
 * cryptographically verified order into the current serverless container's /tmp store
 * without overwriting an existing record (preserving PAID status & replay history).
 */
export async function ensureLocalOrderIfMissing(order: OrderRecord): Promise<OrderRecord | null> {
  if (hasSupabase()) return null;
  const code = order.order_code.trim().toUpperCase();
  const db = readLocalDb();
  const existing = db.orders.find((o) => o.order_code.toUpperCase() === code);
  if (existing) return existing;
  db.orders.unshift(order);
  db.orders = pruneLocalOrders(db.orders);
  writeLocalDb(db);
  return order;
}

export async function getOrderByCode(orderCode: string): Promise<OrderRecord | null> {
  const code = orderCode.trim().toUpperCase();
  if (hasSupabase()) {
    const rows = await supabaseFetch("orders", {
      query: `order_code=eq.${encodeURIComponent(code)}&limit=1`,
    });
    return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
  }
  const db = readLocalDb();
  return db.orders.find((o) => o.order_code.toUpperCase() === code) || null;
}

export async function getOrderByProviderTxId(providerTxId: string): Promise<OrderRecord | null> {
  const txId = providerTxId.trim();
  if (!txId) return null;
  if (hasSupabase()) {
    const rows = await supabaseFetch("orders", {
      query: `provider_tx_id=eq.${encodeURIComponent(txId)}&limit=1`,
    });
    return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
  }
  const db = readLocalDb();
  return db.orders.find((o) => o.provider_tx_id === txId) || null;
}

export async function markOrderPaid(
  orderCode: string,
  details: {
    licenseKey: string;
    providerTxId?: string;
    paymentMethod?: OrderRecord["payment_method"];
  }
): Promise<OrderRecord | null> {
  const code = orderCode.trim().toUpperCase();
  const paidAt = new Date().toISOString();

  if (hasSupabase()) {
    // Atomic compare-and-set: only transition PENDING -> PAID (never overwrite an already-settled order)
    let updated: unknown;
    try {
      updated = await supabaseFetch("orders", {
        method: "PATCH",
        query: `order_code=eq.${encodeURIComponent(code)}&status=eq.PENDING`,
        body: {
          status: "PAID",
          license_key: details.licenseKey,
          provider_tx_id: details.providerTxId || null,
          ...(details.paymentMethod ? { payment_method: details.paymentMethod } : {}),
          paid_at: paidAt,
        },
        prefer: "return=representation",
      });
    } catch (err) {
      // Unique index violation (409 / PG 23505 on provider_tx_id) means concurrent tx replay -> return null for clean 409 TX_REPLAY handling
      if (err instanceof Error && /Supabase error \(409\)|23505|duplicate key/i.test(err.message)) {
        return null;
      }
      throw err;
    }
    const order = Array.isArray(updated) && updated.length > 0 ? updated[0] : null;
    if (order) {
      try {
        await saveLicense({
          license_key: details.licenseKey,
          product_id: order.product_id,
          order_code: order.order_code,
          customer_email: order.customer_email,
          active: true,
          created_at: paidAt,
        });
      } catch {
        // Order is already atomically marked PAID with license_key; retry once then never block delivery
        await saveLicense({
          license_key: details.licenseKey,
          product_id: order.product_id,
          order_code: order.order_code,
          customer_email: order.customer_email,
          active: true,
          created_at: paidAt,
        }).catch(() => {});
      }
    }
    return order;
  }

  const db = readLocalDb();
  const target = db.orders.find((o) => o.order_code.toUpperCase() === code);
  // Atomic CAS + anti-replay uniqueness guard in LOCAL_JSON mode
  if (!target || target.status === "PAID") return null;
  if (
    details.providerTxId &&
    db.orders.some(
      (o) =>
        o.order_code.toUpperCase() !== code &&
        o.provider_tx_id === details.providerTxId
    )
  ) {
    return null;
  }
  target.status = "PAID";
  target.license_key = details.licenseKey;
  target.provider_tx_id = details.providerTxId || target.provider_tx_id;
  if (details.paymentMethod) target.payment_method = details.paymentMethod;
  target.paid_at = paidAt;

  if (!db.licenses.some((l) => l.license_key === details.licenseKey)) {
    db.licenses.unshift({
      license_key: details.licenseKey,
      product_id: target.product_id,
      order_code: target.order_code,
      customer_email: target.customer_email,
      active: true,
      created_at: paidAt,
    });
  }
  writeLocalDb(db);
  return target;
}

export async function listOrders(limit = 50): Promise<OrderRecord[]> {
  if (hasSupabase()) {
    const rows = await supabaseFetch("orders", {
      query: `order=created_at.desc&limit=${limit}`,
    });
    return Array.isArray(rows) ? rows : [];
  }
  const db = readLocalDb();
  return db.orders.slice(0, limit);
}

export async function saveLicense(license: LicenseRecord): Promise<void> {
  if (hasSupabase()) {
    await supabaseFetch("licenses", {
      method: "POST",
      body: license,
      prefer: "resolution=merge-duplicates",
    });
    return;
  }
  const db = readLocalDb();
  if (!db.licenses.some((l) => l.license_key === license.license_key)) {
    db.licenses.unshift(license);
    writeLocalDb(db);
  }
}

export async function getLicense(licenseKey: string): Promise<LicenseRecord | null> {
  const key = licenseKey.trim().toUpperCase();
  if (hasSupabase()) {
    const rows = await supabaseFetch("licenses", {
      query: `license_key=eq.${encodeURIComponent(key)}&limit=1`,
    });
    return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
  }
  const db = readLocalDb();
  return db.licenses.find((l) => l.license_key.toUpperCase() === key) || null;
}

export async function trackEvent(event: Omit<AnalyticsEvent, "created_at">): Promise<void> {
  const fullEvent: AnalyticsEvent = {
    ...event,
    created_at: new Date().toISOString(),
  };
  if (hasSupabase()) {
    await supabaseFetch("analytics_events", {
      method: "POST",
      body: fullEvent,
    });
    return;
  }
  const db = readLocalDb();
  db.events.unshift(fullEvent);
  if (db.events.length > 2000) db.events = db.events.slice(0, 2000);
  writeLocalDb(db);
}

export async function listEvents(limit = 500): Promise<AnalyticsEvent[]> {
  if (hasSupabase()) {
    const rows = await supabaseFetch("analytics_events", {
      query: `order=created_at.desc&limit=${limit}`,
    });
    return Array.isArray(rows) ? rows : [];
  }
  const db = readLocalDb();
  return db.events.slice(0, limit);
}

export function listAutomationRuns(): AutomationRun[] {
  const filePath = path.join(process.cwd(), "data", "automation-runs.json");
  if (!fs.existsSync(filePath)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function listLeads(): Promise<LeadRecord[]> {
  const filePath = path.join(process.cwd(), "data", "leads.json");
  let fileLeads: LeadRecord[] = [];
  if (fs.existsSync(filePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
      if (Array.isArray(parsed)) fileLeads = parsed;
    } catch {
      fileLeads = [];
    }
  }

  if (hasSupabase()) {
    try {
      const remoteLeads: LeadRecord[] = await supabaseFetch("leads", {
        query: "order=discovered_at.desc&limit=50",
      });
      const map = new Map<string, LeadRecord>();
      for (const l of fileLeads) map.set(l.id, l);
      for (const l of remoteLeads || []) map.set(l.id, l);
      return Array.from(map.values()).sort((a, b) =>
        b.discovered_at.localeCompare(a.discovered_at)
      );
    } catch {
      return fileLeads;
    }
  }

  const db = readLocalDb();
  return fileLeads.map((l) => ({
    ...l,
    status: db.leadStatuses[l.id] || l.status,
  }));
}

export async function updateLeadStatus(
  id: string,
  status: "NEW" | "APPROVED" | "DISMISSED"
): Promise<boolean> {
  if (hasSupabase()) {
    await supabaseFetch("leads", {
      method: "PATCH",
      query: `id=eq.${encodeURIComponent(id)}`,
      body: { status },
    });
    return true;
  }
  const db = readLocalDb();
  db.leadStatuses[id] = status;
  writeLocalDb(db);
  return true;
}

export function listEvolutionLogs(): EvolutionRecord[] {
  const filePath = path.join(process.cwd(), "data", "evolution-log.json");
  if (!fs.existsSync(filePath)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveFeedback(record: FeedbackRecord): Promise<FeedbackRecord> {
  if (hasSupabase()) {
    await supabaseFetch("feedback", {
      method: "POST",
      body: record,
      prefer: "return=representation",
    });
    return record;
  }
  const db = readLocalDb();
  db.feedback.unshift(record);
  if (db.feedback.length > 300) db.feedback = db.feedback.slice(0, 300);
  writeLocalDb(db);

  // Also mirror into data/feedback.json when writable locally so CLI evolver sees it immediately
  const mirrorPath = path.join(process.cwd(), "data", "feedback.json");
  try {
    const existing: FeedbackRecord[] = fs.existsSync(mirrorPath)
      ? JSON.parse(fs.readFileSync(mirrorPath, "utf8"))
      : [];
    existing.unshift(record);
    fs.writeFileSync(mirrorPath, JSON.stringify(existing.slice(0, 300), null, 2), "utf8");
  } catch {}
  return record;
}

export async function listFeedback(limit = 40): Promise<FeedbackRecord[]> {
  if (hasSupabase()) {
    try {
      const rows = await supabaseFetch("feedback", {
        query: `order=created_at.desc&limit=${limit}`,
      });
      return Array.isArray(rows) ? rows : [];
    } catch {
      return [];
    }
  }
  const db = readLocalDb();
  const mirrorPath = path.join(process.cwd(), "data", "feedback.json");
  let fileItems: FeedbackRecord[] = [];
  if (fs.existsSync(mirrorPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(mirrorPath, "utf8"));
      if (Array.isArray(parsed)) fileItems = parsed;
    } catch {}
  }
  const byId = new Map<string, FeedbackRecord>();
  for (const item of fileItems) byId.set(item.id, item);
  for (const item of db.feedback) byId.set(item.id, item);
  return Array.from(byId.values())
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, limit);
}

export async function resolveFeedback(id: string): Promise<boolean> {
  if (hasSupabase()) {
    await supabaseFetch("feedback", {
      method: "PATCH",
      query: `id=eq.${encodeURIComponent(id)}`,
      body: { status: "RESOLVED" },
    });
    return true;
  }
  const db = readLocalDb();
  const target = db.feedback.find((f) => f.id === id);
  if (target) {
    target.status = "RESOLVED";
    writeLocalDb(db);
  }
  const mirrorPath = path.join(process.cwd(), "data", "feedback.json");
  try {
    if (fs.existsSync(mirrorPath)) {
      const list = JSON.parse(fs.readFileSync(mirrorPath, "utf8")) as FeedbackRecord[];
      const item = list.find((f) => f.id === id);
      if (item) {
        item.status = "RESOLVED";
        fs.writeFileSync(mirrorPath, JSON.stringify(list, null, 2), "utf8");
      }
    }
  } catch {}
  return true;
}

export function listSeedingPacks(): SeedingPack[] {
  const filePath = path.join(process.cwd(), "data", "seeding-packs.json");
  if (!fs.existsSync(filePath)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveSubscriber(sub: SubscriberRecord): Promise<void> {
  if (hasSupabase()) {
    await supabaseFetch("subscribers", {
      method: "POST",
      body: sub,
      prefer: "resolution=merge-duplicates",
    });
    return;
  }
  const db = readLocalDb();
  if (!db.subscribers.some((s) => s.email === sub.email)) {
    db.subscribers.unshift(sub);
    writeLocalDb(db);
  }
}

export async function listSubscribers(limit = 100): Promise<SubscriberRecord[]> {
  if (hasSupabase()) {
    try {
      const rows = await supabaseFetch("subscribers", {
        query: `order=created_at.desc&limit=${limit}`,
      });
      return Array.isArray(rows) ? rows : [];
    } catch {
      return [];
    }
  }
  return readLocalDb().subscribers.slice(0, limit);
}

export function listMachine4Spc(): SixSigmaSpcRecord[] {
  const filePath = path.join(process.cwd(), "data", "machine4-spc.json");
  if (!fs.existsSync(filePath)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function listOpportunities(): QualifiedOpportunity[] {
  const filePath = path.join(process.cwd(), "data", "opportunities.json");
  if (!fs.existsSync(filePath)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as QualifiedOpportunity[];
    if (!Array.isArray(parsed)) return [];
    const overrides = readLocalDb().opportunityStatuses;
    return parsed.map((opp) => ({
      ...opp,
      status: overrides[opp.id] || opp.status,
    }));
  } catch {
    return [];
  }
}

export async function updateOpportunityStatus(
  id: string,
  status: OpportunityStatus
): Promise<boolean> {
  const db = readLocalDb();
  db.opportunityStatuses[id] = status;
  writeLocalDb(db);
  return true;
}

export async function getDashboardSummary() {
  const [orders, events, leads, feedback, subscribers] = await Promise.all([
    listOrders(200),
    listEvents(1000),
    listLeads(),
    listFeedback(40),
    listSubscribers(100),
  ]);
  const runs = listAutomationRuns();
  const evolutionLogs = listEvolutionLogs();
  const seedingPacks = listSeedingPacks();
  const opportunities = listOpportunities();
  const machine4Spc = listMachine4Spc();

  const paidOrders = orders.filter((o) => o.status === "PAID");
  const pendingOrders = orders.filter((o) => o.status === "PENDING");
  const solanaDevnetPaid = paidOrders.filter(
    (o) => o.market === "SOLANA_DEVNET" || o.currency === "USDC" || o.payment_method === "SOLANA_DEVNET_USDC"
  );
  const fiatPaidOrders = paidOrders.filter(
    (o) => o.market !== "SOLANA_DEVNET" && o.currency !== "USDC" && o.payment_method !== "SOLANA_DEVNET_USDC"
  );

  const revenueVndDirect = fiatPaidOrders
    .filter((o) => o.currency === "VND")
    .reduce((sum, o) => sum + Number(o.amount || 0), 0);

  const revenueUsdDirect = fiatPaidOrders
    .filter((o) => o.currency === "USD")
    .reduce((sum, o) => sum + Number(o.amount || 0), 0);

  const solanaDevnetUsdcVolume = solanaDevnetPaid.reduce(
    (sum, o) => sum + Number(o.amount || 0),
    0
  );

  const totalRevenueVnd =
    revenueVndDirect + Math.round(revenueUsdDirect * appConfig.finance.usdToVndRate);

  const totalCostVnd =
    appConfig.finance.monthlyInfraCostVnd + appConfig.finance.monthlyApiCostVnd;

  const netProfitVnd = totalRevenueVnd - totalCostVnd;

  const pageviews = events.filter((e) => e.event_type === "pageview").length;
  const toolRuns = events.filter((e) => e.event_type === "tool_run").length;
  const aiChats = events.filter((e) => e.event_type === "ai_chat").length;
  const checkoutOpens = events.filter((e) => e.event_type === "checkout_open").length;

  const utmCounts: Record<string, number> = {};
  for (const e of events) {
    const src = e.utm_source || "direct";
    utmCounts[src] = (utmCounts[src] || 0) + 1;
  }

  return {
    storageMode: hasSupabase() ? "SUPABASE_CLOUD" : "LOCAL_JSON",
    metrics: {
      pageviews,
      toolRuns,
      aiChats,
      checkoutOpens,
      pendingOrders: pendingOrders.length,
      paidOrders: fiatPaidOrders.length,
      solanaDevnetPaidOrders: solanaDevnetPaid.length,
      solanaDevnetUsdcVolume: Number(solanaDevnetUsdcVolume.toFixed(2)),
      conversionRatePct:
        checkoutOpens > 0 ? Number(((fiatPaidOrders.length / checkoutOpens) * 100).toFixed(1)) : 0,
      revenueVndDirect,
      revenueUsdDirect: Number(revenueUsdDirect.toFixed(2)),
      totalRevenueVnd,
      totalCostVnd,
      netProfitVnd,
      usdToVndRate: appConfig.finance.usdToVndRate,
      subscribersCount: subscribers.length,
    },
    utmBreakdown: utmCounts,
    recentOrders: orders.slice(0, 30),
    automationRuns: runs.slice(0, 20),
    leads: leads.slice(0, 30),
    feedback: feedback.slice(0, 30),
    evolutionLogs: evolutionLogs.slice(0, 20),
    seedingPacks: seedingPacks.slice(0, 12),
    opportunities: opportunities.slice(0, 40),
    machine4Spc: machine4Spc.slice(0, 15),
  };
}
