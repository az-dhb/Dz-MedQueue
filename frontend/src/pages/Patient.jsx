import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  CalendarHeart,
  CheckCircle2,
  HeartPulse,
  Home,
  LogOut,
  PartyPopper,
  Pill,
  Ticket,
  TicketPlus,
  User,
} from "lucide-react";
import QRCode from "qrcode";
import { useAuth } from "../context/authContext";
import { useData } from "../hooks/useData";
import * as api from "../services/api";
import { time, today } from "../utils/format";
import "./login.css";

const load = () => Promise.all([api.getDays(), api.getReasons()]);
const nav = [
  ["home", "Accueil", Home],
  ["join", "Prendre un ticket", TicketPlus],
  ["queue", "Ma file", Ticket],
  ["profile", "Mon profil", User],
];
const STATUS_LABEL = {
  EN_ATTENTE: "En attente",
  APPELE: "Appelé",
  EN_CONSULTATION: "En consultation",
  TERMINE: "Terminé",
  ABSENT: "Absent",
};
const ERROR_LABEL = {
  "Can’t reach the server. It may be waking up, so try again in a minute.":
    "Le serveur ne répond pas pour le moment. Il est peut-être en cours de démarrage ; réessayez dans une minute.",
  "Incorrect email or password.": "Adresse e-mail ou mot de passe incorrect.",
  "This email is already registered.": "Cette adresse e-mail est déjà utilisée.",
  "Your session has expired.": "Votre session a expiré.",
  "Something went wrong.": "Une erreur est survenue.",
};
const errorLabel = (value) => ERROR_LABEL[value] || value;
const dateLabel = (value) =>
  new Intl.DateTimeFormat("fr-DZ", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(value));
const dayOptionLabel = (d) =>
  `${dateLabel(d.day_date)}, de ${d.start_time.slice(0, 5)} à ${d.end_time.slice(0, 5)}`;
const card =
  "rounded-3xl bg-white p-6 shadow-[0_10px_35px_rgba(41,59,83,.08)] animate-rise motion-reduce:animate-none";
const btn =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-full border-0 px-6 py-3 text-sm font-bold no-underline transition hover:-translate-y-0.5 disabled:cursor-default disabled:opacity-50";
const primary = `${btn} bg-[#4f6fc4] text-white`;
const soft = `${btn} bg-[#eee9ff] text-[#293B53]`;
const field =
  "w-full rounded-2xl border border-solid border-[#dbe3ee] bg-white px-4 py-3 text-base text-[#293B53]";
const muted = "text-sm text-[#607089]";
const STEPS = ["EN_ATTENTE", "APPELE", "EN_CONSULTATION", "TERMINE"];
const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Bonjour" : h < 18 ? "Bon après-midi" : "Bonsoir";
};

function Waiting() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div role="status" aria-label="Chargement" className={`${card} h-40`}>
      <div className="h-full animate-pulse rounded-2xl bg-[#eef2f9]" />
      {slow && <p className={muted}>Le serveur démarre. Cela peut prendre environ une minute.</p>}
    </div>
  );
}

function Empty({ title, text, children }) {
  return (
    <div className={`${card} text-center`}>
      <span className="mx-auto grid size-20 animate-float place-items-center rounded-full bg-[#FFF0B8] motion-reduce:animate-none">
        <CalendarHeart size={36} />
      </span>
      <h2 className="mb-1 text-lg">{title}</h2>
      <p className={muted}>{text}</p>
      {children}
    </div>
  );
}

function Qr({ token }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    QRCode.toDataURL(token, { width: 220, margin: 1 })
      .then(setSrc)
      .catch(() => setSrc(""));
  }, [token]);
  return src ? (
    <figure className="m-0">
      <img src={src} alt="Code QR de votre ticket" className="mx-auto w-40 rounded-2xl" />
      <figcaption className={muted}>Présentez ce code à l’accueil.</figcaption>
    </figure>
  ) : null;
}

export default function Patient() {
  const { user, logout } = useAuth();
  const { page = "home" } = useParams();
  // The API has no "my tickets" route, so ticket details are remembered on this device.
  const key = `mq_ticket_${user.id}`,
    qrKey = `mq_qr_${user.id}`;
  const [ticketId, setTicketId] = useState(() => localStorage.getItem(key));
  const [qr, setQr] = useState(() => localStorage.getItem(qrKey));
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [joined, setJoined] = useState(null);
  const options = useData(load, 30000);
  const fetchTicket = useCallback(
    () => (ticketId ? api.getTicket(ticketId) : Promise.resolve(false)),
    [ticketId],
  );
  const live = useData(fetchTicket, 10000);

  const ticket = live.data || null;
  const days = options.data?.[0] ?? [];
  const open = days.filter((d) => d.status === "OPEN" && d.day_date >= today());
  const reasons = options.data?.[1].filter((r) => !r.is_priority) ?? [];
  const day = days.find((d) => d.id === ticket?.consultation_day_id);
  const active = ticket && !["TERMINE", "ABSENT"].includes(ticket.status);
  const waiting = ticket?.status === "EN_ATTENTE";
  const ahead = waiting ? Math.max(ticket.queue_position - 1, 0) : 0;
  const message = !ticket
    ? ""
    : {
        EN_ATTENTE: ahead
          ? `Encore ${ahead} patient${ahead > 1 ? "s" : ""} avant votre tour.`
          : "C’est bientôt votre tour. Restez à proximité.",
        APPELE: "C’est votre tour ! Veuillez vous rendre en salle de consultation.",
        EN_CONSULTATION: "Votre consultation est en cours.",
        TERMINE: "Votre consultation est terminée. Prenez soin de vous !",
        ABSENT: "Votre ticket a été marqué comme absent. Adressez-vous à l’accueil.",
      }[ticket.status];

  async function take(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    setBusy(true);
    setFailure("");
    try {
      const t = await api.createTicket({
        consultation_day_id: Number(f.get("day")),
        reason_id: Number(f.get("reason")),
      });
      localStorage.setItem(key, t.id);
      localStorage.setItem(qrKey, t.qr_token);
      setTicketId(String(t.id));
      setQr(t.qr_token);
      setJoined(t);
    } catch (err) {
      const error = api.errorText(err);
      setFailure(errorLabel(error));
      options.reload();
    }
    setBusy(false);
  }
  const forget = () => {
    localStorage.removeItem(key);
    localStorage.removeItem(qrKey);
    setTicketId(null);
    setQr(null);
  };
  const initials = user.full_name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const loading = options.loading || live.loading;
  const join = (
    <Link className={primary} to="/patient/join">
      <TicketPlus size={18} />
      Prendre un ticket
    </Link>
  );
  const noTicket = (
    <Empty
      title="Vous n’avez pas encore de ticket"
      text="Rejoignez la file et suivez votre tour ici."
    >
      {join}
    </Empty>
  );

  return (
    <div className="box-border min-h-dvh bg-[#F7FAFC] pb-24 text-[#293B53] md:pb-0 md:pl-56">
      <nav
        aria-label="Espace patient"
        className="fixed inset-x-0 bottom-0 z-10 flex justify-around bg-white p-2 shadow-[0_-6px_25px_rgba(41,59,83,.1)] md:inset-y-0 md:right-auto md:w-56 md:flex-col md:justify-start md:gap-2 md:p-4"
      >
        <strong className="mb-4 hidden items-center gap-2 text-lg md:flex">
          <HeartPulse className="text-[#f08a6c]" />
          MedQueue
        </strong>
        {nav.map(([id, label, Icon]) => (
          <Link
            key={id}
            to={`/patient/${id}`}
            aria-current={page === id ? "page" : undefined}
            className={`flex flex-col items-center gap-1 rounded-2xl px-3 py-2 text-xs font-bold text-[#293B53] no-underline transition md:flex-row md:gap-3 md:py-3 md:text-sm ${page === id ? "bg-[#d9f4ef]" : "hover:bg-[#eee9ff]"}`}
          >
            <Icon size={20} />
            {label}
          </Link>
        ))}
        <button
          onClick={() => logout()}
          aria-label="Se déconnecter"
          className={`${soft} !px-3 md:mt-auto`}
        >
          <LogOut size={18} />
          <span className="hidden md:inline">Déconnexion</span>
        </button>
      </nav>

      <div role="main" className="mx-auto grid max-w-4xl gap-5 p-4 md:p-8">
        {(options.error || (ticketId && live.error)) && (
          <p role="alert" className="m-0 rounded-2xl bg-[#FFD1B8] p-4 text-sm">
            {errorLabel(options.error || live.error)}
          </p>
        )}
        {ticketId && [403, 404].includes(live.status) && (
          <button className={soft} onClick={forget}>
            Supprimer le ticket enregistré
          </button>
        )}

        {page === "home" && (
          <>
            <header className="relative overflow-hidden rounded-3xl bg-linear-to-br from-[#C5B9F0] via-[#FFD1B8] to-[#FFF0B8] p-7">
              <HeartPulse
                aria-hidden="true"
                size={90}
                className="absolute -right-2 -bottom-3 animate-float text-white/80 motion-reduce:animate-none"
              />
              <Pill
                aria-hidden="true"
                size={34}
                className="absolute top-5 right-24 rotate-12 text-white"
              />
              <span className="grid size-12 place-items-center rounded-full bg-white font-bold">
                {initials}
              </span>
              <h1 className="mt-3 mb-1 text-2xl">
                {greeting()}, {user.full_name} !
              </h1>
              <p className="m-0">{dateLabel(today())}. Nous vous aidons à réduire votre attente.</p>
            </header>
            {loading ? (
              <Waiting />
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className={`${card} !bg-[#d9f4ef]`}>
                    <span className={muted}>Votre ticket</span>
                    <strong className="block text-3xl">
                      {ticket ? `#${ticket.ticket_number}` : "Aucun"}
                    </strong>
                    {ticket ? STATUS_LABEL[ticket.status] : "Vous n’êtes pas dans la file"}
                  </div>
                  <div className={`${card} !bg-[#e2f4e7]`}>
                    <span className={muted}>Temps d’attente estimé</span>
                    <strong className="block text-3xl">
                      {active && ["EN_ATTENTE", "APPELE"].includes(ticket.status)
                        ? time(ticket.estimated_time)
                        : "–"}
                    </strong>
                    {day ? dateLabel(day.day_date) : "S’affichera dès votre inscription"}
                  </div>
                </div>
                <div className="flex flex-wrap gap-3">
                  {!active && join}
                  <Link className={soft} to="/patient/queue">
                    <Ticket size={18} />
                    Voir ma file
                  </Link>
                </div>
              </>
            )}
          </>
        )}

        {page === "join" && (
          <>
            <h1 className="m-0 text-2xl">Rejoindre la file</h1>
            <ol className="m-0 grid list-none gap-3 p-0 sm:grid-cols-3">
              {[
                "Choisissez une date et un motif",
                "Obtenez votre ticket",
                "Arrivez à l’heure prévue",
              ].map((s, i) => (
                <li
                  key={s}
                  className={`rounded-3xl p-4 text-sm font-bold ${["bg-[#eee9ff]", "bg-[#FFF0B8]", "bg-[#d9f4ef]"][i]}`}
                >
                  <span className="mb-2 grid size-8 place-items-center rounded-full bg-white">
                    {i + 1}
                  </span>
                  {s}
                </li>
              ))}
            </ol>
            {loading ? (
              <Waiting />
            ) : active ? (
              <Empty
                title="Vous avez déjà un ticket"
                text={`Le ticket n° ${ticket.ticket_number} est toujours actif.`}
              >
                <Link className={primary} to="/patient/queue">
                  Suivre mon tour
                </Link>
              </Empty>
            ) : !open.length || !reasons.length ? (
              <Empty
                title="La file est fermée pour le moment"
                text="Aucun créneau n’est disponible pour le moment. Cette page se met à jour automatiquement."
              />
            ) : (
              <form className={`${card} grid gap-4`} onSubmit={take}>
                {failure && (
                  <p role="alert" className="m-0 rounded-2xl bg-[#FFD1B8] p-3 text-sm">
                    {failure}
                  </p>
                )}
                <label className="grid gap-1 text-sm font-bold">
                  Jour de consultation
                  <select className={field} name="day">
                    {open.map((d) => (
                      <option key={d.id} value={d.id}>
                        {dayOptionLabel(d)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 text-sm font-bold">
                  Motif de la consultation
                  <select className={field} name="reason">
                    {reasons.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label} ({r.duration_min} min)
                      </option>
                    ))}
                  </select>
                </label>
                <p className={`m-0 ${muted}`}>
                  En cas d’urgence, prévenez immédiatement l’accueil ou appelez les services
                  d’urgence.
                </p>
                <button className={primary} disabled={busy}>
                  {busy ? "Enregistrement de votre ticket…" : "Prendre mon ticket"}
                </button>
              </form>
            )}
          </>
        )}

        {page === "queue" && (
          <>
            <h1 className="m-0 text-2xl">Ma file d’attente</h1>
            {loading ? (
              <Waiting />
            ) : !ticket ? (
              noTicket
            ) : (
              <article aria-live="polite" className={`${card} text-center`}>
                <p className={`m-0 ${muted}`}>
                  Votre ticket{day && `, ${dateLabel(day.day_date)}`}
                </p>
                <strong className="mx-auto my-3 grid size-40 place-items-center rounded-full border-12 border-solid border-[#83D5CA] bg-[#F7FAFC] text-6xl">
                  {ticket.ticket_number}
                </strong>
                <p className="text-lg font-bold">{message}</p>
                {ticket.status !== "ABSENT" && (
                  <ol
                    aria-label="Progression"
                    className="my-5 grid list-none grid-cols-4 gap-2 p-0 text-xs"
                  >
                    {STEPS.map((s, i) => (
                      <li key={s} aria-current={s === ticket.status ? "step" : undefined}>
                        <span
                          className={`mb-2 block h-2 rounded-full transition-colors duration-700 ${i <= STEPS.indexOf(ticket.status) ? "bg-[#789CE8]" : "bg-[#e6ebf3]"}`}
                        />
                        {STATUS_LABEL[s]}
                      </li>
                    ))}
                  </ol>
                )}
                {waiting && (
                  <div className="mb-4 grid grid-cols-3 gap-3">
                    {[
                      ["Votre position", ticket.queue_position, "bg-[#eee9ff]"],
                      ["Personnes avant vous", ahead, "bg-[#FFF0B8]"],
                      ["Attente estimée", time(ticket.estimated_time), "bg-[#e2f4e7]"],
                    ].map(([k, v, c]) => (
                      <div key={k} className={`rounded-2xl p-3 ${c}`}>
                        <strong className="block text-2xl">{v}</strong>
                        <span className="text-xs">{k}</span>
                      </div>
                    ))}
                  </div>
                )}
                {active ? (
                  qr && <Qr token={qr} />
                ) : (
                  <button className={primary} onClick={forget}>
                    Effacer et prendre un nouveau ticket
                  </button>
                )}
              </article>
            )}
          </>
        )}

        {page === "profile" && (
          <>
            <h1 className="m-0 text-2xl">Mon profil</h1>
            <div className={`${card} text-center`}>
              <span className="mx-auto grid size-24 place-items-center rounded-full bg-[#C5B9F0] text-2xl font-bold">
                {initials}
              </span>
              <h2 className="mb-1">{user.full_name}</h2>
              <p className={muted}>{user.email}</p>
            </div>
          </>
        )}
      </div>

      {joined && (
        <dialog
          ref={(el) => el && !el.open && el.showModal()}
          onClose={() => setJoined(null)}
          className="m-auto w-[min(90vw,22rem)] animate-rise rounded-3xl border-0 bg-white p-7 text-center text-[#293B53] shadow-2xl motion-reduce:animate-none"
        >
          <span className="mx-auto grid size-20 animate-walk place-items-center rounded-full bg-[#B8E4C5] motion-reduce:animate-none">
            <PartyPopper size={36} />
          </span>
          <h2>Vous êtes dans la file !</h2>
          <p>
            <CheckCircle2 size={16} /> Ticket n° {joined.ticket_number}, à la position{" "}
            {joined.queue_position}
          </p>
          <Link className={primary} to="/patient/queue" onClick={() => setJoined(null)}>
            Suivre mon tour
          </Link>
        </dialog>
      )}
    </div>
  );
}
