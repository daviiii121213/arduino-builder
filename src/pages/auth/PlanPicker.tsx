// Escolha do plano de assinatura e código promocional (tela de cadastro).
import { Icon } from "../../components/Icon";
import { money } from "../../utils/format";

export interface PlanChoice {
  plan: "pessoal" | "casal" | "familiar" | "";
  children: number;
  promo: string;
}

const FAMILY_BASE = 29.9;
const INCLUDED = 2;
const EXTRA = 5;
const MAX_CHILDREN = 4;

export function planPrice(c: PlanChoice): number {
  if (c.plan === "pessoal") return 15;
  if (c.plan === "casal") return 25.99;
  if (c.plan === "familiar") return FAMILY_BASE + Math.max(0, c.children - INCLUDED) * EXTRA;
  return 0;
}

export function promoOk(code: string): boolean {
  return code.trim().toLowerCase() === "lifestyle";
}

const PLANS = [
  { key: "pessoal" as const, label: "Pessoal", price: "R$ 15,00", note: "1 pessoa", icon: "User" as const },
  { key: "casal" as const, label: "Casal", price: "R$ 25,99", note: "2 pessoas", icon: "Users" as const },
  { key: "familiar" as const, label: "Familiar", price: "a partir de R$ 29,90", note: "conforme o número de filhos", icon: "Home" as const },
];

export function PlanPicker({ value, onChange, error, promoError }: { value: PlanChoice; onChange: (v: PlanChoice) => void; error?: string; promoError?: string }) {
  const promoValid = promoOk(value.promo);
  return (
    <section className="col" style={{ gap: 10 }} aria-label="Plano de assinatura">
      <span className="label">Plano de assinatura <span style={{ color: "var(--danger)" }}>*</span></span>
      <div className="plan-grid" role="radiogroup" aria-label="Planos">
        {PLANS.map((p) => (
          <button type="button" key={p.key} role="radio" aria-checked={value.plan === p.key} className="plan-card" onClick={() => onChange({ ...value, plan: p.key })}>
            <span className="row between"><Icon name={p.icon} size={18} />{value.plan === p.key && <Icon name="CheckCircle2" size={18} />}</span>
            <b>{p.label}</b>
            <span className="plan-price">{p.price}<small>/mês</small></span>
            <span className="tiny muted">{p.note}</span>
          </button>
        ))}
      </div>
      {error && <span className="error small" role="alert" style={{ color: "var(--danger)" }}>{error}</span>}
      {value.plan === "familiar" && (
        <div className="row wrap" style={{ gap: 10 }}>
          <span className="small">Número de filhos:</span>
          <div className="row">
            <button type="button" className="btn icon sm" aria-label="Menos um filho" disabled={value.children <= 0} onClick={() => onChange({ ...value, children: value.children - 1 })}><Icon name="Minus" size={15} /></button>
            <b aria-live="polite" style={{ minWidth: 24, textAlign: "center" }}>{value.children}</b>
            <button type="button" className="btn icon sm" aria-label="Mais um filho" disabled={value.children >= MAX_CHILDREN} onClick={() => onChange({ ...value, children: value.children + 1 })}><Icon name="Plus" size={15} /></button>
          </div>
          <span className="tiny muted">Até {INCLUDED} filhos incluídos; {money(EXTRA)} por filho adicional (máx. {MAX_CHILDREN}).</span>
        </div>
      )}
      {value.plan && (
        <div className="row between plan-total">
          <span>Total {promoValid ? "" : "mensal"}</span>
          {promoValid ? <b style={{ color: "var(--success)" }}>Acesso total liberado</b> : <b>{money(planPrice(value))}/mês</b>}
        </div>
      )}
      <label className="label" htmlFor="r-promo">Código promocional (opcional)</label>
      <div className="row">
        <input id="r-promo" className="input" value={value.promo} placeholder="Digite o código" autoCapitalize="none" aria-invalid={!!promoError}
          onChange={(e) => onChange({ ...value, promo: e.target.value })} />
        {promoValid && <span className="badge success" style={{ whiteSpace: "nowrap" }}><Icon name="Check" size={12} /> Válido</span>}
      </div>
      {promoError ? <span className="error small" role="alert" style={{ color: "var(--danger)" }}>{promoError}</span>
        : promoValid ? <span className="small" style={{ color: "var(--success)" }}>Código aplicado: acesso total e ilimitado, sem cobrança.</span> : null}
      {!promoValid && value.plan && (
        <div className="alert warning small"><Icon name="Info" size={16} /><span>O pagamento online ainda não está disponível. Seu plano fica registrado como <b>aguardando pagamento</b> e você pode usar o aplicativo normalmente enquanto isso.</span></div>
      )}
    </section>
  );
}
