// Montador de custos: soma os itens de data/costs/items.json para a cidade e a rota escolhidas.
// Cada linha diz de onde veio o número: oficial | calculado | seu | faltando.

const num = x => (x === '' || x === null || x === undefined || !Number.isFinite(+x) ? null : +x);

export function buildCosts({ items, official, route, city, user = {}, profile = {} }) {
  const linhas = [];
  const aluguelCidade = num(user.aluguel) ?? num(city?.wg_room?.value);
  const aluguelFonte = num(user.aluguel) !== null ? 'voce' : city?.wg_room?.source_id || null;
  for (const it of items) {
    if (it.routes && route && !it.routes.includes(route.id)) continue;
    if (it.if_profile === 'pets' && !profile?.pessoal?.animais?.tem) continue;
    const l = { id: it.id, phase: it.phase, label: it.label, notes: it.notes || '', kept: !!it.kept, eur: null, kind: 'faltando', source_id: null, verify: false, estimated: false };
    const manual = num(user[it.id]);
    if (manual !== null) Object.assign(l, { eur: manual, kind: 'seu', source_id: 'voce' });
    else if (it.ref) {
      const v = official[it.ref];
      if (v && v.value !== null) Object.assign(l, { eur: v.value, kind: 'oficial', source_id: v.source_id, verify: !!v.verify_before_use, retrieved_at: v.retrieved_at, notes: l.notes || v.notes || '' });
    } else if (it.calc === 'fundos_rota_x12') {
      const v = route?.funds_ref ? official[route.funds_ref] : null;
      if (route && !route.funds_ref) Object.assign(l, { eur: 0, kind: 'calculado', notes: 'Esta rota não pede conta bloqueada (o sustento vem do salário).' });
      else if (v) Object.assign(l, { eur: v.value * (route.funds_months || 12), kind: 'calculado', source_id: v.source_id, verify: true, retrieved_at: v.retrieved_at });
    } else if (it.calc === 'aluguel') {
      if (aluguelCidade !== null) Object.assign(l, { eur: aluguelCidade, kind: aluguelFonte === 'voce' ? 'seu' : 'calculado', source_id: aluguelFonte });
      if (aluguelFonte !== 'voce' && city?.wg_room?.estimated) Object.assign(l, { estimated: true, verify: true, notes: city.wg_room.notes || l.notes });
    } else if (it.calc === 'kaution') {
      const k = official.kaution_max;
      if (aluguelCidade !== null && k) Object.assign(l, { eur: aluguelCidade * k.value, kind: 'calculado', source_id: k.source_id, estimated: true, notes: `Teto legal: ${k.value} aluguéis frios. Usamos o aluguel da cidade (que é quente) como limite de cima.` });
    }
    linhas.push(l);
  }
  const soma = f => linhas.filter(f).reduce((s, l) => s + (l.eur || 0), 0);
  const antes = soma(l => l.phase === 'antes');
  const chegada = soma(l => l.phase === 'chegada');
  const mensal = soma(l => l.phase === 'mensal');
  const faltando = linhas.filter(l => l.kind === 'faltando');
  const fundosMes = route?.funds_ref ? official[route.funds_ref]?.value ?? null : null;
  return {
    linhas,
    totais: { antes, chegada, mensal, meta: antes + chegada },
    faltando: faltando.map(l => l.id),
    completo: faltando.length === 0,
    // a conta bloqueada paga o mês a mês? (só compara o que já está preenchido)
    cobertura: fundosMes === null ? null : { fundosMes, mensal, sobra: fundosMes - mensal },
    maiores: [...linhas].filter(l => l.eur).sort((a, b) => b.eur - a.eur).slice(0, 3),
  };
}
