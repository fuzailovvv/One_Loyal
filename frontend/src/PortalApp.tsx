import {
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronRight,
  Gift,
  History,
  Loader2,
  LogOut,
  Menu,
  RefreshCw,
  TicketCheck,
  Trophy,
  WalletCards,
  X,
} from "lucide-react";
import type { FormEvent, ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";

import {
  clearPortalToken,
  createPortalSession,
  getStoredPortalToken,
  portalApiRequest,
} from "./api";
import type {
  ID,
  PortalCampaign,
  PortalMeResponse,
  PortalProgressResponse,
  PortalPurchaseHistoryItem,
  RewardClaim,
} from "./types";
import { money, shortDate, shortDateTime, titleCase } from "./utils";

type PortalRoute =
  | { name: "access" }
  | { name: "home" }
  | { name: "campaign"; campaignId: ID }
  | { name: "rewards" }
  | { name: "claims" };

type PortalBundle = {
  me: PortalMeResponse | null;
  campaigns: PortalCampaign[];
  claims: RewardClaim[];
};

function getPortalBasePath(): string {
  const path = window.location.pathname;
  const companyMatch = path.match(/^\/([^/]+)\/portal(?:\/.*)?$/);
  if (companyMatch?.[1]) {
    return `/${companyMatch[1]}/portal`;
  }
  return "/portal";
}

function portalPath(path = ""): string {
  return `${getPortalBasePath()}${path}`;
}

function parsePortalRoute(): PortalRoute {
  const path = window.location.pathname;
  const basePath = getPortalBasePath();
  const relativePath = path.startsWith(basePath) ? path.slice(basePath.length) : path;
  if (relativePath === "/access") {
    return { name: "access" };
  }
  if (relativePath === "/rewards") {
    return { name: "rewards" };
  }
  if (relativePath === "/claims") {
    return { name: "claims" };
  }
  const campaignMatch = relativePath.match(/^\/campaigns\/([^/]+)$/);
  if (campaignMatch?.[1]) {
    return { name: "campaign", campaignId: campaignMatch[1] };
  }
  return { name: "home" };
}

function portalNavigate(path: string, replace = false): void {
  if (replace) {
    window.history.replaceState(null, "", path);
  } else {
    window.history.pushState(null, "", path);
  }
  window.dispatchEvent(new PopStateEvent("popstate"));
}

function portalErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return "Something went wrong.";
}

function PortalStatus({ value }: { value: string }) {
  return <span className={`pill ${value}`}>{titleCase(value)}</span>;
}

function PortalButton({
  children,
  variant = "primary",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger" | "ghost";
}) {
  return (
    <button className={`button ${variant}`} {...props}>
      {children}
    </button>
  );
}

function PortalNotice({
  kind,
  children,
}: {
  kind: "error" | "success" | "info";
  children: ReactNode;
}) {
  const className = kind === "info" ? "notice" : `notice ${kind}`;
  return <div className={className}>{children}</div>;
}

function PortalLoading({ label = "Loading" }: { label?: string }) {
  return (
    <div className="portal-centered">
      <Loader2 size={22} />
      <span>{label}</span>
    </div>
  );
}

function PortalEmpty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

function PortalShell({
  bundle,
  children,
  onLogout,
  activeTab = "home",
}: {
  bundle: PortalBundle;
  children: ReactNode;
  onLogout: () => void;
  activeTab?: "home" | "rewards" | "claims";
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  function navTo(path: string) {
    setMenuOpen(false);
    portalNavigate(path);
  }

  return (
    <main className="portal-shell" style={{ paddingBottom: 72 }}>
      <header className="portal-topbar">
        <button
          className="portal-brand"
          onClick={() => navTo(portalPath())}
          aria-label="Portal home"
        >
          OneLoyal
        </button>
        {/* Desktop nav */}
        <nav className={`portal-nav${menuOpen ? " open" : ""}`}>
          {menuOpen ? (
            <button
              className="portal-nav-close"
              onClick={() => setMenuOpen(false)}
              aria-label="Close menu"
            >
              <X size={20} />
            </button>
          ) : null}
          <button onClick={() => navTo(portalPath())}>
            <WalletCards size={16} />
            Campaigns
          </button>
          <button onClick={() => navTo(portalPath("/rewards"))}>
            <Gift size={16} />
            My Rewards
          </button>
          <button onClick={() => navTo(portalPath("/claims"))}>
            <TicketCheck size={16} />
            Claims
          </button>
          <button className="portal-nav-logout" onClick={onLogout}>
            <LogOut size={16} />
            Logout
          </button>
        </nav>
        <button
          className="portal-hamburger"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="Toggle navigation"
        >
          <Menu size={22} />
        </button>
      </header>
      {menuOpen ? (
        <div className="portal-nav-overlay" onClick={() => setMenuOpen(false)} />
      ) : null}
      <section className="portal-hero">
        <div>
          <p>{bundle.me?.company.name ?? "Customer portal"}</p>
          <h1>{bundle.me?.customer.name ?? "Your rewards"}</h1>
        </div>
        <div className="portal-hero-stat">
          <span>Active campaigns</span>
          <strong>{bundle.campaigns.length}</strong>
        </div>
      </section>
      {children}
      {/* Mobile bottom nav */}
      <nav className="portal-bottom-nav">
        <button
          className={`portal-bottom-nav-item${activeTab === "home" ? " active" : ""}`}
          onClick={() => navTo(portalPath())}
        >
          <span className="portal-nav-pill">
            <WalletCards size={22} />
          </span>
          Home
        </button>
        <button
          className={`portal-bottom-nav-item${activeTab === "rewards" ? " active" : ""}`}
          onClick={() => navTo(portalPath("/rewards"))}
        >
          <span className="portal-nav-pill">
            <Gift size={22} />
          </span>
          Rewards
        </button>
        <button
          className={`portal-bottom-nav-item${activeTab === "claims" ? " active" : ""}`}
          onClick={() => navTo(portalPath("/claims"))}
        >
          <span className="portal-nav-pill">
            <TicketCheck size={22} />
          </span>
          Claims
        </button>
      </nav>
    </main>
  );
}

function PortalRewardsPage() {
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const base = getPortalBasePath();
      const match = base.match(/^\/([^/]+)\/portal/);
      const company_slug = match?.[1] ?? null;
      const payload = { phone, company_slug };
      const resp = await portalApiRequest<{ raw_token: string }>(
        `/portal/request-by-phone`,
        {
          method: "POST",
          body: JSON.stringify(payload),
          skipAuth: true,
        },
      );
      await createPortalSession(resp.raw_token);
      portalNavigate(portalPath());
    } catch (err) {
      setError(portalErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="portal-content">
      <div className="portal-section-heading">
        <div>
          <h2>Open your rewards</h2>
          <p>Enter your phone number to view your earned gifts.</p>
        </div>
      </div>
      {error ? <PortalNotice kind="error">{error}</PortalNotice> : null}
      <form onSubmit={submit} className="field">
        <label>Phone</label>
        <input
          className="input"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="+998901234567"
        />
        <div style={{ marginTop: 12 }}>
          <PortalButton type="submit" disabled={loading || !phone}>
            {loading ? "Opening..." : "Open rewards"}
          </PortalButton>
        </div>
      </form>
    </section>
  );
}

function PortalAccessScreen() {
  const [state, setState] = useState<"loading" | "idle" | "error" | "success">(
    "loading",
  );
  const [message, setMessage] = useState<string>("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");

    if (!token) {
      setState("idle");
      setMessage(
        getStoredPortalToken()
          ? "You already have an active portal session."
          : "Open your secure magic link to access your rewards.",
      );
      return;
    }

    let cancelled = false;
    setState("loading");
    createPortalSession(token)
      .then(() => {
        if (cancelled) {
          return;
        }
        setState("success");
        portalNavigate(portalPath(), true);
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }
        setState("error");
        setMessage(
          portalErrorMessage(error) ||
            "This magic link is invalid, expired, or revoked.",
        );
        window.history.replaceState(null, "", portalPath("/access"));
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="portal-access">
      <section className="portal-access-card">
        <div className="brand">
          <span className="brand-mark">
            <Trophy size={20} />
          </span>
          OneLoyal
        </div>
        <h1>Rewards Portal</h1>
        {state === "loading" || state === "success" ? (
          <PortalLoading label="Opening your secure portal" />
        ) : null}
        {state === "error" ? (
          <PortalNotice kind="error">
            {message || "This magic link is invalid, expired, or revoked."}
          </PortalNotice>
        ) : null}
        {state === "idle" ? (
          <PortalNotice kind="info">{message}</PortalNotice>
        ) : null}
        {getStoredPortalToken() && state !== "loading" ? (
          <PortalButton type="button" onClick={() => portalNavigate(portalPath())}>
            <Gift size={16} />
            Continue to rewards
          </PortalButton>
        ) : null}
      </section>
    </main>
  );
}

function PortalHome({ bundle }: { bundle: PortalBundle }) {
  const activeClaims = bundle.claims.filter((claim) =>
    ["pending", "approved"].includes(claim.status),
  ).length;

  return (
    <section className="portal-content">
      <div className="portal-stats">
        <div className="portal-stat-card">
          <WalletCards size={20} />
          <span>Available campaigns</span>
          <strong>{bundle.campaigns.length}</strong>
        </div>
        <div className="portal-stat-card">
          <TicketCheck size={20} />
          <span>Active claims</span>
          <strong>{activeClaims}</strong>
        </div>
      </div>
      {bundle.campaigns.length ? (
        <div className="portal-card-list">
          {bundle.campaigns.map((campaign) => (
            <article className="portal-campaign-card" key={campaign.id}>
              <div>
                <PortalStatus value={campaign.status} />
                <h2>{campaign.title}</h2>
                {campaign.description ? <p>{campaign.description}</p> : null}
              </div>
              <div className="portal-card-meta">
                <CalendarDays size={16} />
                {shortDate(campaign.start_date)} - {shortDate(campaign.end_date)}
              </div>
              <PortalButton
                type="button"
                onClick={() => portalNavigate(portalPath(`/campaigns/${campaign.id}`))}
              >
                View progress
                <ChevronRight size={16} />
              </PortalButton>
            </article>
          ))}
        </div>
      ) : (
        <PortalEmpty>No active campaigns are available right now.</PortalEmpty>
      )}
    </section>
  );
}

function PortalClaimsPage({
  claims,
  onRefresh,
}: {
  claims: RewardClaim[];
  onRefresh: () => void;
}) {
  const [cancellingId, setCancellingId] = useState<ID | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function cancelClaim(claimId: ID) {
    setError(null);
    setCancellingId(claimId);
    try {
      await portalApiRequest<RewardClaim>(`/portal/claims/${claimId}/cancel`, {
        method: "POST",
      });
      onRefresh();
    } catch (err) {
      setError(portalErrorMessage(err));
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <section className="portal-content">
      <div className="portal-section-heading">
        <div>
          <h2>Your claims</h2>
          <p>Gift requests and their current status.</p>
        </div>
        <PortalButton variant="secondary" onClick={onRefresh}>
          <RefreshCw size={16} />
          Refresh
        </PortalButton>
      </div>
      {error ? <PortalNotice kind="error">{error}</PortalNotice> : null}
      {claims.length ? (
        <div className="portal-list">
          {claims.map((claim) => (
            <article className="portal-list-row" key={claim.id}>
              <div>
                <h3>{claim.gift_tier_title ?? "Gift"}</h3>
                <p>{claim.campaign_title ?? "Campaign"}</p>
                <span>{shortDateTime(claim.created_at)}</span>
              </div>
              <div className="portal-row-actions">
                <PortalStatus value={claim.status} />
                {claim.status === "pending" ? (
                  <PortalButton
                    variant="secondary"
                    disabled={cancellingId === claim.id}
                    onClick={() => cancelClaim(claim.id)}
                  >
                    <X size={16} />
                    Cancel
                  </PortalButton>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <PortalEmpty>You have not claimed a gift yet.</PortalEmpty>
      )}
    </section>
  );
}

function PortalCampaignPage({
  campaignId,
  claims,
  onClaimsChanged,
}: {
  campaignId: ID;
  claims: RewardClaim[];
  onClaimsChanged: () => void;
}) {
  const [progress, setProgress] = useState<PortalProgressResponse | null>(null);
  const [history, setHistory] = useState<PortalPurchaseHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [claimingTierId, setClaimingTierId] = useState<ID | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [progressResponse, historyResponse] = await Promise.all([
        portalApiRequest<PortalProgressResponse>(
          `/portal/campaigns/${campaignId}/progress`,
        ),
        portalApiRequest<PortalPurchaseHistoryItem[]>(
          `/portal/campaigns/${campaignId}/purchase-history`,
        ),
      ]);
      setProgress(progressResponse);
      setHistory(historyResponse);
    } catch (err) {
      setError(portalErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [campaignId]);

  const campaignClaims = claims.filter((claim) => claim.campaign_id === campaignId);
  const activeClaim = campaignClaims.find((claim) =>
    ["pending", "approved"].includes(claim.status),
  );

  async function claimGift(giftTierId: ID) {
    if (claimingTierId || activeClaim) {
      return;
    }
    setNotice(null);
    setError(null);
    setClaimingTierId(giftTierId);
    try {
      await portalApiRequest<RewardClaim>(`/portal/campaigns/${campaignId}/claims`, {
        method: "POST",
        body: JSON.stringify({
          gift_tier_id: giftTierId,
          customer_comment: comment.trim() || null,
        }),
      });
      setNotice("Your gift claim was submitted.");
      setComment("");
      onClaimsChanged();
    } catch (err) {
      setError(portalErrorMessage(err));
    } finally {
      setClaimingTierId(null);
    }
  }

  async function cancelActiveClaim() {
    if (!activeClaim) {
      return;
    }
    setError(null);
    setClaimingTierId(activeClaim.gift_tier_id);
    try {
      await portalApiRequest<RewardClaim>(`/portal/claims/${activeClaim.id}/cancel`, {
        method: "POST",
      });
      setNotice("Your pending claim was cancelled.");
      onClaimsChanged();
    } catch (err) {
      setError(portalErrorMessage(err));
    } finally {
      setClaimingTierId(null);
    }
  }

  if (loading) {
    return <PortalLoading label="Loading campaign progress" />;
  }

  if (error && !progress) {
    return (
      <section className="portal-content">
        <PortalNotice kind="error">{error}</PortalNotice>
      </section>
    );
  }

  if (!progress) {
    return (
      <section className="portal-content">
        <PortalEmpty>Campaign progress was not found.</PortalEmpty>
      </section>
    );
  }

  const percent = Math.min(Number(progress.progress.progress_percent), 100);
  const reachedTiers = progress.reached_tiers ?? progress.gift_tiers.filter(
    (tier) => tier.is_reached,
  );
  const currency = progress.progress.currency || progress.campaign.currency;
  const currentGift = progress.current_gift;
  const nextGift = progress.next_gift;

  return (
    <section className="portal-content">
      <button className="portal-back" onClick={() => portalNavigate(portalPath())}>
        <ArrowLeft size={16} />
        Back to campaigns
      </button>
      {notice ? <PortalNotice kind="success">{notice}</PortalNotice> : null}
      {error ? <PortalNotice kind="error">{error}</PortalNotice> : null}
      {!progress.progress.is_snapshot_available ? (
        <PortalNotice kind="info">
          Your purchase progress has not been calculated yet. Please check back later.
        </PortalNotice>
      ) : null}
      <article className="portal-progress-card">
        <div className="portal-progress-header">
          <div>
            <PortalStatus value={progress.campaign.status} />
            <h2>{progress.campaign.title}</h2>
            <p>
              {shortDate(progress.campaign.start_date)} -{" "}
              {shortDate(progress.campaign.end_date)}
            </p>
          </div>
          <div className="portal-total">
            <span>Total purchases</span>
            <strong>{money(progress.progress.total_amount_minor, currency)}</strong>
          </div>
        </div>
        <div className="portal-progress-meter">
          <div className="portal-progress-fill" style={{ width: `${percent}%` }} />
        </div>
        <div className="portal-progress-copy">
          {currentGift ? (
            <strong>
              🎁 You reached &ldquo;{currentGift.title}&rdquo;!
              {nextGift
                ? ` ${money(progress.progress.amount_left_minor, currency)} more to unlock the next reward.`
                : " You're at the highest tier!"}
            </strong>
          ) : progress.progress.next_tier_title ? (
            <strong>
              {money(progress.progress.amount_left_minor, currency)} more to unlock &ldquo;
              {progress.progress.next_tier_title}&rdquo;.
            </strong>
          ) : (
            <strong>No gift tiers are configured yet.</strong>
          )}
          <span>{progress.progress.progress_percent}% complete</span>
        </div>
        {reachedTiers.length > 0 ? (
          <div className="portal-reached-summary">
            <Trophy size={18} />
            <span>
              You&rsquo;ve reached {reachedTiers.length} gift tier
              {reachedTiers.length > 1 ? "s" : ""}:{" "}
              {reachedTiers.map((t) => t.title).join(", ")}
            </span>
          </div>
        ) : null}
        {activeClaim ? (
          <div className="portal-active-claim">
            <TicketCheck size={18} />
            <div>
              <strong>Current claim: {titleCase(activeClaim.status)}</strong>
              <span>{activeClaim.gift_tier_title ?? "Gift"}</span>
            </div>
            {activeClaim.status === "pending" ? (
              <PortalButton
                variant="secondary"
                disabled={claimingTierId === activeClaim.gift_tier_id}
                onClick={cancelActiveClaim}
              >
                Cancel claim
              </PortalButton>
            ) : null}
          </div>
        ) : null}
      </article>

      <div className="portal-two-column">
        <section className="portal-panel">
          <div className="portal-section-heading">
            <div>
              <h2>Gift ladder</h2>
              <p>Rewards unlock as your purchase amount grows.</p>
            </div>
          </div>
          <div className="portal-tier-list">
            {progress.gift_tiers.map((tier) => {
              const reached = tier.is_reached;
              const isCurrent = tier.is_current;
              return (
                <article
                  id={`tier-${tier.id}`}
                  className={`portal-tier ${reached ? "reached" : ""} ${isCurrent ? "current" : ""}`}
                  key={tier.id}
                >
                  <div className="portal-tier-marker">
                    {reached ? <Check size={16} /> : <Gift size={16} />}
                  </div>
                  <div>
                    <h3>
                      {tier.title}
                      {isCurrent ? " ⭐" : ""}
                    </h3>
                    {tier.description ? <p className="tier-desc">{tier.description}</p> : null}
                    <p>{money(tier.required_amount_minor, tier.currency)}</p>
                    <span>
                      {reached
                        ? "✅ Reward reached"
                        : `${money(
                            Math.max(
                              tier.required_amount_minor -
                                progress.progress.total_amount_minor,
                              0,
                            ),
                            tier.currency,
                          )} more needed`}
                    </span>
                  </div>
                  <div className="portal-tier-actions">
                    {tier.is_claimable && !activeClaim ? (
                      <PortalButton
                        disabled={claimingTierId === tier.id}
                        onClick={() => claimGift(tier.id)}
                      >
                        <Gift size={16} />
                        Claim reward
                      </PortalButton>
                    ) : null}
                    {tier.image_url ? (
                      <img
                        src={tier.image_url}
                        alt={tier.title}
                        className="portal-tier-image"
                        style={{ width: 48, height: 48, borderRadius: 8, objectFit: "cover" }}
                      />
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
          {reachedTiers.length && !activeClaim ? (
            <div className="field">
              <label>Comment (optional)</label>
              <textarea
                className="textarea"
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                placeholder="Add a comment for your reward request"
              />
            </div>
          ) : null}
        </section>
        <section className="portal-panel">
          <div className="portal-section-heading">
            <div>
              <h2>Purchase history</h2>
              <p>Sales counted toward this campaign.</p>
            </div>
            <History size={18} />
          </div>
          {history.length ? (
            <div className="portal-history-list">
              {history.map((sale, index) => {
                const amount = sale.gross_amount_minor * sale.amount_sign;
                return (
                  <article className="portal-history-row" key={`${sale.document_date}-${index}`}>
                    <div>
                      <strong>{sale.external_document_number ?? "Document"}</strong>
                      <span>{shortDate(sale.document_date)}</span>
                    </div>
                    <div>
                      <strong>{money(amount, sale.currency)}</strong>
                      <span>
                        {titleCase(sale.document_kind)} ·{" "}
                        {titleCase(sale.payment_status)} ·{" "}
                        {titleCase(sale.document_status)}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <PortalEmpty>No purchase history for this campaign yet.</PortalEmpty>
          )}
        </section>
      </div>
    </section>
  );
}

export default function PortalApp() {
  const [route, setRoute] = useState<PortalRoute>(parsePortalRoute);
  const [bundle, setBundle] = useState<PortalBundle>({
    me: null,
    campaigns: [],
    claims: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const onPop = () => setRoute(parsePortalRoute());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    if (route.name === "access") {
      setLoading(false);
      return;
    }
    if (!getStoredPortalToken()) {
      portalNavigate(portalPath("/access"), true);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([
      portalApiRequest<PortalMeResponse>("/portal/me"),
      portalApiRequest<PortalCampaign[]>("/portal/campaigns"),
      portalApiRequest<RewardClaim[]>("/portal/claims"),
    ])
      .then(([me, campaigns, claims]) => {
        if (!cancelled) {
          setBundle({ me, campaigns, claims });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(portalErrorMessage(err));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [route.name, revision]);

  function refreshBundle() {
    setRevision((value) => value + 1);
  }

  function logout() {
    clearPortalToken();
    portalNavigate(portalPath("/access"), true);
  }

  const content = useMemo(() => {
    if (route.name === "access") {
      return <PortalAccessScreen />;
    }
    if (loading && !bundle.me) {
      return <PortalLoading label="Loading your rewards" />;
    }
    if (error && !bundle.me) {
      return (
        <section className="portal-content">
          <PortalNotice kind="error">{error}</PortalNotice>
        </section>
      );
    }
    if (route.name === "claims") {
      return <PortalClaimsPage claims={bundle.claims} onRefresh={refreshBundle} />;
    }
    if (route.name === "campaign") {
      return (
        <PortalCampaignPage
          campaignId={route.campaignId}
          claims={bundle.claims}
          onClaimsChanged={refreshBundle}
        />
      );
    }
    return <PortalHome bundle={bundle} />;
  }, [route, loading, bundle, error]);

  if (route.name === "access") {
    return content;
  }

  const activeTab: "home" | "rewards" | "claims" =
    route.name === "claims" ? "claims"
    : route.name === "rewards" ? "rewards"
    : "home";

  return (
    <PortalShell bundle={bundle} onLogout={logout} activeTab={activeTab}>
      {error && bundle.me ? <PortalNotice kind="error">{error}</PortalNotice> : null}
      {content}
    </PortalShell>
  );
}
