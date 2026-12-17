// Salário líquido estimado na Alemanha (solteiro, classe I, sem igreja), com os valores de data/work/impostos.json.
// Estimativa: a folha real usa a conta oficial do BMF (Lohnsteuer), com detalhes que aqui ficam de fora.
// Nada fixo no código: taxas, tetos e deduções vêm do arquivo com fonte.

// § 32a EStG (a partir de 2026); renda anual tributável x em euros
export function impostoRenda(x, T) {
  const g = T.grundfreibetrag.value;
  x = Math.floor(x);
  let t;
  if (x <= g) t = 0;
  else if (x <= 17799) { const y = (x - g) / 1e4; t = (914.51 * y + 1400) * y; }
  else if (x <= 69878) { const z = (x - 17799) / 1e4; t = (173.10 * z + 2397) * z + 1034.87; }
  else if (x <= 277825) t = 0.42 * x - 11135.63;
  else t = 0.45 * x - 19470.38;
  return Math.floor(t);
}

// bruto: € por mês; semFilhos23: sem filhos e com 23 anos ou mais (paga o acréscimo do seguro de cuidados)
export function liquido(bruto, T, { semFilhos23 = true } = {}) {
  if (!(bruto > 0) || !T) return null;
  const p = k => T[k].value / 100;
  const baseRv = Math.min(bruto, T.bbg_rv_mes.value), baseKv = Math.min(bruto, T.bbg_kv_mes.value);
  const rv = baseRv * p('rv_pct'), av = baseRv * p('av_pct');
  const kv = baseKv * (p('kv_pct') + p('kv_zusatz_pct')) / 2;
  const pv = baseKv * (p('pv_pct') / 2 + (semFilhos23 ? p('pv_kinderlos_pct') : 0));
  const social = rv + av + kv + pv;
  // renda tributável: bruto do ano menos deduções fixas e as contribuições de previdência, saúde e cuidados
  const renda = Math.max(0, 12 * bruto - T.werbungskosten.value - T.sonderausgaben.value - 12 * (rv + kv + pv));
  const ir = impostoRenda(renda, T);
  const soli = ir > T.soli_freigrenze.value ? Math.round(ir * 0.055) : 0; // acima do limite: teto de 5,5% (o valor real pode ser menor)
  const imposto = (ir + soli) / 12;
  return { bruto, liquido: Math.round(bruto - social - imposto), social: Math.round(social), imposto: Math.round(imposto), soliTeto: soli > 0 };
}
