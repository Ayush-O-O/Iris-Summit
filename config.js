// Public browser configuration. Never put a database password or secret key here.
const IRIS_URL = "https://welbavmpojawhgdcnqmr.supabase.co";
const IRIS_KEY = "sb_publishable_qqV4ys74gCDnYhluLQwdDQ_jPHi8z1c";
const IRIS_READY = /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(IRIS_URL)
  && IRIS_KEY.startsWith("sb_publishable_");
const IRIS_API = IRIS_READY ? IRIS_URL.replace(/\/$/, "") + "/rest/v1" : "";
