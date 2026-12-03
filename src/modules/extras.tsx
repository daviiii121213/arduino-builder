// Recursos transversais: contas inteligentes, modelos (templates) e ícones de projetos/metas.
import { useEffect, useState } from "react";

// eslint-disable-next-line react-hooks/exhaustive-deps
const useEffectOnce = (fn: () => void | (() => void)) => useEffect(fn, []);
import { call } from "../api/client";
import { useApp } from "../contexts/app";
import { useAsync } from "../hooks/data";
import { Icon } from "../components/Icon";
import { Modal } from "../components/ui";
import { money } from "../utils/format";
import type { ChildDef, DetailProps, ModuleDef, ModuleViewProps, Rec } from "./types";

// ---------------- 10. contas inteligentes ----------------

function BillInsight({ record }: DetailProps) {
  if (!record.usual_amount) return null;
  const above = record.above_usual_pct;
  return (
    <div className={`alert small ${above ? "warning" : ""}`}>
      <Icon name={above ? "AlertTriangle" : "Info"} size={16} />
      <span>
        Valor habitual: <b>{money(record.usual_amount)}</b> (média dos últimos {record.usual_count} pagamento(s) de "{record.title}").
        {above ? <> Esta conta está <b>{above}% acima</b> do normal.</> : null}
      </span>
    </div>
  );
}

// ---------------- 9. modelos ----------------

interface TemplateData {
  values: Rec;
  children: Array<{ entity: string; parentKey: string; values: Rec }>;
}

/** Modelos prontos (não são registros: só preenchem um novo registro quando usados). */
const BUILTIN: Record<string, Array<{ title: string; data: TemplateData }>> = {
  shopping_lists: [
    { title: "Mercado do mês", data: { values: { title: "Mercado do mês", category: "Mercado" }, children: ["Arroz", "Feijão", "Óleo", "Açúcar", "Café", "Leite", "Ovos", "Macarrão", "Papel higiênico", "Sabão em pó", "Detergente", "Pasta de dente"].map((t) => ({ entity: "shopping_items", parentKey: "list_id", values: { title: t, quantity: 1 } })) } },
    { title: "Churrasco", data: { values: { title: "Churrasco", category: "Festa" }, children: ["Carne", "Linguiça", "Pão de alho", "Carvão", "Sal grosso", "Farofa", "Refrigerante", "Gelo", "Copos e pratos"].map((t) => ({ entity: "shopping_items", parentKey: "list_id", values: { title: t, quantity: 1 } })) } },
    { title: "Volta às aulas", data: { values: { title: "Volta às aulas", category: "Escola" }, children: ["Cadernos", "Lápis", "Canetas", "Borracha", "Apontador", "Mochila", "Estojo", "Cola", "Tesoura sem ponta"].map((t) => ({ entity: "shopping_items", parentKey: "list_id", values: { title: t, quantity: 1 } })) } },
  ],
  projects: [
    { title: "Mudança de casa", data: { values: { title: "Mudança de casa", status: "planejado", category: "Casa", data: { icon: "Home" } }, children: ["Pesquisar empresas de mudança", "Separar e doar o que não usa", "Comprar caixas", "Embalar por cômodo", "Transferir contas (luz, água, internet)", "Atualizar endereço nos documentos", "Limpar o imóvel antigo"].map((t, i) => ({ entity: "project_steps", parentKey: "project_id", values: { title: t, position: i } })) } },
    { title: "Organizar uma festa", data: { values: { title: "Festa", status: "planejado", category: "Eventos", data: { icon: "Gift" } }, children: ["Definir data e local", "Lista de convidados", "Enviar convites", "Cardápio e bebidas", "Decoração", "Comprar itens", "Confirmar presenças"].map((t, i) => ({ entity: "project_steps", parentKey: "project_id", values: { title: t, position: i } })) } },
    { title: "Planejar uma viagem", data: { values: { title: "Viagem", status: "planejado", category: "Lazer", data: { icon: "Plane" } }, children: ["Escolher destino e datas", "Definir orçamento", "Reservar transporte", "Reservar hospedagem", "Roteiro", "Documentos e seguro", "Fazer a mala"].map((t, i) => ({ entity: "project_steps", parentKey: "project_id", values: { title: t, position: i } })) } },
  ],
  routine: [
    { title: "Rotina da manhã", data: { values: { title: "Rotina da manhã", data: { weekdays: [1, 2, 3, 4, 5], time: "06:30" } }, children: ["Beber água", "Alongar", "Banho", "Café da manhã", "Revisar a agenda do dia"].map((t, i) => ({ entity: "routine_step", parentKey: "parent_id", values: { title: t, position: i } })) } },
    { title: "Rotina da noite", data: { values: { title: "Rotina da noite", data: { weekdays: [0, 1, 2, 3, 4, 5, 6], time: "22:00" } }, children: ["Preparar a roupa de amanhã", "Arrumar a cozinha", "Desligar telas", "Leitura", "Dormir"].map((t, i) => ({ entity: "routine_step", parentKey: "parent_id", values: { title: t, position: i } })) } },
  ],
};

/** Salva o registro (e seus itens) como modelo reutilizável. */
function SaveAsTemplate({ mod, record }: DetailProps) {
  const { toast } = useApp();
  const save = async () => {
    const name = window.prompt("Nome do modelo:", record.title);
    if (!name?.trim()) return;
    const values: Rec = {};
    for (const f of mod.fields) {
      if (f.key.startsWith("data.") || f.key === "status" || f.key === "progress") continue;
      if (record[f.key] !== undefined && record[f.key] !== null) values[f.key] = record[f.key];
    }
    if (record.data) values.data = record.data;
    const children: TemplateData["children"] = [];
    for (const c of mod.children ?? []) {
      const r = await call<{ items: Rec[] }>("rec.list", { entity: c.entity, scope: record.scope, filters: { [c.parentKey]: record.id }, page_size: 500, sort: "position ASC" });
      for (const it of r.items) {
        const v: Rec = {};
        for (const f of c.fields) if (it[f.key] !== undefined && it[f.key] !== null && !f.key.startsWith("data.")) v[f.key] = it[f.key];
        children.push({ entity: c.entity, parentKey: c.parentKey, values: v });
      }
    }
    try {
      await call("rec.create", { entity: "template", scope: "personal", values: { title: name.trim(), category: mod.entity, data: { values, children } } });
      toast(`Modelo "${name.trim()}" salvo. Use em "Modelos" para criar outro igual.`);
    } catch (e) { toast((e as Error).message, "error"); }
  };
  return <button className="btn sm" onClick={save} title="Salvar como modelo"><Icon name="Copy" size={15} /> Modelo</button>;
}

async function applyTemplate(mod: ModuleDef, ws: string, data: TemplateData): Promise<Rec> {
  const values = { ...data.values };
  const rec = await call<Rec>("rec.create", { entity: mod.entity, scope: ws, values });
  for (const c of data.children) {
    const v: Rec = { ...c.values, [c.parentKey]: rec.id };
    const def: ChildDef | undefined = mod.children?.find((x) => x.entity === c.entity);
    if (def?.doneKey) v[def.doneKey] = def.undoneValue ?? false;
    await call("rec.create", { entity: c.entity, values: v });
  }
  return rec;
}

function TemplatesBar({ mod, ws }: ModuleViewProps) {
  const { toast, confirm } = useApp();
  const [open, setOpen] = useState(false);
  const mine = useAsync(() => (open ? call<{ items: Rec[] }>("rec.list", { entity: "template", scope: "personal", filters: { category: mod.entity }, page_size: 100 }) : Promise.resolve({ items: [] as Rec[] })), [open, mod.entity]);
  const use = async (t: { title: string; data: TemplateData }) => {
    try {
      await applyTemplate(mod, ws, t.data);
      setOpen(false);
      window.dispatchEvent(new CustomEvent("plu:changed"));
      toast(`Criado a partir do modelo "${t.title}".`);
    } catch (e) { toast((e as Error).message, "error"); }
  };
  return (
    <>
      <div className="row" style={{ marginBottom: 12 }}>
        <button className="btn" onClick={() => setOpen(true)}><Icon name="Copy" size={16} /> Usar modelo</button>
        <span className="tiny muted">Crie a partir de um modelo pronto ou salve um registro como modelo pelo botão "Modelo" no detalhe.</span>
      </div>
      {open && (
        <Modal title={`Modelos — ${mod.label}`} onClose={() => setOpen(false)}>
          <div className="col">
            <h3 className="small">Meus modelos</h3>
            {!mine.data?.items.length ? <p className="muted small">Nenhum modelo salvo ainda.</p> : (
              <div className="list card">
                {mine.data.items.map((t) => (
                  <div key={t.id} className="list-item">
                    <span className="grow title">{t.title}</span>
                    <span className="tiny muted">{(t.data?.children ?? []).length} item(ns)</span>
                    <button className="btn sm primary" onClick={() => use({ title: t.title, data: t.data })}>Usar</button>
                    <button className="btn icon sm ghost" aria-label={`Excluir modelo ${t.title}`} onClick={async () => {
                      if (!(await confirm({ title: "Excluir modelo?", message: `O modelo "${t.title}" será apagado.`, confirmLabel: "Excluir", danger: true }))) return;
                      await call("rec.delete", { entity: "template", id: t.id }); await call("rec.purge", { entity: "template", id: t.id }); mine.reload();
                    }}><Icon name="Trash2" size={15} /></button>
                  </div>
                ))}
              </div>
            )}
            <h3 className="small" style={{ marginTop: 8 }}>Modelos prontos</h3>
            <div className="list card">
              {(BUILTIN[mod.entity] ?? []).map((t) => (
                <div key={t.title} className="list-item">
                  <span className="grow title">{t.title}</span>
                  <span className="tiny muted">{t.data.children.length} item(ns)</span>
                  <button className="btn sm primary" onClick={() => use(t)}>Usar</button>
                </div>
              ))}
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

export function applyExtras(mods: ModuleDef[]): void {
  for (const m of mods) {
    if (m.id === "bills") {
      m.detail = BillInsight;
      m.columns = m.columns.map((c) => c.key === "amount" ? {
        ...c, render: (r: Rec) => (
          <span className="row" style={{ justifyContent: "flex-end", gap: 6 }}>
            {r.above_usual_pct ? <span className="badge warning" title={`Média: ${money(r.usual_amount)}`}>+{r.above_usual_pct}%</span> : null}
            <span style={{ fontVariantNumeric: "tabular-nums" }}>{money(r.amount)}</span>
          </span>
        ),
      } : c);
    }
    if (["shopping_lists", "projects", "routine"].includes(m.id)) {
      const Prev = m.header;
      m.header = Prev ? (p: ModuleViewProps) => <><Prev {...p} /><TemplatesBar {...p} /></> : TemplatesBar;
      m.drawerActions = SaveAsTemplate;
    }
    if (m.id === "reward") {
      m.header = PointsBoard;
      m.drawerActions = RedeemButton;
    }
    if (m.id === "tasks" && !m.fields.some((f) => f.key === "data.points")) {
      m.fields.push({ key: "data.points", label: "Pontos (ao concluir)", type: "number", min: 0, max: 1000, workspaces: ["family"], hint: "Vale para o ranking de Pontos e recompensas" });
    }
    if (m.id === "transactions" && !m.fields.some((f) => f.key === "data.paid_by")) {
      m.fields.push(
        { key: "data.paid_by", label: "Pago por", type: "member", workspaces: ["family"], showIf: (v) => v.kind === "despesa" },
        { key: "data.split_between", label: "Dividir entre", type: "members", workspaces: ["family"], full: true, hint: "Divide em partes iguais", showIf: (v) => v.kind === "despesa" },
      );
    }
    if (m.id === "projects" || m.id === "goals") {
      if (!m.fields.some((f) => f.key === "data.icon")) m.fields.splice(1, 0, { key: "data.icon", label: "Ícone", type: "icon", full: true });
    }
  }
}

// ---------------- 11. pontos e recompensas ----------------

function PointsBoard() {
  const { data, reload } = useAsync(() => call<{ members: Rec[]; history: Rec[] }>("family.points"), []);
  useChangedReload(reload);
  if (!data) return null;
  return (
    <div className="grid-2" style={{ marginBottom: 14 }}>
      <section className="card">
        <div className="card-head"><h3><Icon name="Star" size={17} /> Ranking de pontos</h3></div>
        <div className="list">
          {data.members.map((m, i) => (
            <div key={m.user_id} className="list-item">
              <b style={{ width: 22 }}>{i + 1}º</b>
              <span className="dot" style={{ background: m.color || "var(--primary)" }} />
              <span className="grow title">{m.name}</span>
              <span className="tiny muted">ganhou {m.earned} · usou {m.spent}</span>
              <span className="badge primary" style={{ fontSize: "0.9rem" }}>{m.balance} pts</span>
            </div>
          ))}
        </div>
      </section>
      <section className="card">
        <div className="card-head"><h3><Icon name="History" size={17} /> Últimos pontos</h3></div>
        {!data.history.length ? <p className="muted small card-pad">Conclua tarefas domésticas com pontos para começar. Defina os pontos no campo "Pontos" da tarefa.</p> : (
          <div className="list">
            {data.history.slice(0, 8).map((h, i) => (
              <div key={i} className="list-item small">
                <span className={`badge ${h.kind === "pontos" ? "success" : "warning"}`}>{h.kind === "pontos" ? `+${h.value}` : `−${h.value}`}</span>
                <span className="grow">{h.user_name} · {h.kind === "pontos" ? "concluiu" : "resgatou"} “{h.title}”</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function useChangedReload(reload: () => void) {
  useEffectOnce(() => {
    const h = () => reload();
    window.addEventListener("plu:changed", h);
    return () => window.removeEventListener("plu:changed", h);
  });
}

function RedeemButton({ record, reload }: DetailProps) {
  const { toast, confirm } = useApp();
  return (
    <button className="btn sm primary" onClick={async () => {
      if (!(await confirm({ title: "Resgatar recompensa?", message: `“${record.title}” custa ${record.amount} pontos, que serão descontados do seu saldo.`, confirmLabel: "Resgatar" }))) return;
      try { await call("family.redeem", { reward_id: record.id }); toast(`Recompensa “${record.title}” resgatada!`); reload(); window.dispatchEvent(new CustomEvent("plu:changed")); }
      catch (e) { toast((e as Error).message, "error"); }
    }}><Icon name="Gift" size={15} /> Resgatar</button>
  );
}

// ---------------- 13. divisão de despesas ----------------

export function SplitView() {
  const { toast, can } = useApp();
  const { data, reload, error } = useAsync(() => call<{ people: Rec[]; transfers: Rec[]; shared_total: number; shared_count: number }>("family.balances"), []);
  useChangedReload(reload);
  if (error) return <div className="alert danger small">{error}</div>;
  if (!data) return null;
  const settle = async (t: Rec) => {
    try {
      await call("rec.create", { entity: "settlement", scope: "family", values: { title: `Acerto: ${t.from_name} → ${t.to_name}`, amount: t.amount, date_start: new Date().toISOString().slice(0, 10), data: { from: t.from, to: t.to } } });
      toast("Acerto registrado.", "ok");
      reload();
    } catch (e) { toast((e as Error).message, "error"); }
  };
  return (
    <div className="stack">
      <div className="alert small"><Icon name="Info" size={16} /><span>Ao lançar uma despesa da família, preencha <b>Pago por</b> e <b>Dividir entre</b>. O app calcula quem deve quanto a quem. {data.shared_count} despesa(s) dividida(s), {money(data.shared_total)} no total.</span></div>
      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h3><Icon name="Users" size={17} /> Saldo de cada um</h3></div>
          <div className="list">
            {data.people.map((p) => (
              <div key={p.user_id} className="list-item">
                <span className="dot" style={{ background: p.color || "var(--primary)" }} />
                <span className="grow title">{p.name}</span>
                <b style={{ color: p.net > 0 ? "var(--success)" : p.net < 0 ? "var(--danger)" : undefined }}>{p.net > 0 ? `recebe ${money(p.net)}` : p.net < 0 ? `deve ${money(-p.net)}` : "em dia"}</b>
              </div>
            ))}
          </div>
        </section>
        <section className="card">
          <div className="card-head"><h3><Icon name="ArrowUpRight" size={17} /> Para acertar</h3></div>
          {!data.transfers.length ? <p className="muted small card-pad">Tudo acertado! Ninguém deve nada.</p> : (
            <div className="list">
              {data.transfers.map((t, i) => (
                <div key={i} className="list-item">
                  <span className="grow"><b>{t.from_name}</b> paga <b>{money(t.amount)}</b> para <b>{t.to_name}</b></span>
                  {can("finance.create") && <button className="btn sm" onClick={() => settle(t)}><Icon name="Check" size={14} /> Marcar como pago</button>}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
