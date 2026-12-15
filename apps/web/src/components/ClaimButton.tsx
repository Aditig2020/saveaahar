import { useState } from "react";
import type { Listing } from "@saveaahar/shared";
import { useApi } from "../api/context";
import { useI18n } from "../i18n";
import { formatTime } from "../i18n/format";
import { errorMessage, statusOf } from "../lib/errors";
import { Icon } from "./Icon";
import { InlineConfirm } from "./InlineConfirm";

/** "Claim" with a confirm step. A 409 means someone else won: say so kindly and refresh. */
export function ClaimButton({
  listing,
  onClaimed,
  onConflict,
  block = false,
}: {
  listing: Listing;
  onClaimed: (l: Listing) => void;
  onConflict: (message: string) => void;
  block?: boolean;
}) {
  const api = useApi();
  const { t, lang } = useI18n();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function claim() {
    setBusy(true);
    setError(null);
    try {
      const r = await api.listings.claim(listing.id);
      setConfirming(false);
      onClaimed(r.listing);
    } catch (e) {
      setConfirming(false);
      if (statusOf(e) === 409) onConflict(t("claim.conflict"));
      else setError(errorMessage(e, t));
    } finally {
      setBusy(false);
    }
  }

  if (confirming) {
    return (
      <InlineConfirm
        title={t("claim.confirmTitle")}
        confirmLabel={t("claim.confirmYes")}
        cancelLabel={t("common.notNow")}
        tone="green"
        busy={busy}
        onConfirm={claim}
        onCancel={() => setConfirming(false)}
      >
        <p className="small">
          {t("claim.confirmBody", { until: formatTime(listing.pickupUntil, lang), n: listing.servings })}
        </p>
      </InlineConfirm>
    );
  }
  return (
    <>
      <button type="button" className={`btn btn-green${block ? " btn-block" : ""}`} onClick={() => setConfirming(true)}>
        <Icon name="hands" /> {t("claim.button")}
      </button>
      {error && <p className="field-error" role="alert">{error}</p>}
    </>
  );
}
