import { useCallback, useState } from "react";
import { useAuth } from "../context/authContext";
import { useData } from "../hooks/useData";
import * as api from "../services/api";
import { Alert, Field, Loading } from "../components/ui";
import { STATUS, dayLabel, time, today } from "../utils/format";

const loadOptions = () => Promise.all([api.getDays(), api.getReasons()]);

export default function Staff() {
  const { user } = useAuth();
  const doctor = user.role === "MEDECIN";
  const [picked, setPicked] = useState(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const options = useData(loadOptions);
  const [days = [], reasons = []] = options.data ?? [];
  const day =
    days.find((d) => d.id === picked) ?? days.find((d) => d.day_date === today()) ?? days.at(-1);
  const dayId = Number(day?.id ?? 0);
  const fetchQueue = useCallback(
    () => (dayId ? api.getQueue(dayId) : Promise.resolve([])),
    [dayId],
  );
  const queue = useData(fetchQueue, 7000);

  async function act(fn) {
    setBusy(true);
    setFailure("");
    try {
      await fn();
      return true;
    } catch (e) {
      setFailure(api.errorText(e));
      return false;
    } finally {
      setBusy(false);
      queue.reload();
      options.reload();
    }
  }
  async function submit(e, fn) {
    e.preventDefault();
    const form = e.target;
    if (await act(() => fn(Object.fromEntries(new FormData(form))))) form.reset();
  }
  const move = (t, status) => act(() => api.setStatus(t.id, status));

  if (options.loading) return <Loading />;
  if (!options.data) return <Alert>{options.error}</Alert>;

  const all = queue.data ?? [];
  const current =
    all.find((t) => t.status === "EN_CONSULTATION") ?? all.find((t) => t.status === "APPELE");
  const waiting = all
    .filter((t) => t.status === "EN_ATTENTE")
    .sort((a, b) => a.queue_position - b.queue_position);
  const count = (s) => all.filter((t) => t.status === s).length;
  const open = day?.status === "OPEN";
  const reason = (t) => reasons.find((r) => r.id === t.reason_id)?.label;
  const name = (t) => t.walk_in_name ?? "Registered patient";
  const doctorIds = [...new Set(days.map((d) => d.doctor_id))];

  return (
    <>
      <h1>{doctor ? "Consultations" : "Reception"}</h1>
      <Alert>{failure || queue.error}</Alert>
      {day ? (
        <div className="bar">
          <Field label="Session">
            <select value={day.id} onChange={(e) => setPicked(Number(e.target.value))}>
              {days.map((d) => (
                <option key={d.id} value={d.id}>
                  {dayLabel(d)}
                  {!doctor && ` (doctor #${d.doctor_id})`}
                </option>
              ))}
            </select>
          </Field>
          <span className="badge">{day.status.toLowerCase()}</span>
          {day.status !== "CLOSED" && (
            <button
              className="secondary"
              disabled={busy}
              onClick={() =>
                (!open || window.confirm("Close this session? It can’t be reopened.")) &&
                act(() => api.setDayStatus(day.id, open ? "CLOSED" : "OPEN"))
              }
            >
              {open ? "Close session (permanent)" : "Open session"}
            </button>
          )}
        </div>
      ) : (
        <p className="card">No sessions yet. Create one below.</p>
      )}

      {day &&
        (queue.loading ? (
          <Loading label="Loading queue" />
        ) : (
          queue.data && (
            <>
              <dl className="stats">
                <div>
                  <dt>Waiting</dt>
                  <dd>{waiting.length}</dd>
                </div>
                <div>
                  <dt>Completed</dt>
                  <dd>
                    {count("TERMINE")} of {all.length}
                  </dd>
                </div>
                <div>
                  <dt>Absent</dt>
                  <dd>{count("ABSENT")}</dd>
                </div>
              </dl>
              {doctor && (
                <progress
                  aria-label="Tickets completed or absent"
                  value={count("TERMINE") + count("ABSENT")}
                  max={all.length || 1}
                />
              )}
              <section className="card current">
                <h2>Current patient</h2>
                {current ? (
                  <>
                    <strong className="number">{current.ticket_number}</strong>
                    <p>
                      {name(current)}, {reason(current)}{" "}
                      <span className={`badge ${current.status}`}>{STATUS[current.status]}</span>
                    </p>
                    {doctor && current.status === "APPELE" && (
                      <button disabled={busy} onClick={() => move(current, "EN_CONSULTATION")}>
                        Start consultation
                      </button>
                    )}
                    {doctor && current.status === "EN_CONSULTATION" && (
                      <button disabled={busy} onClick={() => move(current, "TERMINE")}>
                        Complete consultation
                      </button>
                    )}
                    {current.status === "APPELE" && (
                      <button
                        className="secondary"
                        disabled={busy}
                        onClick={() => move(current, "ABSENT")}
                      >
                        Mark absent
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    disabled={busy || !open || !waiting.length}
                    onClick={() => act(() => api.callNext(day.id))}
                  >
                    Call next patient
                  </button>
                )}
              </section>
              <section className="card">
                <h2>Upcoming patients</h2>
                {!waiting.length && <p className="muted">Nobody is waiting.</p>}
                <ol className="queue">
                  {waiting.map((t) => (
                    <li key={t.id}>
                      <b>{t.ticket_number}</b>
                      <span>
                        {name(t)}
                        <small>
                          {reason(t)}, about {time(t.estimated_time)}
                        </small>
                      </span>
                      {!doctor && (
                        <button
                          className="secondary"
                          disabled={busy}
                          onClick={() => move(t, "ABSENT")}
                        >
                          Mark absent
                        </button>
                      )}
                    </li>
                  ))}
                </ol>
              </section>
            </>
          )
        ))}

      {!doctor && open && (
        <form
          className="card"
          onSubmit={(e) =>
            submit(e, (f) =>
              api.createTicket({
                consultation_day_id: day.id,
                reason_id: Number(f.reason),
                walk_in_name: f.name.trim(),
              }),
            )
          }
        >
          <h2>Add walk-in or emergency patient</h2>
          <Field label="Patient name">
            <input name="name" required minLength={2} maxLength={100} />
          </Field>
          <Field label="Reason">
            <select name="reason" required>
              {reasons.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                  {r.is_priority && " (priority)"}
                </option>
              ))}
            </select>
          </Field>
          <button disabled={busy || !reasons.length}>Add to queue</button>
        </form>
      )}

      <details className="card">
        <summary>Create a session</summary>
        {!doctor && !doctorIds.length && (
          <p className="muted">Enter the doctor’s account ID. The API has no doctor list.</p>
        )}
        <form
          onSubmit={(e) =>
            submit(e, (f) =>
              api.createDay({ ...f, doctor_id: doctor ? user.id : Number(f.doctor_id) }),
            )
          }
        >
          {!doctor && (
            <Field label="Doctor account ID">
              <input name="doctor_id" type="number" min="1" required defaultValue={doctorIds[0]} />
            </Field>
          )}
          <Field label="Date">
            <input name="day_date" type="date" required min={today()} />
          </Field>
          <Field label="Start">
            <input name="start_time" type="time" required />
          </Field>
          <Field label="End">
            <input name="end_time" type="time" required />
          </Field>
          <button disabled={busy}>Create session</button>
        </form>
      </details>
    </>
  );
}
