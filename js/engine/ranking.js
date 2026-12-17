// Ranking de cidades explicável: cada critério dá uma nota de 0 a 1 com o motivo; o peso vem do seu perfil.
// Critério sem dado numa cidade fica de fora da conta dela e aparece como "sem dado".
// Penalidade de dado pobre: nota final = nota × (0,7 + 0,3 × completude).

const clamp = x => Math.max(0, Math.min(1, x));
const fmt = x => Math.round(x).toLocaleString('pt-BR');

// row = objeto com os campos da base (ver toCity) + detalhe opcional
export const CRITERIA = {
  custo: {
    label: 'Custo de moradia', weightKey: 'custo',
    score: c => {
      const wg = c.detail?.wg_room?.value;
      if (wg == null) return null;
      return { s: clamp((900 - wg) / 600), why: `quarto em WG ~${fmt(wg)} €/mês (fonte: ${c.detail.wg_room.source_id})`, short: `quarto em WG ~${fmt(wg)} €/mês` };
    },
  },
  emprego: {
    label: 'Acesso a mercado de trabalho (proxy)', weightKey: 'emprego',
    score: c => (c.gc_km == null ? null : { s: clamp(1 - c.gc_km / 80), why: c.gc_km === 0 ? 'é uma cidade grande (100 mil+)' : `${c.gc_km} km até ${c.gc_nome} (cidade de 100 mil+), em linha reta. Proxy: ainda sem dado de desemprego`, short: c.gc_km === 0 ? 'é cidade grande (mais vagas de emprego)' : `${c.gc_km} km de ${String(c.gc_nome).split(',')[0]}, a cidade grande mais perto` }),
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
  clima: { label: 'Clima', weightKey: 'clima', score: () => null },
  comunidade: { label: 'Comunidade brasileira', weightKey: 'comunidade', score: () => null },
  seguranca: { label: 'Segurança', weightKey: 'seguranca', score: () => null },
  cultura: { label: 'Vida cultural', weightKey: 'cultura', score: () => null },
  pet: { label: 'Bom para animais', weightKey: 'pet', score: () => null },
  moradia: { label: 'Facilidade de achar moradia', weightKey: 'moradia', score: () => null },
};

// a Camada Detalhe preenche campos planejados da base (15 no total): quarto_wg, aluguel_m2, comunidade_brasileira
export const PLANNED_FIELDS = 15;
export function detailCompleteness(c) {
  const base = c.completeness || 0;
  if (!c.detail) return base;
  const extra = ['wg_room', 'rent_m2', 'brazilian_community'].filter(k => c.detail[k]?.value != null).length;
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
    w[id] = cr.weightKey === '_tamanho' ? (profile?.estilo?.tamanho && profile.estilo.tamanho !== 'tanto_faz' ? 5 : 0) : +(p[cr.weightKey] ?? 5);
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
