import { useCallback, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Activity,
  CheckCircle2,
  Clock,
  ScanLine,
  LayoutDashboard,
  ListOrdered,
  UserPlus,
  LogOut,
  Stethoscope,
  User,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../context/authContext";
import { useData } from "../hooks/useData";
import * as api from "../services/api";
import { STATUS, dayLabel, time, today } from "../utils/format";
import "./login.css";
import QrScanner from "../components/QrScanner";

const load = () => Promise.all([api.getDays(), api.getReasons()]);
const TODAY_LABEL = new Date().toLocaleDateString("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
});
// Timestamps without an offset are treated as UTC.
const ms = (v) => Date.parse(/(Z|[+-]\d\d:\d\d)$/.test(v) ? v : `${v}Z`);
const clock = (v) => time(new Date(ms(v)).toISOString());

const card = "rounded-3xl bg-white p-5 shadow-[0_8px_30px_rgba(41,59,83,.07)]";
const btn =
  "cursor-pointer rounded-xl border-0 px-4 py-2 text-sm font-semibold transition hover:-translate-y-0.5 disabled:cursor-default disabled:opacity-50";
const primary = `${btn} bg-[#6d4ee8] text-white`;
const soft = `${btn} bg-[#f3efff] text-[#33264f]`;
const field =
  "rounded-xl border border-solid border-[#dbe3ee] bg-white px-3 py-2 text-sm text-[#33264f]";
const title = "m-0 mb-4 text-base font-bold";
const badge = {
  EN_ATTENTE: "bg-[#ffefc2]",
  APPELE: "bg-[#ece4ff]",
  EN_CONSULTATION: "bg-[#d3f5ea]",
  TERMINE: "bg-[#e1f6cf]",
  ABSENT: "bg-slate-100",
};
const nav = [
  ["admin", "Admin panel", LayoutDashboard],
  ["queue", "Queue", ListOrdered],
  ["activity", "Activity", Activity],
  ["profile", "Profile", User],
];

export default function DoctorDashboard() {
  const { user, logout } = useAuth();
  const doctor = user.role === "MEDECIN";
  const base = doctor ? "/doctor" : "/secretary";
  const links = doctor
    ? nav
    : [
        ["admin", "Reception", LayoutDashboard],
        nav[1],
        ["add", "Add patient", UserPlus],
        ["scan", "Scan ticket", ScanLine],
        ...nav.slice(2),
      ];
  const { page = "admin" } = useParams();
  const [picked, setPicked] = useState(null);
  const [search, setSearch] = useState("");
  const [detail, setDetail] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  const options = useData(load, 60000);
  const [days = [], reasons = []] = options.data ?? [];
  const day =
    days.find((d) => d.id === picked) ?? days.find((d) => d.day_date === today()) ?? days.at(-1);
  const dayId = Number(day?.id ?? 0);
  const fetchQueue = useCallback(
    () => (dayId ? api.getQueue(dayId) : Promise.resolve([])),
    [dayId],
  );
  const queue = useData(fetchQueue, 7000);

  async function act(fn, done) {
    setBusy(true);
    setToast(null);
    try {
      await fn();
      setToast({ text: done });
      setDetail(null);
      return true;
    } catch (e) {
      setToast({ text: api.errorText(e), bad: true });
      return false;
    } finally {
      setBusy(false);
      queue.reload();
      options.reload();
    }
  }
  const move = (t, status) =>
    act(() => api.setStatus(t.id, status), `Ticket ${t.ticket_number}: ${STATUS[status]}`);

  const all = queue.data ?? [];
  const reason = (t) => reasons.find((r) => r.id === t.reason_id);
  const name = (t) => t.walk_in_name ?? "Registered patient";
  const by = (s) => all.filter((t) => t.status === s);
  const waiting = by("EN_ATTENTE");
  const serving = by("EN_CONSULTATION").length;
  const occupied = serving || by("APPELE").length;
  const waits = all
    .filter((t) => t.called_at)
    .map((t) => (ms(t.called_at) - ms(t.created_at)) / 60000);
  const average = waits.length
    ? `${Math.round(waits.reduce((a, b) => a + b, 0) / waits.length)} min`
    : "–";
  const order = ["EN_CONSULTATION", "APPELE", "EN_ATTENTE", "TERMINE", "ABSENT"];
  const rows = all
    .filter((t) => `${t.ticket_number} ${name(t)}`.toLowerCase().includes(search.toLowerCase()))
    .sort(
      (a, b) =>
        order.indexOf(a.status) - order.indexOf(b.status) || a.queue_position - b.queue_position,
    );
  const events = all
    .flatMap((t) =>
      [
        ["created_at", "Ticket taken"],
        ["called_at", "Called"],
        ["started_at", "Consultation started"],
        ["ended_at", "Consultation ended"],
      ]
        .filter(([k]) => t[k])
        .map(([k, label]) => ({
          key: `${t.id}${k}`,
          at: t[k],
          text: `#${t.ticket_number} ${label.toLowerCase()}${k === "created_at" && reason(t)?.is_priority ? " (priority)" : ""}`,
        })),
    )
    .sort((a, b) => ms(b.at) - ms(a.at))
    .slice(0, 6);
  const hours = Object.entries(
    all.reduce((h, t) => {
      const k = clock(t.created_at).slice(0, 2);
      h[k] = (h[k] ?? 0) + 1;
      return h;
    }, {}),
  ).sort();
  const peak = Math.max(1, ...hours.map(([, n]) => n));

  const action = (t) => (
    <>
      {doctor && t.status === "APPELE" && (
        <button className={primary} disabled={busy} onClick={() => move(t, "EN_CONSULTATION")}>
          Start
        </button>
      )}
      {doctor && t.status === "EN_CONSULTATION" && (
        <button className={primary} disabled={busy} onClick={() => move(t, "TERMINE")}>
          Complete
        </button>
      )}
      {(t.status === "APPELE" || t.status === "EN_ATTENTE") && (
        <button className={soft} disabled={busy} onClick={() => move(t, "ABSENT")}>
          Absent
        </button>
      )}
    </>
  );

  async function createSession(e) {
    e.preventDefault();
    const form = e.target;
    const f = Object.fromEntries(new FormData(form));
    if (
      await act(
        () => api.createDay({ ...f, doctor_id: doctor ? user.id : Number(f.doctor_id) }),
        "Session created",
      )
    )
      form.reset();
  }

  async function addPatient(e) {
    e.preventDefault();
    const form = e.target;
    const f = Object.fromEntries(new FormData(form));
    if (
      await act(
        () =>
          api.createTicket({
            consultation_day_id: day.id,
            reason_id: Number(f.reason),
            walk_in_name: f.name.trim(),
          }),
        "Patient added to the queue",
      )
    )
      form.reset();
  }

  return (
    <div className="box-border min-h-dvh bg-[#fffaf5] text-[#33264f] lg:pl-60">
      <aside className="flex gap-1 overflow-x-auto bg-white p-3 lg:fixed lg:inset-y-0 lg:left-0 lg:w-60 lg:flex-col lg:p-5">
        <strong className="mr-3 flex items-center gap-2 text-lg lg:mb-6">
          <Stethoscope className="text-[#ff7a66]" />
          MedQueue
        </strong>
        {links.map(([id, label, Icon]) => (
          <Link
            key={id}
            to={`${base}/${id}`}
            aria-current={page === id ? "page" : undefined}
            className={`shrink-0 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold no-underline transition ${page === id ? "bg-linear-to-r from-[#7c5cfc] to-[#c04fd6] text-white shadow-md" : "text-[#6a5f85] hover:bg-[#f3efff]"}`}
          >
            <Icon size={18} />
            {label}
          </Link>
        ))}
        <button
          className={`${soft} flex shrink-0 items-center gap-2 lg:mt-auto`}
          onClick={() => logout()}
        >
          <LogOut size={16} />
          Sign out
        </button>
      </aside>

      <div className="mx-auto grid max-w-6xl gap-5 p-4 lg:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-linear-to-r from-[#ffe1d6] via-[#ffeeb8] to-[#d5f5e6] p-6">
          <div>
            <h1 className="m-0 text-2xl">
              {page === "admin"
                ? `Hello, ${user.full_name}`
                : links.find(([id]) => id === page)?.[1]}
            </h1>
            <p className="m-0 text-sm text-[#746a8c]">{TODAY_LABEL}</p>
          </div>
          {page === "queue" && (
            <input
              className={field}
              type="search"
              aria-label="Search name or ticket"
              placeholder="Search name or ticket"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          )}
        </div>

        {(options.error || queue.error) && (
          <p role="alert" className="m-0 rounded-xl bg-[#ffefc2] p-3 text-sm">
            {options.error || queue.error}
          </p>
        )}

        {day && page !== "profile" && (
          <div className="flex flex-wrap items-center gap-3">
            <select
              className={field}
              aria-label="Session"
              value={day.id}
              onChange={(e) => setPicked(Number(e.target.value))}
            >
              {days.map((d) => (
                <option key={d.id} value={d.id}>
                  {dayLabel(d)}
                  {!doctor && ` (doctor #${d.doctor_id})`}
                </option>
              ))}
            </select>
            <span className="rounded-full bg-[#d3f5ea] px-3 py-1 text-xs font-bold">
              {day.status}
            </span>
            {day.status !== "CLOSED" && (
              <button
                className={soft}
                disabled={busy}
                onClick={() =>
                  (day.status !== "OPEN" ||
                    window.confirm("Close this session? It can’t be reopened.")) &&
                  act(
                    () => api.setDayStatus(day.id, day.status === "OPEN" ? "CLOSED" : "OPEN"),
                    "Session updated",
                  )
                }
              >
                {day.status === "OPEN" ? "Close session" : "Open session"}
              </button>
            )}
            {page === "queue" && (
              <button
                className={primary}
                disabled={busy || day.status !== "OPEN" || !!occupied || !waiting.length}
                onClick={() => act(() => api.callNext(day.id), "Patient called")}
              >
                Call next patient
              </button>
            )}
          </div>
        )}

        {options.loading || (dayId > 0 && queue.loading) ? (
          <div role="status" aria-label="Loading" className={`${card} h-40 animate-pulse`} />
        ) : (
          <>
            {page === "admin" && (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
                {[
                  ["Tickets", all.length, Users, "bg-[#dcecff]"],
                  ["Waiting", waiting.length, Clock, "bg-[#ffefc2]"],
                  ["In consultation", serving, Stethoscope, "bg-[#d3f5ea]"],
                  ["Completed", by("TERMINE").length, CheckCircle2, "bg-[#e1f6cf]"],
                  ["Avg. time to call", average, Activity, "bg-[#ece4ff]"],
                ].map(([label, value, Icon, tint]) => (
                  <div
                    key={label}
                    className={`rounded-3xl p-5 transition hover:-translate-y-1 hover:rotate-1 motion-reduce:transform-none ${tint}`}
                  >
                    <span
                      className={"grid size-11 place-items-center rounded-2xl bg-white shadow-sm"}
                    >
                      <Icon size={20} />
                    </span>
                    <strong className="mt-3 block text-3xl">{value}</strong>
                    <span className="text-sm text-[#746a8c]">{label}</span>
                  </div>
                ))}
              </div>
            )}

            {page === "queue" && (
              <section className={card}>
                <h2 className={title}>Queue</h2>
                {!rows.length && (
                  <p className="text-sm text-[#746a8c]">
                    {day ? "No tickets to show." : "Create a session to start."}
                  </p>
                )}
                {rows.map((t) => (
                  <div
                    key={t.id}
                    className={`mb-2 flex flex-wrap items-center gap-3 rounded-2xl p-3 ${reason(t)?.is_priority ? "bg-[#fff4f1]" : "bg-[#fffaf5]"}`}
                  >
                    <strong className="grid size-11 place-items-center rounded-xl bg-white text-lg">
                      {t.ticket_number}
                    </strong>
                    <div className="min-w-40 flex-1">
                      <b className="text-sm">{name(t)}</b>
                      {reason(t)?.is_priority && (
                        <span className="ml-2 text-xs font-bold text-[#a64b3c]">Emergency</span>
                      )}
                      <div className="text-xs text-[#746a8c]">
                        {reason(t)?.label}, taken {clock(t.created_at)}
                        {t.status === "EN_ATTENTE" &&
                          `, position ${t.queue_position}, expected ${time(t.estimated_time)}`}
                      </div>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${badge[t.status]}`}>
                      {STATUS[t.status]}
                    </span>
                    {action(t)}
                    <button className={soft} onClick={() => setDetail(t)}>
                      Details
                    </button>
                  </div>
                ))}
              </section>
            )}

            {page === "activity" && (
              <div className="grid gap-5 md:grid-cols-2">
                <section className={card}>
                  <h2 className={title}>Tickets taken by hour</h2>
                  {!hours.length && <p className="text-sm text-[#746a8c]">No data yet.</p>}
                  <div className="flex h-36 items-end gap-2">
                    {hours.map(([h, n]) => (
                      <div
                        key={h}
                        title={`${h}:00, ${n} ticket(s)`}
                        className="flex h-full flex-1 flex-col items-center justify-end gap-1 text-xs"
                      >
                        <span>{n}</span>
                        <span
                          className="w-full max-w-8 rounded-t-lg bg-[#ff9f80] transition-[height] duration-700"
                          style={{ height: `${(n / peak) * 70}%` }}
                        />
                        <span>{h}h</span>
                      </div>
                    ))}
                  </div>
                </section>
                <section className={card}>
                  <h2 className={title}>Recent activity</h2>
                  {!events.length && <p className="text-sm text-[#746a8c]">Nothing yet.</p>}
                  {events.map((ev) => (
                    <p key={ev.key} className="m-0 flex justify-between gap-3 py-1 text-sm">
                      <span>{ev.text}</span>
                      <span className="text-[#746a8c]">{clock(ev.at)}</span>
                    </p>
                  ))}
                </section>
              </div>
            )}
          </>
        )}

        {page === "profile" && (
          <section className={`${card} flex items-center gap-4`}>
            <span className="grid size-14 place-items-center rounded-full bg-[#ece4ff] text-lg font-bold">
              {user.full_name
                .split(" ")
                .map((w) => w[0])
                .slice(0, 2)
                .join("")}
            </span>
            <div>
              <b>{user.full_name}</b>
              <div className="text-sm text-[#746a8c]">{user.email}</div>
            </div>
          </section>
        )}
        {!doctor && page === "scan" && <QrScanner day={day} days={days} reasons={reasons} />}

        {!doctor &&
          page === "add" &&
          (day?.status === "OPEN" ? (
            <form className={`${card} grid gap-3`} onSubmit={addPatient}>
              <h2 className="m-0 text-base font-bold">Walk-in or emergency patient</h2>
              <label className="grid gap-1 text-xs font-semibold">
                Patient name
                <input className={field} name="name" required minLength={2} maxLength={100} />
              </label>
              <label className="grid gap-1 text-xs font-semibold">
                Reason
                <select className={field} name="reason" required>
                  {reasons.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.label}
                      {x.is_priority && " (emergency, goes to the front)"}
                    </option>
                  ))}
                </select>
              </label>
              <button className={primary} disabled={busy || !reasons.length}>
                Add to queue
              </button>
            </form>
          ) : (
            <p className={card}>Select an open session to add a patient.</p>
          ))}

        {page === "admin" && (
          <form className={`${card} flex flex-wrap items-end gap-3`} onSubmit={createSession}>
            <h2 className="m-0 w-full text-base font-bold">New session</h2>
            {[
              ["day_date", "Date", "date"],
              ["start_time", "Start", "time"],
              ["end_time", "End", "time"],
            ].map(([n, label, type]) => (
              <label key={n} className="grid gap-1 text-xs font-semibold">
                {label}
                <input
                  className={field}
                  name={n}
                  type={type}
                  min={type === "date" ? today() : undefined}
                  required
                />
              </label>
            ))}
            {!doctor && (
              <label className="grid gap-1 text-xs font-semibold">
                Doctor account ID
                <input
                  className={field}
                  name="doctor_id"
                  type="number"
                  min="1"
                  required
                  defaultValue={days[0]?.doctor_id}
                />
              </label>
            )}
            <button className={primary} disabled={busy}>
              Create session
            </button>
          </form>
        )}
      </div>

      {toast && (
        <div
          role="status"
          className={`fixed right-4 bottom-4 z-20 flex items-center gap-3 rounded-2xl p-4 text-sm font-semibold shadow-lg ${toast.bad ? "bg-[#fde8e4]" : "bg-[#e1f6cf]"}`}
        >
          {toast.text}
          <button
            aria-label="Dismiss"
            className="cursor-pointer border-0 bg-transparent p-0 text-[#33264f]"
            onClick={() => setToast(null)}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {detail && (
        <dialog
          ref={(el) => el && !el.open && el.showModal()}
          onClose={() => setDetail(null)}
          className="m-auto w-[min(90vw,24rem)] rounded-3xl border-0 bg-white p-6 text-[#33264f] shadow-2xl"
        >
          <h2 className={title}>Ticket #{detail.ticket_number}</h2>
          {[
            ["Patient", name(detail)],
            ["Reason", reason(detail)?.label],
            ["Status", STATUS[detail.status]],
            ["Planned duration", `${detail.duration_min} min`],
            ["Ticket taken", clock(detail.created_at)],
          ].map(([k, v]) => (
            <p key={k} className="my-2 flex justify-between gap-4 text-sm">
              <span className="text-[#746a8c]">{k}</span>
              <b>{v}</b>
            </p>
          ))}
          {!doctor && detail.status === "EN_ATTENTE" && (
            <form
              className="mt-3 flex items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                act(
                  () => api.setDelay(detail.id, Number(new FormData(e.target).get("delay"))),
                  "Delay saved",
                );
              }}
            >
              <label className="grid flex-1 gap-1 text-xs font-semibold">
                Delay (minutes)
                <input
                  className={field}
                  name="delay"
                  type="number"
                  min="0"
                  required
                  defaultValue={detail.delay_min}
                />
              </label>
              <button className={primary} disabled={busy}>
                Save
              </button>
            </form>
          )}
          <button className={`${soft} mt-3`} onClick={() => setDetail(null)}>
            Close
          </button>
        </dialog>
      )}
    </div>
  );
}
