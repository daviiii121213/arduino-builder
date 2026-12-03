// Família: localização e apps mais usados (com autorização de quem compartilha) e conversas.
import { useState } from "react";
import { call, isTauri } from "../api/client";
import { useApp } from "../contexts/app";
import { useAsync } from "../hooks/data";
import { Avatar, ErrorState, Loading } from "../components/ui";
import { Icon } from "../components/Icon";
import { HBars } from "../components/BarChart";
import { navigate } from "../hooks/router";
import { fmtDateTime, relativeDay, minutesLabel } from "../utils/format";
import { syncSharing } from "../api/sharing";
import type { Rec } from "../modules/types";

const isAndroid = () => !!window.Android?.getLocation;

function MySharing({ onChange }: { onChange: () => void }) {
  const { settings, saveSettings, toast, confirm } = useApp();
  const [busy, setBusy] = useState(false);
  const usageOk = window.Android?.hasUsageAccess?.() ?? false;
  const locPerm = window.Android?.hasLocationPermission?.();
  const toggle = async (key: "share_location" | "share_app_usage", on: boolean) => {
    if (on) {
      const what = key === "share_location" ? "sua localização" : "os apps que você mais usa (nome e tempo de uso)";
      if (!(await confirm({ title: "Autorizar compartilhamento?", message: <>Os <b>chefes da família</b> poderão ver {what}. Você pode desligar a qualquer momento aqui mesmo.</>, confirmLabel: "Autorizar" }))) return;
      if (key === "share_location" && window.Android && !locPerm) window.Android.requestLocationPermission?.();
      if (key === "share_app_usage" && window.Android && !usageOk) {
        toast("Na tela que vai abrir, encontre o PERSONAL LIFE ULTRA e permita o acesso ao uso.");
        window.Android.openUsageAccessSettings?.();
      }
    }
    await saveSettings({ [key]: on });
    if (on) { setBusy(true); await syncSharing(true); setBusy(false); }
    onChange();
  };
  return (
    <section className="card card-pad stack">
      <h3 className="row"><Icon name="Shield" size={17} /> O que eu compartilho</h3>
      <label className="check"><input type="checkbox" checked={!!settings.share_location} onChange={(e) => toggle("share_location", e.target.checked)} /> Compartilhar minha <b>localização</b> com os chefes da família</label>
      {settings.share_location && isAndroid() && !locPerm && <div className="alert warning small">O Android ainda não permitiu a localização. <button className="btn sm" onClick={() => window.Android?.requestLocationPermission?.()}>Permitir</button></div>}
      <label className="check"><input type="checkbox" checked={!!settings.share_app_usage} onChange={(e) => toggle("share_app_usage", e.target.checked)} /> Compartilhar os <b>apps que mais uso</b> (nome e tempo) com os chefes da família</label>
      {settings.share_app_usage && !isAndroid() && <p className="tiny muted">O uso de apps só pode ser lido no aplicativo Android (APK).</p>}
      {settings.share_app_usage && isAndroid() && !usageOk && <div className="alert warning small">Falta liberar o "Acesso ao uso" no Android. <button className="btn sm" onClick={() => window.Android?.openUsageAccessSettings?.()}>Abrir configuração</button></div>}
      {(settings.share_location || settings.share_app_usage) && (
        <div className="row wrap">
          <span className="badge warning"><Icon name="Eye" size={12} /> Você está compartilhando</span>
          <button className="btn sm" disabled={busy} onClick={async () => { setBusy(true); await syncSharing(true); setBusy(false); onChange(); toast("Informações atualizadas."); }}>{busy ? "Enviando…" : "Atualizar agora"}</button>
        </div>
      )}
      {!isAndroid() && !isTauri && settings.share_location && <p className="tiny muted">No navegador, a localização é pedida pelo próprio navegador.</p>}
    </section>
  );
}

function PersonCard({ p }: { p: Rec }) {
  const loc = p.location;
  const apps: Rec[] = p.usage?.apps ?? [];
  return (
    <section className="card card-pad stack">
      <div className="row"><Avatar name={p.name} color={p.color} /><b className="grow">{p.name}{p.me ? " (você)" : ""}</b><span className="badge">{p.role === "admin" ? "Chefe" : "Integrante"}</span></div>
      <div className="col" style={{ gap: 6 }}>
        <span className="small row"><Icon name="MapPin" size={15} /> <b>Localização</b></span>
        {!p.share_location ? <span className="muted small">Não autorizou o compartilhamento.</span> : !loc ? <span className="muted small">Autorizou, mas ainda não enviou a posição.</span> : (
          <div className="row wrap small">
            <span className="mono">{loc.lat.toFixed(5)}, {loc.lng.toFixed(5)}</span>
            {loc.accuracy ? <span className="muted">±{Math.round(loc.accuracy)} m</span> : null}
            <span className="muted">· {relativeDay(loc.at) === "hoje" ? `hoje ${fmtDateTime(loc.at).slice(-5)}` : fmtDateTime(loc.at)}</span>
            <a className="btn sm" href={`https://www.google.com/maps?q=${loc.lat},${loc.lng}`} target="_blank" rel="noopener noreferrer"><Icon name="ExternalLink" size={14} /> Ver no mapa</a>
          </div>
        )}
      </div>
      <div className="col" style={{ gap: 6 }}>
        <span className="small row"><Icon name="LayoutGrid" size={15} /> <b>Apps mais usados</b>{p.usage ? <span className="tiny muted"> · {relativeDay(p.usage.day)}</span> : null}</span>
        {!p.share_app_usage ? <span className="muted small">Não autorizou o compartilhamento.</span> : !apps.length ? <span className="muted small">Autorizou, mas ainda não há dados (somente no app Android).</span> : (
          <>
            <HBars bars={apps.slice(0, 6).map((a) => ({ label: a.name, value: a.minutes, color: p.color || "var(--accent)" }))} unit=" min" />
            <span className="tiny muted">Total: {minutesLabel(apps.reduce((s, a) => s + Number(a.minutes), 0))}</span>
          </>
        )}
      </div>
    </section>
  );
}

export function FamilySharing() {
  const { data, error, loading, reload } = useAsync(() => call<{ is_head: boolean; people: Rec[] }>("family.sharing"), []);
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading && !data) return <Loading />;
  const others = data!.people.filter((p) => !p.me);
  return (
    <div className="stack">
      <div className="alert small"><Icon name="Info" size={16} /><span>Ninguém é monitorado sem autorizar: cada pessoa liga ou desliga o próprio compartilhamento, e só os <b>chefes da família</b> veem. Hoje isso funciona entre os perfis <b>deste aparelho</b>; para acompanhar celulares diferentes é preciso a conta na nuvem.</span></div>
      <MySharing onChange={reload} />
      {data!.is_head ? (
        <>
          <h3>Integrantes</h3>
          {others.length === 0 ? <p className="muted small">Nenhum outro integrante na família.</p> : <div className="grid-2">{others.map((p) => <PersonCard key={p.user_id} p={p} />)}</div>}
        </>
      ) : <p className="muted small">Somente os chefes da família veem a localização e os apps dos integrantes.</p>}
    </div>
  );
}

export function FamilyChats() {
  const { toast, perm } = useApp();
  const open = async (kind: "familia" | "casal") => {
    try {
      const r = await call<{ id: string }>("family.special_chat", { kind });
      navigate(`/m/conversation?ws=family&open=${encodeURIComponent(r.id)}`);
    } catch (e) { toast((e as Error).message, "error"); }
  };
  return (
    <div className="stack">
      <div className="grid-2">
        <button className="card clickable module-tile family" onClick={() => open("familia")}>
          <span className="ico"><Icon name="Users" size={20} /></span>
          <span className="col" style={{ gap: 2 }}><b>Chat da família</b><span className="muted small">Conversa com todos os integrantes.</span></span>
        </button>
        <button className="card clickable module-tile family" onClick={() => open("casal")} disabled={perm.family_role !== "admin"}>
          <span className="ico"><Icon name="HeartPulse" size={20} /></span>
          <span className="col" style={{ gap: 2 }}><b>Chat do casal</b><span className="muted small">{perm.family_role === "admin" ? "Só os dois chefes da família." : "Disponível apenas para os chefes da família."}</span></span>
        </button>
      </div>
      <button className="btn" style={{ alignSelf: "flex-start" }} onClick={() => navigate("/m/conversation?ws=family")}><Icon name="MessageCircle" size={16} /> Todas as conversas</button>
      <div className="alert small"><Icon name="Info" size={16} /><span><b>Chat entre famílias diferentes</b> e mensagens entre celulares diferentes precisam da conta na nuvem. Hoje as conversas funcionam entre os perfis deste aparelho.</span></div>
    </div>
  );
}
