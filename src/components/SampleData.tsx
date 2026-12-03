// Cartão para carregar/remover dados de exemplo.
import { useEffect, useState } from "react";
import { useApp } from "../contexts/app";
import { clearSampleData, hasSampleData, loadSampleData } from "../api/sampleData";
import { Icon } from "./Icon";

export function SampleDataCard() {
  const { toast, confirm } = useApp();
  const [has, setHas] = useState<boolean | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => { hasSampleData().then(setHas).catch(() => setHas(false)); }, []);
  return (
    <section className="card card-pad col" aria-label="Dados de exemplo">
      <h3 className="row"><Icon name="Sparkles" size={18} /> Dados de exemplo</h3>
      <p className="small muted">Preenche o ambiente PESSOAL com tarefas, agenda, projeto, meta, hábitos, finanças, compras, notas e estudos fictícios — ideal para apresentar ou conhecer o app. Tudo fica marcado como exemplo e pode ser removido de uma vez, sem afetar seus registros.</p>
      {busy && <p className="small" role="status">{busy}</p>}
      <div className="row wrap">
        {!has && <button className="btn primary" disabled={!!busy} onClick={async () => {
          setBusy("Criando dados de exemplo…");
          try { await loadSampleData((m) => setBusy(`Criando: ${m}`)); setHas(true); toast("Dados de exemplo carregados. Veja o Início, a Agenda e as Tarefas."); }
          catch (e) { toast((e as Error).message, "error"); } finally { setBusy(null); }
        }}><Icon name="Sparkles" size={16} /> Carregar exemplo</button>}
        {has && <button className="btn" disabled={!!busy} onClick={async () => {
          if (!(await confirm({ title: "Remover dados de exemplo?", message: "Somente os registros marcados como exemplo serão apagados definitivamente. Seus registros não são afetados.", confirmLabel: "Remover exemplos", danger: true }))) return;
          setBusy("Removendo…");
          try { const n = await clearSampleData((m) => setBusy(m)); setHas(false); toast(`${n} registro(s) de exemplo removido(s).`); }
          catch (e) { toast((e as Error).message, "error"); } finally { setBusy(null); }
        }}><Icon name="Trash2" size={16} /> Remover dados de exemplo</button>}
      </div>
    </section>
  );
}
