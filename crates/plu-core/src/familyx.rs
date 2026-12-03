//! Recursos da família: pontos e recompensas, linha do tempo e divisão de despesas.

use crate::core::{audit, Ctx};
use crate::entities::{check_access, def, load_meta, Action};
use crate::error::{ApiError, ApiResult};
use crate::util::{self, now};
use rusqlite::{params, Connection};
use serde_json::{json, Value};
use std::collections::HashMap;

fn members(conn: &Connection, fid: &str) -> ApiResult<Vec<(String, String, Option<String>)>> {
    let mut st = conn.prepare("SELECT u.id, u.full_name, u.color FROM family_members m JOIN users u ON u.id = m.user_id WHERE m.family_id = ?1 ORDER BY m.joined_at")?;
    let v = st.query_map(params![fid], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))?.collect::<Result<_, _>>()?;
    Ok(v)
}

// ---------------- 11. pontos e recompensas ----------------

/// Saldo de pontos por integrante: ganhos (tarefas concluídas) menos resgates.
pub fn points(conn: &Connection, ctx: &Ctx) -> ApiResult<Value> {
    ctx.require("tasks.view")?;
    let fid = ctx.family_id().unwrap().to_string();
    let mut out = Vec::new();
    for (uid, name, color) in members(conn, &fid)? {
        let earned: f64 = conn.query_row(
            "SELECT COALESCE(SUM(l.value),0) FROM record_logs l JOIN tasks t ON t.id = l.record_id WHERE l.entity = 'tasks' AND l.kind = 'pontos' AND l.user_id = ?1 AND t.family_id = ?2",
            params![uid, fid], |r| r.get(0))?;
        let spent: f64 = conn.query_row(
            "SELECT COALESCE(SUM(l.value),0) FROM record_logs l JOIN family_records f ON f.id = l.record_id WHERE l.entity = 'reward' AND l.kind = 'resgate' AND l.user_id = ?1 AND f.family_id = ?2",
            params![uid, fid], |r| r.get(0))?;
        out.push(json!({"user_id": uid, "name": name, "color": color, "earned": earned, "spent": spent, "balance": earned - spent}));
    }
    out.sort_by(|a, b| b["balance"].as_f64().partial_cmp(&a["balance"].as_f64()).unwrap_or(std::cmp::Ordering::Equal));
    let mut st = conn.prepare(
        "SELECT l.log_date, l.kind, l.value, u.full_name, COALESCE(t.title, f.title) FROM record_logs l LEFT JOIN users u ON u.id = l.user_id
         LEFT JOIN tasks t ON l.entity = 'tasks' AND t.id = l.record_id LEFT JOIN family_records f ON l.entity = 'reward' AND f.id = l.record_id
         WHERE ((l.entity = 'tasks' AND l.kind = 'pontos' AND t.family_id = ?1) OR (l.entity = 'reward' AND l.kind = 'resgate' AND f.family_id = ?1))
         ORDER BY l.created_at DESC LIMIT 30")?;
    let history: Vec<Value> = st.query_map(params![fid], |r| Ok(json!({"date": r.get::<_, String>(0)?, "kind": r.get::<_, String>(1)?, "value": r.get::<_, f64>(2)?,
        "user_name": r.get::<_, Option<String>>(3)?, "title": r.get::<_, Option<String>>(4)?})))?.collect::<Result<_, _>>()?;
    Ok(json!({ "members": out, "history": history }))
}

/// Resgata uma recompensa com os pontos do próprio usuário.
pub fn redeem(conn: &Connection, ctx: &Ctx, args: &Value) -> ApiResult<Value> {
    let id = util::arg_str(args, "reward_id")?;
    let d = def("reward")?;
    let meta = load_meta(conn, d, id)?;
    check_access(ctx, d, &meta, Action::View, false)?;
    if !ctx.can("tasks.create") {
        return Err(ApiError::forbidden("Você não tem permissão para resgatar recompensas."));
    }
    let (cost, title): (Option<f64>, String) = conn.query_row("SELECT amount, title FROM family_records WHERE id = ?1", params![id], |r| Ok((r.get(0)?, r.get(1)?)))?;
    let cost = cost.unwrap_or(0.0);
    if cost <= 0.0 {
        return Err(ApiError::validation("amount", "Defina quantos pontos esta recompensa custa."));
    }
    let p = points(conn, ctx)?;
    let mine = p["members"].as_array().unwrap().iter().find(|m| m["user_id"] == ctx.uid.as_str()).and_then(|m| m["balance"].as_f64()).unwrap_or(0.0);
    if mine < cost {
        return Err(ApiError::conflict(format!("Pontos insuficientes: você tem {mine:.0} e \"{title}\" custa {cost:.0}.")));
    }
    conn.execute("INSERT INTO record_logs (id, entity, record_id, user_id, log_date, kind, value, created_at) VALUES (?1, 'reward', ?2, ?3, ?4, 'resgate', ?5, ?6)",
        params![util::new_id(), id, ctx.uid, util::today(), cost, now()])?;
    audit(conn, Some(&ctx.uid), ctx.family_id(), "resgatar", Some("reward"), Some(id), Some(json!({"pontos": cost})));
    points(conn, ctx)
}

// ---------------- 12. linha do tempo ----------------

const LABELS: &[(&str, &str)] = &[
    ("criar", "criou"), ("editar", "atualizou"), ("excluir", "excluiu"), ("restaurar", "restaurou"), ("compartilhar", "compartilhou"),
    ("anexar", "anexou um arquivo em"), ("votar", "votou em"), ("resgatar", "resgatou"), ("aceitar_convite", "entrou na família"),
    ("sair_familia", "saiu da família"), ("criar_familia", "criou a família"),
];

/// Feed da família: o que aconteceu, por quem, respeitando as permissões de cada área.
pub fn timeline(conn: &Connection, ctx: &Ctx, args: &Value) -> ApiResult<Value> {
    let fam = ctx.require_family()?.clone();
    let limit = util::arg_i64(args, "limit").unwrap_or(60).clamp(1, 300);
    let before = util::arg_opt_str(args, "before").unwrap_or("9999");
    let mut st = conn.prepare(
        "SELECT a.action, a.entity, a.record_id, a.created_at, COALESCE(u.full_name, 'Alguém'), u.color, a.details FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id
         WHERE a.family_id = ?1 AND a.created_at < ?2 AND a.action IN ('criar','excluir','compartilhar','anexar','votar','resgatar','aceitar_convite','sair_familia','criar_familia','editar')
         ORDER BY a.created_at DESC LIMIT ?3")?;
    let rows: Vec<(String, Option<String>, Option<String>, String, String, Option<String>, Option<String>)> = st
        .query_map(params![fam.id, before, limit * 3], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?, r.get(6)?)))?
        .collect::<Result<_, _>>()?;
    let mut titles: HashMap<String, Option<String>> = HashMap::new();
    let mut out = Vec::new();
    let mut last_key = String::new();
    for (action, entity, rid, at, who, color, _details) in rows {
        let label_entity = entity.as_deref().and_then(|e| def(e).ok());
        if let Some(d) = label_entity {
            if d.area != "personal" && !ctx.can(&format!("{}.view", d.area)) {
                continue;
            }
            if matches!(d.name, "message" | "subtasks" | "shopping_items" | "goal_milestones" | "project_steps") && action == "editar" {
                continue;
            }
        }
        // agrupa edições repetidas do mesmo registro
        let key = format!("{action}{}{}", entity.clone().unwrap_or_default(), rid.clone().unwrap_or_default());
        if key == last_key { continue; }
        last_key = key;
        let title = match (label_entity, &rid) {
            (Some(d), Some(id)) => {
                let k = format!("{}:{id}", d.name);
                if !titles.contains_key(&k) {
                    let col = if d.fields.iter().any(|f| f.col == "title") { "title" } else { "category" };
                    let t: Option<String> = conn.query_row(&format!("SELECT {col} FROM {} WHERE id = ?1 AND (scope = 'family' OR shared = 1)", d.table), params![id], |r| r.get(0)).ok();
                    titles.insert(k.clone(), t);
                }
                titles[&k].clone()
            }
            _ => None,
        };
        if label_entity.is_some() && title.is_none() {
            continue; // registro pessoal (não compartilhado) ou removido
        }
        let verb = LABELS.iter().find(|(k, _)| *k == action).map(|x| x.1).unwrap_or(action.as_str()).to_string();
        out.push(json!({"action": action, "verb": verb, "entity": entity, "record_id": rid, "module": label_entity.map(|d| d.label), "title": title,
            "user_name": who, "user_color": color, "created_at": at}));
        if out.len() as i64 >= limit { break; }
    }
    Ok(json!({ "items": out }))
}

// ---------------- 13. divisão de despesas ----------------

/// Saldos entre integrantes: despesas familiares com "pago por" e "dividir entre", menos acertos.
pub fn balances(conn: &Connection, ctx: &Ctx, args: &Value) -> ApiResult<Value> {
    ctx.require("finance.view")?;
    let fid = ctx.family_id().unwrap().to_string();
    let ms = members(conn, &fid)?;
    let name = |id: &str| ms.iter().find(|m| m.0 == id).map(|m| m.1.clone()).unwrap_or_else(|| "Ex-integrante".into());
    let mut net: HashMap<String, f64> = ms.iter().map(|m| (m.0.clone(), 0.0)).collect();
    let since = util::arg_opt_str(args, "from").unwrap_or("0000-01-01").to_string();
    let mut st = conn.prepare("SELECT amount, data FROM transactions WHERE scope = 'family' AND family_id = ?1 AND deleted_at IS NULL AND kind = 'despesa' AND date >= ?2")?;
    let rows: Vec<(f64, String)> = st.query_map(params![fid, since], |r| Ok((r.get(0)?, r.get(1)?)))?.collect::<Result<_, _>>()?;
    let mut shared_total = 0.0;
    let mut count = 0;
    for (amount, data) in rows {
        let d: Value = serde_json::from_str(&data).unwrap_or(json!({}));
        let Some(payer) = d["paid_by"].as_str() else { continue };
        let parts: Vec<String> = d["split_between"].as_array().map(|a| a.iter().filter_map(|x| x.as_str().map(String::from)).collect()).unwrap_or_default();
        if parts.is_empty() { continue; }
        let share = amount / parts.len() as f64;
        *net.entry(payer.to_string()).or_default() += amount;
        for p in &parts { *net.entry(p.clone()).or_default() -= share; }
        shared_total += amount;
        count += 1;
    }
    let mut st = conn.prepare("SELECT amount, data FROM family_records WHERE module = 'settlement' AND family_id = ?1 AND deleted_at IS NULL AND date_start >= ?2")?;
    let sets: Vec<(Option<f64>, String)> = st.query_map(params![fid, since], |r| Ok((r.get(0)?, r.get(1)?)))?.collect::<Result<_, _>>()?;
    for (amount, data) in sets {
        let d: Value = serde_json::from_str(&data).unwrap_or(json!({}));
        let (Some(from), Some(to)) = (d["from"].as_str(), d["to"].as_str()) else { continue };
        let a = amount.unwrap_or(0.0);
        *net.entry(from.to_string()).or_default() += a;
        *net.entry(to.to_string()).or_default() -= a;
    }
    // simplifica: quem deve paga a quem tem a receber
    let mut debt: Vec<(String, f64)> = net.iter().filter(|(_, v)| **v < -0.004).map(|(k, v)| (k.clone(), -*v)).collect();
    let mut cred: Vec<(String, f64)> = net.iter().filter(|(_, v)| **v > 0.004).map(|(k, v)| (k.clone(), *v)).collect();
    debt.sort_by(|a, b| b.1.partial_cmp(&a.1).unwrap());
    cred.sort_by(|a, b| b.1.partial_cmp(&a.1).unwrap());
    let (mut i, mut j) = (0, 0);
    let mut transfers = Vec::new();
    while i < debt.len() && j < cred.len() {
        let x = debt[i].1.min(cred[j].1);
        transfers.push(json!({"from": debt[i].0, "from_name": name(&debt[i].0), "to": cred[j].0, "to_name": name(&cred[j].0), "amount": (x * 100.0).round() / 100.0}));
        debt[i].1 -= x;
        cred[j].1 -= x;
        if debt[i].1 < 0.005 { i += 1; }
        if cred[j].1 < 0.005 { j += 1; }
    }
    let people: Vec<Value> = ms.iter().map(|(id, n, c)| json!({"user_id": id, "name": n, "color": c, "net": (net.get(id).copied().unwrap_or(0.0) * 100.0).round() / 100.0})).collect();
    Ok(json!({ "people": people, "transfers": transfers, "shared_total": (shared_total * 100.0).round() / 100.0, "shared_count": count }))
}

// ---------------- localização, uso de apps e chats ----------------

fn consent(conn: &Connection, uid: &str, key: &str) -> ApiResult<bool> {
    Ok(crate::settings::get_one(conn, uid, key)?.as_bool().unwrap_or(false))
}

/// O próprio integrante envia sua localização (somente com consentimento ativo).
pub fn report_location(conn: &Connection, ctx: &Ctx, args: &Value) -> ApiResult<Value> {
    let fam = ctx.require_family()?.clone();
    if !consent(conn, &ctx.uid, "share_location")? {
        return Err(ApiError::forbidden("O compartilhamento de localização está desativado no seu perfil."));
    }
    let lat = args.get("lat").and_then(|v| v.as_f64()).filter(|v| (-90.0..=90.0).contains(v)).ok_or_else(|| ApiError::validation("lat", "Latitude inválida."))?;
    let lng = args.get("lng").and_then(|v| v.as_f64()).filter(|v| (-180.0..=180.0).contains(v)).ok_or_else(|| ApiError::validation("lng", "Longitude inválida."))?;
    let acc = args.get("accuracy").and_then(|v| v.as_f64());
    conn.execute("INSERT INTO member_locations (id, user_id, family_id, lat, lng, accuracy, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![util::new_id(), ctx.uid, fam.id, lat, lng, acc, now()])?;
    // mantém só as 50 últimas posições de cada pessoa
    conn.execute("DELETE FROM member_locations WHERE user_id = ?1 AND id NOT IN (SELECT id FROM member_locations WHERE user_id = ?1 ORDER BY at DESC LIMIT 50)", params![ctx.uid])?;
    Ok(json!({ "ok": true }))
}

/// O próprio integrante envia o resumo de uso de apps do dia (somente com consentimento).
pub fn report_usage(conn: &Connection, ctx: &Ctx, args: &Value) -> ApiResult<Value> {
    let fam = ctx.require_family()?.clone();
    if !consent(conn, &ctx.uid, "share_app_usage")? {
        return Err(ApiError::forbidden("O compartilhamento de uso de apps está desativado no seu perfil."));
    }
    let apps = args.get("apps").and_then(|v| v.as_array()).ok_or_else(|| ApiError::validation("apps", "Lista de apps inválida."))?;
    let mut clean: Vec<Value> = apps.iter().filter_map(|a| {
        let name = a["name"].as_str()?.chars().take(80).collect::<String>();
        let minutes = a["minutes"].as_f64()?.clamp(0.0, 1440.0);
        Some(json!({"name": name, "package": a["package"].as_str().unwrap_or("").chars().take(120).collect::<String>(), "minutes": minutes.round()}))
    }).collect();
    clean.sort_by(|a, b| b["minutes"].as_f64().partial_cmp(&a["minutes"].as_f64()).unwrap_or(std::cmp::Ordering::Equal));
    clean.truncate(15);
    let day = util::arg_opt_str(args, "day").map(String::from).unwrap_or_else(util::today);
    conn.execute("INSERT INTO member_app_usage (user_id, family_id, day, apps, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)
                  ON CONFLICT(user_id, day) DO UPDATE SET apps = excluded.apps, updated_at = excluded.updated_at, family_id = excluded.family_id",
        params![ctx.uid, fam.id, day, json!(clean).to_string(), now()])?;
    Ok(json!({ "ok": true }))
}

/// Painel dos chefes: localização e apps mais usados de quem autorizou.
/// Integrantes comuns veem só o próprio status de compartilhamento.
pub fn sharing_overview(conn: &Connection, ctx: &Ctx) -> ApiResult<Value> {
    let fam = ctx.require_family()?.clone();
    let is_head = fam.role == "admin";
    let mut people = Vec::new();
    for (uid, name, color) in members(conn, &fam.id)? {
        let me = uid == ctx.uid;
        if !is_head && !me { continue; }
        let role: String = conn.query_row("SELECT role FROM family_members WHERE family_id = ?1 AND user_id = ?2", params![fam.id, uid], |r| r.get(0))?;
        let share_loc = consent(conn, &uid, "share_location")?;
        let share_apps = consent(conn, &uid, "share_app_usage")?;
        let loc = if share_loc {
            conn.query_row("SELECT lat, lng, accuracy, at FROM member_locations WHERE user_id = ?1 AND family_id = ?2 ORDER BY at DESC LIMIT 1", params![uid, fam.id],
                |r| Ok(json!({"lat": r.get::<_, f64>(0)?, "lng": r.get::<_, f64>(1)?, "accuracy": r.get::<_, Option<f64>>(2)?, "at": r.get::<_, String>(3)?}))).ok()
        } else { None };
        let usage = if share_apps {
            conn.query_row("SELECT day, apps, updated_at FROM member_app_usage WHERE user_id = ?1 AND family_id = ?2 ORDER BY day DESC LIMIT 1", params![uid, fam.id],
                |r| Ok(json!({"day": r.get::<_, String>(0)?, "apps": serde_json::from_str::<Value>(&r.get::<_, String>(1)?).unwrap_or(json!([])), "updated_at": r.get::<_, String>(2)?}))).ok()
        } else { None };
        people.push(json!({"user_id": uid, "name": name, "color": color, "role": role, "me": me,
            "share_location": share_loc, "share_app_usage": share_apps, "location": loc, "usage": usage}));
    }
    Ok(json!({ "is_head": is_head, "people": people }))
}

/// Conversa da família inteira ou do casal (somente os dois chefes). Cria se não existir.
pub fn special_chat(conn: &Connection, ctx: &Ctx, args: &Value) -> ApiResult<Value> {
    let fam = ctx.require_family()?.clone();
    let kind = util::arg_str(args, "kind")?;
    let (title, restricted): (&str, Option<Vec<String>>) = match kind {
        "familia" => ("Chat da família", None),
        "casal" => {
            if fam.role != "admin" {
                return Err(ApiError::forbidden("O chat do casal é só para os chefes da família."));
            }
            let mut st = conn.prepare("SELECT user_id FROM family_members WHERE family_id = ?1 AND role = 'admin' ORDER BY joined_at")?;
            let heads: Vec<String> = st.query_map(params![fam.id], |r| r.get(0))?.collect::<Result<_, _>>()?;
            if heads.len() < 2 {
                return Err(ApiError::conflict("O chat do casal precisa de dois chefes na família. Em Família › Permissões, torne o(a) parceiro(a) administrador(a)."));
            }
            ("Chat do casal", Some(heads))
        }
        _ => return Err(ApiError::validation("kind", "Tipo de conversa inválido.")),
    };
    let existing: Option<String> = conn.query_row(
        "SELECT id FROM family_records WHERE module = 'conversation' AND family_id = ?1 AND deleted_at IS NULL AND json_extract(data, '$.special') = ?2 LIMIT 1",
        params![fam.id, kind], |r| r.get(0)).ok();
    if let Some(id) = existing {
        if let Some(h) = &restricted {
            conn.execute("UPDATE family_records SET restricted_to = ?1 WHERE id = ?2", params![json!(h).to_string(), id])?;
        }
        return Ok(json!({ "id": id }));
    }
    let id = util::new_id();
    let ts = now();
    conn.execute(
        "INSERT INTO family_records (id, scope, owner_id, family_id, shared, restricted_to, data, created_by, updated_by, created_at, updated_at, module, title)
         VALUES (?1, 'family', ?2, ?3, 0, ?4, ?5, ?2, ?2, ?6, ?6, 'conversation', ?7)",
        params![id, ctx.uid, fam.id, restricted.map(|h| json!(h).to_string()), json!({"special": kind}).to_string(), ts, title])?;
    Ok(json!({ "id": id }))
}
