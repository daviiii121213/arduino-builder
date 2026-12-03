// Botão "+" (ação rápida): escreva uma frase e o app cria a tarefa, o compromisso ou o lançamento.
import { useEffect, useMemo, useRef, useState } from "react";
import { call } from "../api/client";
import { useApp } from "../contexts/app";
import { Icon } from "../components/Icon";
import { Modal } from "../components/ui";
import { parseQuick, type QuickKind } from "../utils/quickParse";
import { fmtDate, money } from "../utils/format";

const KINDS: Array<{ key: QuickKind | "auto"; label: string; icon: Parameters<typeof Icon>[0]["name"] }> = [
  { key: "auto", label: "Automático", icon: "Sparkles" },
  { key: "tarefa", label: "Tarefa", icon: "CheckSquare" },
  { key: "compromisso", label: "Compromisso", icon: "CalendarDays" },
  { key: "despesa", label: "Gasto", icon: "ArrowDownRight" },
  { key: "receita", label: "Receita", icon: "ArrowUpRight" },
];

const EXAMPLES = ["dentista amanhã 15h", "pagar luz sexta", "gastei 50 no mercado", "recebi 1200 salário dia 5", "reunião urgente 20/12 às 9h30"];

export function QuickAdd({ onClose }: { onClose: () => void }) {
  const { workspace, toast, can } = useApp();
  const [text, setText] = useState("");
  const [forced, setForced] = useState<QuickKind | "auto">("auto");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);
  const r = useMemo(() => parseQuick(text, new Date(), forced === "auto" ? undefined : forced), [text, forced]);

  const create = async () => {
    setErr("");
    if (!r.title) { setErr("Escreva o que deseja criar."); return; }
    if ((r.kind === "despesa" || r.kind === "receita") && !r.amount) { setErr("Informe o valor (ex.: 50 ou R$ 50,90)."); return; }
    const area = r.kind === "tarefa" ? "tasks" : r.kind === "compromisso" ? "agenda" : "finance";
    if (workspace === "family" && !can(`${area}.create`)) { setErr("Você não tem permissão para criar isso na família."); return; }
    setBusy(true);
    try {
      let entity = "";
      let values: Record<string, unknown> = {};
      if (r.kind === "tarefa") {
        entity = "tasks";
        values = { title: r.title, priority: r.priority, due_date: r.date ? (r.time ? `${r.date}T${r.time}` : r.date) : null, status: "pendente" };
      } else if (r.kind === "compromisso") {
        entity = "events";
        values = { title: r.title, priority: r.priority, start_at: `${r.date}T${r.time ?? "09:00"}`, all_day: !r.time, recurrence: "nenhuma" };
      } else {
        entity = "transactions";
        values = { kind: r.kind, title: r.title, amount: r.amount, date: r.date, category: r.category };
      }
      const rec = await call<{ id: string }>("rec.create", { entity, scope: workspace, values });
      window.dispatchEvent(new CustomEvent("plu:changed"));
      toast(`${KINDS.find((k) => k.key === r.kind)!.label} criado(a): ${r.title}`, "ok", {
        label: "Desfazer",
        run: async () => { await call("rec.delete", { entity, id: rec.id }); window.dispatchEvent(new CustomEvent("plu:changed")); },
      });
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const kindLabel = KINDS.find((k) => k.key === r.kind)!;
  return (
    <Modal title="Ação rápida" onClose={onClose}
      footer={<><span className="muted tiny grow">Enter cria · Esc fecha</span><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" disabled={busy || !text.trim()} onClick={create}>{busy ? "Criando…" : "Criar"}</button></>}>
      <div className="col" style={{ gap: 12 }}>
        <input ref={input} className="input" style={{ height: 48, fontSize: "1.05rem" }} value={text} placeholder="Ex.: dentista amanhã 15h" aria-label="O que você quer criar?"
          onChange={(e) => { setText(e.target.value); setErr(""); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); create(); } }} />
        <div className="row wrap" role="radiogroup" aria-label="Tipo">
          {KINDS.map((k) => (
            <button key={k.key} type="button" role="radio" aria-checked={forced === k.key} className={`btn sm ${forced === k.key ? "primary" : ""}`} onClick={() => setForced(k.key)}>
              <Icon name={k.icon} size={14} /> {k.label}
            </button>
          ))}
        </div>
        {text.trim() && (
          <div className="card card-pad col" style={{ gap: 6 }} aria-live="polite">
            <span className="badge primary" style={{ alignSelf: "flex-start" }}><Icon name={kindLabel.icon} size={12} /> {kindLabel.label} {workspace === "family" ? "· FAMÍLIA" : "· PESSOAL"}</span>
            <b>{r.title || "—"}</b>
            <div className="row wrap small muted">
              {r.date && <span><Icon name="Calendar" size={13} /> {fmtDate(r.date)}</span>}
              {r.time && <span><Icon name="Clock" size={13} /> {r.time}</span>}
              {r.amount !== null && <span><Icon name="Wallet" size={13} /> {money(r.amount)}</span>}
              {r.category && <span><Icon name="Tag" size={13} /> {r.category}</span>}
              {r.priority > 1 && <span><Icon name="Flag" size={13} /> {r.priority === 3 ? "Urgente" : "Alta"}</span>}
            </div>
          </div>
        )}
        {err && <div className="alert danger small" role="alert">{err}</div>}
        {!text.trim() && (
          <div className="col" style={{ gap: 6 }}>
            <span className="small muted">Exemplos (toque para usar):</span>
            <div className="row wrap">{EXAMPLES.map((x) => <button key={x} type="button" className="btn sm ghost" onClick={() => setText(x)}>{x}</button>)}</div>
            <span className="tiny muted">Entende: hoje, amanhã, dias da semana, 20/12, "dia 5", 15h, 9h30, "às 9", valores (50, R$ 50,90), gastei/recebi, urgente/importante.</span>
          </div>
        )}
      </div>
    </Modal>
  );
}
