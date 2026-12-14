// Supabase Edge Function: authenticated Daily.co rooms for French Academy live classes.
// The Supabase gateway verifies JWT signatures (verify_jwt=true); /auth/v1/user
// independently resolves the verified bearer token to a real Supabase user.
type Json = Record<string, unknown>;
type Dependencies = {
  env?: (name: string) => string | undefined;
  fetch?: typeof fetch;
  now?: () => number;
};

const DEFAULT_MAX_PARTICIPANTS = 200;
const MAX_BODY_BYTES = 8_192;
const ROOM_LIFETIME_SECONDS = 7 * 24 * 60 * 60;
const TOKEN_LIFETIME_SECONDS = 4 * 60 * 60;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function json(body: Json, status = 200, origin = "*"): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin",
    },
  });
}

function errorResponse(code: string, message: string, status: number, origin: string): Response {
  return json({ ok: false, error: code, message }, status, origin);
}

function safeOrigin(request: Request, configured: string): string {
  const origin = request.headers.get("Origin");
  if (!origin) return "*";
  const allow = configured.split(",").map((v) => v.trim()).filter(Boolean);
  if (allow.includes("*")) return "*";
  return allow.includes(origin) ? origin : "";
}

function parseMaxParticipants(value: string | undefined): number | null {
  const parsed = value === undefined || value.trim() === "" ? DEFAULT_MAX_PARTICIPANTS : Number(value);
  return Number.isInteger(parsed) && parsed >= 2 && parsed <= DEFAULT_MAX_PARTICIPANTS ? parsed : null;
}

export function createLiveRoomHandler(deps: Dependencies = {}) {
  const getEnv = deps.env ?? ((name: string) => Deno.env.get(name));
  const fetcher = deps.fetch ?? fetch;
  const now = deps.now ?? (() => Date.now());

  return async (request: Request): Promise<Response> => {
    const allowedOrigins = getEnv("LIVE_ROOM_ALLOWED_ORIGINS") ?? "*";
    const origin = safeOrigin(request, allowedOrigins);

    if (request.method === "OPTIONS") {
      if (!origin) return new Response(null, { status: 403 });
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": origin,
          "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Vary": "Origin",
        },
      });
    }
    if (request.method !== "POST") return errorResponse("method_not_allowed", "Use POST to request a live-class ticket.", 405, origin || "*");
    if (!origin) return errorResponse("origin_not_allowed", "This website is not allowed to access live classes.", 403, "*");

    const supabaseUrl = (getEnv("SUPABASE_URL") ?? "").replace(/\/$/, "");
    const anonKey = getEnv("SUPABASE_ANON_KEY") ?? "";
    const dailyKey = getEnv("DAILY_API_KEY") ?? "";
    if (!supabaseUrl || !anonKey || !dailyKey) {
      return errorResponse("not_configured", "The live-class service is not fully configured. Please contact the administrator.", 503, origin);
    }

    const authorization = request.headers.get("Authorization") ?? "";
    const bearer = authorization.match(/^Bearer\s+(\S+)$/i)?.[1];
    if (!bearer) return errorResponse("not_signed_in", "Please sign in again before joining this class.", 401, origin);

    try {
      const userResponse = await fetcher(`${supabaseUrl}/auth/v1/user`, {
        headers: { apikey: anonKey, Authorization: `Bearer ${bearer}` },
        signal: AbortSignal.timeout(8_000),
      });
      if (!userResponse.ok) return errorResponse("not_signed_in", "Your session is invalid or has expired. Please sign in again.", 401, origin);
      const user = await userResponse.json() as { id?: unknown };
      const userId = typeof user.id === "string" ? user.id : "";
      if (!UUID_RE.test(userId)) return errorResponse("not_signed_in", "Your session could not be verified. Please sign in again.", 401, origin);

      const declaredLength = Number(request.headers.get("Content-Length") ?? 0);
      if (declaredLength > MAX_BODY_BYTES) return errorResponse("bad_request", "The request is too large.", 413, origin);
      const rawBody = await request.text();
      if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
        return errorResponse("bad_request", "The request is too large.", 413, origin);
      }
      let body: Json;
      try {
        const parsed = JSON.parse(rawBody || "{}");
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid body");
        body = parsed as Json;
      } catch {
        return errorResponse("bad_request", "The live-class request is not valid JSON.", 400, origin);
      }

      const classId = typeof body.class_id === "string" ? body.class_id.trim() : "";
      if (!UUID_RE.test(classId)) return errorResponse("bad_request", "A valid class is required.", 400, origin);
      if (body.voice !== undefined && typeof body.voice !== "boolean") {
        return errorResponse("bad_request", "The voice setting must be true or false.", 400, origin);
      }
      const voice = body.voice === true;

      const supabaseHeaders = { apikey: anonKey, Authorization: `Bearer ${bearer}` };
      const rest = async (path: string): Promise<Response> => fetcher(`${supabaseUrl}/rest/v1/${path}`, {
        headers: { ...supabaseHeaders, Accept: "application/json" },
        signal: AbortSignal.timeout(8_000),
      });

      const classResponse = await rest(`classes?id=eq.${encodeURIComponent(classId)}&select=id,lecturer_id`);
      if (!classResponse.ok) return errorResponse("authorization_unavailable", "Class authorization could not be checked. Please try again.", 503, origin);
      const classes = await classResponse.json() as Array<{ id?: string; lecturer_id?: string }>;
      if (!Array.isArray(classes) || !classes[0]) {
        return errorResponse("class_not_found", "This class does not exist or is not available to your account.", 404, origin);
      }

      const isLecturer = classes[0].lecturer_id === userId;
      const profileResponse = await rest(`profiles?id=eq.${encodeURIComponent(userId)}&select=full_name,role`);
      if (!profileResponse.ok) return errorResponse("authorization_unavailable", "Your account permissions could not be checked. Please try again.", 503, origin);
      const profiles = await profileResponse.json() as Array<{ full_name?: string | null; role?: string }>;
      if (!Array.isArray(profiles) || !profiles[0]) {
        return errorResponse("profile_required", "Your profile is not ready. Please sign in again.", 403, origin);
      }

      if (isLecturer) {
        if (profiles[0].role !== "lecturer") {
          return errorResponse("forbidden", "Only the assigned lecturer account can host this class.", 403, origin);
        }
      } else {
        if (profiles[0].role !== "student") {
          return errorResponse("forbidden", "This account is not authorized to join as a student.", 403, origin);
        }
        const enrollmentResponse = await rest(
          `enrollments?class_id=eq.${encodeURIComponent(classId)}&student_id=eq.${encodeURIComponent(userId)}&select=student_id&limit=1`,
        );
        if (!enrollmentResponse.ok) {
          return errorResponse("authorization_unavailable", "Your class enrollment could not be checked. Please try again.", 503, origin);
        }
        const enrollments = await enrollmentResponse.json() as Array<{ student_id?: string }>;
        if (!Array.isArray(enrollments) || enrollments.length === 0) {
          return errorResponse("not_enrolled", "You must be enrolled in this class before joining its live room.", 403, origin);
        }
      }

      const maxParticipants = parseMaxParticipants(getEnv("MAX_PARTICIPANTS"));
      if (maxParticipants === null) {
        return errorResponse("invalid_room_capacity", "The live-class participant limit is invalid. Please contact the administrator.", 503, origin);
      }

      const dailyFetch = (path: string, init: RequestInit = {}) => fetcher(`https://api.daily.co/v1${path}`, {
        ...init,
        headers: {
          Authorization: `Bearer ${dailyKey}`,
          "Content-Type": "application/json",
          ...(init.headers as Record<string, string> | undefined),
        },
        signal: AbortSignal.timeout(12_000),
      });
      const roomName = `fa-${classId}`;
      const roomResponse = await dailyFetch(`/rooms/${encodeURIComponent(roomName)}`);
      let room: { url?: string; name?: string };
      if (roomResponse.ok) {
        room = await roomResponse.json() as { url?: string; name?: string };
        if (room.name && room.name !== roomName) {
          return errorResponse("room_mismatch", "The class room configuration is invalid. Please contact the administrator.", 502, origin);
        }
      } else if (roomResponse.status === 404 && isLecturer) {
        const roomExpiry = Math.floor(now() / 1000) + ROOM_LIFETIME_SECONDS;
        const createResponse = await dailyFetch("/rooms", {
          method: "POST",
          body: JSON.stringify({
            name: roomName,
            privacy: "private",
            properties: {
              exp: roomExpiry,
              enable_chat: true,
              enable_hand_raising: true,
              enable_people_ui: true,
              enable_screenshare: true,
              max_participants: maxParticipants,
            },
          }),
        });
        if (!createResponse.ok) {
          return errorResponse("daily_room_create_failed", "The video provider could not create the classroom. Please try again later.", 502, origin);
        }
        room = await createResponse.json() as { url?: string; name?: string };
      } else if (roomResponse.status === 404) {
        return errorResponse("not_started", "The lecturer has not opened this live class yet. Please try again shortly.", 409, origin);
      } else {
        return errorResponse("daily_room_unavailable", "The video provider could not load this classroom. Please try again later.", 502, origin);
      }

      if (typeof room.url !== "string" || !/^https:\/\/[a-z0-9-]+\.daily\.co\//i.test(room.url)) {
        return errorResponse("daily_room_invalid", "The video provider returned an invalid classroom address.", 502, origin);
      }

      const tokenExpiry = Math.floor(now() / 1000) + TOKEN_LIFETIME_SECONDS;
      const displayName = String(profiles[0].full_name || (isLecturer ? "Lecturer" : "Student")).trim().slice(0, 60);
      const recording = getEnv("DAILY_RECORDING") ?? "local";
      const tokenProperties: Json = {
        room_name: roomName,
        user_name: displayName || (isLecturer ? "Lecturer" : "Student"),
        is_owner: isLecturer,
        exp: tokenExpiry,
        eject_at_token_exp: true,
        start_audio_off: !isLecturer,
        start_video_off: !isLecturer || voice,
        enable_screenshare: isLecturer,
      };
      if (isLecturer && (recording === "cloud" || recording === "local")) {
        tokenProperties.enable_recording = recording;
      }

      const tokenResponse = await dailyFetch("/meeting-tokens", {
        method: "POST",
        body: JSON.stringify({ properties: tokenProperties }),
      });
      if (!tokenResponse.ok) {
        return errorResponse("daily_token_failed", "The video provider could not issue your secure entry ticket. Please try again.", 502, origin);
      }
      const tokenBody = await tokenResponse.json() as { token?: unknown };
      if (typeof tokenBody.token !== "string" || tokenBody.token.length < 20) {
        return errorResponse("daily_token_invalid", "The video provider returned an invalid entry ticket.", 502, origin);
      }

      return json({
        ok: true,
        url: room.url,
        token: tokenBody.token,
        owner: isLecturer,
        expires_at: new Date(tokenExpiry * 1000).toISOString(),
      }, 200, origin);
    } catch (error) {
      if (error instanceof DOMException && error.name === "TimeoutError") {
        return errorResponse("service_timeout", "The live-class service took too long to respond. Please try again.", 504, origin);
      }
      console.error("live-room request failed", error instanceof Error ? error.message : "unknown error");
      return errorResponse("server_error", "The live-class service encountered an unexpected error. Please try again.", 500, origin);
    }
  };
}

if (import.meta.main) {
  Deno.serve(createLiveRoomHandler());
}
