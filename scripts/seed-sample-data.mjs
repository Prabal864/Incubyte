#!/usr/bin/env node
/**
 * Loads demo data through the public API, so it exercises the same rules as real traffic.
 *
 *   node scripts/seed-sample-data.mjs
 *
 * Environment (defaults match the README's local setup):
 *   API_URL         http://localhost:8080
 *   ADMIN_EMAIL     admin@example.com
 *   ADMIN_PASSWORD  Admin@12345
 *   DEMO_PASSWORD   Demo@12345   (password for the demo users created below)
 *
 * Safe to run more than once: events and users that already exist are skipped.
 * Event dates are relative to "now", so the data is always upcoming.
 * Requires Node 18+ (global fetch).
 */

const API_URL = (process.env.API_URL ?? "http://localhost:8080").replace(/\/$/, "");
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? "admin@example.com";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "Admin@12345";
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? "Demo@12345";

const DEMO_USERS = [
  { name: "Asha Verma", email: "asha@example.com" },
  { name: "Rohan Mehta", email: "rohan@example.com" },
];

const hoursFromNow = (hours) => new Date(Date.now() + hours * 3_600_000).toISOString();
const daysFromNow = (days, hour = 18) => {
  const d = new Date(Date.now() + days * 86_400_000);
  d.setUTCHours(hour, 0, 0, 0);
  return d.toISOString();
};

const EVENTS = [
  { code: "ROCK-NIGHT", name: "Rock Night Live", venue: "Delhi Arena", category: "concert", startsAt: daysFromNow(6, 14), ticketPrice: "1500.00", seatsAvailable: 120 },
  { code: "JAZZ-EVE", name: "Jazz Evening", venue: "Blue Room, Mumbai", category: "concert", startsAt: daysFromNow(10, 14), ticketPrice: "800.00", seatsAvailable: 4 },
  { code: "DEVCONF-26", name: "DevConf India 2027", venue: "Bengaluru Convention Centre", category: "conference", startsAt: daysFromNow(35, 4), ticketPrice: "4999.00", seatsAvailable: 300 },
  { code: "AI-SUMMIT", name: "Applied AI Summit", venue: "HICC, Hyderabad", category: "conference", startsAt: daysFromNow(50, 4), ticketPrice: "7500.00", seatsAvailable: 200 },
  { code: "CITY-DERBY", name: "City Derby: Delhi vs Mumbai", venue: "National Stadium", category: "sports", startsAt: daysFromNow(14, 13), ticketPrice: "0.00", seatsAvailable: 500 },
  { code: "T20-FINAL", name: "T20 League Final", venue: "Eden Gardens, Kolkata", category: "sports", startsAt: daysFromNow(21, 14), ticketPrice: "2500.00", seatsAvailable: 60 },
  { code: "HAMLET", name: "Hamlet", venue: "Royal Theatre, Pune", category: "theatre", startsAt: daysFromNow(8, 13), ticketPrice: "1200.00", seatsAvailable: 1 },
  { code: "MUSICAL-1", name: "The Lion King Musical", venue: "NCPA, Mumbai", category: "theatre", startsAt: daysFromNow(28, 13), ticketPrice: "3200.00", seatsAvailable: 150 },
  { code: "STANDUP-1", name: "Stand-up Special", venue: "Comedy Cellar, Gurugram", category: "comedy", startsAt: daysFromNow(4, 15), ticketPrice: "650.50", seatsAvailable: 40 },
  { code: "FOOD-FEST", name: "Street Food Festival", venue: "Jawaharlal Nehru Stadium", category: "other", startsAt: daysFromNow(18, 6), ticketPrice: "300.00", seatsAvailable: 800 },
  { code: "SOON-GIG", name: "Acoustic Session (tonight)", venue: "Hauz Khas Social", category: "concert", startsAt: hoursFromNow(5), ticketPrice: "500.00", seatsAvailable: 25 },
];

/** Minimal JSON client. Returns { status, body } and never throws on HTTP errors. */
async function call(method, path, { body, token } = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let parsed = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }
  return { status: response.status, body: parsed };
}

const errorText = (result) => result.body?.error?.message ?? JSON.stringify(result.body);

async function mustSucceed(label, result, accepted = [200, 201, 204]) {
  if (!accepted.includes(result.status)) {
    throw new Error(`${label} failed (${result.status}): ${errorText(result)}`);
  }
  return result.body;
}

async function login(email, password) {
  const result = await call("POST", "/api/auth/login", { body: { email, password } });
  return (await mustSucceed(`Login as ${email}`, result)).accessToken;
}

async function ensureUser({ name, email }) {
  const registered = await call("POST", "/api/auth/register", { body: { name, email, password: DEMO_PASSWORD } });
  if (registered.status === 409) {
    console.log(`  = user ${email} already exists`);
    return login(email, DEMO_PASSWORD);
  }
  const session = await mustSucceed(`Register ${email}`, registered);
  console.log(`  + user ${email}`);
  return session.accessToken;
}

async function seedEvents(adminToken) {
  const created = new Map();
  for (const event of EVENTS) {
    const result = await call("POST", "/api/events", { body: event, token: adminToken });
    if (result.status === 409) {
      console.log(`  = event ${event.code} already exists`);
      continue;
    }
    const body = await mustSucceed(`Create event ${event.code}`, result);
    created.set(event.code, body);
    console.log(`  + event ${event.code}`);
  }
  return created;
}

/** Current upcoming events keyed by code (covers events that were created on an earlier run). */
async function eventsByCode(token) {
  const events = await mustSucceed("List events", await call("GET", "/api/events", { token }));
  return new Map(events.map((event) => [event.code, event]));
}

async function book(token, event, tickets, label) {
  const result = await call("POST", `/api/events/${event.id}/book`, { body: { tickets }, token });
  if (result.status === 201) {
    console.log(`  + ${label}: ${tickets} x ${event.code}`);
    return result.body;
  }
  console.log(`  - skipped ${label} (${result.status}: ${errorText(result)})`);
  return null;
}

async function seedBookings(tokens, events) {
  // Bookings consume seats, so they are only created once; re-running must not drain the events.
  for (const token of tokens) {
    const existing = await mustSucceed("List bookings", await call("GET", "/api/bookings/me", { token }));
    if (existing.length > 0) {
      console.log("  = demo users already have bookings, skipping");
      return;
    }
  }

  const [asha, rohan] = tokens;
  const pick = (code) => events.get(code);

  await book(asha, pick("ROCK-NIGHT"), 2, "Asha");
  await book(asha, pick("DEVCONF-26"), 1, "Asha");
  await book(rohan, pick("ROCK-NIGHT"), 4, "Rohan");
  await book(rohan, pick("STANDUP-1"), 3, "Rohan");

  // Leaves JAZZ-EVE with 1 seat and HAMLET sold out, so the UI shows "seats left" and "Sold out".
  await book(asha, pick("JAZZ-EVE"), 3, "Asha");
  await book(rohan, pick("HAMLET"), 1, "Rohan");

  // One booking that gets cancelled, so My Bookings shows both statuses.
  const toCancel = await book(rohan, pick("T20-FINAL"), 2, "Rohan (will cancel)");
  if (toCancel) {
    const cancelled = await call("POST", `/api/bookings/${toCancel.id}/cancel`, { token: rohan });
    console.log(cancelled.status === 200 ? "  ~ cancelled that booking" : `  - cancel failed (${cancelled.status})`);
  }
}

async function main() {
  console.log(`Seeding ${API_URL}`);
  const health = await call("GET", "/api/health").catch(() => null);
  if (!health || health.status !== 200) {
    throw new Error(`Backend is not reachable at ${API_URL}. Start it first (mvn spring-boot:run).`);
  }

  console.log("Admin");
  const adminToken = await login(ADMIN_EMAIL, ADMIN_PASSWORD);

  console.log("Events");
  await seedEvents(adminToken);

  console.log("Demo users");
  const tokens = [];
  for (const user of DEMO_USERS) tokens.push(await ensureUser(user));

  console.log("Bookings");
  await seedBookings(tokens, await eventsByCode(adminToken));

  console.log("\nDone.");
  console.log(`  Admin:  ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
  for (const user of DEMO_USERS) console.log(`  User:   ${user.email} / ${DEMO_PASSWORD}`);
}

main().catch((error) => {
  console.error(`\n${error.message}`);
  process.exit(1);
});
