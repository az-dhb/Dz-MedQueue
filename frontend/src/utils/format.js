const zone = "Africa/Algiers";
// The API may omit the offset; estimated times are then clinic local time.
export const time = (v) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit" }).format(
    new Date(/(Z|[+-]\d\d:\d\d)$/.test(v) ? v : `${v}+01:00`),
  );
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(new Date());
export const date = (v) =>
  new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(v));
export const dayLabel = (d) =>
  `${date(d.day_date)}, ${d.start_time.slice(0, 5)} to ${d.end_time.slice(0, 5)}`;
export const STATUS = {
  EN_ATTENTE: "Waiting",
  APPELE: "Called",
  EN_CONSULTATION: "In consultation",
  TERMINE: "Completed",
  ABSENT: "Absent",
};
