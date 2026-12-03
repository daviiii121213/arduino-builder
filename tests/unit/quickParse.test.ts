import { describe, expect, it } from "vitest";
import { parseQuick } from "../../src/utils/quickParse";

// quarta-feira, 2 de dezembro de 2026
const NOW = new Date(2026, 11, 2, 10, 0);

describe("parseQuick", () => {
  it("compromisso com amanhã e horário", () => {
    const r = parseQuick("dentista amanhã 15h", NOW);
    expect(r).toMatchObject({ kind: "compromisso", title: "Dentista", date: "2026-12-03", time: "15:00" });
  });
  it("tarefa com dia da semana", () => {
    const r = parseQuick("pagar luz sexta", NOW);
    expect(r).toMatchObject({ kind: "tarefa", title: "Pagar luz", date: "2026-12-04", time: null });
  });
  it("despesa com valor e categoria", () => {
    const r = parseQuick("gastei 50 no mercado", NOW);
    expect(r).toMatchObject({ kind: "despesa", amount: 50, category: "Mercado", date: "2026-12-02" });
  });
  it("receita com centavos e dia do mês", () => {
    const r = parseQuick("recebi R$ 1200,50 salário dia 5", NOW);
    expect(r).toMatchObject({ kind: "receita", amount: 1200.5, date: "2026-12-05" });
    expect(r.title.toLowerCase()).toContain("salário");
  });
  it("data dd/mm, horário com minutos e prioridade", () => {
    const r = parseQuick("reunião urgente 20/12 às 9h30", NOW);
    expect(r).toMatchObject({ kind: "compromisso", date: "2026-12-20", time: "09:30", priority: 3, title: "Reunião" });
  });
  it("tipo forçado", () => {
    expect(parseQuick("academia hoje 18h", NOW, "tarefa")).toMatchObject({ kind: "tarefa", date: "2026-12-02", time: "18:00" });
  });
});
