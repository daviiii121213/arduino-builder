// Envia localização e uso de apps do PRÓPRIO usuário, somente se ele ativou o
// compartilhamento (Família › Localização e apps). Quem vê são os chefes da família.
import { call } from "./client";
import type { Rec } from "../modules/types";

let lastLoc = 0;
let lastUsage = 0;

function browserLocation(): Promise<{ lat: number; lng: number; accuracy: number } | null> {
  return new Promise((resolve) => {
    if (!("geolocation" in navigator)) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 5 * 60000 },
    );
  });
}

export async function readLocation(): Promise<{ lat: number; lng: number; accuracy: number } | null> {
  if (window.Android?.getLocation) {
    const raw = window.Android.getLocation();
    if (raw) { const o = JSON.parse(raw); return { lat: o.lat, lng: o.lng, accuracy: o.accuracy }; }
    return null;
  }
  return browserLocation();
}

export function readUsage(): Array<{ name: string; package: string; minutes: number }> | null {
  if (!window.Android?.getUsageToday || !window.Android.hasUsageAccess?.()) return null;
  try { return JSON.parse(window.Android.getUsageToday()); } catch { return null; }
}

/** Chamado periodicamente; respeita o consentimento e limita a frequência. */
export async function syncSharing(force = false): Promise<void> {
  try {
    const [s, ctx] = await Promise.all([call<Rec>("settings.get"), call<Rec>("auth.context")]);
    if (!ctx.family_id) return;
    const now = Date.now();
    if (s.share_location && (force || now - lastLoc > 10 * 60000)) {
      const loc = await readLocation();
      if (loc) { await call("family.report_location", loc); lastLoc = now; }
    }
    if (s.share_app_usage && (force || now - lastUsage > 30 * 60000)) {
      const apps = readUsage();
      if (apps) { await call("family.report_usage", { apps }); lastUsage = now; }
    }
  } catch {
    /* sem família, sem permissão ou offline: tenta na próxima vez */
  }
}
