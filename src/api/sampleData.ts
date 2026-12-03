// Dados de exemplo para apresentações e para conhecer o app.
// Todos os registros recebem data.exemplo = true e podem ser removidos de uma vez.
import { call } from "./client";
import { addDays, toISODate, toISODateTime } from "../utils/format";
import type { Rec } from "../modules/types";

const EX = { exemplo: true };
const d = (n: number) => toISODate(addDays(new Date(), n));
const dt = (n: number, h: number, m = 0) => { const x = addDays(new Date(), n); x.setHours(h, m, 0, 0); return toISODateTime(x); };
const month = toISODate(new Date()).slice(0, 7);

async function mk(entity: string, values: Rec, scope = "personal"): Promise<Rec> {
  return call<Rec>("rec.create", { entity, scope, values });
}
async function kids(entity: string, parentKey: string, parentId: string, titles: string[], extra: (i: number) => Rec = () => ({})) {
  for (let i = 0; i < titles.length; i++) await mk(entity, { [parentKey]: parentId, title: titles[i], position: i, ...extra(i) });
}

/** Entidades que podem ter registros de exemplo (filhos são apagados junto com o principal). */
const SAMPLE_ENTITIES = ["tasks", "events", "projects", "goals", "habits", "notes", "transactions", "budgets", "bills", "shopping_lists", "study_subject", "study_item", "book", "routine", "wishlist"];

export async function hasSampleData(): Promise<boolean> {
  const r = await call<{ items: Rec[] }>("rec.list", { entity: "tasks", scope: "personal", page_size: 500 });
  return r.items.some((x) => x.data?.exemplo);
}

export async function loadSampleData(onProgress?: (msg: string) => void): Promise<void> {
  const p = (m: string) => onProgress?.(m);
  p("Tarefas…");
  const t1 = await mk("tasks", { title: "Pagar a conta de luz", priority: 2, due_date: d(1), category: "Casa", data: EX });
  await kids("subtasks", "task_id", t1.id, ["Conferir o valor", "Pagar pelo app do banco"]);
  await mk("tasks", { title: "Renovar a carteira de motorista", priority: 3, due_date: d(-2), category: "Documentos", data: EX });
  await mk("tasks", { title: "Ligar para o dentista", due_date: dt(0, 15), category: "Saúde", data: EX });
  await mk("tasks", { title: "Organizar o guarda-roupa", status: "em_andamento", category: "Casa", data: EX });
  p("Agenda…");
  await mk("events", { title: "Reunião de trabalho", start_at: dt(1, 9), end_at: dt(1, 10), location: "Escritório", category: "Trabalho", recurrence: "semanal", reminder_minutes: 30, data: EX });
  await mk("events", { title: "Academia", start_at: dt(0, 18, 30), end_at: dt(0, 19, 30), category: "Saúde", recurrence: "diaria", data: EX });
  await mk("events", { title: "Aniversário da Maria", start_at: dt(5, 20), location: "Restaurante", category: "Pessoal", data: EX });
  p("Projetos e metas…");
  const pr = await mk("projects", { title: "Reforma do quarto", status: "em_andamento", objective: "Pintar e trocar os móveis", due_date: d(30), color: "#0d9488", data: EX });
  await kids("project_steps", "project_id", pr.id, ["Orçamento", "Comprar tinta", "Pintar", "Montar móveis"], (i) => ({ done: i < 2 }));
  const g = await mk("goals", { title: "Ler 12 livros no ano", indicator: "livros", target_value: 12, current_value: 5, due_date: `${new Date().getFullYear()}-12-31`, data: EX });
  await kids("goal_milestones", "goal_id", g.id, ["3 livros", "6 livros", "9 livros", "12 livros"], (i) => ({ done: i === 0 }));
  p("Hábitos…");
  for (const [title, color] of [["Beber 2 L de água", "#2563eb"], ["Ler 20 minutos", "#9333ea"]] as const) {
    const h = await mk("habits", { title, frequency: "diario", color, data: EX });
    for (let i = 1; i <= 12; i++) if (i % 3 !== 0) await call("habit.toggle", { habit_id: h.id, date: d(-i) });
  }
  const ro = await mk("routine", { title: "Rotina da manhã", data: { ...EX, weekdays: [1, 2, 3, 4, 5], time: "06:30" } });
  await kids("routine_step", "parent_id", ro.id, ["Acordar e beber água", "Alongar 10 minutos", "Café da manhã", "Revisar a agenda"]);
  p("Finanças…");
  await mk("transactions", { kind: "receita", title: "Salário", amount: 4500, date: `${month}-05`, category: "Trabalho", data: EX });
  await mk("transactions", { kind: "despesa", title: "Aluguel", amount: 1400, date: `${month}-06`, category: "Moradia", data: EX });
  await mk("transactions", { kind: "despesa", title: "Supermercado", amount: 620.4, date: `${month}-08`, category: "Alimentação", data: EX });
  await mk("transactions", { kind: "despesa", title: "Cinema", amount: 70, date: `${month}-10`, category: "Lazer", data: EX });
  await mk("budgets", { category: "Alimentação", amount_limit: 900, alert_percent: 80, data: EX });
  await mk("bills", { title: "Internet", amount: 99.9, due_date: d(4), recurrence: "mensal", category: "Moradia", reminder_days: 3, data: EX });
  await mk("bills", { title: "Cartão de crédito", amount: 850, due_date: d(9), category: "Cartão", data: EX });
  p("Compras e notas…");
  const sl = await mk("shopping_lists", { title: "Mercado da semana", store: "Supermercado", data: EX });
  await kids("shopping_items", "list_id", sl.id, ["Arroz", "Feijão", "Leite", "Frutas", "Sabão em pó"], (i) => ({ quantity: [2, 1, 6, 1, 1][i], unit: ["kg", "kg", "L", "kg", "un"][i], est_price: [6.5, 8.9, 5.2, 9.9, 18][i], bought: i < 2 }));
  await mk("notes", { title: "Ideias de presente", content: "Livro de receitas\nFone sem fio\nPlanta para a sala", folder: "Pessoal", pinned: true, color: "#ca8a04", data: EX });
  await mk("notes", { title: "Senha do Wi-Fi da casa", content: "Anote aqui apenas dicas, nunca senhas reais.", folder: "Casa", data: EX });
  await mk("wishlist", { title: "Bicicleta", amount: 1200, priority: 2, status: "desejado", data: EX });
  p("Estudos…");
  const sub = await mk("study_subject", { title: "Matemática", data: { ...EX, teacher: "Prof. Ana" } });
  await mk("study_item", { title: "Prova de equações", category: "prova", ref_id: sub.id, date_start: d(6), status: "pendente", data: EX });
  await mk("study_item", { title: "Lista de exercícios", category: "entrega", ref_id: sub.id, date_start: d(2), status: "pendente", data: EX });
  await mk("book", { title: "Dom Casmurro", status: "lendo", progress: 40, category: "Romance", data: { ...EX, author: "Machado de Assis", total_pages: 256, current_page: 102 } });
  window.dispatchEvent(new CustomEvent("plu:changed"));
}

export async function clearSampleData(onProgress?: (msg: string) => void): Promise<number> {
  let n = 0;
  for (const entity of SAMPLE_ENTITIES) {
    onProgress?.(`Removendo ${entity}…`);
    const r = await call<{ items: Rec[] }>("rec.list", { entity, scope: "personal", page_size: 500 });
    for (const x of r.items.filter((i) => i.data?.exemplo)) {
      await call("rec.delete", { entity, id: x.id });
      await call("rec.purge", { entity, id: x.id });
      n++;
    }
  }
  window.dispatchEvent(new CustomEvent("plu:changed"));
  return n;
}
