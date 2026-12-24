import {
  generateRegistrationOptions,
  generateAuthenticationOptions,
  verifyRegistrationResponse,
  verifyAuthenticationResponse,
} from "@simplewebauthn/server";
import { timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import { dirname, join } from "node:path";
import { z } from "zod";
import { audit, check, id, secret, digest, write, file } from "./store.mjs";
export function authority(s, now = Date.now) {
  const challenges = new Map(),
    sessions = new Map(),
    attempts = new Map();
  const origin = s.provider.origin,
    rpID = new URL(origin).hostname;
  const allowed = (uid, device, key) =>
    s.users.find(
      (u) =>
        u.id === uid &&
        u.status === "enabled" &&
        s.devices.some(
          (d) =>
            d.id === device && d.user === uid && d.peer === key && !d.retired,
        ),
    );
  function purge() {
    for (const map of [sessions, challenges, attempts])
      for (const [k, v] of map) if (v.until <= now()) map.delete(k);
  }
  function revoke(kind, value) {
    for (const [k, t] of sessions) if (t[kind] === value) sessions.delete(k);
    challenges.clear();
  }
  function resolve(token, key) {
    purge();
    const t = sessions.get(token),
      u = t && t.peer === key && allowed(t.user, t.device, key);
    check(u, 401);
    return { user: u, session: t };
  }
  async function issue(key, raw) {
    purge();
    const a = attempts.get(key) || { count: 0, until: now() + 60000 };
    attempts.set(key, a);
    check(++a.count <= 24, 429);
    const { code, accessKey } = z
      .strictObject({
        accessKey: z.string().max(100).optional(),
        code: z
          .string()
          .regex(/^[a-f0-9]{24}$/)
          .optional(),
      })
      .parse(raw);
    check(Boolean(code) !== (accessKey !== undefined));
    let device;
    if (!code) {
      check(/^[A-Za-z0-9_-]{43}$/.test(accessKey ?? ""));
      const hash = Buffer.from(digest(accessKey), "hex");
      device = s.devices.find(
        (d) =>
          d.peer === key &&
          !d.retired &&
          d.accessHash &&
          timingSafeEqual(Buffer.from(d.accessHash, "hex"), hash) &&
          allowed(d.user, d.id, key),
      );
      check(device);
    }
    const ref = id(),
      user =
        code &&
        s.invites.find((i) => i.hash === digest(code) && i.until > now())?.user;
    if (code)
      check(
        user && s.users.some((u) => u.id === user && u.status === "enabled"),
      );
    const keys = s.devices
      .filter((d) => !d.retired && d.peer === key)
      .map((d) => ({ id: d.id }));
    const options = code
      ? await generateRegistrationOptions({
          rpID,
          rpName: "BARROS Remote Gateway",
          userName: user,
          userID: Buffer.from(user),
          attestationType: "none",
          authenticatorSelection: {
            userVerification: "required",
            residentKey: "required",
          },
          excludeCredentials: keys,
        })
      : await generateAuthenticationOptions({
          rpID,
          userVerification: "required",
          allowCredentials: [{ id: device.id }],
        });
    challenges.set(ref, {
      challenge: options.challenge,
      key,
      user,
      hash: code && digest(code),
      device: device?.id,
      accessHash: device?.accessHash,
      until: now() + 90000,
    });
    return { ref, options };
  }
  async function finish(key, { ref, response }) {
    purge();
    const c = challenges.get(ref);
    challenges.delete(ref);
    check(c && key === c.key);
    const expected = {
      expectedChallenge: c.challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
      response,
    };
    let d, issuedKey;
    if (c.user) {
      const result = await verifyRegistrationResponse(expected);
      check(result.verified && result.registrationInfo);
      const k = result.registrationInfo.credential;
      check(
        s.invites.some(
          (i) => i.hash === c.hash && i.user === c.user && i.until > now(),
        ) &&
          !s.devices.some((device) => device.id === k.id) &&
          s.users.some((u) => u.id === c.user && u.status === "enabled"),
      );
      issuedKey = secret();
      d = {
        accessHash: digest(issuedKey),
        id: k.id,
        peer: key,
        user: c.user,
        publicKey: Buffer.from(k.publicKey).toString("base64url"),
        counter: k.counter,
        created: new Date().toISOString(),
      };
      s.invites = s.invites.filter((i) => i.hash !== c.hash);
      s.devices.push(d);
      if (s.users.some((u) => u.id === c.user && u.role === "owner")) {
        const p = join(dirname(file), "Pairing.txt");
        if (fs.existsSync(p)) fs.unlinkSync(p);
      }
      audit("Device enrolled", c.user, d.id.slice(0, 8));
    } else {
      d = s.devices.find(
        (d) => d.id === response.id && d.peer === key && !d.retired,
      );
      check(
        d &&
          d.id === c.device &&
          d.accessHash === c.accessHash &&
          allowed(d.user, d.id, key),
      );
      const counter = d.counter;
      const result = await verifyAuthenticationResponse({
        ...expected,
        credential: {
          id: d.id,
          publicKey: Buffer.from(d.publicKey, "base64url"),
          counter,
        },
      });
      check(
        result.verified &&
          d.counter === counter &&
          d.accessHash === c.accessHash &&
          allowed(d.user, d.id, key),
      );
      d.counter = result.authenticationInfo.newCounter;
    }
    write(file, s);
    revoke("device", d.id);
    const token = secret(),
      session = {
        id: id(),
        user: d.user,
        device: d.id,
        peer: key,
        until: now() + 600000,
      };
    sessions.set(token, session);
    audit("Session started", d.user, session.id);
    return { token, until: session.until, issuedKey };
  }
  return { resolve, issue, finish, revoke, sessions, purge };
}
