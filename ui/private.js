import {
  startRegistration,
  startAuthentication,
} from "@simplewebauthn/browser";
let token = "",
  until = 0;
export const subjects = [];
export function reset() {
  token = "";
  until = 0;
}
export async function api(path, data = {}) {
  if (token && Date.now() >= until) {
    reset();
    throw Error("Session expired. Sign in again.");
  }
  const r = await fetch("/" + path, {
    method: "POST",
    cache: "no-store",
    credentials: "omit",
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(12000),
  });
  if (r.status === 401) {
    reset();
    throw Error("Session ended. Sign in again.");
  }
  if (!r.ok)
    throw Error(
      {
        400: "Check the action and current record.",
        403: "Access denied. Check your key, invitation or permissions.",
        409: "Record changed. Refresh and review before continuing.",
        429: "Please wait a minute and retry.",
        503: "Application unavailable. Check its status.",
      }[r.status] || "Service unreachable.",
    );
  return r.json();
}
export async function login(request) {
  const registering = !!request.code;
  const { ref, options } = await api("challenge", request);
  // A separate user gesture starts the platform ceremony after the server gate.
  return async () => {
    const response = await (
      registering ? startRegistration : startAuthentication
    )({ optionsJSON: options });
    const result = await api("verify", { response, ref });
    const accept = () => {
      token = result.token;
      until = result.until;
    };
    if (result.issuedKey) return { key: result.issuedKey, accept };
    accept();
  };
}
export const active = () => !!token && Date.now() < until;
