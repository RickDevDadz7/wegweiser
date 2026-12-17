// Ranking de cidades explicável: cada critério dá uma nota de 0 a 1 com o motivo; o peso vem do seu perfil.
// Critério sem dado numa cidade fica de fora da conta dela e aparece como "sem dado".
// Penalidade de dado pobre: nota final = nota × (0,7 + 0,3 × completude).

import { areaOf, jobsFor } from './jobs.js';

const clamp = x => Math.max(0, Math.min(1, x));
// formatadores criados uma vez só (criar um por cidade deixava o ranking 4× mais lento)
const NF = [0, 1, 2].map(n => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: n, maximumFractionDigits: n }));
const fmt = x => NF[0].format(Math.round(x));
const dec = (x, n) => NF[n].format(Number(x));

// salário que vale para o perfil: formação técnica/Ausbildung, diploma universitário ou todos
export function salarioTipo(p) {
  const n = p?.formacao?.nivel;
  if (['superior', 'pos'].includes(n)) return { campo: 'salario_acad', quem: 'de quem tem diploma universitário', curto: 'com diploma', faixa: [4300, 6200] };
  if (['tecnico', 'medio', 'cursando_superior', 'cursando_medio'].includes(n)) return { campo: 'salario_tec', quem: 'de quem tem formação profissional (técnico/Ausbildung)', curto: 'de técnico', faixa: [2600, 3800] };
  return { campo: 'salario_med', quem: 'de todos os empregos', curto: 'mediano', faixa: [2600, 3800] };
}

// row = objeto com os campos da base (ver toCity) + detalhe opcional
export const CRITERIA = {
  custo: {
    label: 'Custo de moradia', weightKey: 'custo',
    score: c => {
      const m2 = c.aluguel_m2, wg = c.detail?.wg_room?.value;
      const extra = wg != null ? ` · quarto em WG ~${fmt(wg)} €` : '';
      if (m2 != null) {
        return { s: clamp((13 - m2) / 7), why: `aluguel frio médio dos contratos existentes: ${dec(m2, 2)} €/m² (Zensus 2022, maio/2022). 6 € ou menos = nota cheia, 13 € ou mais = zero${extra}`, short: `aluguel ${m2 <= 8 ? 'barato' : m2 <= 10.5 ? 'médio' : 'caro'} (${dec(m2, 2)} €/m²)${extra}` };
      }
      if (wg == null) return null;
      return { s: clamp((900 - wg) / 600), why: `quarto em WG ~${fmt(wg)} €/mês (fonte: ${c.detail.wg_room.source_id})`, short: `quarto em WG ~${fmt(wg)} €/mês` };
    },
  },
  emprego: {
    label: 'Mercado de trabalho', weightKey: 'emprego',
    score: (c, p) => {
      const prox = c.gc_km == null ? null : clamp(1 - c.gc_km / 80);
      const alq = c.desemprego;
      const sd = alq == null ? null : clamp((12 - alq) / 9); // 3% = nota cheia, 12% = zero
      const nivel = alq == null ? '' : alq < 5 ? 'baixo' : alq < 8 ? 'médio' : 'alto';
      const area = areaOf(p), j = area ? jobsFor(c.kreis, area.id) : null;
      if (j && j.contr != null) {
        // com área: o que mais pesa é quantas pessoas são contratadas NA SUA ÁREA por ano
        const lg = x => (x > 0 ? clamp((Math.log10(x) - 2) / 2) : 0); // 100/ano = zero, 10 mil/ano = nota cheia
        const partes = [[0.45, lg(j.contr)], [0.25, j.reg == null ? null : lg(j.reg)], [0.15, j.parte == null || !j.parteNac ? null : clamp((j.parte / j.parteNac - 0.5) / 1)], [0.15, sd]].filter(x => x[1] != null);
        const tot = partes.reduce((t, x) => t + x[0], 0);
        const s = partes.reduce((t, x) => t + x[0] * x[1], 0) / tot;
        const pct = j.parte == null ? '' : `; ${dec(j.parte * 100, 1)}% dos empregos do distrito são dessa área${j.parteNac ? ` (média da Alemanha: ${dec(j.parteNac * 100, 1)}%)` : ''}`;
        const quant = j.contr >= 5000 ? 'muitas' : j.contr >= 1000 ? 'bastante' : j.contr >= 300 ? 'algumas' : 'poucas';
        return {
          s,
          why: `${area.l}${area.palpite ? ' (palpite pelo que você escreveu; confirme na entrevista)' : ''}: ${fmt(j.contr)} contratações com carteira em 12 meses no distrito (BA, abr/2025–mar/2026; 100 = zero, 10 mil = nota cheia) vale 45%${j.reg != null ? `; ${fmt(j.reg)} na região até 30 km vale 25%` : ''}${pct} vale 15%; ${alq == null ? 'desemprego sem dado' : `desemprego geral ${dec(alq, 1)}%`} vale 15%`,
          short: `${quant} contratações em ${area.l.split(' ')[0].replace(/,$/, '')} (${fmt(j.contr)}/ano)`,
        };
      }
      if (area?.id === 'ti' && c.ti_pct != null) {
        // TI sem a contagem da BA: parte dos empregos do distrito em TI e serviços científicos (BBSR/INKAR)
        const st = clamp((c.ti_pct - 1.5) / 5.5); // 1,5% = zero, 7% = nota cheia
        const partes = [[0.6, st], [0.2, sd], [0.2, prox]].filter(x => x[1] != null);
        const tot = partes.reduce((t, x) => t + x[0], 0);
        const nivelTi = c.ti_pct >= 6 ? 'muito' : c.ti_pct >= 4 ? 'bastante' : c.ti_pct >= 2.5 ? 'pouco' : 'quase nada de';
        return {
          s: partes.reduce((t, x) => t + x[0] * x[1], 0) / tot,
          why: `${area.palpite ? 'TI (palpite pelo que você escreveu; confirme na entrevista)' : 'TI'}: ${dec(c.ti_pct, 1)}% dos empregos do distrito são de TI e serviços científicos (BBSR/INKAR, 2023; 1,5% = zero, 7% = nota cheia; nas cidades de 20 mil+ a metade fica abaixo de 3,3%) vale 60%; ${alq == null ? 'desemprego sem dado' : `desemprego ${dec(alq, 1)}%`} vale 20%; ${c.gc_km == null ? 'sem distância' : c.gc_km === 0 ? 'é cidade grande' : `${c.gc_km} km de cidade grande`} vale 20%`,
          short: `${nivelTi} emprego em TI (${dec(c.ti_pct, 1)}% dos empregos)`,
        };
      }
      if (prox == null && alq == null) return null;
      const s = sd == null ? prox : prox == null ? sd : 0.6 * sd + 0.4 * prox;
      const perto = c.gc_km == null ? '' : c.gc_km === 0 ? 'é cidade grande' : `${c.gc_km} km de ${String(c.gc_nome).split(',')[0]}`;
      return {
        s,
        why: `${area ? 'sem dado de contratações na sua área para este distrito; ' : 'sem área de trabalho no perfil (marque no bloco B para contar as vagas da sua área); '}${alq == null ? 'desemprego sem dado' : `desemprego no distrito ${dec(alq, 1)}% (BA, nov/2026; 3% = nota cheia, 12% = zero) vale 60%`}; ${perto || 'sem distância'} (cidade de 100 mil+ perto = mais vagas) vale 40%`,
        short: alq == null ? perto : `desemprego ${nivel} (${dec(alq, 1)}%)${c.gc_km === 0 ? ', cidade grande' : ''}`,
      };
    },
  },
  salario: {
    label: 'Salário menos aluguel', weightKey: 'salario',
    score: (c, p) => {
      const t = salarioTipo(p), sal = c[t.campo];
      if (sal == null) return null;
      const al = c.aluguel_m2 == null ? null : c.aluguel_m2 * 50;
      const sobra = al == null ? sal : sal - al;
      const [z, f] = t.faixa; // abaixo de z = zero, acima de f = nota cheia
      const s = clamp((sobra - z) / (f - z));
      return {
        s,
        why: `salário mediano bruto no distrito ${t.quem}: ${fmt(sal)} €/mês (BBSR/INKAR, dados BA dez/2023)${al == null ? ' (sem aluguel para descontar)' : ` menos aluguel frio de 50 m² (~${fmt(al)} €, Zensus 2022) = sobra ${fmt(sobra)} €`}. ${fmt(z)} € = zero, ${fmt(f)} € = nota cheia. É bruto (antes de impostos) e é a mediana de quem já trabalha lá: no começo costuma ser menos.`,
        short: `salário ${t.curto} ~${fmt(sal)} € bruto${al == null ? '' : `, sobra ~${fmt(sobra)} € após aluguel`}`,
      };
    },
  },
  universidade: {
    label: 'Universidades por perto', weightKey: 'universidade',
    score: c => (c.uni_km == null ? null : { s: clamp(0.6 * (1 - c.uni_km / 40) + 0.4 * Math.min(c.uni_25km / 10, 1)), why: `Hochschule mais perto a ${c.uni_km} km; ${c.uni_25km} a até 25 km`, short: c.uni_25km ? `${c.uni_25km} faculdade(s) a até 25 km` : `faculdade mais perto a ${c.uni_km} km` }),
  },
  aeroporto: {
    label: 'Aeroporto grande perto', weightKey: 'aeroporto',
    score: c => (c.aero_km == null ? null : { s: clamp(1 - c.aero_km / 150), why: `${c.aero_km} km até ${c.aero_iata}`, short: `aeroporto grande (${c.aero_iata}) a ${c.aero_km} km` }),
  },
  tamanho: {
    label: 'Tamanho da cidade', weightKey: '_tamanho',
    score: (c, p) => {
      const pref = p?.estilo?.tamanho;
      if (!pref || pref === 'tanto_faz' || c.pop == null) return null;
      const pop = c.pop;
      const faixa = pop >= 500000 ? 'g' : pop >= 100000 ? 'm1' : pop >= 20000 ? 'm2' : pop >= 5000 ? 'p' : 'pp';
      // faixas iguais às da entrevista: grande = 100 mil+, média = 20–100 mil, pequena = até 20 mil
      const tabela = {
        grande: { g: 1, m1: 1, m2: 0.4, p: 0.1, pp: 0.05 },
        media: { g: 0.3, m1: 0.7, m2: 1, p: 0.5, pp: 0.1 },
        pequena: { g: 0.05, m1: 0.2, m2: 0.5, p: 1, pp: 0.8 },
      }[pref];
      return tabela ? { s: tabela[faixa], why: `${fmt(pop)} habitantes; você prefere cidade ${({ grande: 'grande', media: 'média', pequena: 'pequena' })[pref]}`, short: `${fmt(pop)} habitantes (você quer cidade ${({ grande: 'grande', media: 'média', pequena: 'pequena' })[pref]})` } : null;
    },
  },
  // pedidos no perfil, sem dado aberto ainda: aparecem como "sem dado" (nunca inventados)
  clima: {
    label: 'Clima', weightKey: 'clima',
    score: (c, p) => {
      if (c.t_jan == null) return null;
      const pref = p?.estilo?.clima_pref;
      const inverno = clamp((c.t_jan + 2) / 6); // janeiro -2 °C = zero, 4 °C = nota cheia
      const sol = c.sol_h == null ? null : clamp((c.sol_h - 1450) / 450); // 1450 h = zero, 1900 h = cheia
      const neve = c.dias_geada == null ? null : clamp((c.dias_geada - 50) / 70);
      const fonte = `DWD, média 1991–2020, estação ${c.clima_estacao} a ${dec(c.clima_km, 1)} km`;
      let s, short, gosto;
      if (pref === 'frio' && neve != null) { s = neve; gosto = 'gosta de frio e neve'; short = `${fmt(c.dias_geada)} dias de geada por ano`; }
      else if (pref === 'sol' && sol != null) { s = sol; gosto = 'quer mais sol'; short = `${fmt(c.sol_h)} horas de sol por ano`; }
      else if (pref === 'menos_frio') { s = inverno; gosto = 'quer inverno menos frio'; short = `janeiro com média de ${dec(c.t_jan, 1)} °C`; }
      else { s = sol == null ? inverno : 0.5 * inverno + 0.5 * sol; gosto = 'sem preferência marcada: conta inverno mais ameno e mais sol'; short = `janeiro ${dec(c.t_jan, 1)} °C, ${fmt(c.sol_h)} h de sol/ano`; }
      return { s, why: `${short}; você ${gosto} (${fonte})`, short: `${s >= 0.6 ? 'clima bom para você' : s < 0.35 ? 'clima pior para você' : 'clima médio'}: ${short}` };
    },
  },
  comunidade: { label: 'Comunidade brasileira', weightKey: 'comunidade', score: () => null },
  seguranca: { label: 'Segurança', weightKey: 'seguranca', score: () => null },
  cultura: { label: 'Vida cultural', weightKey: 'cultura', score: () => null },
  pet: { label: 'Bom para animais', weightKey: 'pet', score: () => null },
  moradia: { label: 'Facilidade de achar moradia', weightKey: 'moradia', score: () => null },
};

// a Camada Detalhe preenche campos planejados da base (15 no total): quarto_wg, aluguel_m2, comunidade_brasileira
export const PLANNED_FIELDS = 17;
export function detailCompleteness(c) {
  const base = c.completeness || 0;
  if (!c.detail) return base;
  // quarto_wg e comunidade vêm só do detalhe; aluguel_m2 só conta aqui se a base não tiver
  const extra = ['wg_room', 'brazilian_community'].filter(k => c.detail[k]?.value != null).length + (c.aluguel_m2 == null && c.detail.rent_m2?.value != null ? 1 : 0);
  return Math.min(100, Math.round(base + (100 * extra) / PLANNED_FIELDS));
}

export const RELIABLE_MIN = 45; // % de completude: todos os campos centrais da Camada Base presentes

export function toCity(fields, row) {
  const c = {};
  fields.forEach((f, i) => { c[f] = row[i]; });
  return c;
}

export function weightsOf(profile) {
  const p = profile?.prioridades || {};
  const w = {};
  for (const [id, cr] of Object.entries(CRITERIA)) {
    w[id] = cr.weightKey === '_tamanho' ? (['grande', 'media', 'pequena'].includes(profile?.estilo?.tamanho) ? 5 : 0)
      : cr.weightKey === 'salario' && p.salario == null ? Math.max(+(p.custo ?? 5), +(p.emprego ?? 5))
      : +(p[cr.weightKey] ?? 5);
  }
  return w;
}

export function scoreCity(c, profile, weights = weightsOf(profile)) {
  const parts = [];
  let soma = 0, pesos = 0, pedidos = 0;
  for (const [id, cr] of Object.entries(CRITERIA)) {
    const w = weights[id] || 0;
    if (!w) continue;
    pedidos += w;
    const r = cr.score(c, profile);
    if (!r) { parts.push({ id, label: cr.label, weight: w, score: null, why: 'sem dado ainda' }); continue; }
    soma += w * r.s; pesos += w;
    parts.push({ id, label: cr.label, weight: w, score: r.s, why: r.why, short: r.short || r.why, points: w * r.s });
  }
  const completeness = detailCompleteness(c);
  const raw = pesos ? soma / pesos : 0;
  const factor = 0.7 + 0.3 * (completeness / 100);
  return { raw, factor, final: raw * factor, coverage: pedidos ? pesos / pedidos : 0, completeness, parts };
}

export function rank(base, profile, { detail = {}, onlyReliable = true, state = '', size = '', query = '', limit = 50 } = {}) {
  const weights = weightsOf(profile);
  const q = query.trim().toLowerCase();
  const out = [];
  for (const row of base.rows) {
    const c = toCity(base.fields, row);
    if (onlyReliable && c.completeness < RELIABLE_MIN) continue;
    if (state && c.uf !== state) continue;
    if (size === 'grande' && !(c.pop >= 100000)) continue;
    if (size === 'media' && !(c.pop >= 20000 && c.pop < 100000)) continue;
    if (size === 'pequena' && !(c.pop < 20000)) continue;
    if (q && !c.nome.toLowerCase().includes(q)) continue;
    c.detail = detail[c.ags] || null;
    out.push({ city: c, ...scoreCity(c, profile, weights) });
  }
  out.sort((a, b) => b.final - a.final || (b.city.pop || 0) - (a.city.pop || 0));
  return { total: out.length, items: out.slice(0, limit), weights };
}

// Motivos em linguagem simples: o que puxou a nota para cima, o que puxou para baixo e o que ficou de fora.
export function reasons(it, max = 3) {
  const comDado = it.parts.filter(p => p.score != null);
  const pros = comDado.filter(p => p.score >= 0.6).sort((a, b) => b.points - a.points).slice(0, max).map(p => p.short);
  const cons = comDado.filter(p => p.score < 0.35).sort((a, b) => b.weight - a.weight).slice(0, 2).map(p => p.short);
  const semDado = it.parts.filter(p => p.score == null).map(p => p.label);
  return { pros, cons, semDado };
}
