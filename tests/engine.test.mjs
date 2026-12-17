// Testes dos motores. Rodar: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { simulate, requiredMonthly, scenarios, addMonths, goalBRL, monthsBetween } from '../js/engine/savings.js';
import { buildCosts } from '../js/engine/costs.js';
import { rank, scoreCity, toCity, RELIABLE_MIN, detailCompleteness, reasons, CRITERIA, salarioTipo, weightsOf } from '../js/engine/ranking.js';
import { evaluate, test as rule, flat, chancenkartePoints } from '../js/engine/routes.js';
import { timeline } from '../js/engine/timeline.js';
import { freshness, staleList } from '../js/engine/freshness.js';

const ler = f => JSON.parse(readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
const official = ler('data/costs/official.json').values;
const items = ler('data/costs/items.json').items;
const routes = ler('data/visas/routes.json').routes;
const detail = ler('data/cities/detail.json').cities;
const profile = ler('profile.example.json');

test('poupança: conta simples sem crescimento, sem inflação', () => {
  // meta 1.000 € × 5 = 5.000 BRL; reserva 1.000; aporte 1.000 → 4 meses
  const r = simulate({ goalEUR: 1000, fx: 5, reserveBRL: 1000, monthlyBRL: 1000 });
  assert.equal(r.months, 4);
  assert.equal(r.reached, true);
  assert.equal(r.series.at(-1).saved, 5000);
});

test('poupança: buffer de segurança aumenta a meta', () => {
  assert.equal(goalBRL({ goalEUR: 1000, fx: 5, bufferPct: 10 }), 5500);
});

test('poupança: já tem o dinheiro → 0 meses', () => {
  assert.equal(simulate({ goalEUR: 100, fx: 5, reserveBRL: 600, monthlyBRL: 0 }).months, 0);
});

test('poupança: sem aporte nunca chega', () => {
  const r = simulate({ goalEUR: 1000, fx: 5, reserveBRL: 0, monthlyBRL: 0, maxMonths: 24 });
  assert.equal(r.reached, false);
  assert.equal(r.months, null);
});

test('poupança: crescimento do aporte encurta o prazo; inflação alonga', () => {
  const base = { goalEUR: 20000, fx: 6, reserveBRL: 0, monthlyBRL: 2000 };
  const m0 = simulate(base).months;
  assert.ok(simulate({ ...base, growthPct: 20 }).months < m0);
  assert.ok(simulate({ ...base, inflationPct: 5 }).months > m0);
});

test('poupança: aporte necessário bate a meta exatamente no prazo', () => {
  const inp = { goalEUR: 15000, fx: 6.1585, reserveBRL: 5000, inflationPct: 4, bufferPct: 10 };
  const x = requiredMonthly(inp, 18);
  assert.equal(simulate({ ...inp, monthlyBRL: x, maxMonths: 18 }).reached, true);
  assert.equal(simulate({ ...inp, monthlyBRL: x - 50, maxMonths: 18 }).reached, false);
});

test('poupança: cenários em ordem (otimista ≤ realista ≤ pessimista)', () => {
  const s = scenarios({ goalEUR: 18000, fx: 6.1585, reserveBRL: 3000, monthlyBRL: 2500 }, new Date('2026-12-17'));
  assert.ok(s.otimista.months <= s.realista.months);
  assert.ok(s.realista.months <= s.pessimista.months);
  assert.equal(s.pessimista.fxUsed.toFixed(4), (6.1585 * 1.1).toFixed(4));
});

test('datas: addMonths não pula mês no dia 31; monthsBetween', () => {
  assert.equal(addMonths(new Date(2027, 0, 31), 1).getDate(), 28);
  assert.equal(monthsBetween('2026-12-17', '2027-12-01'), 12);
});

test('custos: estudo em Berlim usa fontes oficiais e marca o que falta', () => {
  const r = buildCosts({ items, official, route: routes.find(r => r.id === 'estudo'), city: detail.find(c => c.name === 'Berlin'), profile });
  const by = id => r.linhas.find(l => l.id === id);
  assert.equal(by('visto').eur, 75);
  assert.equal(by('visto').kind, 'oficial');
  assert.equal(by('comprovacao').eur, 992 * 12);
  assert.equal(by('aluguel').eur, 650);
  assert.equal(by('kaution').eur, 650 * 3);
  assert.equal(by('kaution').estimated, true);
  assert.ok(r.faltando.includes('passagem'));
  assert.equal(r.completo, false);
  assert.equal(r.totais.meta, r.totais.antes + r.totais.chegada);
});

test('custos: Leipzig sem preço de WG fica "faltando" até você informar', () => {
  const leipzig = detail.find(c => c.name === 'Leipzig');
  const r = buildCosts({ items, official, route: routes[0], city: leipzig, profile });
  assert.equal(r.linhas.find(l => l.id === 'aluguel').kind, 'faltando');
  const r2 = buildCosts({ items, official, route: routes[0], city: leipzig, profile, user: { aluguel: 420 } });
  assert.equal(r2.linhas.find(l => l.id === 'aluguel').kind, 'seu');
  assert.equal(r2.linhas.find(l => l.id === 'aluguel').eur, 420);
});

test('custos: Blue Card não pede conta bloqueada', () => {
  const r = buildCosts({ items, official, route: routes.find(r => r.id === 'bluecard'), city: detail[0], profile });
  assert.equal(r.linhas.find(l => l.id === 'comprovacao').eur, 0);
});

test('rotas: regras de idioma (A1 alemão OU B2 inglês)', () => {
  const idioma = routes[0].requirements.find(r => r.id === 'idioma').check;
  assert.equal(rule(idioma, { alemao: 'nenhum', ingles: 'B2' }), true);
  assert.equal(rule(idioma, { alemao: 'A1', ingles: 'A2' }), true);
  assert.equal(rule(idioma, { alemao: 'nenhum', ingles: 'B1' }), false);
  assert.equal(rule(idioma, { alemao: null, ingles: 'B1' }), null);
});

test('rotas: pontos da Chancenkarte só contam critérios conferidos', () => {
  const p = chancenkartePoints(routes[0], { reconhecido: 'parcial', alemao: 'B1', experiencia_anos: 3 });
  assert.equal(p.total, 4 + 2 + 2);
});

test('rotas: Chancenkarte com perfil exemplo nunca diz "aprovado", só atende/falta/incerto', () => {
  const r = evaluate(routes[0], profile, official, { fundosEUR: 20000 });
  for (const q of r.reqs) assert.ok(['atende', 'falta', 'incerto'].includes(q.status));
  assert.ok(['atende', 'falta', 'incerto'].includes(r.overall));
  assert.equal(r.reqs.find(q => q.id === 'fundos').status, 'atende');
  const pobre = evaluate(routes[0], profile, official, { fundosEUR: 1000 });
  assert.equal(pobre.reqs.find(q => q.id === 'fundos').status, 'falta');
});

test('rotas: flat lê o perfil aninhado', () => {
  assert.equal(flat(profile).alemao, profile.idiomas.alemao);
});

test('ranking: 3 cidades de detalhe + penalidade explicada', () => {
  const fields = ['ags', 'nome', 'uf', 'pop', 'gc_nome', 'gc_km', 'aero_iata', 'aero_km', 'uni_km', 'uni_25km', 'completeness'];
  const base = {
    fields, rows: [
      ['11000000', 'Berlin', '11', 3700577, 'Berlin', 0, 'BER', 18, 0.4, 37, 47],
      ['09162000', 'München', '09', 1505036, 'München', 0, 'MUC', 29, 1.1, 14, 47],
      ['14713000', 'Leipzig', '14', 615932, 'Leipzig', 0, 'LEJ', 14, 0.6, 8, 47],
      ['99999999', 'Dado pobre', '01', null, null, null, null, null, null, null, 13],
    ],
  };
  const det = Object.fromEntries(detail.map(c => [c.ags, c]));
  const r = rank(base, profile, { detail: det, onlyReliable: true });
  assert.equal(r.total, 3); // o de dado pobre sai no filtro padrão
  const todos = rank(base, profile, { detail: det, onlyReliable: false });
  assert.equal(todos.total, 4);
  for (const it of r.items) {
    assert.ok(it.final <= it.raw);
    assert.ok(it.parts.every(p => p.score === null ? p.why === 'sem dado ainda' : p.why.length > 0));
  }
  // com custo pesando muito, Berlim (650 €) ganha de Munique (850 €)
  const caro = rank(base, { ...profile, prioridades: { custo: 10, emprego: 0, universidade: 0, aeroporto: 0 } }, { detail: det });
  const pos = n => caro.items.findIndex(i => i.city.nome === n);
  assert.ok(pos('Berlin') < pos('München'));
  assert.ok(detailCompleteness({ completeness: 47, detail: det['11000000'] }) > 47);
  assert.equal(RELIABLE_MIN, 45);
});

test('ranking: base real tem todos os municípios e roda rápido', { skip: !existsSync(new URL('../data/cities/base.json', import.meta.url)) }, () => {
  const base = ler('data/cities/base.json');
  assert.ok(base.rows.length > 10000);
  const t = Date.now();
  const r = rank(base, profile, { onlyReliable: false, limit: 30 });
  assert.ok(Date.now() - t < 2000);
  assert.equal(r.total, base.rows.length);
  const c = toCity(base.fields, base.rows[0]);
  assert.ok(scoreCity(c, profile).parts.length > 0);
});

test('linha do tempo: marcos antes da chegada e Anmeldung depois', () => {
  const t = timeline(new Date('2027-09-01'), 'estudo', {}, new Date('2026-12-17'));
  const ch = t.find(m => m.id === 'chegada'), an = t.find(m => m.id === 'anmeldung');
  assert.ok(t.find(m => m.id === 'candidaturas'));
  assert.ok(!t.find(m => m.id === 'oferta'));
  assert.ok(an.date > ch.date);
  assert.ok(t.every((m, i) => i === 0 || t[i - 1].date <= m.date));
  assert.equal(ch.assumption, true);
  assert.equal(an.assumption, false);
});

test('validade: câmbio vence em 1 dia, regra legal em 730', () => {
  const hoje = new Date('2026-12-20T12:00:00');
  assert.equal(freshness(official.cambio_eur_brl_reserva, hoje).stale, true);
  assert.equal(freshness(official.kaution_max, hoje).stale, false);
  assert.ok(staleList(official, hoje).some(x => x.id === 'cambio_eur_brl_reserva'));
});

test('rotas: Working Holiday — idade 18–30, fundos de 3 meses (1.326 €, embaixada no Brasil)', () => {
  const routes = ler('data/visas/routes.json').routes, off = ler('data/costs/official.json').values;
  const wh = routes.find(r => r.id === 'workingholiday');
  const jovem = { pessoal: { idade: 25, wh_usado: false } };
  const ev = evaluate(wh, jovem, off, { fundosEUR: 1326 });
  assert.equal(ev.reqs.find(r => r.id === 'idade').status, 'atende');
  assert.equal(ev.reqs.find(r => r.id === 'primeira').status, 'atende');
  assert.equal(ev.reqs.find(r => r.id === 'fundos').status, 'atende');
  assert.equal(evaluate(wh, jovem, off, { fundosEUR: 1325 }).reqs.find(r => r.id === 'fundos').status, 'falta');
  const velho = evaluate(wh, { pessoal: { idade: 31 } }, off, {});
  assert.equal(velho.reqs.find(r => r.id === 'idade').status, 'falta');
  assert.equal(velho.overall, 'falta');
});

test('rotas: todas têm fonte cadastrada, categoria e nunca dizem "aprovado"', () => {
  const rf = ler('data/visas/routes.json'), off = ler('data/costs/official.json').values;
  const fontes = ler('data/sources.json').sources;
  assert.ok(rf.routes.length >= 19);
  for (const r of rf.routes) {
    assert.ok(rf.categories[r.cat], `categoria de ${r.id}`);
    for (const q of r.requirements) assert.ok(fontes[q.source_id], `${r.id}.${q.id}: fonte ${q.source_id}`);
    for (const l of r.links) assert.ok(fontes[l], `${r.id}: link ${l}`);
    if (r.funds_ref) assert.ok(off[r.funds_ref], `${r.id}: ${r.funds_ref}`);
    const ev = evaluate(r, {}, off, {});
    assert.ok(['atende', 'falta', 'incerto'].includes(ev.overall));
  }
});

test('custos: Working Holiday soma só 3 meses de fundos', () => {
  const items = ler('data/costs/items.json').items, off = ler('data/costs/official.json').values;
  const wh = ler('data/visas/routes.json').routes.find(r => r.id === 'workingholiday');
  const c = buildCosts({ items, official: off, route: wh, city: null });
  const f = c.linhas.find(l => l.kind === 'calculado' && l.eur === 1326);
  assert.ok(f, 'linha de fundos = 1.326 €');
});

test('rotas: provas de dinheiro aceitas têm fonte; Chancenkarte aceita extrato', () => {
  const rf = ler('data/visas/routes.json'), fontes = ler('data/sources.json').sources;
  for (const r of rf.routes) if (r.funds_proof) {
    assert.ok(fontes[r.funds_proof.source_id], `${r.id}: fonte da prova`);
    assert.ok(r.funds_proof.forms.length >= 2, `${r.id}: formas`);
  }
  const ck = rf.routes.find(r => r.id === 'chancenkarte');
  assert.ok(ck.funds_proof.forms.some(f => f.toLowerCase().includes('extrato')));
});

test('ranking: motivos em linguagem simples (✓ e ✗) batem com as notas', () => {
  const c = { ags: 'x', nome: 'Teste', pop: 600000, gc_km: 0, gc_nome: 'Teste', aero_km: 140, aero_iata: 'XXX', uni_km: 2, uni_25km: 12, completeness: 47 };
  const it = scoreCity(c, { estilo: { tamanho: 'grande' }, prioridades: { emprego: 9, aeroporto: 8, universidade: 5 } });
  const m = reasons(it);
  assert.ok(m.pros.includes('é cidade grande'));
  assert.ok(m.pros.some(x => x.includes('faculdade')));
  assert.ok(m.cons.some(x => x.includes('aeroporto grande (XXX) a 140 km')));
  assert.ok(m.semDado.includes('Clima'));
});

test('ranking: custo usa o aluguel do Zensus (mais barato = nota maior)', () => {
  const barata = scoreCity({ aluguel_m2: 6.5, completeness: 67 }, { prioridades: { custo: 10 } });
  const cara = scoreCity({ aluguel_m2: 12.9, completeness: 67 }, { prioridades: { custo: 10 } });
  const nota = it => it.parts.find(p => p.id === 'custo').score;
  assert.ok(nota(barata) > 0.9 && nota(cara) < 0.05);
  assert.ok(reasons(barata).pros.some(x => x.startsWith('aluguel barato')));
});

test('ranking: emprego mistura desemprego do distrito (60%) e cidade grande perto (40%)', () => {
  const it = scoreCity({ desemprego: 3, gc_km: 80, gc_nome: 'X', completeness: 67 }, { prioridades: { emprego: 10 } });
  const p = it.parts.find(x => x.id === 'emprego');
  assert.ok(Math.abs(p.score - 0.6) < 1e-9);
  assert.ok(p.short.startsWith('desemprego baixo'));
});

test('ranking: clima segue a preferência da entrevista', () => {
  const ensolarada = { t_jan: 0, sol_h: 1900, dias_geada: 60, clima_estacao: 'A', clima_km: 1, completeness: 67 };
  const nevada = { t_jan: -2, sol_h: 1450, dias_geada: 120, clima_estacao: 'B', clima_km: 1, completeness: 67 };
  const nota = (c, pref) => scoreCity(c, { estilo: { clima_pref: pref }, prioridades: { clima: 10 } }).parts.find(p => p.id === 'clima').score;
  assert.ok(nota(ensolarada, 'sol') > nota(nevada, 'sol'));
  assert.ok(nota(nevada, 'frio') > nota(ensolarada, 'frio'));
  assert.ok(nota(ensolarada, 'nao_sei') >= 0 && nota(ensolarada, 'nao_sei') <= 1); // "Não sei" usa o padrão
});

test('entrevista: "Não sei" não quebra as regras de visto e pós conta como superior', () => {
  const f = flat({ formacao: { nivel: 'pos' }, idiomas: { alemao: 'nao_sei' } });
  assert.equal(f.formacao, 'superior');
  assert.equal(rule({ field: 'alemao', op: '>=', value: 'A1' }, f), null);
});

test('base: clima, aluguel e desemprego chegaram para as grandes cidades', { skip: !existsSync(new URL('../data/cities/base.json', import.meta.url)) }, () => {
  const b = ler('data/cities/base.json');
  const c = toCity(b.fields, b.rows.find(r => r[0] === '09162000'));
  assert.ok(c.t_ano > 5 && c.t_ano < 15 && c.sol_h > 1000);
  assert.ok(c.aluguel_m2 > 10 && c.aluguel_m2 < 16); // Munique: oficial 12,89
  assert.ok(c.desemprego > 0 && c.desemprego < 20);
  const comDesemprego = new Set(b.rows.filter(r => r[b.fields.indexOf('desemprego')] != null).map(r => r[3]));
  assert.equal(comDesemprego.size, Object.keys(b.distritos).length);
});

test('empregos: áreas do app = áreas do script da base', async () => {
  const { AREAS } = await import('../js/engine/jobs.js');
  const py = readFileSync(new URL('../scripts/extras.py', import.meta.url), 'utf8');
  const bloco = py.slice(py.indexOf('AREAS = {'), py.indexOf('}', py.indexOf('AREAS = {')) + 1);
  for (const [id, a] of Object.entries(AREAS)) assert.ok(bloco.includes(`'${id}': [${a.k.map(k => `'${k}'`).join(', ')}]`), `área ${id}`);
});

test('empregos: com área TI, distrito que contrata mais em TI ganha; palpite pelo texto livre', async () => {
  const { setJobs, areaOf } = await import('../js/engine/jobs.js');
  assert.equal(areaOf({ formacao: { area: 'vou trabalhar com Python' } }).id, 'ti');
  assert.equal(areaOf({ formacao: { area: 'vou trabalhar com Python' } }).palpite, true);
  assert.equal(areaOf({ formacao: { area_trabalho: 'saude', area: 'Python' } }).id, 'saude');
  assert.equal(areaOf({ formacao: { area_trabalho: 'outra', area: 'Python' } }), null);
  setJobs({ areas: { ti: ['43'] }, nacional: { ti: 0.04 }, kreise: {
    A: { tot: [500000, 60000], ti: [40000, 8000, 9000] },
    B: { tot: [60000, 6000], ti: [600, 90, 9100] } } });
  const base = { gc_km: 20, gc_nome: 'X', desemprego: 4 };
  const p = { formacao: { area_trabalho: 'ti' }, prioridades: { emprego: 9 } };
  const a = CRITERIA.emprego.score({ ...base, kreis: 'A' }, p), b = CRITERIA.emprego.score({ ...base, kreis: 'B' }, p);
  assert.ok(a.s > b.s + 0.3, `A ${a.s} x B ${b.s}`);
  assert.ok(a.why.includes('8.000 contratações'));
  assert.ok(b.short.startsWith('poucas'));
  // sem área: volta para desemprego + distância
  assert.ok(CRITERIA.emprego.score({ ...base, kreis: 'A' }, {}).why.includes('sem área'));
  setJobs(null);
});

test('WG estimado: reta com as cidades pesquisadas, nunca abaixo do mais barato', async () => {
  const { fitWg, estimateWg } = await import('../js/engine/wgestimate.js');
  const pts = [[6, 350], [7, 400], [8, 480], [9, 560], [10, 610], [13, 850]].map(([m2, wg]) => ({ m2, wg }));
  const f = fitWg(pts);
  assert.ok(f.r2 > 0.9 && f.n === 6);
  assert.equal(estimateWg(f, 3), 350); // fora da faixa: piso
  assert.ok(Math.abs(estimateWg(f, 9) - 560) <= 40);
  assert.equal(fitWg(pts.slice(0, 3)), null); // poucas cidades: não estima
});

test('salário menos aluguel: barato com salário baixo perde para salário alto; tipo de salário pela formação', () => {
  assert.equal(salarioTipo({ formacao: { nivel: 'tecnico' } }).campo, 'salario_tec');
  assert.equal(salarioTipo({ formacao: { nivel: 'pos' } }).campo, 'salario_acad');
  assert.equal(salarioTipo({}).campo, 'salario_med');
  const p = { formacao: { nivel: 'tecnico' } };
  const barato = CRITERIA.salario.score({ salario_tec: 3100, aluguel_m2: 6.7 }, p); // sobra 2.765
  const caro = CRITERIA.salario.score({ salario_tec: 4400, aluguel_m2: 10.8 }, p); // sobra 3.860
  assert.ok(caro.s > barato.s + 0.5, `${caro.s} x ${barato.s}`);
  assert.ok(barato.why.includes('bruto'));
  assert.equal(CRITERIA.salario.score({ aluguel_m2: 7 }, p), null); // sem salário: fica de fora
  // peso padrão = maior entre custo e emprego
  assert.equal(weightsOf({ prioridades: { custo: 8, emprego: 3 } }).salario, 8);
  assert.equal(weightsOf({ prioridades: { custo: 8, salario: 2 } }).salario, 2);
});

test('TI sem dado da BA: usa a parte de empregos em TI do BBSR', () => {
  const p = { formacao: { area_trabalho: 'ti' } };
  const forte = CRITERIA.emprego.score({ ti_pct: 8.8, desemprego: 4, gc_km: 0 }, p);
  const fraco = CRITERIA.emprego.score({ ti_pct: 2.2, desemprego: 4, gc_km: 30, gc_nome: 'Berlin' }, p);
  assert.ok(forte.s > fraco.s + 0.4);
  assert.ok(fraco.short.startsWith('quase nada de emprego em TI') || fraco.short.startsWith('pouco'));
  assert.ok(forte.why.includes('BBSR'));
});

test('base: salário e TI em quase todos os municípios, com fonte', () => {
  const b = ler('data/cities/base.json'), f = b.fields, i = f.indexOf('salario_med'), j = f.indexOf('ti_pct');
  assert.ok(i > 0 && j > 0);
  assert.ok(b.rows.filter(r => r[i] != null).length > 10800);
  assert.equal(b.field_meta.salario_med.source_id, 'inkar-bbsr');
  const muc = b.rows.find(r => r[0] === '09162000');
  assert.ok(muc[i] > 4500 && muc[j] > 5);
});

test('setores: toda área tem um setor do Destatis com fonte; TI acima da média', async () => {
  const st = ler('data/work/setores.json'), fontes = ler('data/sources.json').sources;
  const { AREAS } = await import('../js/engine/jobs.js');
  assert.ok(fontes[st.source_id]);
  for (const id of Object.keys(AREAS)) assert.ok(st.setores[id]?.valor > 2000, `setor de ${id}`);
  assert.ok(st.setores.ti.valor > st.geral && st.setores.hotelaria.valor < st.geral);
});

test('salário desejado: vira pista na Blue Card, nunca decide sozinho', async () => {
  const { evaluate, flat } = await import('../js/engine/routes.js');
  const rs = ler('data/visas/routes.json').routes, off = ler('data/costs/official.json').values;
  const bc = rs.find(r => r.id === 'bluecard');
  assert.equal(flat({}).salario_anual, null);
  assert.equal(flat({ objetivo: { salario_desejado: 4000 } }).salario_anual, 48000);
  const req = (p) => evaluate(bc, p, off).reqs.find(q => q.id === 'oferta');
  assert.equal(req({ objetivo: { salario_desejado: 4300 } }).status, 'incerto');
  assert.ok(req({ objetivo: { salario_desejado: 4300 } }).why.includes('encaminhado'));
  assert.ok(req({ objetivo: { salario_desejado: 3000 } }).why.includes('pode faltar'));
  // 4.000 €/mês = 48.000/ano: passa só no limite menor (TI, profissão em falta)
  assert.ok(req({ objetivo: { salario_desejado: 4000 }, formacao: { area_trabalho: 'ti' } }).why.includes('encaminhado'));
  assert.ok(!req({ objetivo: { salario_desejado: 4000 }, formacao: { area_trabalho: 'saude' } }).why.includes('encaminhado'));
});

test('salário líquido 2026: conta do § 32a e contribuições com fonte', async () => {
  const { impostoRenda, liquido } = await import('../js/engine/netto.js');
  const T = ler('data/work/impostos.json').values;
  assert.equal(impostoRenda(12348, T), 0);
  assert.equal(impostoRenda(12349 + 9999, T) > 0, true);
  assert.equal(impostoRenda(100000, T), Math.floor(0.42 * 100000 - 11135.63));
  const r = liquido(3000, T);
  assert.ok(r.liquido > 1900 && r.liquido < 2200, `líquido ${r.liquido}`);
  assert.ok(liquido(3000, T, { semFilhos23: false }).liquido > r.liquido); // sem o acréscimo do seguro de cuidados
  for (const v of Object.values(T)) assert.ok(v.source_id && v.retrieved_at);
});

test('ranking 0.6: aluguel novo, orçamento, transporte, líquido', async () => {
  const { setTaxes, moradiaMes } = await import('../js/engine/ranking.js');
  const c = { aluguel_novo: 17, aluguel_m2: 7.8, wg_est: 640, onibus_pct: 100, mercado_pct: 98, medico_pct: 97, ice_min: 9, salario_tec: 3600, estrang_pct: 21.9 };
  assert.equal(moradiaMes(c, { moradia: { tipo: 'wg' } }).eur, 640);
  assert.equal(moradiaMes(c, { moradia: { tipo: 'ape' } }).eur, 680);
  const caro = CRITERIA.custo.score(c, {}).s;
  assert.ok(caro < 0.3, 'Berlim com aluguel novo de 17 € deve ser caro');
  assert.ok(CRITERIA.custo.score(c, { moradia: { tipo: 'wg', orcamento_eur: 400 } }).s < caro); // passa do orçamento
  const t = CRITERIA.transporte.score(c, {});
  assert.ok(t.s > 0.8 && t.short.startsWith('dá para viver sem carro'));
  assert.equal(weightsOf({ estilo: { transporte: 'carro' } }).transporte, 2);
  assert.ok(CRITERIA.internacional.score(c).s > 0.9);
  setTaxes(ler('data/work/impostos.json').values);
  const s = CRITERIA.salario.score(c, { formacao: { nivel: 'tecnico' } });
  assert.ok(s.why.includes('líquido') && s.short.includes('líquido'));
  setTaxes(null);
});

test('Chancenkarte: 12 critérios da lei, mínimo 6', () => {
  const ck = ler('data/visas/routes.json').routes.find(r => r.id === 'chancenkarte');
  assert.equal(ck.points.items.length, 12);
  const f = flat({ pessoal: { idade: 30 }, idiomas: { alemao: 'B1', ingles: 'B2' }, formacao: { area_trabalho: 'ti', experiencia_anos: 0 } });
  assert.equal(chancenkartePoints(ck, f).total, 5); // 2 idade + 2 alemão B1 + 1 profissão em falta
  const f2 = flat({ pessoal: { idade: 30 }, idiomas: { alemao: 'B1' }, formacao: { area_trabalho: 'ti', experiencia_anos: 3 } });
  assert.equal(chancenkartePoints(ck, f2).total, 7);
});

test('rank: salScale reduz só a nota de salário (teste de sensibilidade)', async () => {
  const { rank, setTaxes } = await import('../js/engine/ranking.js');
  setTaxes(ler('data/work/impostos.json').values);
  const b = ler('data/cities/base.json'), p = { formacao: { nivel: 'tecnico' }, prioridades: { salario: 10 } };
  const a = rank(b, p, { limit: 1 }).items[0], c = rank(b, p, { limit: 1, salScale: 0.8 }).items[0];
  assert.ok(c.final < a.final);
  setTaxes(null);
});

test('modo "qualquer emprego": Working Holiday usa emprego de entrada e salário mínimo da lei', async () => {
  const { modoEntrada, pisoMensal, setTaxes } = await import('../js/engine/ranking.js');
  assert.equal(modoEntrada({ objetivo: { rota: 'workingholiday' } }), true);
  assert.equal(modoEntrada({ objetivo: { rota: 'workingholiday', trabalho_inicial: 'minha_area' } }), false);
  assert.equal(modoEntrada({ objetivo: { rota: 'estudo' } }), false);
  assert.equal(modoEntrada({ objetivo: { rota: 'chancenkarte', trabalho_inicial: 'qualquer' } }), true);
  assert.equal(pisoMensal({}), null); // sem os valores carregados
  setTaxes(ler('data/work/impostos.json').values);
  assert.equal(pisoMensal({ objetivo: { chegada: '2026-09' } }).bruto, Math.round(13.9 * 40 * 52 / 12));
  assert.equal(pisoMensal({ objetivo: { chegada: '2027-02' } }).bruto, Math.round(14.6 * 40 * 52 / 12));
  const wh = { objetivo: { rota: 'workingholiday', chegada: '2027-06' }, formacao: { area_trabalho: 'ti' } };
  const facil = { estrang_emp: 63, helfer_vagas_pct: 25, desemprego: 4, helfer_emp_pct: 18, ti_pct: 2 };
  const dificil = { estrang_emp: 38, helfer_vagas_pct: 14, desemprego: 11, helfer_emp_pct: 12, ti_pct: 2 };
  const a = CRITERIA.emprego.score(facil, wh), d = CRITERIA.emprego.score(dificil, wh);
  assert.ok(a.s > 0.7 && d.s < 0.15 && a.short.includes('fácil'));
  assert.ok(a.why.includes('Python'));
  assert.equal(weightsOf(wh).emprego, 8); // mínimo 8 no modo de entrada
  assert.equal(weightsOf({ ...wh, prioridades: { emprego: 10 } }).emprego, 10);
  assert.equal(weightsOf({ objetivo: { rota: 'estudo' } }).emprego, 5);
  const s = CRITERIA.salario.score({ aluguel_novo: 9, wg_est: 400 }, wh);
  assert.ok(s.why.includes('piso legal') && s.why.includes('Bundesregierung'));
  setTaxes(null);
});

test('base: emprego de entrada em quase todos os distritos', () => {
  const b = ler('data/cities/base.json'), f = b.fields;
  for (const c of ['estrang_emp', 'helfer_vagas_pct', 'helfer_emp_pct']) {
    const i = f.indexOf(c); assert.ok(i > 0 && b.rows.filter(r => r[i] != null).length > 10700, c);
    assert.equal(b.field_meta[c].source_id, 'inkar-bbsr');
  }
});
