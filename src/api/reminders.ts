// Agenda no Android (APK) os lembretes dos próximos 7 dias, para que toquem
// mesmo com o aplicativo fechado. No navegador/PWA não há esse recurso.
import { call } from "./client";
import { parseISO, toISODate, addDays, fmtDateTime } from "../utils/format";
import type { Rec } from "../modules/types";

interface Reminder {
  id: string;
  at: number;
  title: string;
  body: string;
}

let last = "";

export async function syncAndroidReminders(): Promise<void> {
  if (!window.Android?.scheduleReminders) return;
  try {
    const settings = await call<Rec>("settings.get");
    const n = settings.notifications ?? {};
    if (n.enabled === false) {
      window.Android.scheduleReminders("[]");
      return;
    }
    const advance = Number(n.advance_minutes ?? 30);
    const cats: Rec = n.categories ?? {};
    const from = toISODate(new Date());
    const to = toISODate(addDays(new Date(), 7));
    const ctx = await call<Rec>("auth.context");
    const scopes = ctx.family_id ? ["personal", "family"] : ["personal"];
    const out: Reminder[] = [];
    for (const scope of scopes) {
      const r = await call<{ items: Rec[] }>("calendar.range", { scope, from, to }).catch(() => ({ items: [] as Rec[] }));
      for (const it of r.items) {
        const d = parseISO(it.start_at);
        if (!d) continue;
        const hasTime = String(it.start_at).length > 10;
        let at: Date | null = null;
        let kind = "";
        if (it.kind === "compromisso" || it.kind === "evento" || it.kind === "saude") {
          kind = it.kind === "saude" ? "saude" : "evento";
          at = hasTime ? new Date(d.getTime() - Number(it.reminder_minutes ?? advance) * 60000) : new Date(d.getFullYear(), d.getMonth(), d.getDate(), 8, 0);
        } else if (it.kind === "tarefa" && it.status !== "concluida") {
          kind = "tarefa";
          at = hasTime ? new Date(d.getTime() - Number(it.reminder_minutes ?? advance) * 60000) : new Date(d.getFullYear(), d.getMonth(), d.getDate(), 8, 0);
        } else if (it.kind === "conta" && !it.paid) {
          kind = "vencimento";
          at = new Date(d.getFullYear(), d.getMonth(), d.getDate() - Number(it.reminder_days ?? 0), 9, 0);
        } else if (it.kind === "aniversario") {
          kind = "aniversario";
          at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 8, 0);
        }
        if (!at || cats[kind] === false) continue;
        const label = kind === "vencimento" ? "Conta a vencer" : kind === "tarefa" ? "Tarefa" : kind === "aniversario" ? "Aniversário" : kind === "saude" ? "Consulta ou exame" : "Compromisso";
        out.push({ id: `${it.kind}:${it.id}:${it.start_at}`, at: at.getTime(), title: label, body: `${it.title} — ${fmtDateTime(it.start_at)}` });
      }
    }
    const json = JSON.stringify(out.sort((a, b) => a.at - b.at).slice(0, 60));
    if (json !== last) {
      last = json;
      window.Android.scheduleReminders(json);
    }
  } catch {
    /* sem sessão ou sem permissão: tenta de novo na próxima atualização */
  }
}
