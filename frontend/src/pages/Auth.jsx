import { useState } from "react";
import { useAuth } from "../context/authContext";
import { errorText, register as createAccount } from "../services/api";
import DoctorScene from "./DoctorScene";
import "./login.css";

const EMAIL_KEY = "mq_email";
const INTRO_KEY = "mq_intro";
const input =
  "w-full rounded-2xl border-2 border-transparent bg-slate-50 px-5 py-3.5 text-base text-slate-900 outline-none transition placeholder:text-slate-600/50 focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-500/15";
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

export default function Auth({ mode }) {
  const { signIn, notice } = useAuth();
  const [register, setRegister] = useState(mode === "register");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [show, setShow] = useState(false);
  const [help, setHelp] = useState(false);
  const [saved] = useState(() => localStorage.getItem(EMAIL_KEY) ?? "");
  const [intro, setIntro] = useState(() => !sessionStorage.getItem(INTRO_KEY));

  const submit = async (event) => {
    event.preventDefault();
    const { confirm, remember, ...form } = Object.fromEntries(new FormData(event.target));
    if (register && form.password !== confirm)
      return setError("Les mots de passe ne correspondent pas.");
    setBusy(true);
    setError("");
    try {
      if (register) await createAccount(form);
      if (remember) localStorage.setItem(EMAIL_KEY, form.email);
      else if (!register) localStorage.removeItem(EMAIL_KEY);
      await signIn(form.email, form.password);
    } catch (e) {
      setError(errorText(e));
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
    <main className="login relative m-0 box-border [&_*]:box-border flex min-h-dvh w-full max-w-none flex-col overflow-x-hidden bg-white p-0 font-sans lg:flex-row">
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
        <div className="w-full max-w-md rounded-[2rem] bg-white/90 p-6 shadow-2xl shadow-blue-950/10 sm:p-9">
          <div className="mb-7 grid grid-cols-2 gap-1 rounded-full bg-slate-50 p-1">
            {[
              ["Connexion", false],
              ["Inscription", true],
            ].map(([label, value]) => (
              <button
                key={label}
                type="button"
                disabled={busy}
                aria-pressed={register === value}
                onClick={() => register !== value && toggle()}
                className={`cursor-pointer rounded-full border-0 py-2.5 text-sm font-bold transition ${register === value ? "bg-white text-cyan-800 shadow-md" : "bg-transparent text-slate-600"}`}
              >
                {label}
              </button>
            ))}
          </div>

          <div key={String(register)} className="mb-6 animate-rise motion-reduce:animate-none">
            <h1 className="m-0 text-3xl font-bold text-slate-900">
              {register ? "Bienvenue parmi nous" : "Ravi de vous revoir"}
            </h1>
            <p className="mt-2 mb-0 text-slate-600">
              {register
                ? "Quelques informations et votre compte est prêt."
                : "Connectez-vous pour suivre votre tour en toute tranquillité."}
            </p>
          </div>

          <form className="grid gap-4" onSubmit={submit}>
            {register && (
              <Field
                label="Comment vous appelez-vous ?"
                name="full_name"
                placeholder="Nom et prénom"
                minLength={2}
                maxLength={100}
                autoComplete="name"
              />
            )}
            <Field
              label="Votre e-mail"
              name="email"
              type="email"
              placeholder="vous@exemple.com"
              autoComplete="email"
              defaultValue={saved}
            />
            <Field
              label="Votre mot de passe"
              name="password"
              {...password}
              placeholder={register ? "8 caractères minimum" : "Saisissez votre mot de passe"}
              minLength={register ? 8 : 1}
              autoComplete={register ? "new-password" : "current-password"}
            />
            {register && (
              <Field
                label="Confirmez-le"
                name="confirm"
                {...password}
                placeholder="Le même mot de passe"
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
              <p className="m-0 rounded-2xl bg-cyan-50 p-4 text-sm text-cyan-900">
                Pas d’inquiétude. La réception de la clinique pourra vous aider.
              </p>
            )}
            {(error || notice) && (
              <p
                role="alert"
                className="m-0 animate-rise rounded-2xl bg-red-50 p-4 text-sm text-red-700"
              >
                {error || notice}
              </p>
            )}

            <button
              disabled={busy}
              className="mt-1 flex cursor-pointer items-center justify-center gap-2 rounded-full border-0 bg-cyan-700 py-4 text-base font-bold text-white shadow-lg shadow-cyan-700/20 transition hover:-translate-y-0.5 hover:bg-cyan-800 disabled:cursor-wait disabled:opacity-60"
            >
              {busy && (
                <span className="size-4 animate-spin rounded-full border-2 border-solid border-white border-t-transparent" />
              )}
              {busy ? "Un instant…" : register ? "Créer mon compte" : "Me connecter"}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
