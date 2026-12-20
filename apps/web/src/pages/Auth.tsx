import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { DONOR_KINDS, ForgotPasswordInput, LoginInput, ResetPasswordInput, SignupInput, VerifyEmailInput, type DonorKind } from "@saveaahar/shared";
import { IS_MOCK } from "../api/client";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "../api/mockSeed";
import { Alert } from "../components/Feedback";
import { Field } from "../components/Field";
import { Icon, type IconName } from "../components/Icon";
import { useApi } from "../api/context";
import { useAuth } from "../hooks/useAuth";
import { useI18n, type MessageKey } from "../i18n";
import { errorMessage, isApiError } from "../lib/errors";
import { apiFieldErrors, fieldErrors } from "../lib/validation";
import { roleHome } from "../navigation";

type SignupRole = "donor" | "volunteer" | "ngo";

const ROLE_CARDS: { role: SignupRole; icon: IconName; title: MessageKey; body: MessageKey }[] = [
  { role: "donor", icon: "bag", title: "role.donor", body: "signup.donorBody" },
  { role: "volunteer", icon: "truck", title: "role.volunteer", body: "signup.volunteerBody" },
  { role: "ngo", icon: "hands", title: "role.ngo", body: "signup.ngoBody" },
];

/** Only accept same-site paths for ?next= so the sign-in page can't send people elsewhere. */
function safeNext(next: string | null): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return null;
  return next;
}

export function SignIn() {
  const { t } = useI18n();
  const { login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const parsed = LoginInput.safeParse({ email, password });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error, t));
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const user = await login(parsed.data);
      navigate(safeNext(params.get("next")) ?? roleHome(user.role), { replace: true });
    } catch (err) {
      setFormError(errorMessage(err, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page page-narrow auth">
      <h1>{t("auth.signInTitle")}</h1>
      <p className="muted">{t("auth.signInLead")}</p>
      <form className="card form" onSubmit={onSubmit} noValidate>
        {formError && <Alert tone="error">{formError}</Alert>}
        <Field label={t("auth.email")} error={errors.email}>
          {(p) => <input {...p} type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />}
        </Field>
        <Field label={t("auth.password")} error={errors.password}>
          {(p) => <input {...p} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
        </Field>
        <p className="small auth-forgot">
          <Link to={email ? `/forgot-password?email=${encodeURIComponent(email)}` : "/forgot-password"}>{t("auth.forgot")}</Link>
        </p>
        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
          {busy ? t("common.wait") : t("auth.signIn")}
        </button>
        <p className="center">
          {t("auth.noAccount")} <Link to="/signup">{t("auth.join")}</Link>
        </p>
      </form>
      {IS_MOCK && (
        <div className="card demo-box">
          <p className="small">
            <strong>{t("mock.demoAccounts")}</strong> {t("mock.demoPassword", { pw: DEMO_PASSWORD })}
          </p>
          <div className="chip-row">
            {DEMO_ACCOUNTS.map((a) => (
              <button
                key={a.email}
                type="button"
                className="chip chip-button"
                onClick={() => {
                  setEmail(a.email);
                  setPassword(DEMO_PASSWORD);
                }}
              >
                {t(`role.${a.role}`)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function SignUp() {
  const { t, lang } = useI18n();
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initialRole = params.get("role");
  const [role, setRole] = useState<SignupRole | null>(
    initialRole === "donor" || initialRole === "volunteer" || initialRole === "ngo" ? initialRole : null,
  );
  const [form, setForm] = useState({ name: "", email: "", password: "", phone: "", city: "", orgName: "" });
  const [donorKind, setDonorKind] = useState<DonorKind>("restaurant");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const needsOrg = role === "ngo" || (role === "donor" && donorKind !== "household");
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!role) {
      setErrors({ role: t("signup.pickRole") });
      return;
    }
    const input = {
      name: form.name,
      email: form.email,
      password: form.password,
      role,
      phone: form.phone.trim() || undefined,
      city: form.city,
      orgName: needsOrg ? form.orgName : undefined,
      donorKind: role === "donor" ? donorKind : undefined,
      lang,
    };
    const parsed = SignupInput.safeParse(input);
    const errs = parsed.success ? {} : fieldErrors(parsed.error, t);
    if (needsOrg && !form.orgName.trim()) errs.orgName = t("v.required");
    setErrors(errs);
    if (!parsed.success || Object.keys(errs).length) return;
    setBusy(true);
    try {
      const user = await signup(input);
      navigate(user.role === "donor" ? "/donate/new" : roleHome(user.role), { replace: true });
    } catch (err) {
      if (isApiError(err) && err.status === 400) setErrors(apiFieldErrors(err.details, t));
      setFormError(errorMessage(err, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page page-narrow auth">
      <h1>{t("signup.title")}</h1>
      <p className="muted">{t("signup.lead")}</p>
      <form className="form" onSubmit={onSubmit} noValidate>
        <fieldset className="role-cards">
          <legend className="field-label">{t("signup.whoAreYou")}</legend>
          {ROLE_CARDS.map((c) => (
            <label key={c.role} className={role === c.role ? "role-card is-selected" : "role-card"}>
              <input type="radio" name="role" value={c.role} checked={role === c.role} onChange={() => setRole(c.role)} className="sr-only" />
              <span className={`role-icon role-icon-${c.role}`} aria-hidden="true">
                <Icon name={c.icon} size={26} />
              </span>
              <span>
                <span className="role-title">{t(c.title)}</span>
                <span className="role-body">{t(c.body)}</span>
              </span>
              <span className="role-check" aria-hidden="true">
                <Icon name="check" size={18} />
              </span>
            </label>
          ))}
          {errors.role && <p className="field-error">{errors.role}</p>}
        </fieldset>

        {role && (
          <div className="card form">
            {formError && <Alert tone="error">{formError}</Alert>}
            {role === "donor" && (
              <fieldset className="field">
                <legend className="field-label">{t("signup.donorKind")}</legend>
                <div className="chip-row">
                  {DONOR_KINDS.map((k) => (
                    <label key={k} className={donorKind === k ? "chip chip-pick is-on" : "chip chip-pick"}>
                      <input type="radio" name="donorKind" className="sr-only" checked={donorKind === k} onChange={() => setDonorKind(k)} />
                      {t(`donorKind.${k}`)}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            {needsOrg && (
              <Field label={role === "ngo" ? t("signup.ngoName") : t("signup.orgName")} error={errors.orgName}>
                {(p) => <input {...p} autoComplete="organization" value={form.orgName} onChange={set("orgName")} />}
              </Field>
            )}
            <Field label={t("signup.name")} error={errors.name}>
              {(p) => <input {...p} autoComplete="name" value={form.name} onChange={set("name")} />}
            </Field>
            <Field label={t("auth.email")} error={errors.email}>
              {(p) => <input {...p} type="email" autoComplete="email" inputMode="email" value={form.email} onChange={set("email")} />}
            </Field>
            <Field label={t("auth.password")} hint={t("signup.passwordHint")} error={errors.password}>
              {(p) => <input {...p} type="password" autoComplete="new-password" value={form.password} onChange={set("password")} />}
            </Field>
            <Field label={t("signup.phone")} hint={t("signup.phoneHint")} error={errors.phone} optional>
              {(p) => <input {...p} type="tel" autoComplete="tel" inputMode="tel" value={form.phone} onChange={set("phone")} />}
            </Field>
            <Field label={t("signup.city")} error={errors.city}>
              {(p) => <input {...p} autoComplete="address-level2" placeholder="Aligarh" value={form.city} onChange={set("city")} />}
            </Field>
            <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
              {busy ? t("common.wait") : t("signup.submit")}
            </button>
          </div>
        )}
        <p className="center">
          {t("auth.haveAccount")} <Link to="/signin">{t("auth.signIn")}</Link>
        </p>
      </form>
    </div>
  );
}

/** Seconds left before another code can be asked for, counting down once a second. */
function useCountdown(): [number, (seconds: number) => void] {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (left <= 0) return;
    const id = window.setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [left]);
  return [left, setLeft];
}

const retryAfter = (err: unknown): number | null => {
  if (!isApiError(err) || err.code !== "code_cooldown") return null;
  const s = (err.details as { retryAfterSeconds?: number } | undefined)?.retryAfterSeconds;
  return typeof s === "number" && s > 0 ? s : 60;
};

function CodeField({ value, onChange, error }: { value: string; onChange: (v: string) => void; error?: string }) {
  const { t } = useI18n();
  return (
    <Field label={t("emailCode.code")} hint={t("emailCode.codeHint")} error={error}>
      {(p) => (
        <input
          {...p}
          className="code-input mono"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]*"
          maxLength={7}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </Field>
  );
}

/** After joining: type the 6-digit code we emailed. Pages that change things send people here first. */
export function VerifyEmail() {
  const { t } = useI18n();
  const { user, loading, needsEmailCode, verifyEmail, sendEmailCode, logout } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useCountdown();

  if (loading) return null;
  if (!user) return <Navigate to="/signin" replace />;
  const next = safeNext(params.get("next")) ?? (user.role === "donor" ? "/donate/new" : roleHome(user.role));
  if (!needsEmailCode) return <Navigate to={next} replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setNotice(null);
    const parsed = VerifyEmailInput.safeParse({ code });
    if (!parsed.success) {
      setError(t("v.code"));
      return;
    }
    setError(undefined);
    setBusy(true);
    try {
      await verifyEmail(parsed.data.code);
      navigate(next, { replace: true });
    } catch (err) {
      setFormError(errorMessage(err, t));
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setFormError(null);
    setNotice(null);
    try {
      await sendEmailCode();
      setNotice(t("emailCode.sent", { email: user!.email }));
      setWait(60);
    } catch (err) {
      const s = retryAfter(err);
      if (s) setWait(s);
      else setFormError(errorMessage(err, t));
    }
  }

  return (
    <div className="page page-narrow auth">
      <h1>{t("emailCode.title")}</h1>
      <p className="muted">{t("emailCode.lead", { email: user.email })}</p>
      <form className="card form" onSubmit={onSubmit} noValidate>
        {formError && <Alert tone="error">{formError}</Alert>}
        {notice && <Alert tone="success">{notice}</Alert>}
        <CodeField value={code} onChange={setCode} error={error} />
        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
          {busy ? t("common.wait") : t("emailCode.submit")}
        </button>
        <p className="center small">
          {wait > 0 ? (
            <span className="muted" aria-live="polite">{t("emailCode.resendIn", { seconds: wait })}</span>
          ) : (
            <button type="button" className="btn-link" onClick={resend}>
              {t("emailCode.resend")}
            </button>
          )}
        </p>
        <p className="center small">
          {t("emailCode.wrongEmail")}{" "}
          <button
            type="button"
            className="btn-link"
            onClick={() => {
              // Leave first: once signed out, this page would send people to sign in instead.
              navigate("/signup", { replace: true });
              void logout();
            }}
          >
            {t("emailCode.startOver")}
          </button>
        </p>
      </form>
    </div>
  );
}

/** Forgot password: email -> 6-digit code + new password -> signed in. */
export function ForgotPassword() {
  const { t } = useI18n();
  const api = useApi();
  const { resetPassword } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function sendCode(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const parsed = ForgotPasswordInput.safeParse({ email });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error, t));
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await api.auth.forgotPassword(parsed.data);
      setEmail(parsed.data.email);
      setStep("code");
    } catch (err) {
      setFormError(errorMessage(err, t));
    } finally {
      setBusy(false);
    }
  }

  async function reset(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const parsed = ResetPasswordInput.safeParse({ email, code, password });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error, t));
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const user = await resetPassword(parsed.data);
      navigate(roleHome(user.role), { replace: true });
    } catch (err) {
      setFormError(errorMessage(err, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page page-narrow auth">
      <h1>{t("forgot.title")}</h1>
      {step === "email" ? (
        <>
          <p className="muted">{t("forgot.lead")}</p>
          <form className="card form" onSubmit={sendCode} noValidate>
            {formError && <Alert tone="error">{formError}</Alert>}
            <Field label={t("auth.email")} error={errors.email}>
              {(p) => <input {...p} type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />}
            </Field>
            <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
              {busy ? t("common.wait") : t("forgot.send")}
            </button>
          </form>
        </>
      ) : (
        <>
          <p className="muted">{t("forgot.codeLead", { email })}</p>
          <form className="card form" onSubmit={reset} noValidate>
            {formError && <Alert tone="error">{formError}</Alert>}
            <CodeField value={code} onChange={setCode} error={errors.code} />
            <Field label={t("forgot.newPassword")} hint={t("signup.passwordHint")} error={errors.password}>
              {(p) => <input {...p} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
            </Field>
            <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
              {busy ? t("common.wait") : t("forgot.submit")}
            </button>
            <p className="center small">
              <button
                type="button"
                className="btn-link"
                onClick={() => {
                  setStep("email");
                  setCode("");
                  setFormError(null);
                }}
              >
                {t("forgot.otherEmail")}
              </button>
            </p>
          </form>
        </>
      )}
      <p className="center">
        <Link to="/signin">{t("forgot.back")}</Link>
      </p>
    </div>
  );
}
