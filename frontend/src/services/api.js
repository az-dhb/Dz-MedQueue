import axios from "axios";

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL, timeout: 70000 });
export const TOKEN = "mq_token";
let onExpired = () => {};
export const setOnExpired = (fn) => {
  onExpired = fn;
};

api.interceptors.request.use((c) => {
  const t = sessionStorage.getItem(TOKEN);
  if (t) c.headers.Authorization = `Bearer ${t}`;
  return c;
});
api.interceptors.response.use(undefined, (e) => {
  if (e.response?.status === 401 && e.config.url !== "/auth/login") onExpired();
  return Promise.reject(e);
});

export function errorText(e) {
  if (!e.response) return "Can’t reach the server. It may be waking up, so try again in a minute.";
  const d = e.response.data?.detail;
  if (Array.isArray(d)) return d.map((x) => `${x.loc.at(-1)}: ${x.msg}`).join(". ");
  return (
    {
      "Email ou mot de passe incorrect": "Incorrect email or password.",
      "Cet email est déjà utilisé": "This email is already registered.",
      "Authentification invalide ou expirée": "Your session has expired.",
    }[d] ||
    d ||
    "Something went wrong."
  );
}

const data = (p) => p.then((r) => r.data);
export const login = (email, password) =>
  data(api.post("/auth/login", new URLSearchParams({ username: email, password })));
export const register = (body) => data(api.post("/auth/register", body));
export const getMe = () => data(api.get("/auth/me"));
export const getDays = () => data(api.get("/days"));
export const getReasons = () => data(api.get("/days/visit-reasons"));
export const createDay = (body) => data(api.post("/days", body));
export const setDayStatus = (id, status) => data(api.patch(`/days/${id}/status`, { status }));
export const createTicket = (body) => data(api.post("/tickets", body));
export const getTicket = (id) => data(api.get(`/tickets/${id}`));
export const getQueue = (day) => data(api.get(`/tickets/queue/${day}`));
export const callNext = (day) => data(api.post(`/tickets/queue/${day}/call-next`));
export const setStatus = (id, status) => data(api.patch(`/tickets/${id}/status`, { status }));
export const setDelay = (id, delay_min) => data(api.patch(`/tickets/${id}/delay`, { delay_min }));
export const verifyQr = (id, token) => data(api.post(`/tickets/${id}/verify-qr`, { token }));
