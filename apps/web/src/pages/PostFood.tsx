import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { CreateListingInput, FOOD_CATEGORIES, FOOD_TYPES, type FoodCategory, type FoodType } from "@saveaahar/shared";
import { useApi } from "../api/context";
import { Alert } from "../components/Feedback";
import { Field } from "../components/Field";
import { Icon } from "../components/Icon";
import { FoodTypeMark } from "../components/ListingBits";
import { LocationPicker, type PickedLocation } from "../components/LocationPicker";
import { PhotoPicker } from "../components/PhotoPicker";
import { useAuth } from "../hooks/useAuth";
import { useI18n, type MessageKey } from "../i18n";
import { fromLocalInput, toLocalInput } from "../i18n/format";
import { errorMessage, isApiError } from "../lib/errors";
import { DEFAULT_CENTER } from "../lib/geo";
import { apiFieldErrors, fieldErrors } from "../lib/validation";

import { ALLERGEN_KEYS as ALLERGENS } from "../lib/allergens";
import "../styles/screens/post.css";
const CHECKS = ["keptCovered", "keptAtSafeTemp", "noSpoilage", "hygienicContainers"] as const;
type CheckKey = (typeof CHECKS)[number];

const STEPS: { title: MessageKey; fields: string[] }[] = [
  { title: "post.step1", fields: ["title", "description", "foodType", "category", "servings"] },
  { title: "post.step2", fields: ["safety"] },
  { title: "post.step3", fields: ["location", "pickupFrom", "pickupUntil", "bestBefore", "photos", "showPhoneToVolunteer"] },
];

const stepOf = (path: string) => STEPS.findIndex((s) => s.fields.some((f) => path === f || path.startsWith(`${f}.`)));

export default function PostFood() {
  const api = useApi();
  const { t } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  const now = Date.now();
  const [step, setStep] = useState(0);
  const [what, setWhat] = useState({ title: "", description: "", foodType: "veg" as FoodType, category: "cooked" as FoodCategory, servings: "" });
  const [safety, setSafety] = useState({
    preparedAt: toLocalInput(new Date(now - 60 * 60_000).toISOString()),
    keptCovered: false,
    keptAtSafeTemp: false,
    noSpoilage: false,
    hygienicContainers: false,
    allergens: [] as string[],
  });
  const [where, setWhere] = useState<PickedLocation>({
    address: "",
    lat: user?.homeLat ?? DEFAULT_CENTER.lat,
    lng: user?.homeLng ?? DEFAULT_CENTER.lng,
  });
  const [times, setTimes] = useState({
    pickupFrom: toLocalInput(new Date(now).toISOString()),
    pickupUntil: toLocalInput(new Date(now + 2 * 3600_000).toISOString()),
    bestBefore: toLocalInput(new Date(now + 4 * 3600_000).toISOString()),
  });
  const [photos, setPhotos] = useState<string[]>([]);
  const [showPhone, setShowPhone] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  const input = (): CreateListingInput => ({
    title: what.title,
    description: what.description,
    foodType: what.foodType,
    category: what.category,
    servings: what.servings.trim() === "" ? Number.NaN : Number(what.servings),
    pickupFrom: fromLocalInput(times.pickupFrom),
    pickupUntil: fromLocalInput(times.pickupUntil),
    bestBefore: fromLocalInput(times.bestBefore),
    location: { address: where.address, lat: where.lat, lng: where.lng },
    photos,
    safety: { ...safety, preparedAt: fromLocalInput(safety.preparedAt) },
    showPhoneToVolunteer: showPhone,
  });

  const cookedMissingChecks = what.category === "cooked" && CHECKS.some((c) => !safety[c]);

  /** Validate with the shared schema; return the errors that belong to steps up to `upTo`. */
  function validate(upTo: number): Record<string, string> {
    const r = CreateListingInput.safeParse(input());
    const all = r.success ? {} : fieldErrors(r.error, t);
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(all)) if (stepOf(k) !== -1 && stepOf(k) <= upTo) out[k] = v;
    if (upTo >= 1 && cookedMissingChecks) out.safety = t("safety.cookedNeedsAll");
    if (upTo >= 1 && !safety.preparedAt) out["safety.preparedAt"] = t("v.required");
    if (upTo >= 2 && fromLocalInput(times.pickupUntil) && new Date(fromLocalInput(times.pickupUntil)).getTime() <= Date.now()) {
      out.pickupUntil ??= t("v.pickupFuture");
    }
    return out;
  }

  function next() {
    const errs = validate(step);
    setErrors(errs);
    if (Object.keys(errs).length === 0) setStep((s) => s + 1);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (step < 2) {
      next();
      return;
    }
    setFormError(null);
    const errs = validate(2);
    setErrors(errs);
    const firstBad = Math.min(...Object.keys(errs).map(stepOf).filter((s) => s >= 0));
    if (Number.isFinite(firstBad)) {
      if (firstBad < step) setStep(firstBad);
      return;
    }
    setBusy(true);
    try {
      const res = await api.listings.create(input());
      navigate(`/listings/${res.listing.id}`, { state: { matchedRequests: res.matchedRequests, justPosted: true } });
    } catch (err) {
      if (isApiError(err) && err.status === 400) setErrors(apiFieldErrors(err.details, t));
      setFormError(errorMessage(err, t));
    } finally {
      setBusy(false);
    }
  }

  const toggleAllergen = (a: string) =>
    setSafety((s) => ({ ...s, allergens: s.allergens.includes(a) ? s.allergens.filter((x) => x !== a) : [...s.allergens, a] }));

  return (
    <div className="page page-narrow">
      <h1>{t("post.title")}</h1>
      <ol className="wizard-steps" aria-label={t("post.progress")}>
        {STEPS.map((s, i) => (
          <li key={s.title} className={i < step ? "is-done" : i === step ? "is-current" : undefined} aria-current={i === step ? "step" : undefined}>
            <span className="wizard-num">{i < step ? <Icon name="check" size={14} /> : i + 1}</span>
            <span className="wizard-label">{t(s.title)}</span>
          </li>
        ))}
      </ol>

      <form className="card form wizard" onSubmit={submit} noValidate>
        <h2 ref={headingRef} tabIndex={-1} className="wizard-title">
          {t("post.stepOf", { n: step + 1, total: 3 })}: {t(STEPS[step]!.title)}
        </h2>
        {formError && <Alert tone="error">{formError}</Alert>}

        {step === 0 && (
          <>
            <Field label={t("post.foodTitle")} hint={t("post.foodTitleHint")} error={errors.title}>
              {(p) => <input {...p} value={what.title} maxLength={100} onChange={(e) => setWhat({ ...what, title: e.target.value })} />}
            </Field>
            <fieldset className="field">
              <legend className="field-label">{t("post.foodType")}</legend>
              <div className="chip-row">
                {FOOD_TYPES.map((ft) => (
                  <label key={ft} className={what.foodType === ft ? "chip chip-pick is-on" : "chip chip-pick"}>
                    <input type="radio" name="foodType" className="sr-only" checked={what.foodType === ft} onChange={() => setWhat({ ...what, foodType: ft })} />
                    <FoodTypeMark type={ft} />
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="field">
              <legend className="field-label">{t("post.category")}</legend>
              <div className="chip-row">
                {FOOD_CATEGORIES.map((c) => (
                  <label key={c} className={what.category === c ? "chip chip-pick is-on" : "chip chip-pick"}>
                    <input type="radio" name="category" className="sr-only" checked={what.category === c} onChange={() => setWhat({ ...what, category: c })} />
                    {t(`category.${c}`)}
                  </label>
                ))}
              </div>
            </fieldset>
            <Field label={t("post.servings")} hint={t("post.servingsHint")} error={errors.servings}>
              {(p) => (
                <input {...p} type="number" inputMode="numeric" min={1} max={5000} className="input-short" value={what.servings} onChange={(e) => setWhat({ ...what, servings: e.target.value })} />
              )}
            </Field>
            <Field label={t("post.description")} hint={t("post.descriptionHint")} error={errors.description} optional>
              {(p) => <textarea {...p} rows={3} maxLength={1000} value={what.description} onChange={(e) => setWhat({ ...what, description: e.target.value })} />}
            </Field>
          </>
        )}

        {step === 1 && (
          <>
            <p className="muted">{what.category === "cooked" ? t("safety.introCooked") : t("safety.introOther")}</p>
            <Field label={t("safety.preparedAt")} error={errors["safety.preparedAt"]}>
              {(p) => <input {...p} type="datetime-local" value={safety.preparedAt} onChange={(e) => setSafety({ ...safety, preparedAt: e.target.value })} />}
            </Field>
            <fieldset className={errors.safety ? "field has-error" : "field"} aria-describedby={errors.safety ? "safety-err" : undefined}>
              <legend className="field-label">{t("safety.checks")}</legend>
              <div className="checklist">
                {CHECKS.map((c: CheckKey) => (
                  <label key={c} className={safety[c] ? "check-item is-on" : "check-item"}>
                    <input type="checkbox" checked={safety[c]} onChange={(e) => setSafety({ ...safety, [c]: e.target.checked })} />
                    <span className="check-box" aria-hidden="true">
                      <Icon name="check" size={16} />
                    </span>
                    <span>
                      <span className="check-title">{t(`safety.${c}`)}</span>
                      <span className="check-hint">{t(`safety.${c}Hint`)}</span>
                    </span>
                  </label>
                ))}
              </div>
              {errors.safety && (
                <div id="safety-err" className="kind-note" role="alert">
                  <p className="field-error">{errors.safety}</p>
                  <p className="muted small">{t("safety.whyCooked")}</p>
                </div>
              )}
            </fieldset>
            <fieldset className="field">
              <legend className="field-label">{t("safety.allergens")}</legend>
              <p className="field-hint">{t("safety.allergensHint")}</p>
              <div className="chip-row">
                {ALLERGENS.map((a) => (
                  <button key={a} type="button" className={safety.allergens.includes(a) ? "chip chip-pick is-on" : "chip chip-pick"} aria-pressed={safety.allergens.includes(a)} onClick={() => toggleAllergen(a)}>
                    {t(`allergen.${a}`)}
                  </button>
                ))}
              </div>
            </fieldset>
          </>
        )}

        {step === 2 && (
          <>
            <LocationPicker
              value={where}
              onChange={setWhere}
              addressLabel={t("post.pickupAddress")}
              addressError={errors["location.address"]}
              pinError={errors["location.lat"] ?? errors["location.lng"]}
            />
            <div className="grid-2">
              <Field label={t("post.pickupFrom")} error={errors.pickupFrom}>
                {(p) => <input {...p} type="datetime-local" value={times.pickupFrom} onChange={(e) => setTimes({ ...times, pickupFrom: e.target.value })} />}
              </Field>
              <Field label={t("post.pickupUntil")} error={errors.pickupUntil}>
                {(p) => <input {...p} type="datetime-local" value={times.pickupUntil} onChange={(e) => setTimes({ ...times, pickupUntil: e.target.value })} />}
              </Field>
            </div>
            <Field label={t("post.bestBefore")} hint={t("post.bestBeforeHint")} error={errors.bestBefore}>
              {(p) => <input {...p} type="datetime-local" value={times.bestBefore} onChange={(e) => setTimes({ ...times, bestBefore: e.target.value })} />}
            </Field>
            <PhotoPicker photos={photos} onChange={setPhotos} />
            <label className="check-inline">
              <input type="checkbox" checked={showPhone} onChange={(e) => setShowPhone(e.target.checked)} />
              <span>{user?.phone ? t("post.showPhone") : t("post.showPhoneNone")}</span>
            </label>
          </>
        )}

        <div className="btn-row wizard-nav">
          {step > 0 && (
            <button type="button" className="btn btn-ghost" onClick={() => { setErrors({}); setStep(step - 1); }}>
              <Icon name="back" /> {t("common.back")}
            </button>
          )}
          <button type="submit" className="btn btn-primary btn-grow" disabled={busy}>
            {step < 2 ? (
              <>
                {t("common.next")} <Icon name="arrow" />
              </>
            ) : busy ? (
              t("common.wait")
            ) : (
              t("post.submit")
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
