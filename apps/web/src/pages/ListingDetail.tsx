import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { DeliverInput, type Listing } from "@saveaahar/shared";
import { useApi } from "../api/context";
import { ClaimButton } from "../components/ClaimButton";
import { Alert, ErrorState, Skeleton } from "../components/Feedback";
import { Field } from "../components/Field";
import { Icon } from "../components/Icon";
import { InlineConfirm } from "../components/InlineConfirm";
import { FoodPhoto } from "../components/ListingCard";
import { FoodTypeMark, PickupBar, PickupCountdown, StatusChip, VerifiedBadge } from "../components/ListingBits";
import { MapView } from "../components/Maps";
import { PhotoPicker } from "../components/PhotoPicker";
import { Timeline } from "../components/Timeline";
import { useAuth } from "../hooks/useAuth";
import { useQuery } from "../hooks/useQuery";
import { useI18n } from "../i18n";
import { formatDateTime, formatNumber } from "../i18n/format";
import { allergenLabel } from "../lib/allergens";
import { errorMessage, statusOf } from "../lib/errors";
import { directionsUrl } from "../lib/geo";
import { fieldErrors } from "../lib/validation";
import "../styles/screens/detail.css";

function DeliverForm({ listing, onDone }: { listing: Listing; onDone: (l: Listing) => void }) {
  const api = useApi();
  const { t } = useI18n();
  const [servings, setServings] = useState(String(listing.servings));
  const [to, setTo] = useState("");
  const [requestId, setRequestId] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const requests = useQuery(
    () => api.requests.nearby({ lat: listing.location.lat, lng: listing.location.lng, radiusKm: 15 }),
    `deliver-req-${listing.id}`,
  );

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const input = {
      servingsDelivered: servings.trim() === "" ? Number.NaN : Number(servings),
      deliveredTo: to,
      requestId: requestId || undefined,
      photo: photos[0],
    };
    const parsed = DeliverInput.safeParse(input);
    const errs = parsed.success ? {} : fieldErrors(parsed.error, t);
    if (parsed.success && parsed.data.servingsDelivered > listing.servings) errs.servingsDelivered = t("v.maxNumber", { n: listing.servings });
    setErrors(errs);
    if (!parsed.success || Object.keys(errs).length) return;
    setBusy(true);
    try {
      const r = await api.listings.deliver(listing.id, parsed.data);
      onDone(r.listing);
    } catch (err) {
      setFormError(errorMessage(err, t));
    } finally {
      setBusy(false);
    }
  }

  const open = requests.data?.requests ?? [];
  return (
    <form className="card form deliver-form" onSubmit={submit} noValidate>
      <h3>{t("deliver.title")}</h3>
      {formError && <Alert tone="error">{formError}</Alert>}
      <Field label={t("deliver.servings")} error={errors.servingsDelivered}>
        {(p) => <input {...p} type="number" inputMode="numeric" min={1} max={listing.servings} className="input-short" value={servings} onChange={(e) => setServings(e.target.value)} />}
      </Field>
      <Field label={t("deliver.to")} hint={t("deliver.toHint")} error={errors.deliveredTo}>
        {(p) => <input {...p} value={to} onChange={(e) => setTo(e.target.value)} />}
      </Field>
      {open.length > 0 && (
        <Field label={t("deliver.request")} hint={t("deliver.requestHint")} optional>
          {(p) => (
            <select
              {...p}
              value={requestId}
              onChange={(e) => {
                setRequestId(e.target.value);
                const r = open.find((x) => x.id === e.target.value);
                if (r && !to) setTo(r.ngo.orgName ?? r.ngo.name);
              }}
            >
              <option value="">{t("deliver.noRequest")}</option>
              {open.map((r) => (
                <option key={r.id} value={r.id}>
                  {(r.ngo.orgName ?? r.ngo.name) + ": " + r.title + ` (${r.servingsReceived}/${r.servingsNeeded})`}
                </option>
              ))}
            </select>
          )}
        </Field>
      )}
      <PhotoPicker photos={photos} onChange={setPhotos} max={1} label={t("deliver.photo")} />
      <button type="submit" className="btn btn-green btn-block" disabled={busy}>
        <Icon name="heart" /> {busy ? t("common.wait") : t("deliver.submit")}
      </button>
    </form>
  );
}

export default function ListingDetail() {
  const { id = "" } = useParams();
  const api = useApi();
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const posted = location.state as { matchedRequests?: number; justPosted?: boolean } | null;
  const { data, error, loading, reload } = useQuery(() => api.listings.get(id), `listing-${id}`, { pollMs: 15_000 });
  const [override, setOverride] = useState<Listing | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"release" | "cancel" | null>(null);
  const [delivering, setDelivering] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showMap, setShowMap] = useState(false);

  // Prefer the freshest copy: either the poll or the result of our own action.
  const fetched = data?.listing;
  const listing = override && (!fetched || override.timeline.length >= fetched.timeline.length) ? override : fetched;

  if (loading && !listing) return <div className="page"><Skeleton card lines={6} /></div>;
  if (!listing) {
    if (statusOf(error) === 404) {
      return (
        <div className="page page-narrow">
          <Alert tone="info">{t("listing.notFound")}</Alert>
          <Link to="/" className="btn btn-outline">{t("notFound.home")}</Link>
        </div>
      );
    }
    return <div className="page"><ErrorState error={error} onRetry={() => reload()} /></div>;
  }

  const isDonor = user?.id === listing.donor.id;
  const isClaimer = user?.id === listing.claimedBy?.id;
  const canClaim = (user?.role === "volunteer" || user?.role === "ngo") && listing.status === "available";

  async function act(fn: () => Promise<{ listing: Listing }>, after?: string) {
    setBusy(true);
    setActionError(null);
    try {
      const r = await fn();
      setOverride(r.listing);
      setConfirm(null);
      if (after) setNotice(after);
      void reload(true);
    } catch (e) {
      setActionError(errorMessage(e, t));
      void reload(true);
    } finally {
      setBusy(false);
    }
  }

  const donorName = listing.donor.orgName ?? listing.donor.name;
  const allergens = listing.safety.allergens;

  return (
    <div className="page detail">
      <p>
        <button type="button" className="link-btn" onClick={() => navigate(-1)}>
          <Icon name="back" size={16} /> {t("common.back")}
        </button>
      </p>

      {posted?.justPosted && isDonor && (
        <Alert tone="success">
          <p className="alert-title">{t("posted.title")}</p>
          <p>{posted.matchedRequests ? t("posted.matched", { n: posted.matchedRequests }) : t("posted.noMatch")}</p>
        </Alert>
      )}
      {notice && <Alert tone="success">{notice}</Alert>}

      <div className="detail-grid">
        <div className="detail-main">
          <FoodPhoto listing={listing} large />
          <div className="detail-head">
            <h1>{listing.title}</h1>
            <StatusChip status={listing.status} />
          </div>
          <p className="listing-meta">
            <FoodTypeMark type={listing.foodType} />
            <span className="dot" aria-hidden="true">·</span>
            <strong>{t("listing.servings", { n: formatNumber(listing.servings, lang) })}</strong>
            <span className="dot" aria-hidden="true">·</span>
            <span>{t(`category.${listing.category}`)}</span>
          </p>
          {listing.description && <p>{listing.description}</p>}
          {listing.status === "available" && (
            <div className="detail-countdown">
              <PickupCountdown listing={listing} />
              <PickupBar listing={listing} />
            </div>
          )}

          <Timeline listing={listing} />

          {listing.status === "delivered" && (
            <Alert tone="success">
              {t("listing.deliveredTo", { n: listing.servingsDelivered ?? 0, to: listing.deliveredTo ?? "" })}
            </Alert>
          )}
        </div>

        <aside className="detail-side">
          {/* What can I do now? Claim, pickup and delivery actions live here. */}
          <div className="card stack-sm actions-card">
            {actionError && <Alert tone="error">{actionError}</Alert>}

            {canClaim && (
              <ClaimButton
                listing={listing}
                block
                onClaimed={(l) => {
                  setOverride(l);
                  setNotice(t("claim.done"));
                }}
                onConflict={(msg) => {
                  setNotice(null);
                  setActionError(msg);
                  void reload(true);
                }}
              />
            )}

            {isClaimer && (listing.status === "claimed" || listing.status === "picked_up") && (
              <>
                <h2 className="section-title">{listing.status === "claimed" ? t("pickup.goPick") : t("pickup.goDeliver")}</h2>
                <div className="contact">
                  <p>
                    <strong>{donorName}</strong> <VerifiedBadge verified={listing.donor.verified} />
                  </p>
                  {listing.donor.phone ? (
                    <a className="btn btn-outline btn-block" href={`tel:${listing.donor.phone.replace(/\s+/g, "")}`}>
                      <Icon name="phone" /> {t("pickup.call", { phone: listing.donor.phone })}
                    </a>
                  ) : (
                    <p className="muted small">{t("pickup.noPhone")}</p>
                  )}
                  <a className="btn btn-outline btn-block" href={directionsUrl(listing.location)} target="_blank" rel="noopener noreferrer">
                    <Icon name="route" /> {t("pickup.directions")}
                    <span className="sr-only"> ({t("common.newTab")})</span>
                  </a>
                </div>
                {listing.status === "claimed" && (
                  <button type="button" className="btn btn-primary btn-block" disabled={busy} onClick={() => act(() => api.listings.pickup(listing.id), t("pickup.pickedNotice"))}>
                    <Icon name="truck" /> {t("pickup.pickedUp")}
                  </button>
                )}
                {listing.status === "picked_up" &&
                  (delivering ? (
                    <DeliverForm
                      listing={listing}
                      onDone={(l) => {
                        setOverride(l);
                        setDelivering(false);
                        setNotice(t("deliver.thanks"));
                      }}
                    />
                  ) : (
                    <button type="button" className="btn btn-green btn-block" onClick={() => setDelivering(true)}>
                      <Icon name="heart" /> {t("deliver.button")}
                    </button>
                  ))}
                {listing.status === "claimed" &&
                  (confirm === "release" ? (
                    <InlineConfirm
                      title={t("pickup.releaseQ")}
                      confirmLabel={t("pickup.releaseYes")}
                      cancelLabel={t("common.keep")}
                      tone="danger"
                      busy={busy}
                      onCancel={() => setConfirm(null)}
                      onConfirm={() => act(() => api.listings.release(listing.id), t("pickup.released"))}
                    >
                      <p className="muted small">{t("pickup.releaseBody")}</p>
                    </InlineConfirm>
                  ) : (
                    <button type="button" className="btn btn-ghost btn-block" onClick={() => setConfirm("release")}>
                      {t("pickup.release")}
                    </button>
                  ))}
              </>
            )}

            {isDonor && listing.status === "available" &&
              (confirm === "cancel" ? (
                <InlineConfirm
                  title={t("donation.cancelQ")}
                  confirmLabel={t("donation.cancelYes")}
                  cancelLabel={t("common.keep")}
                  tone="danger"
                  busy={busy}
                  onCancel={() => setConfirm(null)}
                  onConfirm={() => act(() => api.listings.cancel(listing.id))}
                >
                  <p className="muted small">{t("donation.cancelBody")}</p>
                </InlineConfirm>
              ) : (
                <>
                  <p className="muted small">{t("donation.waiting")}</p>
                  <button type="button" className="btn btn-ghost danger-text btn-block" onClick={() => setConfirm("cancel")}>
                    {t("donation.cancel")}
                  </button>
                </>
              ))}

            {isDonor && listing.claimedBy && (listing.status === "claimed" || listing.status === "picked_up") && (
              <p>
                {t("donation.claimedBy", { name: listing.claimedBy.orgName ?? listing.claimedBy.name })} <VerifiedBadge verified={listing.claimedBy.verified} />
              </p>
            )}

            {!canClaim && !isClaimer && !isDonor && listing.status !== "available" && (
              <p className="muted">{t("listing.notAvailable")}</p>
            )}
          </div>

          <div className="card stack-sm">
            <h2 className="section-title">{t("listing.where")}</h2>
            <p>
              <Icon name="pin" size={16} /> {listing.location.address}
            </p>
            <p className="small">
              {t("listing.from")}: <strong>{donorName}</strong> <VerifiedBadge verified={listing.donor.verified} />
            </p>
            <p className="small muted">
              {t("post.pickupFrom")}: <span className="num">{formatDateTime(listing.pickupFrom, lang)}</span> · {t("post.pickupUntil")}:{" "}
              <span className="num">{formatDateTime(listing.pickupUntil, lang)}</span>
            </p>
            <p className="small muted">
              {t("post.bestBefore")}: <span className="num">{formatDateTime(listing.bestBefore, lang)}</span>
            </p>
            {showMap ? (
              <MapView center={listing.location} markers={[{ id: listing.id, lat: listing.location.lat, lng: listing.location.lng, kind: "food", title: listing.title }]} label={t("listing.mapLabel")} />
            ) : (
              <button type="button" className="btn btn-small btn-outline" onClick={() => setShowMap(true)}>
                <Icon name="map" size={16} /> {t("listing.showMap")}
              </button>
            )}
          </div>

          <div className="card stack-sm">
            <h2 className="section-title">{t("safety.summary")}</h2>
            <p className="small">
              {t("safety.preparedAt")}: <span className="num">{formatDateTime(listing.safety.preparedAt, lang)}</span>
            </p>
            <ul className="safety-list">
              {(["keptCovered", "keptAtSafeTemp", "noSpoilage", "hygienicContainers"] as const).map((c) => (
                <li key={c} className={listing.safety[c] ? "is-yes" : "is-no"}>
                  <Icon name={listing.safety[c] ? "check" : "x"} size={16} />
                  <span>{t(`safety.${c}`)}</span>
                  <span className="sr-only">: {listing.safety[c] ? t("common.yes") : t("common.no")}</span>
                </li>
              ))}
            </ul>
            <p className="small">
              {t("safety.allergens")}: {allergens.length ? allergens.map((a) => allergenLabel(a, t)).join(", ") : t("safety.noneListed")}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
