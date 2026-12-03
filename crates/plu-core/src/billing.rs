//! Planos de assinatura escolhidos no cadastro e código promocional.
//!
//! IMPORTANTE: não há cobrança online integrada. Um plano pago fica com status
//! "aguardando_pagamento" até existir um provedor de pagamento (Mercado Pago,
//! Stripe etc.) com servidor próprio. Nada aqui simula um pagamento aprovado.

use crate::error::{ApiError, ApiResult};
use crate::util::{self, now};
use rusqlite::{params, Connection, OptionalExtension};
use serde_json::{json, Value};

/// Código promocional de acesso total e ilimitado.
pub const PROMO_CODE: &str = "lifestyle";

pub const FAMILY_BASE_CENTS: i64 = 2990;
pub const FAMILY_INCLUDED_CHILDREN: i64 = 2;
pub const FAMILY_EXTRA_CHILD_CENTS: i64 = 500;
pub const FAMILY_MAX_CHILDREN: i64 = 4;

pub fn price_cents(plan: &str, children: i64) -> ApiResult<i64> {
    match plan {
        "pessoal" => Ok(1500),
        "casal" => Ok(2599),
        "familiar" => {
            if !(0..=FAMILY_MAX_CHILDREN).contains(&children) {
                return Err(ApiError::validation("children", format!("Informe de 0 a {FAMILY_MAX_CHILDREN} filhos.")));
            }
            Ok(FAMILY_BASE_CENTS + (children - FAMILY_INCLUDED_CHILDREN).max(0) * FAMILY_EXTRA_CHILD_CENTS)
        }
        _ => Err(ApiError::validation("plan", "Escolha um plano.")),
    }
}

pub fn promo_valid(code: &str) -> bool {
    code.trim().eq_ignore_ascii_case(PROMO_CODE)
}

pub fn plans() -> Value {
    json!({
        "plans": [
            {"key": "pessoal", "label": "Pessoal", "price_cents": 1500, "description": "1 pessoa"},
            {"key": "casal", "label": "Casal", "price_cents": 2599, "description": "2 pessoas"},
            {"key": "familiar", "label": "Familiar", "price_cents": FAMILY_BASE_CENTS, "description": "A partir de R$ 29,90, conforme o número de filhos",
             "included_children": FAMILY_INCLUDED_CHILDREN, "extra_child_cents": FAMILY_EXTRA_CHILD_CENTS, "max_children": FAMILY_MAX_CHILDREN}
        ],
        "payment_integrated": false
    })
}

/// Valida a escolha do cadastro (antes de criar o perfil).
pub fn validate_choice(args: &Value) -> ApiResult<(String, i64, i64, Option<String>)> {
    let plan = util::arg_opt_str(args, "plan").unwrap_or("").to_string();
    let children = util::arg_i64(args, "children").unwrap_or(0);
    let price = price_cents(&plan, if plan == "familiar" { children } else { 0 })?;
    let promo = match util::arg_opt_str(args, "promo_code") {
        Some(c) if !c.trim().is_empty() => {
            if !promo_valid(c) {
                return Err(ApiError::validation("promo_code", "Código promocional inválido."));
            }
            Some(c.trim().to_lowercase())
        }
        _ => None,
    };
    Ok((plan.clone(), if plan == "familiar" { children } else { 0 }, price, promo))
}

pub fn create(conn: &Connection, uid: &str, plan: &str, children: i64, price: i64, promo: Option<&str>) -> ApiResult<()> {
    let status = if promo.is_some() { "promocional" } else { "aguardando_pagamento" };
    let ts = now();
    conn.execute(
        "INSERT INTO subscriptions (user_id, plan, children, price_cents, status, promo_code, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7)",
        params![uid, plan, children, price, status, promo, ts],
    )?;
    Ok(())
}

pub fn get(conn: &Connection, uid: &str) -> ApiResult<Value> {
    let row: Option<(String, i64, i64, String, Option<String>, String)> = conn
        .query_row("SELECT plan, children, price_cents, status, promo_code, created_at FROM subscriptions WHERE user_id = ?1", params![uid],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?)))
        .optional()?;
    Ok(match row {
        None => json!({ "subscription": null, "payment_integrated": false }),
        Some((plan, children, price, status, promo, created)) => json!({
            "subscription": {"plan": plan, "children": children, "price_cents": price, "status": status,
                "promo": promo.is_some(), "full_access": status == "promocional" || status == "ativa", "created_at": created},
            "payment_integrated": false,
        }),
    })
}

/// Aplica um código promocional depois do cadastro.
pub fn apply_promo(conn: &Connection, uid: &str, args: &Value) -> ApiResult<Value> {
    let code = util::arg_str(args, "promo_code")?;
    if !promo_valid(code) {
        return Err(ApiError::validation("promo_code", "Código promocional inválido."));
    }
    let n = conn.execute("UPDATE subscriptions SET status = 'promocional', promo_code = ?1, updated_at = ?2 WHERE user_id = ?3",
        params![code.trim().to_lowercase(), now(), uid])?;
    if n == 0 {
        create(conn, uid, "pessoal", 0, 1500, Some(&code.trim().to_lowercase()))?;
    }
    get(conn, uid)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn prices() {
        assert_eq!(price_cents("pessoal", 0).unwrap(), 1500);
        assert_eq!(price_cents("casal", 0).unwrap(), 2599);
        assert_eq!(price_cents("familiar", 0).unwrap(), 2990);
        assert_eq!(price_cents("familiar", 2).unwrap(), 2990);
        assert_eq!(price_cents("familiar", 4).unwrap(), 3990);
        assert!(price_cents("familiar", 5).is_err());
        assert!(promo_valid(" LifeStyle "));
        assert!(!promo_valid("life"));
    }
}
