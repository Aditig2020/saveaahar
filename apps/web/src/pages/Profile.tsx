import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { UpdateMeInput, VerificationInput, type User } from "@saveaahar/shared";
import { useApi } from "../api/context";
import { Alert } from "../components/Feedback";
import { Field } from "../components/Field";
import { Icon } from "../components/Icon";
import { VerifiedBadge } from "../components/ListingBits";
import { PickerMap } from "../components/Maps";
import { useAuth } from "../hooks/useAuth";
import { useGeolocation } from "../hooks/useGeolocation";
import { useI18n, type Lang } from "../i18n";
import { errorMessage, isApiError } from "../lib/errors";
import { DEFAULT_CENTER, type LatLng } from "../lib/geo";
import { apiFieldErrors, fieldErrors } from "../lib/validation";
import "../styles/screens/profile.css";

function VerificationForm({ user }: { user: User }) {
  const api = useApi();
  const { t } = useI18n();
  const [reg, setReg] = useState("");
  const [fssai, setFssai] = useState("");
  const [website, setWebsite] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  if (user.verified) {
    return (
      <section className="card stack-sm">
        <h2 className="section-title">{t("verify.title")}</h2>
        <p>
          <VerifiedBadge verified /> {t("verify.done")}
        </p>
      </section>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const input = {
      registrationNumber: reg,
      fssaiNumber: fssai.trim() || undefined,
      website: website.trim() || undefined,
      note,
    };
    const parsed = VerificationInput.safeParse(input);
    setErrors(parsed.success ? {} : fieldErrors(parsed.error, t));
    if (!parsed.success) return;
    setBusy(true);
    try {
      await api.me.requestVerification(input);
      setSent(true);
    } catch (err) {
      if (isApiError(err) && err.status === 400) setErrors(apiFieldErrors(err.details, t));
      setFormError(errorMessage(err, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card form" onSubmit={submit} noValidate>
      <h2 className="section-title">{t("verify.title")}</h2>
      <p className="muted">{user.role === "ngo" ? t("verify.leadNgo") : t("verify.leadDonor")}</p>
      {sent ? (
        <Alert tone="success">{t("verify.sent")}</Alert>
      ) : (
        <>
          {formError && <Alert tone="error">{formError}</Alert>}
          <Field label={t("verify.reg")} hint={user.role === "ngo" ? t("verify.regHintNgo") : t("verify.regHintDonor")} error={errors.registrationNumber}>
            {(p) => <input {...p} value={reg} onChange={(e) => setReg(e.target.value)} />}
          </Field>
          <Field label={t("verify.fssai")} hint={t("verify.fssaiHint")} error={errors.fssaiNumber} optional>
            {(p) => <input {...p} inputMode="numeric" maxLength={14} value={fssai} onChange={(e) => setFssai(e.target.value.replace(/\D/g, ""))} />}
          </Field>
          <Field label={t("verify.website")} hint={t("verify.websiteHint")} error={errors.website} optional>
            {(p) => <input {...p} type="url" inputMode="url" placeholder="https://" value={website} onChange={(e) => setWebsite(e.target.value)} />}
          </Field>
          <Field label={t("verify.note")} error={errors.note} optional>
            {(p) => <textarea {...p} rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />}
          </Field>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? t("common.wait") : t("verify.submit")}
          </button>
        </>
      )}
    </form>
  );
}

export default function Profile() {
  const api = useApi();
  const { t, setLang } = useI18n();
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const geo = useGeolocation();
  const u = user!;
  const [form, setForm] = useState({ name: u.name, phone: u.phone ?? "", city: u.city, lang: u.lang as Lang, radius: u.notifyRadiusKm });
  const [home, setHome] = useState<LatLng | null>(u.homeLat !== null && u.homeLng !== null ? { lat: u.homeLat, lng: u.homeLng } : null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    const input = {
      name: form.name,
      phone: form.phone.trim() ? form.phone : null,
      city: form.city,
      lang: form.lang,
      homeLat: home?.lat ?? null,
      homeLng: home?.lng ?? null,
      notifyRadiusKm: form.radius,
    };
    const parsed = UpdateMeInput.safeParse(input);
    setErrors(parsed.success ? {} : fieldErrors(parsed.error, t));
    if (!parsed.success) return;
    setBusy(true);
    try {
      const r = await api.me.update(input);
      setUser(r.user);
      setLang(r.user.lang);
      setMsg({ tone: "success", text: t("profile.saved") });
    } catch (err) {
      setMsg({ tone: "error", text: errorMessage(err, t) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page page-narrow">
      <div className="page-head">
        <h1>{t("profile.title")}</h1>
        <span className="chip">{t(`role.${u.role}`)}</span>
      </div>
      <p className="muted">
        {u.email}
        {u.orgName ? ` · ${u.orgName}` : ""} <VerifiedBadge verified={u.verified} />
      </p>

      <form className="card form" onSubmit={save} noValidate>
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
        <Field label={t("signup.name")} error={errors.name}>
          {(p) => <input {...p} autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}
        </Field>
        <Field label={t("signup.phone")} hint={t("signup.phoneHint")} error={errors.phone} optional>
          {(p) => <input {...p} type="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />}
        </Field>
        <Field label={t("signup.city")} error={errors.city}>
          {(p) => <input {...p} autoComplete="address-level2" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />}
        </Field>
        <Field label={t("profile.language")}>
          {(p) => (
            <select {...p} value={form.lang} onChange={(e) => setForm({ ...form, lang: e.target.value as Lang })}>
              <option value="en" lang="en">English</option>
              <option value="hi" lang="hi">हिंदी</option>
            </select>
          )}
        </Field>

        <fieldset className="field">
          <legend className="field-label">{t("profile.home")}</legend>
          <p className="field-hint">{t("profile.homeHint")}</p>
          <div className="btn-row">
            <button
              type="button"
              className="btn btn-outline btn-small"
              disabled={geo.status === "asking"}
              onClick={async () => {
                const p = await geo.request();
                if (p) setHome(p);
              }}
            >
              <Icon name="target" size={16} /> {geo.status === "asking" ? t("location.finding") : t("location.useMine")}
            </button>
            {!home && (
              <button type="button" className="btn btn-ghost btn-small" onClick={() => setHome(DEFAULT_CENTER)}>
                <Icon name="pin" size={16} /> {t("profile.setOnMap")}
              </button>
            )}
            {home && (
              <button type="button" className="btn btn-ghost btn-small" onClick={() => setHome(null)}>
                {t("profile.clearHome")}
              </button>
            )}
          </div>
          <p className="field-hint" aria-live="polite">
            {geo.status === "denied" && t("location.denied")}
            {geo.status === "unavailable" && t("location.unavailable")}
          </p>
          {home && <PickerMap value={home} onChange={setHome} label={t("profile.homeMap")} />}
        </fieldset>

        <Field label={t("profile.radius", { n: form.radius })} hint={t("profile.radiusHint")} error={errors.notifyRadiusKm}>
          {(p) => (
            <input {...p} type="range" min={1} max={50} step={1} value={form.radius} onChange={(e) => setForm({ ...form, radius: Number(e.target.value) })} />
          )}
        </Field>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? t("common.wait") : t("profile.save")}
        </button>
      </form>

      {(u.role === "ngo" || u.role === "donor") && <VerificationForm user={u} />}

      <button
        type="button"
        className="btn btn-ghost btn-block"
        onClick={async () => {
          await logout();
          navigate("/");
        }}
      >
        <Icon name="logout" /> {t("auth.signOut")}
      </button>
    </div>
  );
}
