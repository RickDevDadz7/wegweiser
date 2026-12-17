// Recomendador de rotas de visto: compara o perfil com os requisitos publicados.
// Resultado por requisito: 'atende' | 'falta' | 'incerto'. Nunca promete aprovação.

export const CEFR = ['nenhum', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const nivel = x => CEFR.indexOf(x);

// perfil aninhado → campos usados nas regras
export function flat(p = {}) {
  return {
    idade: p.pessoal?.idade ?? null,
    formacao: p.formacao?.nivel === 'pos' ? 'superior' : p.formacao?.nivel ?? null, // pós conta como superior completo
    reconhecido: p.formacao?.reconhecido ?? null,
    experiencia_anos: p.formacao?.experiencia_anos ?? null,
    alemao: p.idiomas?.alemao ?? null,
    ingles: p.idiomas?.ingles ?? null,
    parceiro_elegivel: p.pessoal?.parceiro_elegivel ?? null,
    cidadania_ue: p.pessoal?.cidadania_ue ?? null,
    ascendencia_alema: p.pessoal?.ascendencia_alema ?? null,
    conjuge_na_alemanha: p.pessoal?.conjuge_na_alemanha ?? null,
    wh_usado: p.pessoal?.wh_usado ?? null,
    estadia_de_6m: p.pessoal?.estadia_de_6m ?? null,
    experiencia_ti: p.formacao?.experiencia_ti ?? null,
    // salário bruto que a pessoa espera, por ano (só para dar pista nos requisitos de salário; nunca decide sozinho)
    area_trabalho: p.formacao?.area_trabalho ?? null,
    salario_anual: Number.isFinite(+p.objetivo?.salario_desejado) && +p.objetivo.salario_desejado > 0 ? +p.objetivo.salario_desejado * 12 : null,
  };
}

function cmp(a, op, b) {
  const lang = typeof b === 'string' && CEFR.includes(b);
  const x = lang ? nivel(a) : a, y = lang ? nivel(b) : b;
  switch (op) {
    case '>=': return x >= y;
    case '<=': return x <= y;
    case '==': return x === y;
    case 'in': return b.includes(a);
    default: return false;
  }
}

// devolve true | false | null (null = falta informação no perfil)
export function test(check, f) {
  if (check.any) { const r = check.any.map(c => test(c, f)); return r.includes(true) ? true : r.includes(null) ? null : false; }
  if (check.all) { const r = check.all.map(c => test(c, f)); return r.includes(false) ? false : r.includes(null) ? null : true; }
  const v = f[check.field];
  if (v === null || v === undefined || v === '' || v === 'nao_sei') return null;
  return cmp(v, check.op, check.value);
}

export function chancenkartePoints(route, f) {
  const itens = route.points?.items || [];
  let total = 0;
  const detalhe = itens.map(i => { const ok = test(i.check, f) === true; if (ok) total += i.points; return { ...i, ok }; });
  return { total, detalhe };
}

const STATUS = { true: 'atende', false: 'falta', null: 'incerto' };

// ctx.fundosEUR: quanto você terá (em EUR) na data-alvo, vindo do simulador
export function evaluate(route, profile, official, ctx = {}) {
  const f = flat(profile);
  const reqs = route.requirements.map(r => {
    const c = r.check || {};
    let status, why = '';
    if (c.manual) {
      status = 'incerto';
      why = 'Depende de documento ou decisão de terceiros: confira na fonte.';
      if (c.hint) { const h = test(c.hint, f); why += h === false ? ' Pelo seu perfil, ainda pode faltar.' : h === true ? ' Pelo seu perfil, parece encaminhado.' : ''; }
    } else if (c.calc === 'pontos_chancenkarte') {
      if (f.reconhecido === 'sim') { status = 'atende'; why = 'Formação totalmente reconhecida: não precisa de pontos.'; }
      else {
        const p = chancenkartePoints(route, f);
        status = p.total >= c.min ? 'atende' : 'incerto';
        why = `${p.total} ponto(s) pelos 12 critérios da lei com o que você respondeu; precisa de ${c.min}.${p.total < c.min ? ' Perguntas sem resposta no perfil não somam: complete a entrevista.' : ''}`;
      }
    } else if (c.calc === 'fundos') {
      const v = official[c.ref]?.value;
      const meses = c.meses ?? route.funds_months ?? 12;
      const precisa = v ? v * meses : null;
      if (!precisa || ctx.fundosEUR == null) { status = 'incerto'; why = 'Preencha o simulador para comparar.'; }
      else { status = ctx.fundosEUR >= precisa ? 'atende' : 'falta'; why = `Precisa de ~${Math.round(precisa).toLocaleString('pt-BR')} € (${meses} meses); o simulador prevê ${Math.round(ctx.fundosEUR).toLocaleString('pt-BR')} € na data-alvo.`; }
    } else {
      status = STATUS[test(c, f)];
      if (status === 'incerto') why = 'Falta essa informação no seu perfil.';
    }
    return { ...r, status, why };
  });
  const sts = reqs.map(r => r.status);
  const overall = sts.includes('falta') ? 'falta' : sts.every(s => s === 'atende') ? 'atende' : 'incerto';
  const score = reqs.reduce((s, r) => s + (r.status === 'atende' ? 1 : r.status === 'incerto' ? 0.5 : 0), 0) / reqs.length;
  return { id: route.id, name: route.name, overall, score, reqs };
}

export function recommend(routes, profile, official, ctx = {}) {
  return routes.map(r => evaluate(r, profile, official, ctx)).sort((a, b) => b.score - a.score);
}
