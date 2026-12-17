// Ranking de cidades explicável: cada critério dá uma nota de 0 a 1 com o motivo; o peso vem do seu perfil.
// Critério sem dado numa cidade fica de fora da conta dela e aparece como "sem dado".
// Penalidade de dado pobre: nota final = nota × (0,7 + 0,3 × completude).

import { areaOf, jobsFor } from './jobs.js';
import { estimateWg } from './wgestimate.js';
import { liquido } from './netto.js';

// valores de imposto e contribuição (data/work/impostos.json); sem eles, a nota usa o bruto
let TAX = null;
export const setTaxes = t => { TAX = t || null; };
export const semFilhos23 = p => !(+p?.pessoal?.dependentes > 0) && (p?.pessoal?.idade == null || +p.pessoal.idade >= 23);

const clamp = x => Math.max(0, Math.min(1, x));
// formatadores criados uma vez só (criar um por cidade deixava o ranking 4× mais lento)
const NF = [0, 1, 2].map(n => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: n, maximumFractionDigits: n }));
const fmt = x => NF[0].format(Math.round(x));
const dec = (x, n) => NF[n].format(Number(x));

// salário que vale para o perfil: formação técnica/Ausbildung, diploma universitário ou todos
export function salarioTipo(p) {
  const n = p?.formacao?.nivel;
  if (['superior', 'pos'].includes(n)) return { campo: 'salario_acad', quem: 'de quem tem diploma universitário', curto: 'com diploma', faixa: [4300, 6200], faixaLiq: [2000, 3300] };
  if (['tecnico', 'medio', 'cursando_superior', 'cursando_medio'].includes(n)) return { campo: 'salario_tec', quem: 'de quem tem formação profissional (técnico/Ausbildung)', curto: 'de técnico', faixa: [2600, 3800], faixaLiq: [1300, 2300] };
  return { campo: 'salario_med', quem: 'de todos os empregos', curto: 'mediano', faixa: [2600, 3800], faixaLiq: [1300, 2300] };
}

// row = objeto com os campos da base (ver toCity) + detalhe opcional
// modo "qualquer emprego no começo": para quem chega sem formação (Working Holiday, Au-pair) e quer um emprego fácil de achar
export function modoEntrada(p) {
  const t = p?.objetivo?.trabalho_inicial;
  if (t === 'qualquer') return true;
  if (t === 'minha_area') return false;
  return ['workingholiday', 'aupair'].includes(p?.objetivo?.rota); // sem resposta: Working Holiday e Au-pair começam com qualquer emprego
}
// salário mínimo por mês (bruto, tempo integral): o piso legal de qualquer emprego de entrada
export function pisoMensal(p) {
  if (!TAX?.mindestlohn_2026_h) return null;
  const ch = String(p?.objetivo?.chegada || ''), v27 = ch >= '2027-01';
  const h = (v27 ? TAX.mindestlohn_2027_h : TAX.mindestlohn_2026_h).value, sem = TAX.horas_integral_semana.value;
  return { bruto: Math.round(h * sem * 52 / 12), hora: h, ano: v27 ? 2027 : 2026, sem };
}

// quanto a pessoa vai pagar de aluguel por mês nesta cidade, pelo tipo de moradia do perfil
export function moradiaMes(c, p) {
  const tipo = p?.moradia?.tipo, ape = tipo === 'ape' || tipo === 'casa';
  const wg = c.detail?.wg_room?.value ?? c.wg_est ?? null;
  if (!ape && wg != null) return { eur: wg, oque: 'quarto em WG', est: c.detail?.wg_room?.value == null };
  const m2 = c.aluguel_novo ?? c.aluguel_m2;
  if (m2 == null) return null;
  return ape ? { eur: Math.round(m2 * 40), oque: 'apê de 40 m² (frio)', est: true } : { eur: Math.round(m2 * 25), oque: 'metade de um apê de 50 m² (frio)', est: true };
}

export const CRITERIA = {
  custo: {
    label: 'Custo de moradia', weightKey: 'custo',
    score: (c, p) => {
      const n = c.aluguel_novo, m2 = c.aluguel_m2, orc = +p?.moradia?.orcamento_eur, mm = moradiaMes(c, p);
      const quanto = mm ? ` · ${mm.oque} ~${fmt(mm.eur)} €/mês${mm.est ? ' (estimado)' : ''}` : '';
      let s, why, short;
      if (n != null) {
        s = clamp((19 - n) / 10);
        why = `aluguel de contrato NOVO ~${dec(n, 1)} €/m² (anúncios do distrito, BBSR/INKAR, ajustado pelo município)${m2 != null ? `; os contratos antigos pagam ${dec(m2, 2)} €/m² (Zensus 2022)` : ''}. 9 € ou menos = nota cheia, 19 € ou mais = zero${quanto}`;
        short = `aluguel ${n <= 10.5 ? 'barato' : n <= 13.5 ? 'médio' : 'caro'} (~${dec(n, 1)} €/m² em contrato novo)${quanto}`;
      } else if (m2 != null) {
        s = clamp((13 - m2) / 7);
        why = `aluguel frio médio dos contratos existentes: ${dec(m2, 2)} €/m² (Zensus 2022). Contrato novo sai mais caro. 6 € ou menos = nota cheia, 13 € ou mais = zero${quanto}`;
        short = `aluguel ${m2 <= 8 ? 'barato' : m2 <= 10.5 ? 'médio' : 'caro'} (${dec(m2, 2)} €/m², contratos antigos)${quanto}`;
      } else if (mm) { s = clamp((900 - mm.eur) / 600); why = short = `${mm.oque} ~${fmt(mm.eur)} €/mês`; }
      else return null;
      if (orc > 0 && mm) {
        const r = mm.eur / orc;
        if (r > 1) { s *= clamp(1 - (r - 1) / 0.5); why += `. Passa do seu orçamento de ${fmt(orc)} € em ${Math.round((r - 1) * 100)}%`; short += ` · acima do seu orçamento`; }
        else why += `. Cabe no seu orçamento de ${fmt(orc)} €`;
      }
      return { s, why, short };
    },
  },
  emprego: {
    label: 'Mercado de trabalho', weightKey: 'emprego',
    score: (c, p) => {
      if (modoEntrada(p) && c.estrang_emp != null) {
        // chegar e achar QUALQUER emprego: quanto estrangeiros conseguem emprego lá, vagas sem formação e desemprego baixo
        const alq = c.desemprego;
        const partes = [[0.40, clamp((c.estrang_emp - 35) / 30)], [0.25, c.helfer_vagas_pct == null ? null : clamp((c.helfer_vagas_pct - 14) / 13)],
          [0.20, alq == null ? null : clamp((9 - alq) / 6)], [0.15, c.helfer_emp_pct == null ? null : clamp((c.helfer_emp_pct - 12) / 9)]].filter(x => x[1] != null);
        const tot = partes.reduce((t, x) => t + x[0], 0);
        let s = partes.reduce((t, x) => t + x[0] * x[1], 0) / tot, ti = '';
        if (areaOf(p)?.id === 'ti' && c.ti_pct != null) { s = 0.85 * s + 0.15 * clamp((c.ti_pct - 1.5) / 5.5); ti = '; um pouco conta a parte de empregos em TI (você vai estudar Python)'; }
        const nv = s >= 0.65 ? 'fácil' : s >= 0.45 ? 'razoável' : 'mais difícil';
        return {
          s,
          why: `emprego de entrada, sem formação: ${dec(c.estrang_emp, 0)} de cada 100 estrangeiros em idade de trabalhar têm emprego com carteira no distrito (35 = zero, 65 = cheia); ${c.helfer_vagas_pct == null ? '' : `${dec(c.helfer_vagas_pct, 0)}% das vagas abertas não pedem formação; `}${alq == null ? '' : `desemprego ${dec(alq, 1)}%; `}${c.helfer_emp_pct == null ? '' : `${dec(c.helfer_emp_pct, 0)}% dos empregos são de nível ajudante `}(BBSR/INKAR 2023, BA)${ti}. Não mede o alemão que o emprego pede.`,
          short: `emprego de entrada ${nv}: ${dec(c.estrang_emp, 0)}% dos estrangeiros empregados${c.helfer_vagas_pct == null ? '' : `, ${dec(c.helfer_vagas_pct, 0)}% das vagas sem formação`}`,
        };
      }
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
      const piso = modoEntrada(p) ? pisoMensal(p) : null;
      const t = piso ? { campo: '_piso', quem: 'de um emprego de entrada pelo salário mínimo', curto: 'mínimo', faixa: [2000, 2800], faixaLiq: [600, 1600] } : salarioTipo(p);
      const sal = piso ? piso.bruto : c[t.campo];
      if (sal == null) return null;
      const mm = moradiaMes(c, p), al = mm?.eur ?? null;
      const liq = TAX ? liquido(sal, TAX, { semFilhos23: semFilhos23(p) }) : null;
      const base = liq ? liq.liquido : sal, [z, f] = liq ? t.faixaLiq : t.faixa; // abaixo de z = zero, acima de f = nota cheia
      const sobra = al == null ? base : base - al;
      const s = clamp((sobra - z) / (f - z));
      const fonte = piso ? `salário mínimo de ${piso.ano}: ${dec(piso.hora, 2)} €/h × ${piso.sem} h por semana (Bundesregierung)` : 'BBSR/INKAR, dados BA dez/2023';
      return {
        s,
        why: `${piso ? 'piso legal' : 'salário mediano bruto no distrito'} ${t.quem}: ${fmt(sal)} €/mês (${fonte})${liq ? `, ~${fmt(liq.liquido)} € líquido (estimativa 2026: −${fmt(liq.social)} € de previdência, saúde e desemprego, −${fmt(liq.imposto)} € de imposto; solteiro, classe I)` : ''}${al == null ? ' (sem aluguel para descontar)' : ` menos ${mm.oque} (~${fmt(al)} €) = sobra ${fmt(sobra)} €`}. ${fmt(z)} € = zero, ${fmt(f)} € = nota cheia. ${piso ? 'É o mínimo da lei: muitos empregos de entrada pagam um pouco mais, e a diferença entre cidades vem quase toda do aluguel.' : 'É a mediana de quem já trabalha lá: no começo costuma ser menos.'}`,
        short: liq ? `salário ${t.curto} ~${fmt(sal)} € bruto (~${fmt(liq.liquido)} € líquido)${al == null ? '' : `, sobra ~${fmt(sobra)} € após aluguel`}`
          : `salário ${t.curto} ~${fmt(sal)} € bruto${al == null ? '' : `, sobra ~${fmt(sobra)} € após aluguel`}`,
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
  transporte: {
    label: 'Transporte e serviços perto', weightKey: 'transporte',
    score: (c, p) => {
      if (c.onibus_pct == null) return null;
      const carro = p?.estilo?.transporte === 'carro';
      const trem = c.ice_min == null ? 0.5 : clamp(1 - (c.ice_min - 10) / 35); // 10 min = cheia, 45 min = zero
      const perto = ((c.mercado_pct ?? 50) + (c.medico_pct ?? 50)) / 200;
      const s = carro ? 0.3 * c.onibus_pct / 100 + 0.3 * perto + 0.4 * trem : 0.5 * c.onibus_pct / 100 + 0.25 * perto + 0.25 * trem;
      const why = `${fmt(c.onibus_pct)}% moram a até 1 km de ponto de ônibus/trem com 20+ partidas por dia; ${c.mercado_pct == null ? '?' : fmt(c.mercado_pct)}% perto de mercado e ${c.medico_pct == null ? '?' : fmt(c.medico_pct)}% perto de clínico geral; ${c.ice_min == null ? 'tempo até trem rápido sem dado' : `~${fmt(c.ice_min)} min de carro até estação IC/ICE`} (BBSR/INKAR, por município)${carro ? '. Você prefere carro: pesa mais a estação de trem e menos o ônibus' : ''}`;
      return { s, why, short: `${s >= 0.7 ? 'dá para viver sem carro' : s >= 0.45 ? 'transporte razoável' : 'depende de carro'}: ${fmt(c.onibus_pct)}% perto de ônibus/trem, ICE a ~${c.ice_min == null ? '?' : fmt(c.ice_min)} min` };
    },
  },
  internacional: {
    label: 'Ambiente internacional', weightKey: 'internacional',
    score: c => (c.estrang_pct == null ? null : { s: clamp((c.estrang_pct - 6) / 16), why: `${dec(c.estrang_pct, 1)}% da população do distrito é estrangeira (BBSR/INKAR). Mais estrangeiros costuma significar mais gente de fora, serviços em outras línguas e mais chance de achar brasileiros, mas não conta brasileiros. 6% = zero, 22% ou mais = nota cheia`, short: `${dec(c.estrang_pct, 1)}% de estrangeiros no distrito` }),
  },
  comunidade: { label: 'Comunidade brasileira', weightKey: 'comunidade', score: () => null },
  seguranca: { label: 'Segurança', weightKey: 'seguranca', score: () => null },
  cultura: { label: 'Vida cultural', weightKey: 'cultura', score: () => null },
  pet: { label: 'Bom para animais', weightKey: 'pet', score: () => null },
  moradia: { label: 'Facilidade de achar moradia', weightKey: 'moradia', score: () => null },
};

// a Camada Detalhe preenche campos planejados da base (15 no total): quarto_wg, aluguel_m2, comunidade_brasileira
export const PLANNED_FIELDS = 21;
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
      : cr.weightKey === 'emprego' && modoEntrada(profile) ? Math.max(8, +(p.emprego ?? 5)) // quem chega sem formação: achar emprego é o ponto (mínimo 8)
      : cr.weightKey === 'salario' && p.salario == null ? (modoEntrada(profile) ? Math.round(+(p.custo ?? 5) / 2) : Math.max(+(p.custo ?? 5), +(p.emprego ?? 5)))
      : cr.weightKey === 'transporte' && p.transporte == null ? (profile?.estilo?.transporte === 'carro' ? 2 : ['transporte', 'a_pe', 'bicicleta'].includes(profile?.estilo?.transporte) ? 7 : 4)
      : cr.weightKey === 'internacional' && p.internacional == null ? (profile?.estilo?.comunidade_br === true ? 6 : profile?.estilo?.comunidade_br === false ? 1 : 3)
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

export function rank(base, profile, { detail = {}, onlyReliable = true, state = '', size = '', query = '', limit = 50, wgFit = null, salScale = 1 } = {}) {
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
    if (salScale !== 1) for (const k of ['salario_med', 'salario_tec', 'salario_acad']) if (c[k] != null) c[k] = Math.round(c[k] * salScale); // teste de sensibilidade, não é dado
    c.detail = detail[c.ags] || null;
    if (wgFit && !c.detail?.wg_room?.value) c.wg_est = estimateWg(wgFit, c.aluguel_novo);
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
