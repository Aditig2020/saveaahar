import { useState, type FormEvent } from "react";
import { CreateRequestInput, FOOD_TYPES, type FoodRequest, type FoodType } from "@saveaahar/shared";
import { useApi } from "../api/context";
import { Alert, EmptyState, ErrorState, SkeletonList } from "../components/Feedback";
import { Field } from "../components/Field";
import { Icon } from "../components/Icon";
import { InlineConfirm } from "../components/InlineConfirm";
import { LocationPicker, type PickedLocation } from "../components/LocationPicker";
import { RequestCard } from "../components/RequestCard";
import { useAuth } from "../hooks/useAuth";
import { useQuery } from "../hooks/useQuery";
import { useI18n } from "../i18n";
import { fromLocalInput, toLocalInput } from "../i18n/format";
import { errorMessage, isApiError } from "../lib/errors";
import { DEFAULT_CENTER } from "../lib/geo";
import { apiFieldErrors, fieldErrors } from "../lib/validation";
import "../styles/screens/requests.css";

function NewRequestForm({ onCreated, onCancel }: { onCreated: (r: FoodRequest) => void; onCancel: () => void }) {
  const api = useApi();
  const { t } = useI18n();
  const { user } = useAuth();
  const [title, setTitle] = useState("");
  const [servings, setServings] = useState("");
  const [neededBy, setNeededBy] = useState(toLocalInput(new Date(Date.now() + 4 * 3600_000).toISOString()));
  const [foodType, setFoodType] = useState<FoodType | "">("");
  const [notes, setNotes] = useState("");
  const [where, setWhere] = useState<PickedLocation>({
    address: user?.orgName ? `${user.orgName}, ${user.city}` : "",
    lat: user?.homeLat ?? DEFAULT_CENTER.lat,
    lng: user?.homeLng ?? DEFAULT_CENTER.lng,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const input = {
      title,
      servingsNeeded: servings.trim() === "" ? Number.NaN : Number(servings),
      neededBy: fromLocalInput(neededBy),
      foodType: foodType || undefined,
      location: where,
      notes,
    };
    const parsed = CreateRequestInput.safeParse(input);
    const errs = parsed.success ? {} : fieldErrors(parsed.error, t);
    if (parsed.success && new Date(parsed.data.neededBy).getTime() <= Date.now()) errs.neededBy = t("v.future");
    setErrors(errs);
    if (!parsed.success || Object.keys(errs).length) return;
    setBusy(true);
    try {
      const r = await api.requests.create(input);
      onCreated(r.request);
    } catch (err) {
      if (isApiError(err) && err.status === 400) setErrors(apiFieldErrors(err.details, t));
      setFormError(errorMessage(err, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card form" onSubmit={submit} noValidate>
      <h2 className="section-title">{t("request.newTitle")}</h2>
      {formError && <Alert tone="error">{formError}</Alert>}
      <Field label={t("request.what")} hint={t("request.whatHint")} error={errors.title}>
        {(p) => <input {...p} value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} />}
      </Field>
      <div className="grid-2">
        <Field label={t("request.servings")} error={errors.servingsNeeded}>
          {(p) => <input {...p} type="number" inputMode="numeric" min={1} max={5000} value={servings} onChange={(e) => setServings(e.target.value)} />}
        </Field>
        <Field label={t("request.by")} error={errors.neededBy}>
          {(p) => <input {...p} type="datetime-local" value={neededBy} onChange={(e) => setNeededBy(e.target.value)} />}
        </Field>
      </div>
      <Field label={t("request.foodType")} optional>
        {(p) => (
          <select {...p} value={foodType} onChange={(e) => setFoodType(e.target.value as FoodType | "")}>
            <option value="">{t("request.anyFood")}</option>
            {FOOD_TYPES.map((ft) => (
              <option key={ft} value={ft}>
                {t(`foodType.${ft}`)}
              </option>
            ))}
          </select>
        )}
      </Field>
      <LocationPicker value={where} onChange={setWhere} addressLabel={t("request.where")} addressError={errors["location.address"]} />
      <Field label={t("request.notes")} hint={t("request.notesHint")} error={errors.notes} optional>
        {(p) => <textarea {...p} rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />}
      </Field>
      <div className="btn-row">
        <button type="submit" className="btn btn-primary btn-grow" disabled={busy}>
          {busy ? t("common.wait") : t("request.submit")}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          {t("common.cancel")}
        </button>
      </div>
    </form>
  );
}

function MyRequestItem({ request, onChanged }: { request: FoodRequest; onChanged: () => void }) {
  const api = useApi();
  const { t } = useI18n();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <RequestCard request={request}>
      {request.status === "open" &&
        (confirming ? (
          <InlineConfirm
            title={t("request.closeQ")}
            confirmLabel={t("request.closeYes")}
            cancelLabel={t("common.keep")}
            busy={busy}
            onCancel={() => setConfirming(false)}
            onConfirm={async () => {
              setBusy(true);
              try {
                await api.requests.close(request.id);
                onChanged();
              } catch (e) {
                setError(errorMessage(e, t));
              } finally {
                setBusy(false);
                setConfirming(false);
              }
            }}
          >
            <p className="muted small">{t("request.closeBody")}</p>
          </InlineConfirm>
        ) : (
          <button type="button" className="btn btn-small btn-outline" onClick={() => setConfirming(true)}>
            {t("request.close")}
          </button>
        ))}
      {error && <p className="field-error" role="alert">{error}</p>}
    </RequestCard>
  );
}

export default function NgoRequests() {
  const api = useApi();
  const { t } = useI18n();
  const { user } = useAuth();
  const [showForm, setShowForm] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const { data, error, loading, reload } = useQuery(() => api.me.requests(), "my-requests", { pollMs: 60_000 });
  const requests = data?.requests ?? [];
  const open = requests.filter((r) => r.status === "open");
  const closed = requests.filter((r) => r.status !== "open");

  return (
    <div className="page">
      <div className="page-head">
        <h1>{t("request.title")}</h1>
        {!showForm && (
          <button type="button" className="btn btn-primary" onClick={() => { setShowForm(true); setNotice(null); }}>
            <Icon name="plus" /> {t("request.new")}
          </button>
        )}
      </div>
      <p className="muted">{t("request.lead")}</p>
      {user && !user.verified && <Alert tone="info">{t("request.verifyNudge")}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      {showForm && (
        <NewRequestForm
          onCancel={() => setShowForm(false)}
          onCreated={() => {
            setShowForm(false);
            setNotice(t("request.created"));
            void reload(true);
          }}
        />
      )}
      {loading && !data ? (
        <SkeletonList count={2} />
      ) : error && !data ? (
        <ErrorState error={error} onRetry={() => reload()} />
      ) : requests.length === 0 ? (
        !showForm && (
          <EmptyState icon="hands" title={t("request.emptyTitle")}>
            {t("request.emptyBody")}
          </EmptyState>
        )
      ) : (
        <>
          <section aria-labelledby="open-h">
            <h2 id="open-h" className="section-title">
              {t("request.open")} <span className="count">{open.length}</span>
            </h2>
            {open.length === 0 ? <p className="muted">{t("request.noneOpen")}</p> : (
              <div className="card-list" data-reveal="stagger">{open.map((r) => <MyRequestItem key={r.id} request={r} onChanged={() => reload(true)} />)}</div>
            )}
          </section>
          {closed.length > 0 && (
            <section aria-labelledby="closed-h">
              <h2 id="closed-h" className="section-title">
                {t("request.finished")} <span className="count">{closed.length}</span>
              </h2>
              <div className="card-list" data-reveal="stagger">{closed.map((r) => <MyRequestItem key={r.id} request={r} onChanged={() => reload(true)} />)}</div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
