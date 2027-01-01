import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { authApi, errorMessage } from "../services/api";
import DoctorScene from "./DoctorScene";
import "./login.css";

const EMAIL_KEY = "mq_email";
const INTRO_KEY = "mq_intro";
const input =
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-900 outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-500/20";
const link =
  "cursor-pointer border-0 bg-transparent p-0 text-sm font-semibold text-cyan-700 hover:underline";

function Field({ label, ...props }) {
  return (
    <label className="grid animate-rise gap-1.5 text-sm font-semibold text-slate-700 motion-reduce:animate-none">
      {label}
      <input className={input} required {...props} />
    </label>
  );
}

export default function Login() {
  const { user, login } = useAuth();
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [show, setShow] = useState(false);
  const [help, setHelp] = useState(false);
  const [saved] = useState(() => localStorage.getItem(EMAIL_KEY) ?? "");
  const [intro, setIntro] = useState(() => !sessionStorage.getItem(INTRO_KEY));
  if (user) return <Navigate to="/" replace />;

  const submit = async (event) => {
    event.preventDefault();
    const { confirm, remember, ...form } = Object.fromEntries(new FormData(event.target));
    if (register && form.password !== confirm)
      return setError("Les mots de passe ne correspondent pas.");
    setBusy(true);
    setError("");
    try {
      if (register) await authApi.register(form);
      if (remember) localStorage.setItem(EMAIL_KEY, form.email);
      else if (!register) localStorage.removeItem(EMAIL_KEY);
      await login(form.email, form.password);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };
  const toggle = () => {
    setRegister(!register);
    setError("");
    setHelp(false);
  };
  const password = { type: show ? "text" : "password", maxLength: 128 };
  const slide = "transition-transform duration-1000 ease-in-out motion-reduce:transition-none";

  return (
    <main className="relative m-0 box-border [&_*]:box-border flex min-h-dvh w-full max-w-none flex-col overflow-x-hidden bg-white p-0 font-sans lg:flex-row">
      {intro && (
        <div
          role="status"
          aria-label="Chargement de MedQueue"
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget) {
              sessionStorage.setItem(INTRO_KEY, "1");
              setIntro(false);
            }
          }}
          className="fixed inset-0 z-50 flex animate-leave flex-col items-center justify-center gap-4 bg-slate-950 text-white motion-reduce:hidden"
        >
          <span className="grid size-20 animate-pulse place-items-center rounded-3xl bg-cyan-400 text-5xl text-slate-950">
            +
          </span>
          <strong className="text-2xl">MedQueue</strong>
          <span className="h-1 w-48 overflow-hidden rounded-full bg-white/15">
            <span className="block h-full animate-load bg-cyan-400" />
          </span>
        </div>
      )}
      <section
        className={`relative h-72 shrink-0 overflow-hidden bg-linear-to-br from-slate-950 via-blue-950 to-blue-800 text-white lg:h-auto lg:w-[55%] ${slide} ${register ? "lg:translate-x-[81.82%]" : ""}`}
      >
        <div className="relative z-10 p-6 lg:p-12">
          <p className="m-0 text-xl font-bold">
            <span className="text-cyan-300">+</span> MedQueue
          </p>
          <p className="mt-3 mb-0 max-w-sm text-lg text-blue-100 lg:text-3xl">
            Votre santé, sans l’attente inutile.
          </p>
        </div>
        <DoctorScene register={register} />
      </section>
      <section
        className={`flex flex-1 items-center justify-center p-5 lg:w-[45%] lg:flex-none ${slide} ${register ? "lg:-translate-x-[122.22%]" : ""}`}
      >
        <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl shadow-blue-950/10 sm:p-8">
          <h1
            key={String(register)}
            className="m-0 mb-6 animate-rise text-2xl font-bold text-slate-900 motion-reduce:animate-none"
          >
            {register ? "Créer un compte patient" : "Connexion à MedQueue"}
          </h1>
          <form className="grid gap-4" onSubmit={submit}>
            {register && (
              <Field
                label="Nom complet"
                name="full_name"
                minLength={2}
                maxLength={100}
                autoComplete="name"
              />
            )}
            <Field
              label="Adresse e-mail"
              name="email"
              type="email"
              autoComplete="email"
              defaultValue={saved}
            />
            <Field
              label="Mot de passe"
              name="password"
              {...password}
              minLength={register ? 8 : 1}
              autoComplete={register ? "new-password" : "current-password"}
            />
            {register && (
              <Field
                label="Confirmer le mot de passe"
                name="confirm"
                {...password}
                autoComplete="new-password"
              />
            )}
            <button
              type="button"
              aria-pressed={show}
              onClick={() => setShow(!show)}
              className={`${link} justify-self-end`}
            >
              {show ? "Masquer" : "Afficher"} le mot de passe
            </button>
            {!register && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    name="remember"
                    defaultChecked={!!saved}
                    className="size-4 accent-cyan-600"
                  />
                  Mémoriser mon e-mail
                </label>
                <button
                  type="button"
                  aria-expanded={help}
                  onClick={() => setHelp(!help)}
                  className={link}
                >
                  Mot de passe oublié ?
                </button>
              </div>
            )}
            {help && (
              <p className="m-0 rounded-xl bg-cyan-50 p-3 text-sm text-cyan-900">
                La réinitialisation en ligne n’est pas encore disponible. Contactez la réception de
                la clinique.
              </p>
            )}
            {error && (
              <p
                role="alert"
                className="m-0 animate-rise rounded-xl bg-red-50 p-3 text-sm text-red-700"
              >
                {error}
              </p>
            )}
            <button
              disabled={busy}
              className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-0 bg-cyan-700 py-3 font-bold text-white shadow-lg shadow-cyan-700/25 transition hover:-translate-y-0.5 hover:bg-cyan-800 disabled:cursor-wait disabled:opacity-60"
            >
              {busy && (
                <span className="size-4 animate-spin rounded-full border-2 border-solid border-white border-t-transparent" />
              )}
              {busy ? "Patientez…" : register ? "Créer le compte" : "Se connecter"}
            </button>
          </form>
          <p className="mb-0 mt-5 text-center">
            <button type="button" onClick={toggle} disabled={busy} className={link}>
              {register ? "J’ai déjà un compte" : "Créer un compte patient"}
            </button>
          </p>
        </div>
      </section>
    </main>
  );
}
