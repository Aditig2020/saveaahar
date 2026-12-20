import { useState } from "react";
import type { Verification } from "@saveaahar/shared";
import { useApi } from "../api/context";
import { EmptyState, ErrorState, SkeletonList } from "../components/Feedback";
import { Icon } from "../components/Icon";
import { InlineConfirm } from "../components/InlineConfirm";
import { useQuery } from "../hooks/useQuery";
import { useI18n } from "../i18n";
import { formatDateTime } from "../i18n/format";
import { errorMessage } from "../lib/errors";
import "../styles/screens/admin.css";

const safeWebsite = (w: string | null) => (w && /^https?:\/\//i.test(w) ? w : null);

function VerificationCard({ v, onDecided }: { v: Verification; onDecided: () => void }) {
  const api = useApi();
  const { t, lang } = useI18n();
  const [confirmReject, setConfirmReject] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const site = safeWebsite(v.website);

  async function decide(approve: boolean) {
    setBusy(true);
    setError(null);
    try {
      await api.admin.decide(v.id, approve);
      onDecided();
    } catch (e) {
      setError(errorMessage(e, t));
    } finally {
      setBusy(false);
      setConfirmReject(false);
    }
  }

  return (
    <article className="card verify-card">
      <div className="listing-top">
        <h3 className="listing-title">{v.user.orgName ?? v.user.name}</h3>
        <span className={`chip chip-v-${v.status}`}>{t(`verify.status.${v.status}`)}</span>
      </div>
      <p className="small muted">
        {v.user.name} · {t(`role.${v.user.role}`)} · {v.user.city} · {formatDateTime(v.createdAt, lang)}
      </p>
      <dl className="facts">
        <dt>{t("verify.reg")}</dt>
        <dd>{v.registrationNumber}</dd>
        <dt>{t("verify.fssai")}</dt>
        <dd>{v.fssaiNumber ?? "—"}</dd>
        <dt>{t("verify.website")}</dt>
        <dd>
          {site ? (
            <a href={site} target="_blank" rel="noopener noreferrer nofollow">
              {site}
              <span className="sr-only"> ({t("common.newTab")})</span>
            </a>
          ) : (
            (v.website ?? "—")
          )}
        </dd>
        {v.note && (
          <>
            <dt>{t("verify.note")}</dt>
            <dd>{v.note}</dd>
          </>
        )}
      </dl>
      {error && <p className="field-error" role="alert">{error}</p>}
      {v.status === "pending" &&
        (confirmReject ? (
          <InlineConfirm
            title={t("admin.rejectQ")}
            confirmLabel={t("admin.reject")}
            cancelLabel={t("common.back")}
            tone="danger"
            busy={busy}
            onCancel={() => setConfirmReject(false)}
            onConfirm={() => decide(false)}
          />
        ) : (
          <div className="btn-row">
            <button type="button" className="btn btn-green" disabled={busy} onClick={() => decide(true)}>
              <Icon name="check" /> {t("admin.approve")}
            </button>
            <button type="button" className="btn btn-ghost danger-text" disabled={busy} onClick={() => setConfirmReject(true)}>
              {t("admin.reject")}
            </button>
          </div>
        ))}
    </article>
  );
}

export default function Admin() {
  const api = useApi();
  const { t } = useI18n();
  const { data, error, loading, reload } = useQuery(() => api.admin.verifications(), "admin-verifications");
  const all = data?.verifications ?? [];
  const pending = all.filter((v) => v.status === "pending");
  const decided = all.filter((v) => v.status !== "pending");

  return (
    <div className="page">
      <h1>{t("admin.title")}</h1>
      <p className="muted">{t("admin.lead")}</p>
      {loading && !data ? (
        <SkeletonList count={2} />
      ) : error && !data ? (
        <ErrorState error={error} onRetry={() => reload()} />
      ) : (
        <>
          <section aria-labelledby="pending-h">
            <h2 id="pending-h" className="section-title">
              {t("admin.pending")} <span className="count">{pending.length}</span>
            </h2>
            {pending.length === 0 ? (
              <EmptyState icon="shield" title={t("admin.emptyTitle")}>
                {t("admin.emptyBody")}
              </EmptyState>
            ) : (
              <div className="card-list">{pending.map((v) => <VerificationCard key={v.id} v={v} onDecided={() => reload(true)} />)}</div>
            )}
          </section>
          {decided.length > 0 && (
            <section aria-labelledby="decided-h">
              <h2 id="decided-h" className="section-title">
                {t("admin.decided")} <span className="count">{decided.length}</span>
              </h2>
              <div className="card-list">{decided.map((v) => <VerificationCard key={v.id} v={v} onDecided={() => reload(true)} />)}</div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
