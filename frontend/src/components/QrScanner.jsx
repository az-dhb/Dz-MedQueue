import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import * as api from "../services/api";
import { STATUS, dayLabel } from "../utils/format";

const card = "grid gap-3 rounded-3xl bg-white p-5 shadow-[0_8px_30px_rgba(41,59,83,.07)]";
const button =
  "cursor-pointer rounded-xl border-0 bg-[#6d4ee8] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
const field = "min-w-0 flex-1 rounded-xl border border-solid border-[#dbe3ee] px-3 py-2 text-sm";

function decode(source, width, height) {
  const scale = Math.min(1, 800 / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(image.data, image.width, image.height)?.data;
}

export default function QrScanner({ day, days, reasons }) {
  const video = useRef(null);
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ticket, setTicket] = useState(null);

  const verify = useCallback(async (raw) => {
    const token = raw.trim();
    const id = Number(token.split(":")[0]);
    setError("");
    setTicket(null);
    if (!Number.isInteger(id) || id < 1) return setError("This is not a MedQueue ticket code.");
    setBusy(true);
    try {
      await api.verifyQr(id, token);
      setTicket(await api.getTicket(id));
    } catch (e) {
      setError(api.errorText(e));
    }
    setBusy(false);
  }, []);

  useEffect(() => {
    if (!scanning) return;
    let stream,
      timer,
      stopped = false;
    const element = video.current;
    const read = () => {
      const token = element.videoWidth && decode(element, element.videoWidth, element.videoHeight);
      if (!token) return void (timer = setTimeout(read, 250));
      setScanning(false);
      verify(token);
    };
    const start = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (stopped) return stream.getTracks().forEach((t) => t.stop());
        element.srcObject = stream;
        await element.play();
        if (!stopped) read();
      } catch {
        if (stopped) return;
        setError("Camera unavailable. Allow camera access, or upload a photo of the code.");
        setScanning(false);
      }
    };
    start();
    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [scanning, verify]);

  async function readPhoto(e) {
    const input = e.target;
    const file = input.files[0];
    if (!file) return;
    setScanning(false);
    setTicket(null);
    try {
      const image = await createImageBitmap(file);
      const token = decode(image, image.width, image.height);
      if (token) await verify(token);
      else setError("No QR code found in this image.");
    } catch {
      setError("This file could not be read as an image.");
    }
    input.value = "";
  }

  const session = days.find((d) => d.id === ticket?.consultation_day_id);
  const finished = ["TERMINE", "ABSENT"].includes(ticket?.status);

  return (
    <section className={card}>
      <h2 className="m-0 text-base font-bold">Verify a ticket</h2>
      <button
        className={button}
        disabled={busy}
        onClick={() => {
          setError("");
          setTicket(null);
          setScanning(!scanning);
        }}
      >
        {scanning ? "Stop camera" : "Scan with camera"}
      </button>
      {scanning && (
        <video
          ref={video}
          muted
          playsInline
          className="w-full max-w-sm justify-self-center rounded-2xl"
        />
      )}
      <label className="grid gap-1 text-xs font-semibold">
        Or upload a photo of the code
        <input type="file" accept="image/*" onChange={readPhoto} disabled={busy} />
      </label>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setScanning(false);
          verify(new FormData(e.target).get("code"));
        }}
      >
        <input
          className={field}
          name="code"
          aria-label="Ticket code"
          placeholder="Or paste the code"
          required
          maxLength={512}
        />
        <button className={button} disabled={busy}>
          Verify
        </button>
      </form>
      {busy && (
        <p role="status" className="m-0 text-sm">
          Checking…
        </p>
      )}
      {error && (
        <p role="alert" className="m-0 rounded-xl bg-[#fde8e4] p-3 text-sm">
          {error}
        </p>
      )}
      {ticket && (
        <div
          role="status"
          className={`rounded-2xl p-4 text-sm ${finished ? "bg-[#ffefc2]" : "bg-[#e1f6cf]"}`}
        >
          <strong className="block text-lg">Authentic ticket #{ticket.ticket_number}</strong>
          <p className="m-0">Status: {STATUS[ticket.status]}</p>
          <p className="m-0">Reason: {reasons.find((r) => r.id === ticket.reason_id)?.label}</p>
          {session && <p className="m-0">Session: {dayLabel(session)}</p>}
          {finished && <p className="m-0 font-bold">This ticket is no longer in the queue.</p>}
          {day && ticket.consultation_day_id !== day.id && (
            <p className="m-0 font-bold">
              It belongs to a different session from the one selected.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
