// Tela "Hoje": só o que importa no dia — compromissos, tarefas, hábitos e contas.
import { useCallback, useEffect } from "react";
import { call } from "../api/client";
import { useApp } from "../contexts/app";
import { useAsync } from "../hooks/data";
import { Icon } from "../components/Icon";
import { EmptyState, ErrorState, Loading, PriorityBadge, Progress } from "../components/ui";
import { navigate } from "../hooks/router";
import { fmtDate, fmtLongDate, fmtTime, money, today } from "../utils/format";
import type { Rec } from "../modules/types";
import { routeFor } from "../layouts/Search";

interface TodayData {
  agenda: Rec[];
  tasks: Rec[];
  habits: Rec[];
  bills: Rec[];
}

export function TodayPage() {
  const { workspace, user, toast, perm } = useApp();
  const t = today();
  const familyNoAccess = workspace === "family" && !perm.family_id;
  const load = useCallback(async (): Promise<TodayData> => {
    if (familyNoAccess) return { agenda: [], tasks: [], habits: [], bills: [] };
    const [cal, tasks, habits, bills] = await Promise.all([
      call<{ items: Rec[] }>("calendar.range", { scope: workspace, from: t, to: t }).catch(() => ({ items: [] as Rec[] })),
      call<{ items: Rec[] }>("rec.list", { entity: "tasks", scope: workspace, filters: { status: ["pendente", "em_andamento"] }, to: t, page_size: 100 }).catch(() => ({ items: [] as Rec[] })),
      workspace === "personal" ? call<{ items: Rec[] }>("rec.list", { entity: "habits", scope: "personal", filters: { active: true }, page_size: 50 }) : Promise.resolve({ items: [] as Rec[] }),
      call<{ items: Rec[] }>("rec.list", { entity: "bills", scope: workspace, filters: { paid: false }, to: t, page_size: 50 }).catch(() => ({ items: [] as Rec[] })),
    ]);
    return {
      agenda: cal.items.filter((i) => ["compromisso", "evento", "saude", "aniversario", "estudo", "viagem"].includes(i.kind)),
      tasks: tasks.items,
      habits: habits.items,
      bills: bills.items,
    };
  }, [workspace, t, familyNoAccess]);
  const { data, loading, error, reload } = useAsync(load, [load]);
  useEffect(() => {
    const h = () => reload();
    window.addEventListener("plu:changed", h);
    return () => window.removeEventListener("plu:changed", h);
  }, [reload]);

  const doneTask = async (r: Rec) => {
    try {
      await call("rec.update", { entity: "tasks", id: r.id, values: { status: "concluida" } });
      reload();
      toast(`"${r.title}" concluída.`, "ok", { label: "Desfazer", run: async () => { await call("rec.update", { entity: "tasks", id: r.id, values: { status: r.status } }); reload(); } });
    } catch (e) { toast((e as Error).message, "error"); }
  };
  const toggleHabit = async (h: Rec) => {
    try {
      const r = await call<{ done: boolean }>("habit.toggle", { habit_id: h.id, date: t });
      reload();
      if (r.done) toast(`"${h.title}" registrado hoje.`, "ok", { label: "Desfazer", run: async () => { await call("habit.toggle", { habit_id: h.id, date: t }); reload(); } });
    } catch (e) { toast((e as Error).message, "error"); }
  };

  if (familyNoAccess) return <EmptyState icon="Users" title="Você ainda não participa de uma família" action={<button className="btn primary" onClick={() => navigate("/familia")}>Configurar família</button>} />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading && !data) return <Loading />;
  const d = data!;
  const habitsDone = d.habits.filter((h) => h.done_today).length;
  const totalItems = d.tasks.length + d.habits.length + d.bills.length;
  const doneItems = habitsDone;
  const late = d.tasks.filter((x) => x.is_late);
  const todayTasks = d.tasks.filter((x) => !x.is_late);
  const empty = !d.agenda.length && !d.tasks.length && !d.habits.length && !d.bills.length;

  return (
    <div className="today">
      <div className="page-head">
        <div className="title-block">
          <div className="page-icon"><Icon name="Sun" size={22} /></div>
          <div>
            <h1>Hoje</h1>
            <p>{fmtLongDate(new Date())} · {workspace === "family" ? "FAMÍLIA" : `Bom dia para você, ${user.full_name.split(" ")[0]}`}</p>
          </div>
        </div>
      </div>
      {totalItems > 0 && (
        <div className="card card-pad col" style={{ marginBottom: 16, gap: 8 }}>
          <div className="row between small"><span>Progresso do dia</span><b>{doneItems} de {totalItems}</b></div>
          <Progress value={totalItems ? (doneItems / totalItems) * 100 : 0} tone="accent" />
        </div>
      )}
      {empty ? (
        <div className="card"><EmptyState icon="Sun" title="Dia livre!" text="Nada agendado, nenhuma tarefa ou conta para hoje. Use o botão + para adicionar algo." /></div>
      ) : (
        <div className="grid-2">
          <section className="card">
            <div className="card-head"><h3><Icon name="CalendarDays" size={17} /> Agenda</h3><span className="badge">{d.agenda.length}</span></div>
            {d.agenda.length === 0 ? <p className="muted small card-pad">Nenhum compromisso hoje.</p> : (
              <div className="list">
                {d.agenda.map((a, i) => (
                  <button key={i} className="list-item" onClick={() => navigate("/agenda")}>
                    <b style={{ minWidth: 48, fontVariantNumeric: "tabular-nums" }}>{fmtTime(a.start_at) || "Dia"}</b>
                    <div className="grow"><div className="title">{a.title}</div>{(a.location || a.data?.location) && <div className="tiny muted">{a.location || a.data?.location}</div>}</div>
                  </button>
                ))}
              </div>
            )}
          </section>
          <section className="card">
            <div className="card-head"><h3><Icon name="CheckSquare" size={17} /> Tarefas</h3><span className="badge">{d.tasks.length}</span></div>
            {d.tasks.length === 0 ? <p className="muted small card-pad">Nenhuma tarefa para hoje.</p> : (
              <div className="list">
                {[...late, ...todayTasks].map((x) => (
                  <div key={x.id} className="list-item">
                    <input type="checkbox" style={{ width: 20, height: 20, accentColor: "var(--primary)" }} aria-label={`Concluir "${x.title}"`} onChange={() => doneTask(x)} />
                    <button className="grow btn ghost" style={{ justifyContent: "flex-start", height: "auto", padding: 0, fontWeight: 560, textAlign: "left", whiteSpace: "normal" }} onClick={() => navigate(routeFor("tasks", workspace, x.id))}>{x.title}</button>
                    {x.is_late && <span className="badge danger">Atrasada · {fmtDate(x.due_date)}</span>}
                    {!x.is_late && fmtTime(x.due_date) && <span className="badge">{fmtTime(x.due_date)}</span>}
                    <PriorityBadge value={x.priority} />
                  </div>
                ))}
              </div>
            )}
          </section>
          {workspace === "personal" && (
            <section className="card">
              <div className="card-head"><h3><Icon name="Flame" size={17} /> Hábitos</h3><span className="badge">{habitsDone}/{d.habits.length}</span></div>
              {d.habits.length === 0 ? <p className="muted small card-pad">Nenhum hábito ativo.</p> : (
                <div className="list">
                  {d.habits.map((h) => (
                    <label key={h.id} className={`list-item ${h.done_today ? "done" : ""}`} style={{ cursor: "pointer" }}>
                      <input type="checkbox" checked={!!h.done_today} onChange={() => toggleHabit(h)} style={{ width: 20, height: 20, accentColor: h.color || "var(--accent)" }} />
                      <span className="grow title">{h.title}</span>
                      {h.streak > 0 && <span className="badge warning"><Icon name="Flame" size={12} /> {h.streak}</span>}
                    </label>
                  ))}
                </div>
              )}
            </section>
          )}
          <section className="card">
            <div className="card-head"><h3><Icon name="Receipt" size={17} /> Contas</h3><span className="badge">{d.bills.length}</span></div>
            {d.bills.length === 0 ? <p className="muted small card-pad">Nenhuma conta vencendo hoje.</p> : (
              <div className="list">
                {d.bills.map((b) => (
                  <button key={b.id} className="list-item" onClick={() => navigate(routeFor("bills", workspace, b.id))}>
                    <div className="grow"><div className="title">{b.title}</div><div className="tiny muted">{b.due_date < t ? `Venceu em ${fmtDate(b.due_date)}` : "Vence hoje"}</div></div>
                    <b>{money(b.amount)}</b>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
