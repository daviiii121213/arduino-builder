// Linha do tempo da família: tudo o que aconteceu, por quem, num só feed.
import { useState } from "react";
import { call } from "../api/client";
import { useAsync } from "../hooks/data";
import { Avatar, EmptyState, ErrorState, Loading } from "../components/ui";
import { Icon } from "../components/Icon";
import { navigate } from "../hooks/router";
import { routeFor } from "../layouts/Search";
import { fmtTime, relativeDay, fmtDate } from "../utils/format";
import type { Rec } from "../modules/types";

export function FamilyTimeline() {
  const [extra, setExtra] = useState<Rec[]>([]);
  const [more, setMore] = useState(true);
  const { data, loading, error, reload } = useAsync(() => call<{ items: Rec[] }>("family.timeline", { limit: 50 }), []);
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading && !data) return <Loading />;
  const items = [...(data?.items ?? []), ...extra];
  if (!items.length) return <div className="card"><EmptyState icon="History" title="Nada por aqui ainda" text="Eventos, tarefas, fotos e compras da família aparecem nesta linha do tempo." /></div>;
  // agrupa por dia
  const groups: Array<[string, Rec[]]> = [];
  for (const it of items) {
    const day = String(it.created_at).slice(0, 10);
    const g = groups.find((x) => x[0] === day);
    if (g) g[1].push(it); else groups.push([day, [it]]);
  }
  const loadMore = async () => {
    const last = items[items.length - 1]?.created_at;
    const r = await call<{ items: Rec[] }>("family.timeline", { limit: 50, before: last });
    setExtra((e) => [...e, ...r.items]);
    if (r.items.length < 50) setMore(false);
  };
  return (
    <div className="stack">
      {groups.map(([day, list]) => (
        <section key={day} className="card">
          <div className="card-head"><h3 className="small">{relativeDay(day) === "hoje" ? "Hoje" : relativeDay(day) === "ontem" ? "Ontem" : fmtDate(day)}</h3></div>
          <div className="list">
            {list.map((it, i) => (
              <button key={i} className="list-item" style={{ alignItems: "flex-start" }} disabled={!it.entity || !it.record_id || it.action === "excluir"}
                onClick={() => navigate(routeFor(it.entity, "family", it.record_id))}>
                <Avatar name={it.user_name} color={it.user_color} size="sm" />
                <div className="grow">
                  <div className="small"><b>{it.user_name}</b> {it.verb} {it.title ? <b>“{it.title}”</b> : null}</div>
                  <div className="tiny muted">{it.module ? `${it.module} · ` : ""}{fmtTime(it.created_at)}</div>
                </div>
                {it.entity && it.action !== "excluir" && <Icon name="ChevronRight" size={15} />}
              </button>
            ))}
          </div>
        </section>
      ))}
      {more && items.length >= 50 && <button className="btn" style={{ alignSelf: "center" }} onClick={loadMore}>Carregar mais</button>}
    </div>
  );
}
