// Interpreta frases curtas em português para criar registros rapidamente.
// Regras fixas (sem inteligência artificial). Exemplos:
//   "dentista amanhã 15h"            -> compromisso amanhã às 15:00
//   "pagar luz sexta"                -> tarefa com prazo na próxima sexta
//   "gastei 50 no mercado"           -> despesa de R$ 50,00, categoria "Mercado"
//   "recebi 1200,50 salário dia 5"   -> receita no dia 5
import { toISODate } from "./format";

export type QuickKind = "tarefa" | "compromisso" | "despesa" | "receita";

export interface QuickResult {
  kind: QuickKind;
  title: string;
  date: string | null; // AAAA-MM-DD
  time: string | null; // HH:MM
  amount: number | null;
  category: string | null;
  priority: number;
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const WEEKDAYS = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];
const MONTHS = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** Remove do texto os trechos reconhecidos, mantendo o restante como título. */
function cut(text: string, re: RegExp): [string, RegExpMatchArray | null] {
  const n = norm(text);
  const m = n.match(re);
  if (!m || m.index === undefined) return [text, null];
  return [text.slice(0, m.index) + " " + text.slice(m.index + m[0].length), m];
}

export function parseQuick(input: string, now: Date = new Date(), forced?: QuickKind): QuickResult {
  let t = ` ${input.trim()} `;
  let date: Date | null = null;
  let time: string | null = null;
  let amount: number | null = null;
  let priority = 1;
  let kind: QuickKind | null = forced ?? null;
  let m: RegExpMatchArray | null;

  // tipo pelo verbo
  [t, m] = cut(t, /\s(gastei|paguei|comprei|despesa( de)?)\s/);
  if (m && !forced) kind = "despesa";
  [t, m] = cut(t, /\s(recebi|ganhei|receita( de)?)\s/);
  if (m && !forced) kind = "receita";

  // prioridade
  [t, m] = cut(t, /\s(urgente|!!)\s/);
  if (m) priority = 3;
  [t, m] = cut(t, /\s(importante|!)\s/);
  if (m) priority = Math.max(priority, 2);

  // valor: "R$ 50", "50 reais", "50,90" (só se for gasto/receita ou tiver R$/reais)
  [t, m] = cut(t, /\s(?:r\$\s?(\d+(?:[.,]\d{1,2})?)|(\d+(?:[.,]\d{1,2})?)\s?(?:reais|real|conto)s?)\s/);
  if (m) amount = Number((m[1] ?? m[2]).replace(",", "."));
  if (amount === null && (kind === "despesa" || kind === "receita")) {
    [t, m] = cut(t, /\s(\d+(?:[.,]\d{1,2})?)\s/);
    if (m) amount = Number(m[1].replace(",", "."));
  }

  // horário: "15h", "15h30", "15:30", "às 9", "as 9h"
  [t, m] = cut(t, /\s(?:as\s|a\s)?(\d{1,2})(?:h|:)(\d{2})?\s/);
  if (!m) [t, m] = cut(t, /\s(?:as|a)\s(\d{1,2})()\s/);
  if (m) {
    const h = Number(m[1]);
    const mi = Number(m[2] || 0);
    if (h < 24 && mi < 60) time = `${String(h).padStart(2, "0")}:${String(mi).padStart(2, "0")}`;
  }

  // data
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const plus = (n: number) => new Date(base.getFullYear(), base.getMonth(), base.getDate() + n);
  [t, m] = cut(t, /\sdepois de amanha\s/);
  if (m) date = plus(2);
  if (!date) { [t, m] = cut(t, /\samanha\s/); if (m) date = plus(1); }
  if (!date) { [t, m] = cut(t, /\shoje\s/); if (m) date = plus(0); }
  if (!date) {
    [t, m] = cut(t, /\s(?:na |no |nesta |neste |proxima |proximo )?(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:-feira)?\s/);
    if (m) {
      const target = WEEKDAYS.indexOf(m[1]);
      let diff = (target - base.getDay() + 7) % 7;
      if (diff === 0) diff = 7;
      date = plus(diff);
    }
  }
  if (!date) {
    [t, m] = cut(t, /\s(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\s/);
    if (m) {
      let y = m[3] ? Number(m[3]) : base.getFullYear();
      if (y < 100) y += 2000;
      date = new Date(y, Number(m[2]) - 1, Number(m[1]));
      if (!m[3] && date < base) date = new Date(y + 1, Number(m[2]) - 1, Number(m[1]));
    }
  }
  if (!date) {
    [t, m] = cut(t, /\s(?:dia )(\d{1,2})(?: de (janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro))?\s/);
    if (m) {
      const month = m[2] ? MONTHS.indexOf(m[2]) : base.getMonth();
      date = new Date(base.getFullYear(), month, Number(m[1]));
      if (date < base) date = m[2] ? new Date(base.getFullYear() + 1, month, Number(m[1])) : new Date(base.getFullYear(), month + 1, Number(m[1]));
    }
  }

  // categoria em lançamentos: "no mercado", "com farmácia", "de luz"
  let category: string | null = null;
  if (kind === "despesa" || kind === "receita") {
    const cm = t.match(/\s(?:no|na|com|em|de|do|da)\s+([\p{L}][\p{L}\s]*)/u);
    if (cm) {
      const word = cm[1].trim().split(/\s+/)[0];
      category = word.charAt(0).toUpperCase() + word.slice(1);
    }
  }

  if (!kind) kind = time ? "compromisso" : "tarefa";
  const title = t.replace(/\s+/g, " ").replace(/^\s*(?:no|na|de|do|da|em|com|para|pra)\s+/i, "").trim();
  return {
    kind,
    title: title ? title.charAt(0).toUpperCase() + title.slice(1) : "",
    date: date ? toISODate(date) : (kind === "compromisso" || kind === "despesa" || kind === "receita") ? toISODate(base) : null,
    time,
    amount,
    category,
    priority,
  };
}
