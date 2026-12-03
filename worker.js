const AES_KEY_B64 = "WWcmdGMlREV1aDYlWmNeOA==";
const AES_IV_B64 = "Nm95WkRyMjJFM3ljaGpNJQ==";
const RELEASE_VERSION = "OB49";
const UA = "ART/2.2.0 (Linux; U; Android 14; SAMSUNG_S25 Build/UP1A.240905.001)";
const CDN_BASE = "https://cdn.jsdelivr.net/gh/ShahGCreator/icon@main/PNG";
const API_VERSION = "4.0.0";
const DEFAULT_ADMIN_PASSWORD = "5274100";
const KV_STATE_KEY = "ff_player_api_state_v1";

const SCRIPT_INFO = {
  owner: "@MehediSanix",
  developer: "@XrootCodeX",
  channel: "@CobraX_Empire",
  channel_url: "https://t.me/CobraX_Empire"
};

const REGION_CREDS = {
  IND: "uid=3197059560&password=3EC146CD4EEF7A640F2967B06D7F4413BD4FB37382E0ED260E214E8BACD96734",
  BR: "uid=3939493997&password=D08775EC0CCCEA77B2426EBC4CF04C097E0D58822804756C02738BF37578EE17",
  US: "uid=3939493997&password=D08775EC0CCCEA77B2426EBC4CF04C097E0D58822804756C02738BF37578EE17",
  SAC: "uid=3939493997&password=D08775EC0CCCEA77B2426EBC4CF04C097E0D58822804756C02738BF37578EE17",
  NA: "uid=3939493997&password=D08775EC0CCCEA77B2426EBC4CF04C097E0D58822804756C02738BF37578EE17",
  DEFAULT: "uid=3937206629&password=E4D17A3799816184A9BA20C68D8DE55C69180F8C793CA1C6B164C6D14848D8DF"
};

const SUPPORTED_REGIONS = [
  "BD", "IND", "SG", "BR", "US", "SAC", "NA", "RU",
  "ID", "TW", "VN", "TH", "ME", "PK", "CIS", "EUROPE"
];

const GENDER_MAP = { 0: "Gender_UNKNOWN", 1: "Gender_MALE", 2: "Gender_FEMALE" };
const LANG_MAP = {
  0: "Language_UNKNOWN", 1: "Language_ENGLISH", 2: "Language_HINDI", 3: "Language_INDONESIA",
  4: "Language_THAI", 5: "Language_VIETNAMESE", 6: "Language_ARABIC", 7: "Language_MALAY",
  8: "Language_TAGALOG", 9: "Language_RUSSIAN", 10: "Language_FRENCH", 11: "Language_PORTUGUESE",
  12: "Language_SPANISH", 13: "Language_TURKISH", 14: "Language_CHINESE_TRADITIONAL",
  15: "Language_CHINESE_SIMPLIFIED", 16: "Language_KOREAN", 17: "Language_JAPANESE",
  18: "Language_GERMAN", 19: "Language_BURMESE", 20: "Language_BENGALI", 21: "Language_TAMIL"
};
const MODE_MAP = { 0: "ModePrefer_NONE", 1: "ModePrefer_BR", 2: "ModePrefer_CS", 3: "ModePrefer_CLASH_SQUAD" };
const RANK_SHOW = { 0: "RankShow_NONE", 1: "RankShow_BR", 2: "RankShow_CS" };
const EXT_SHOW = { 0: "ExternalIconShowType_NONE", 1: "ExternalIconShowType_FRIEND", 2: "ExternalIconShowType_ALL" };
const EXT_STATUS = { 0: "ExternalIconStatus_NONE", 1: "ExternalIconStatus_NOT_IN_USE", 2: "ExternalIconStatus_IN_USE" };
const REWARD_MAP = { 0: "REWARD_STATE_NONE", 1: "REWARD_STATE_UNCLAIMED", 2: "REWARD_STATE_CLAIMED", 3: "REWARD_STATE_EXPIRED" };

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
      "Access-Control-Allow-Headers": "Content-Type, x-admin-password"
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

    if (pathname === "/admin" && request.method === "GET") {
      return htmlResponse(renderAdminHtml(state.apiEnabled, Boolean(kv)), 200);
    }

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
          status: "error",
          error: { code: "UNAUTHORIZED", message: "ভুল অ্যাডমিন পাসওয়ার্ড।" }
        }, 401);
      }

      if (pathname === "/admin/api/toggle" && request.method === "POST") {
        state.apiEnabled = typeof bodyData.enabled === "boolean" ? bodyData.enabled : !state.apiEnabled;
        await saveState(kv, state);
        return jsonResponse({
          status: "success",
          apiEnabled: state.apiEnabled,
          storage: kv ? "Cloudflare KV" : "Memory",
          credit: SCRIPT_INFO
        }, 200);
      }

      if (pathname === "/admin/api/stats" && request.method === "GET") {
        return jsonResponse({
          status: "success",
          apiEnabled: state.apiEnabled,
          totalRequests: state.totalRequests,
          storage: kv ? "Cloudflare KV" : "Memory",
          credit: SCRIPT_INFO
        }, 200);
      }

      return jsonResponse({ status: "error", error: { code: "NOT_FOUND", message: "Endpoint not found." } }, 404);
    }

    state.totalRequests += 1;
    await saveState(kv, state);

    if (!state.apiEnabled) {
      return jsonResponse({
        status: "disabled",
        api_version: API_VERSION,
        credit: SCRIPT_INFO,
        error: {
          code: "API_DISABLED",
          message: "API সাময়িকভাবে বন্ধ রাখা হয়েছে। আপডেটের জন্য @CobraX_Empire চ্যানেলে যুক্ত থাকুন।"
        }
      }, 503);
    }

    const uid = (urlObj.searchParams.get("uid") || "").trim();
    if (!uid) {
      return jsonResponse({
        status: "error",
        api_version: API_VERSION,
        credit: SCRIPT_INFO,
        error: { code: "MISSING_UID", message: "Parameter 'uid' is required." }
      }, 400);
    }

    if (!/^\d{5,12}$/.test(uid)) {
      return jsonResponse({
        status: "error",
        api_version: API_VERSION,
        credit: SCRIPT_INFO,
        error: { code: "INVALID_UID", message: "UID must be 5–12 digits." }
      }, 400);
    }

    try {
      const data = await autoSearchPlayer(uid);
      if (!data) {
        return jsonResponse({
          status: "error",
          api_version: API_VERSION,
          credit: SCRIPT_INFO,
          error: { code: "PLAYER_NOT_FOUND", message: `Player UID ${uid} not found.` }
        }, 404);
      }

      return jsonResponse({
        status: "success",
        api_version: API_VERSION,
        realtime: true,
        cached: false,
        timestamp: new Date().toISOString(),
        credit: SCRIPT_INFO,
        data
      }, 200);
    } catch (err) {
      return jsonResponse({
        status: "error",
        api_version: API_VERSION,
        credit: SCRIPT_INFO,
        error: { code: "INTERNAL_ERROR", message: err && err.message ? err.message : String(err) }
      }, 500);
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

function b64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function concatBytes(parts) {
  const total = parts.reduce((sum, p) => sum + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

function pbVarint(n) {
  let num = Math.max(0, Math.floor(Number(n) || 0));
  const bytes = [];
  while (num > 0x7f) {
    bytes.push((num & 0x7f) | 0x80);
    num = Math.floor(num / 128);
  }
  bytes.push(num & 0x7f);
  return new Uint8Array(bytes);
}

function pbTag(fieldNo, wireType) {
  return pbVarint((fieldNo << 3) | wireType);
}

function pbStr(fieldNo, str) {
  const enc = new TextEncoder().encode(String(str));
  return concatBytes([pbTag(fieldNo, 2), pbVarint(enc.length), enc]);
}

function pbInt(fieldNo, num) {
  return concatBytes([pbTag(fieldNo, 0), pbVarint(num)]);
}

function pbReadVarint(buf, state) {
  let result = 0;
  let multiplier = 1;
  while (state.pos < buf.length) {
    const byte = buf[state.pos++];
    result += (byte & 0x7f) * multiplier;
    multiplier *= 128;
    if ((byte & 0x80) === 0) break;
  }
  return result;
}

function pbDecode(buf) {
  if (!(buf instanceof Uint8Array)) buf = new Uint8Array(buf);
  const fields = {};
  const state = { pos: 0 };
  while (state.pos < buf.length) {
    const tag = pbReadVarint(buf, state);
    if (!tag) break;
    const fn = Math.floor(tag / 8);
    const wt = tag & 0x07;
    if (!fields[fn]) fields[fn] = [];
    if (wt === 0) {
      fields[fn].push(pbReadVarint(buf, state));
    } else if (wt === 1) {
      fields[fn].push(buf.slice(state.pos, state.pos + 8));
      state.pos += 8;
    } else if (wt === 2) {
      const len = pbReadVarint(buf, state);
      fields[fn].push(buf.slice(state.pos, state.pos + len));
      state.pos += len;
    } else if (wt === 5) {
      fields[fn].push(buf.slice(state.pos, state.pos + 4));
      state.pos += 4;
    } else {
      break;
    }
  }
  return fields;
}

function pbPackedVarints(buf) {
  const out = [];
  const state = { pos: 0 };
  while (state.pos < buf.length) {
    const v = pbReadVarint(buf, state);
    if (v !== 0) out.push(v);
  }
  return out;
}

function pbNum(f, n) {
  const v = f[n]?.[0];
  return v === undefined || v instanceof Uint8Array || v === 0 ? null : Number(v);
}

function pbNumRaw(f, n) {
  const v = f[n]?.[0];
  return v === undefined || v instanceof Uint8Array ? null : Number(v);
}

function pbStrVal(f, n) {
  const v = f[n]?.[0];
  if (!(v instanceof Uint8Array)) return null;
  const s = new TextDecoder("utf-8", { fatal: false }).decode(v).trim();
  return s !== "" ? s : null;
}

function pbNums(f, n) {
  return (f[n] || [])
    .filter((v) => typeof v === "number" && v !== 0)
    .map((v) => Number(v));
}

function pbBufVal(f, n) {
  const v = f[n]?.[0];
  return v instanceof Uint8Array && v.length > 0 ? v : null;
}

function pbPacked(f, n) {
  const b = pbBufVal(f, n);
  return b ? pbPackedVarints(b) : [];
}

function pbBool(f, n) {
  const v = pbNumRaw(f, n);
  return v !== null ? Boolean(v) : null;
}

function tsToDate(ts) {
  if (!ts) return null;
  const d = new Date(Number(ts) * 1000);
  if (Number.isNaN(d.getTime())) return null;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${day} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function clean(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== null && v !== undefined && v !== "") out[k] = v;
  }
  return out;
}

async function aesEncrypt(plainBytes) {
  const key = await crypto.subtle.importKey(
    "raw",
    b64ToBytes(AES_KEY_B64),
    { name: "AES-CBC" },
    false,
    ["encrypt"]
  );
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-CBC", iv: b64ToBytes(AES_IV_B64) },
    key,
    plainBytes
  );
  return new Uint8Array(encrypted);
}

async function doPost(url, body, headers) {
  const res = await fetch(url, {
    method: "POST",
    headers,
    body
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${url}`);
  }
  return new Uint8Array(await res.arrayBuffer());
}

async function fetchAccessToken(creds) {
  const payload = `${creds}&response_type=token&client_type=2&client_secret=2ee44819e9b4598845141067b281621874d0d5d7af9d8f7e00c1e54715b7d1e3&client_id=100067`;
  const rawBuf = await doPost(
    "https://ffmconnect.live.gop.garenanow.com/oauth/guest/token/grant",
    payload,
    {
      "User-Agent": UA,
      "Connection": "Keep-Alive",
      "Content-Type": "application/x-www-form-urlencoded"
    }
  );
  const text = new TextDecoder().decode(rawBuf);
  const d = JSON.parse(text);
  if (!d.access_token) throw new Error("OAuth token fetch failed");
  return [d.access_token, d.open_id || "0"];
}

async function fetchJwt(openId, loginToken) {
  const proto = concatBytes([
    pbStr(22, openId),
    pbStr(23, "4"),
    pbStr(29, loginToken),
    pbStr(99, "4")
  ]);
  const respBuf = await doPost(
    "https://loginbp.ggblueshark.com/MajorLogin",
    await aesEncrypt(proto),
    {
      "User-Agent": UA,
      "Connection": "Keep-Alive",
      "Content-Type": "application/octet-stream",
      "X-Unity-Version": "2018.4.11f1",
      "X-GA": "v1 1",
      "ReleaseVersion": RELEASE_VERSION
    }
  );
  const f = pbDecode(respBuf);
  const tokBytes = pbBufVal(f, 8);
  const srv = pbStrVal(f, 10);
  const tok = tokBytes ? `Bearer ${new TextDecoder().decode(tokBytes)}` : null;
  if (!tok || !srv) throw new Error("JWT login failed");
  return [tok, srv];
}

async function fetchPlayer(uid, token, serverUrl) {
  const proto = concatBytes([pbInt(1, Number(uid)), pbInt(2, 7)]);
  const respBuf = await doPost(
    `${serverUrl.replace(/\/+$/, "")}/GetPlayerPersonalShow`,
    await aesEncrypt(proto),
    {
      "User-Agent": UA,
      "Connection": "Keep-Alive",
      "Content-Type": "application/octet-stream",
      "Authorization": token,
      "X-Unity-Version": "2018.4.11f1",
      "X-GA": "v1 1",
      "ReleaseVersion": RELEASE_VERSION
    }
  );
  return pbDecode(respBuf);
}

function parseBasicInfo(b, uid, region) {
  const extBuf = pbBufVal(b, 49);
  const ext = extBuf ? pbDecode(extBuf) : {};
  const extShow = pbNumRaw(ext, 2);
  const extStatus = pbNumRaw(ext, 3);

  const prefBuf = pbBufVal(b, 41);
  const pref = prefBuf ? pbDecode(prefBuf) : {};
  let brPregs = pbPacked(pref, 3);
  if (!brPregs.length && pbNumRaw(pref, 3) !== null) {
    brPregs = [pbNumRaw(pref, 3)];
  }

  let wskins = pbPacked(b, 30);
  if (!wskins.length) wskins = pbNums(b, 30);

  let slots = pbPacked(b, 31);
  if (!slots.length) slots = pbNums(b, 31);

  const highlights = [];
  for (const h of b[61] || []) {
    if (!(h instanceof Uint8Array)) continue;
    const hf = pbDecode(h);
    const item = {};
    if (pbNum(hf, 1) !== null) item.highLight = pbNum(hf, 1);
    if (pbNum(hf, 2) !== null) item.value = pbNum(hf, 2);
    if (pbNum(hf, 4) !== null) item.slot = pbNum(hf, 4);
    const sub3 = pbBufVal(hf, 3);
    if (sub3) {
      const s3 = pbDecode(sub3);
      const detail = {};
      for (const fn of [1, 2, 3, 4, 5]) {
        if (pbNum(s3, fn) !== null) detail[`f${fn}`] = pbNum(s3, fn);
      }
      if (Object.keys(detail).length) item.detail = detail;
    }
    if (Object.keys(item).length) highlights.push(item);
  }

  return clean({
    accountId: String(pbNum(b, 1) ?? uid),
    nickname: pbStrVal(b, 3),
    level: pbNum(b, 6),
    region: pbStrVal(b, 5) ?? region,
    liked: pbNum(b, 7),
    headPic: pbNum(b, 12),
    bannerId: pbNum(b, 11),
    badgeId: pbNum(b, 14),
    badgeCnt: pbNum(b, 15),
    title: pbNum(b, 48),
    createAt: tsToDate(pbNum(b, 44)),
    lastLoginAt: tsToDate(pbNum(b, 24)),
    releaseVersion: pbStrVal(b, 50),
    accountType: pbNumRaw(b, 2),
    rank: pbNum(b, 36),
    rankingPoints: pbNum(b, 18),
    maxRank: pbNum(b, 19),
    csRank: pbNum(b, 20),
    csRankingPoints: pbNum(b, 21),
    csMaxRank: pbNum(b, 35),
    pinId: pbNum(b, 33),
    showBrRank: pbBool(b, 23),
    showCsRank: pbBool(b, 52),
    showRank: pbBool(b, 53),
    seasonId: pbNum(b, 77) ?? pbNum(b, 66),
    weaponSkinShows: wskins.length ? wskins : null,
    selectedItemSlots: slots.length ? slots : null,
    accountPrefers: { brPregameShowChoices: brPregs.length ? brPregs : [0] },
    externalIconInfo: extShow !== null || extStatus !== null ? {
      showType: EXT_SHOW[extShow ?? 0] ?? `ExternalIconShowType_${extShow ?? 0}`,
      status: EXT_STATUS[extStatus ?? 0] ?? `ExternalIconStatus_${extStatus ?? 0}`
    } : null,
    socialHighLights: highlights.length ? highlights : null,
    socialHighLightsWithBasicInfo: {}
  });
}

function parseProfileInfo(p) {
  const clothes = pbPacked(p, 4);
  const equip = [];
  for (const sb of (p[5] || []).filter((x) => x instanceof Uint8Array)) {
    const sf = pbDecode(sb);
    const slot = pbNumRaw(sf, 1);
    const skillId = pbNumRaw(sf, 2);
    if (skillId !== null) {
      const entry = { skillId };
      if (slot !== null) entry.slot = slot;
      equip.push(entry);
    }
  }
  return clean({
    avatarId: pbNum(p, 1),
    clothes: clothes.length ? clothes : null,
    equipedSkills: equip.length ? equip : null,
    isSelected: pbBool(p, 6),
    isMarkedStar: pbBool(p, 8),
    isSelectedAwaken: pbBool(p, 12),
    skinColor: pbNum(p, 3)
  });
}

function parseClanInfo(cl) {
  return clean({
    clanId: pbNum(cl, 1) ? String(pbNum(cl, 1)) : null,
    clanName: pbStrVal(cl, 2),
    clanLevel: pbNum(cl, 4),
    captainId: pbNum(cl, 3) ? String(pbNum(cl, 3)) : null,
    memberNum: pbNum(cl, 6),
    capacity: pbNum(cl, 5)
  });
}

function parsePetInfo(pe) {
  return clean({
    id: pbNum(pe, 1),
    name: pbStrVal(pe, 2),
    level: pbNum(pe, 3),
    exp: pbNum(pe, 4),
    isSelected: pbBool(pe, 5),
    skinId: pbNum(pe, 6),
    selectedSkillId: pbNum(pe, 9)
  });
}

function parseSocialInfo(si) {
  const g = pbNumRaw(si, 2);
  const lg = pbNumRaw(si, 3);
  const mp = pbNumRaw(si, 8);
  const rs = pbNumRaw(si, 10);
  return clean({
    accountId: pbNum(si, 1) ? String(pbNum(si, 1)) : null,
    gender: g !== null ? (GENDER_MAP[g] ?? `Gender_${g}`) : null,
    language: lg !== null ? (LANG_MAP[lg] ?? `Language_${lg}`) : null,
    modePrefer: mp !== null ? (MODE_MAP[mp] ?? `ModePrefer_${mp}`) : null,
    rankShow: rs !== null ? (RANK_SHOW[rs] ?? `RankShow_${rs}`) : null,
    signature: pbStrVal(si, 9)
  });
}

function parseCreditInfo(cr) {
  const rs = pbNumRaw(cr, 3);
  return clean({
    creditScore: pbNum(cr, 1),
    periodicSummaryEndTime: tsToDate(pbNum(cr, 9)),
    rewardState: rs !== null ? (REWARD_MAP[rs] ?? `REWARD_STATE_${rs}`) : null
  });
}

function buildOutput(uid, region, raw) {
  const b = pbBufVal(raw, 1) ? pbDecode(pbBufVal(raw, 1)) : {};
  const p = pbBufVal(raw, 2) ? pbDecode(pbBufVal(raw, 2)) : {};
  const cl = pbBufVal(raw, 6) ? pbDecode(pbBufVal(raw, 6)) : {};
  const cap = pbBufVal(raw, 7) ? pbDecode(pbBufVal(raw, 7)) : {};
  const pe = pbBufVal(raw, 8) ? pbDecode(pbBufVal(raw, 8)) : {};
  const si = pbBufVal(raw, 9) ? pbDecode(pbBufVal(raw, 9)) : {};
  const dc = pbBufVal(raw, 10) ? pbDecode(pbBufVal(raw, 10)) : {};
  const cr = pbBufVal(raw, 11) ? pbDecode(pbBufVal(raw, 11)) : {};

  const basicInfo = parseBasicInfo(b, uid, region);
  const profileInfo = parseProfileInfo(p);
  const clanInfo = parseClanInfo(cl);
  const petInfo = parsePetInfo(pe);
  const socialInfo = parseSocialInfo(si);
  const creditInfo = parseCreditInfo(cr);

  const basicAccId = pbNum(b, 1);
  const capAccId = pbNum(cap, 1);
  const isDiffCaptain = capAccId !== null && basicAccId !== null && capAccId !== basicAccId;
  const captainInfo = isDiffCaptain ? parseBasicInfo(cap, String(capAccId), region) : null;

  const diamondRes = {};
  if (pbNum(dc, 1) !== null) diamondRes.diamondCost = pbNum(dc, 1);

  const avaId = profileInfo.avatarId ?? pbNum(b, 12);
  const banId = basicInfo.bannerId ?? null;
  const clothes = profileInfo.clothes ?? [];
  let wskins = pbPacked(b, 30);
  if (!wskins.length) wskins = pbNums(b, 30);
  let slots = pbPacked(b, 31);
  if (!slots.length) slots = pbNums(b, 31);

  const cdnUrls = clean({
    avatar: avaId ? `${CDN_BASE}/${avaId}.png` : null,
    banner: banId ? `${CDN_BASE}/${banId}.png` : null,
    equipped: clothes.length ? clothes.map((id) => `${CDN_BASE}/${id}.png`) : null,
    weaponSkins: wskins.length ? wskins.map((id) => `${CDN_BASE}/${id}.png`) : null,
    slots: slots.length ? slots.map((id) => `${CDN_BASE}/${id}.png`) : null
  });

  const out = { basicInfo };
  if (captainInfo && Object.keys(captainInfo).length) out.captainBasicInfo = captainInfo;
  if (Object.keys(clanInfo).length) out.clanBasicInfo = clanInfo;
  if (Object.keys(creditInfo).length) out.creditScoreInfo = creditInfo;
  if (Object.keys(diamondRes).length) out.diamondCostRes = diamondRes;
  if (Object.keys(petInfo).length) out.petInfo = petInfo;
  if (Object.keys(profileInfo).length) out.profileInfo = profileInfo;
  if (Object.keys(socialInfo).length) out.socialInfo = socialInfo;
  out.cdnUrls = cdnUrls;
  return out;
}

async function autoSearchPlayer(uid) {
  const candidates = [...new Set(["DEFAULT", ...Object.keys(REGION_CREDS), ...SUPPORTED_REGIONS])];
  let lastError = null;

  for (const reg of candidates) {
    try {
      const creds = REGION_CREDS[reg] ?? REGION_CREDS.DEFAULT;
      const [accessToken, openId] = await fetchAccessToken(creds);
      const [jwt, serverUrl] = await fetchJwt(openId, accessToken);
      const raw = await fetchPlayer(uid, jwt, serverUrl);
      const data = buildOutput(uid, reg, raw);

      if (data.basicInfo?.nickname || data.basicInfo?.accountId) {
        return data;
      }
    } catch (err) {
      lastError = err;
    }
  }

  if (lastError) throw lastError;
  return null;
}

function renderAdminHtml(enabled, hasKv) {
  return `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Admin • ${SCRIPT_INFO.channel}</title>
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
    <h3>API Control (${SCRIPT_INFO.channel})</h3>
    <p class="meta">Owner: ${SCRIPT_INFO.owner} | Storage: ${hasKv ? "Cloudflare KV" : "Memory"}</p>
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
      if (!res.ok) return alert(data.error?.message || "Failed");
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
