import { useState } from "react";
import { Link } from "react-router";
import type { Listing } from "@saveaahar/shared";
import { useApi } from "../api/context";
import { EmptyState, ErrorState, SkeletonList } from "../components/Feedback";
import { Icon } from "../components/Icon";
import { InlineConfirm } from "../components/InlineConfirm";
import { ListingCard } from "../components/ListingCard";
import { useQuery } from "../hooks/useQuery";
import { useI18n } from "../i18n";
import { errorMessage } from "../lib/errors";
import "../styles/screens/donations.css";

const ACTIVE = new Set(["available", "claimed", "picked_up"]);

function DonationItem({ listing, onChanged }: { listing: Listing; onChanged: () => void }) {
  const api = useApi();
  const { t } = useI18n();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <ListingCard listing={listing} showStatus>
      {listing.claimedBy && listing.status !== "delivered" && (
        <p className="small">{t("donation.claimedBy", { name: listing.claimedBy.orgName ?? listing.claimedBy.name })}</p>
      )}
      {listing.status === "delivered" && listing.servingsDelivered !== null && (
        <p className="small success-text">{t("donation.reached", { n: listing.servingsDelivered })}</p>
      )}
      <div className="btn-row">
        <Link className="btn btn-small btn-outline" to={`/listings/${listing.id}`}>
          {t("donation.track")}
        </Link>
        {listing.status === "available" && !confirming && (
          <button type="button" className="btn btn-small btn-ghost danger-text" onClick={() => setConfirming(true)}>
            {t("donation.cancel")}
          </button>
        )}
      </div>
      {confirming && (
        <InlineConfirm
          title={t("donation.cancelQ")}
          confirmLabel={t("donation.cancelYes")}
          cancelLabel={t("common.keep")}
          tone="danger"
          busy={busy}
          onCancel={() => setConfirming(false)}
          onConfirm={async () => {
            setBusy(true);
            setError(null);
            try {
              await api.listings.cancel(listing.id);
              setConfirming(false);
              onChanged();
            } catch (e) {
              setError(errorMessage(e, t));
              onChanged();
            } finally {
              setBusy(false);
            }
          }}
        >
          <p className="muted small">{t("donation.cancelBody")}</p>
        </InlineConfirm>
      )}
      {error && <p className="field-error" role="alert">{error}</p>}
    </ListingCard>
  );
}

export default function MyDonations() {
  const api = useApi();
  const { t } = useI18n();
  const { data, error, loading, reload } = useQuery(() => api.me.listings(), "my-listings", { pollMs: 30_000 });
  const listings = data?.listings ?? [];
  const active = listings.filter((l) => ACTIVE.has(l.status));
  const past = listings.filter((l) => !ACTIVE.has(l.status));

  return (
    <div className="page">
      <div className="page-head">
        <h1>{t("donation.title")}</h1>
        <Link to="/donate/new" className="btn btn-primary">
          <Icon name="plus" /> {t("nav.post")}
        </Link>
      </div>
      {loading && !data ? (
        <SkeletonList />
      ) : error && !data ? (
        <ErrorState error={error} onRetry={() => reload()} />
      ) : listings.length === 0 ? (
        <EmptyState icon="bag" title={t("donation.emptyTitle")} action={{ to: "/donate/new", label: t("nav.post") }}>
          {t("donation.emptyBody")}
        </EmptyState>
      ) : (
        <>
          <section aria-labelledby="active-h">
            <h2 id="active-h" className="section-title">
              {t("donation.active")} <span className="count">{active.length}</span>
            </h2>
            {active.length === 0 ? <p className="muted">{t("donation.noActive")}</p> : (
              <div className="card-list" data-reveal="stagger">
                {active.map((l) => <DonationItem key={l.id} listing={l} onChanged={() => reload(true)} />)}
              </div>
            )}
          </section>
          {past.length > 0 && (
            <section aria-labelledby="past-h">
              <h2 id="past-h" className="section-title">
                {t("donation.past")} <span className="count">{past.length}</span>
              </h2>
              <div className="card-list" data-reveal="stagger">
                {past.map((l) => <DonationItem key={l.id} listing={l} onChanged={() => reload(true)} />)}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
