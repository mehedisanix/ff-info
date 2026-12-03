const UPSTREAM_BASE = "https://auraffxserverinfocheckerapi.onrender.com";
const DEFAULT_ADMIN_PASSWORD = "5274100";
const KV_STATE_KEY = "ff_info_api_state_v1";

const CREDITS = {
  Api_Owner: "@XrootCodeX",
  Telegram: "@CobraX_Empire",
  Developer: "@MehediSanix"
};

const MEMORY_STATE = {
  apiEnabled: true,
  totalRequests: 0
};

export default {
  async fetch(request, env, ctx) {
    const urlObj = new URL(request.url);
    const pathname = urlObj.pathname;

    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Accept, x-admin-password"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const jsonResponse = (data, status = 200) =>
      new Response(JSON.stringify(data, null, 2), {
        status,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
          ...corsHeaders
        }
      });

    const htmlResponse = (html, status = 200) =>
      new Response(html, {
        status,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          ...corsHeaders
        }
      });

    const kv = env && env.API_KV ? env.API_KV : null;
    const adminPass = env && env.ADMIN_PASSWORD ? String(env.ADMIN_PASSWORD) : DEFAULT_ADMIN_PASSWORD;
    const state = await loadState(kv);

    // Admin Control UI
    if (pathname === "/admin" && request.method === "GET") {
      return htmlResponse(renderAdminHtml(state.apiEnabled, Boolean(kv)), 200);
    }

    // Admin API Endpoints
    if (pathname.startsWith("/admin/api/")) {
      const headerPass = request.headers.get("x-admin-password") || "";
      let bodyData = {};
      if (request.method === "POST") {
        try {
          bodyData = await request.json();
        } catch {
          bodyData = {};
        }
      }

      const authPass = headerPass || bodyData.password || "";
      if (!authPass || authPass !== adminPass) {
        return jsonResponse({
          success: false,
          error: "ভুল অ্যাডমিন পাসওয়ার্ড।",
          credits: CREDITS
        }, 401);
      }

      if (pathname === "/admin/api/toggle" && request.method === "POST") {
        state.apiEnabled = typeof bodyData.enabled === "boolean" ? bodyData.enabled : !state.apiEnabled;
        await saveState(kv, state);
        return jsonResponse({
          success: true,
          apiEnabled: state.apiEnabled,
          storage: kv ? "Cloudflare KV" : "Memory",
          credits: CREDITS
        }, 200);
      }

      if (pathname === "/admin/api/stats" && request.method === "GET") {
        return jsonResponse({
          success: true,
          apiEnabled: state.apiEnabled,
          totalRequests: state.totalRequests,
          storage: kv ? "Cloudflare KV" : "Memory",
          credits: CREDITS
        }, 200);
      }

      return jsonResponse({
        success: false,
        error: "Admin endpoint not found.",
        credits: CREDITS
      }, 404);
    }

    if (request.method !== "GET") {
      return jsonResponse({
        success: false,
        error: "Only GET requests are allowed.",
        credits: CREDITS
      }, 405);
    }

    state.totalRequests += 1;
    await saveState(kv, state);

    // Permanent KV-backed API On/Off check
    if (!state.apiEnabled) {
      return jsonResponse({
        success: false,
        status: "disabled",
        error: "API সাময়িকভাবে বন্ধ রাখা হয়েছে। আপডেটের জন্য @CobraX_Empire চ্যানেলে যুক্ত থাকুন।",
        credits: CREDITS
      }, 503);
    }

    const rawUid = urlObj.searchParams.get("uid") || "";
    const uid = rawUid.replace(/\D+/g, "");

    if (!uid || uid.length < 5) {
      return jsonResponse({
        success: false,
        error: "Please provide a valid numeric Free Fire UID (e.g., ?uid=8674177274).",
        credits: CREDITS
      }, 400);
    }

    // Cache TTL (60s) via Cache API (?nocache=1 to bypass)
    const bypassCache = urlObj.searchParams.get("nocache") === "1";
    const cache = caches.default;
    const cacheKey = new Request(`https://cache.local/ff-info?uid=${encodeURIComponent(uid)}`, {
      method: "GET"
    });

    if (!bypassCache) {
      const cachedRes = await cache.match(cacheKey);
      if (cachedRes) {
        const cachedJson = await cachedRes.json();
        cachedJson.cached = true;
        cachedJson.credits = CREDITS;
        return jsonResponse(cachedJson, 200);
      }
    }

    try {
      const upstreamUrl = `${UPSTREAM_BASE}/api/player?uid=${encodeURIComponent(uid)}`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 25000);

      let upstreamRes;
      try {
        upstreamRes = await fetch(upstreamUrl, {
          method: "GET",
          signal: controller.signal,
          headers: {
            "User-Agent": "CobraX-FF-Inspector/2.0",
            "Accept": "application/json"
          }
        });
      } finally {
        clearTimeout(timeoutId);
      }

      const responseBody = await upstreamRes.text();
      const httpCode = upstreamRes.status;

      let decoded;
      try {
        decoded = JSON.parse(responseBody);
      } catch {
        return jsonResponse({
          success: false,
          uid,
          error: "Invalid JSON response received from upstream server.",
          status: httpCode,
          credits: CREDITS
        }, 502);
      }

      if (!decoded || typeof decoded !== "object") {
        return jsonResponse({
          success: false,
          uid,
          error: "Invalid JSON response received from upstream server.",
          status: httpCode,
          credits: CREDITS
        }, 502);
      }

      if (httpCode === 429) {
        return jsonResponse({
          success: false,
          uid,
          error: "High traffic on upstream server. Please wait 3 seconds and retry.",
          credits: CREDITS
        }, 429);
      }

      if (httpCode >= 400 || decoded.success === false) {
        return jsonResponse({
          success: false,
          uid,
          error: decoded.error || "Player record not found.",
          credits: CREDITS
        }, httpCode >= 400 ? httpCode : 404);
      }

      const p = decoded.player && typeof decoded.player === "object" ? decoded.player : decoded;
      const br = p.battle_royale && typeof p.battle_royale === "object" ? p.battle_royale : {};
      const cs = p.clash_squad && typeof p.clash_squad === "object" ? p.clash_squad : {};
      const g = p.guild && typeof p.guild === "object" ? p.guild : {};
      const pet = p.pet && typeof p.pet === "object" ? p.pet : {};
      const eq = p.equipment && typeof p.equipment === "object" ? p.equipment : {};

      const val =
        p.valuation && typeof p.valuation === "object"
          ? p.valuation
          : p.estimated_valuation && typeof p.estimated_valuation === "object"
          ? p.estimated_valuation
          : {};

      const allFields =
        p.all_fields && typeof p.all_fields === "object"
          ? p.all_fields
          : p.full_properties && typeof p.full_properties === "object"
          ? p.full_properties
          : {};

      const genderRaw = p.gender ?? null;
      const genderTxt =
        genderRaw === 1 || genderRaw === "1"
          ? "Male"
          : genderRaw === 2 || genderRaw === "2"
          ? "Female"
          : genderRaw || "Not specified";

      const hasGuild = Boolean(g.name || g.id);
      const hasPet = Boolean(pet.id || pet.name);
      const allFieldsCount = Array.isArray(allFields) ? allFields.length : Object.keys(allFields).length;

      const finalResponse = {
        success: true,
        cached: false,
        credits: CREDITS,

        basic_info: {
          uid: String(p.uid ?? uid),
          name: p.name ?? p.nickname ?? "Unknown Player",
          level: Number(p.level ?? 0),
          exp: Number(p.exp ?? 0),
          likes: Number(p.likes ?? 0),
          signature: p.signature ?? p.bio ?? "No signature set",
          region: String(p.region_name ?? p.region ?? "GLOBAL").toUpperCase(),
          region_flag: p.region_flag ?? "🌐",
          prime_level: Number(p.prime_level ?? 0),
          is_verified: Boolean(p.celebrity_status ?? p.is_celebrity ?? false),
          days_old: Number(p.days_old ?? 0),
          years_old: p.years_old ?? 0
        },

        account_meta: {
          season_id: p.season_id ?? null,
          account_type: p.account_type ?? "Standard",
          credit_score: p.credit_score ?? p.honor_score ?? 100,
          release_version: p.release_version ?? p.most_recent_ob ?? "Latest",
          gender: genderTxt,
          language: p.language ?? "English",
          mode_preference: p.mode_prefer ?? "All modes",
          active_time: p.time_active ?? "Flexible"
        },

        ranked_stats: {
          battle_royale: {
            tier: br.tier ?? p.br_rank ?? "Unranked",
            points: Number(br.points ?? 0),
            current_rank: br.current_rank ?? br.tier ?? null,
            max_rank: br.max_rank ?? null,
            visibility: br.show_rank ? "Public" : "Private"
          },
          clash_squad: {
            tier: cs.tier ?? p.cs_rank ?? "Unranked",
            stars: Number(cs.points ?? 0),
            current_rank: cs.current_rank ?? cs.tier ?? null,
            max_rank: cs.max_rank ?? null,
            peak_points: cs.peak_points ?? null,
            visibility: cs.show_rank ? "Public" : "Private"
          }
        },

        valuation: {
          bdt: val.bdt ?? "0",
          usd: val.usd ?? "0.00",
          rarity_tier: val.rarity_tier ?? val.tier ?? "Standard"
        },

        pet_info: hasPet
          ? {
              has_pet: true,
              name: pet.name ?? "Unnamed Pet",
              id: pet.id ?? null,
              level: pet.level ?? null,
              exp: pet.exp ?? null,
              skin_id: pet.skin_id ?? null,
              skill_id: pet.skill_id ?? null,
              is_selected: Boolean(pet.is_selected ?? false)
            }
          : {
              has_pet: false,
              name: "No Active Pet"
            },

        guild_info: hasGuild
          ? {
              in_guild: true,
              name: g.name ?? "Unnamed Guild",
              id: g.id ?? null,
              level: g.level ?? null,
              member_count: g.member_count ?? null,
              capacity: g.capacity ?? null,
              owner_id: g.owner_id ?? g.leader_uid ?? null,
              leader: {
                name: g.leader_name ?? "No leader info",
                uid: g.leader_uid ?? null,
                level: g.leader_level ?? null,
                likes: g.leader_likes ?? null,
                region: g.leader_region ?? null,
                br_rank: g.leader_br_points ?? g.leader_br_rank ?? null,
                cs_rank: g.leader_cs_points ?? g.leader_cs_rank ?? null,
                created_at: g.leader_created_at ?? null,
                last_login: g.leader_last_login ?? null
              }
            }
          : {
              in_guild: false,
              name: "No Guild (Solo)"
            },

        armory_and_fashion: {
          weapons: eq.weapons ?? [],
          outfits: eq.outfits ?? [],
          skills: eq.skills ?? [],
          fashion_ids: {
            avatar_id: eq.avatar_id ?? null,
            banner_id: eq.banner_id ?? null,
            booyah_pass_id: eq.bp_id ?? null,
            bp_badges: eq.bp_badges ?? null,
            pin_id: eq.pin_id ?? null,
            badge_id: eq.badge_id ?? null,
            head_id: eq.head_id ?? null,
            mask_id: eq.mask_id ?? null,
            face_paint_id: eq.face_paint_id ?? null,
            top_id: eq.top_id ?? null,
            bottom_id: eq.bottom_id ?? null,
            shoe_id: eq.shoe_id ?? null,
            animation_id: eq.animation_id ?? null,
            transform_animation_id: eq.transform_animation_id ?? null
          }
        },

        total_raw_fields: allFieldsCount,
        all_fields: allFields,
        full_player_raw: p
      };

      const resToCache = new Response(JSON.stringify(finalResponse), {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "public, max-age=60"
        }
      });
      ctx.waitUntil(cache.put(cacheKey, resToCache));

      return jsonResponse(finalResponse, 200);
    } catch (err) {
      const isAbort = err && err.name === "AbortError";
      return jsonResponse({
        success: false,
        uid,
        error: isAbort
          ? "Upstream server unreachable or timed out."
          : "Failed to fetch player data from upstream server.",
        details: err && err.message ? err.message : String(err),
        credits: CREDITS
      }, 502);
    }
  }
};

async function loadState(kv) {
  if (kv) {
    try {
      const saved = await kv.get(KV_STATE_KEY, { type: "json" });
      if (saved && typeof saved === "object") {
        return {
          apiEnabled: typeof saved.apiEnabled === "boolean" ? saved.apiEnabled : true,
          totalRequests: Number(saved.totalRequests) || 0
        };
      }
    } catch {}
  }
  return { ...MEMORY_STATE };
}

async function saveState(kv, state) {
  MEMORY_STATE.apiEnabled = Boolean(state.apiEnabled);
  MEMORY_STATE.totalRequests = Number(state.totalRequests) || 0;
  if (kv) {
    try {
      await kv.put(KV_STATE_KEY, JSON.stringify(MEMORY_STATE));
    } catch {}
  }
}

function renderAdminHtml(enabled, hasKv) {
  return `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Admin • ${CREDITS.Telegram}</title>
  <style>
    body { font-family: sans-serif; background: #0b0f17; color: #f1f5f9; padding: 24px; }
    .box { max-width: 440px; margin: 0 auto; background: #131b2b; padding: 20px; border-radius: 14px; border: 1px solid #24324d; }
    input, button { width: 100%; padding: 11px; margin-top: 10px; border-radius: 8px; border: none; font-size: 14px; }
    input { background: #0b0f17; color: #fff; border: 1px solid #334155; }
    button { background: #22c55e; color: #052e16; font-weight: 700; cursor: pointer; }
    .off { background: #ef4444; color: #fff; }
    .meta { font-size: 12px; color: #94a3b8; margin-top: 12px; }
  </style>
</head>
<body>
  <div class="box">
    <h3>API Control (${CREDITS.Telegram})</h3>
    <p class="meta">Owner: ${CREDITS.Api_Owner} | Dev: ${CREDITS.Developer} | Storage: ${hasKv ? "Cloudflare KV" : "Memory"}</p>
    <p>Status: <strong id="st">${enabled ? "ONLINE" : "OFFLINE"}</strong></p>
    <input type="password" id="pw" placeholder="Admin Password" />
    <button id="btn" class="${enabled ? "off" : ""}" onclick="toggle()">${enabled ? "Turn OFF API" : "Turn ON API"}</button>
    <div id="msg" class="meta"></div>
  </div>
  <script>
    async function toggle() {
      const password = document.getElementById("pw").value.trim();
      const res = await fetch("/admin/api/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-password": password },
        body: JSON.stringify({ password })
      });
      const data = await res.json();
      if (!res.ok) return alert(data.error || "Failed");
      const on = Boolean(data.apiEnabled);
      document.getElementById("st").textContent = on ? "ONLINE" : "OFFLINE";
      const btn = document.getElementById("btn");
      btn.textContent = on ? "Turn OFF API" : "Turn ON API";
      btn.className = on ? "off" : "";
      document.getElementById("msg").textContent = "Saved to " + data.storage;
    }
  </script>
</body>
</html>`;
}
