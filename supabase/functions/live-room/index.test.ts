import { createLiveRoomHandler } from "./index.ts";

const lecturerId = "11111111-1111-4111-8111-111111111111";
const studentId = "22222222-2222-4222-8222-222222222222";
const classId = "33333333-3333-4333-8333-333333333333";
const bearer = "valid-test-bearer-token-1234567890";

function assertEquals(actual: unknown, expected: unknown, message = "Values differ") {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${message}: expected ${JSON.stringify(expected)}, received ${JSON.stringify(actual)}`);
  }
}
function assertExists(value: unknown, message = "Expected a value"): asserts value {
  if (value === undefined || value === null) throw new Error(message);
}

function setup(options: { userId?: string; role?: string; enrolled?: boolean; roomExists?: boolean; authOk?: boolean } = {}) {
  const userId = options.userId ?? lecturerId;
  const role = options.role ?? (userId === lecturerId ? "lecturer" : "student");
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const envValues: Record<string, string> = {
    SUPABASE_URL: "https://project.supabase.co",
    SUPABASE_ANON_KEY: "test-anon-key",
    DAILY_API_KEY: "test-daily-key",
    MAX_PARTICIPANTS: "200",
  };
  const handler = createLiveRoomHandler({
    env: (key) => envValues[key],
    now: () => 1_800_000_000_000,
    fetch: async (input, init) => {
      const url = String(input);
      calls.push({ url, init });
      if (url.endsWith("/auth/v1/user")) {
        return new Response(JSON.stringify({ id: userId }), { status: options.authOk === false ? 401 : 200 });
      }
      if (url.includes("/rest/v1/classes?")) {
        return new Response(JSON.stringify([{ id: classId, lecturer_id: lecturerId }]));
      }
      if (url.includes("/rest/v1/profiles?")) {
        return new Response(JSON.stringify([{ full_name: "Test User", role }]));
      }
      if (url.includes("/rest/v1/enrollments?")) {
        return new Response(JSON.stringify(options.enrolled === false ? [] : [{ student_id: studentId }]));
      }
      if (url.includes("/rooms/fa-") && (!init || init.method !== "POST")) {
        return options.roomExists === false
          ? new Response(JSON.stringify({ error: "not found" }), { status: 404 })
          : new Response(JSON.stringify({ name: `fa-${classId}`, url: "https://test.daily.co/fa-room" }));
      }
      if (url.endsWith("/rooms") && init?.method === "POST") {
        return new Response(JSON.stringify({ name: `fa-${classId}`, url: "https://test.daily.co/fa-room" }));
      }
      if (url.endsWith("/meeting-tokens")) {
        return new Response(JSON.stringify({ token: "daily-meeting-token-test-value" }));
      }
      return new Response("unexpected request", { status: 500 });
    },
  });
  return { handler, calls };
}

function post(body: unknown = { class_id: classId }) {
  return new Request("https://project.supabase.co/functions/v1/live-room", {
    method: "POST",
    headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

Deno.test("requires a valid Supabase session", async () => {
  const { handler } = setup({ authOk: false });
  const response = await handler(post());
  assertEquals(response.status, 401);
});

Deno.test("rejects an unassigned user with a lecturer role", async () => {
  const { handler } = setup({ userId: studentId, role: "lecturer" });
  const response = await handler(post());
  assertEquals(response.status, 403);
  assertEquals((await response.json()).error, "forbidden");
});

Deno.test("rejects students who are not enrolled", async () => {
  const { handler } = setup({ userId: studentId, role: "student", enrolled: false });
  const response = await handler(post());
  assertEquals(response.status, 403);
  assertEquals((await response.json()).error, "not_enrolled");
});

Deno.test("lecturer creates a private room and receives owner-only permissions", async () => {
  const { handler, calls } = setup({ roomExists: false });
  const response = await handler(post());
  const result = await response.json();
  assertEquals(response.status, 200);
  assertEquals(result.owner, true);
  assertExists(result.expires_at);
  const createCall = calls.find((call) => call.url.endsWith("/rooms") && call.init?.method === "POST");
  assertExists(createCall);
  const roomBody = JSON.parse(String(createCall.init?.body));
  assertEquals(roomBody.privacy, "private");
  const tokenCall = calls.find((call) => call.url.endsWith("/meeting-tokens"));
  assertExists(tokenCall);
  const tokenBody = JSON.parse(String(tokenCall.init?.body));
  assertEquals(tokenBody.properties.is_owner, true);
  assertEquals(tokenBody.properties.enable_screenshare, true);
  assertEquals(tokenBody.properties.eject_at_token_exp, true);
});

Deno.test("enrolled students receive non-owner tokens with media initially muted", async () => {
  const { handler, calls } = setup({ userId: studentId, role: "student", enrolled: true });
  const response = await handler(post());
  const result = await response.json();
  assertEquals(response.status, 200);
  assertEquals(result.owner, false);
  const tokenCall = calls.find((call) => call.url.endsWith("/meeting-tokens"));
  assertExists(tokenCall);
  const tokenBody = JSON.parse(String(tokenCall.init?.body));
  assertEquals(tokenBody.properties.is_owner, false);
  assertEquals(tokenBody.properties.enable_screenshare, false);
  assertEquals(tokenBody.properties.start_audio_off, true);
  assertEquals(tokenBody.properties.start_video_off, true);
  assertEquals(tokenBody.properties.eject_at_token_exp, true);
});

Deno.test("rejects invalid class identifiers before any Daily call", async () => {
  const { handler, calls } = setup();
  const response = await handler(post({ class_id: "not-a-uuid" }));
  assertEquals(response.status, 400);
  assertEquals(calls.some((call) => call.url.includes("api.daily.co")), false);
});
