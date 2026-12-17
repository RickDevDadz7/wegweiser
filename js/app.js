// Wegweiser — app (telas). by Riktarov
import { loadCore, loadBase, loadFx } from './data.js';
import { loadProfile, saveProfile, clearProfile, loadState, saveState, emptyProfile, getPath, setPath, exportProfile, importProfile } from './store.js';
import { scenarios, simulate, toDate } from './engine/savings.js';
import { buildCosts } from './engine/costs.js';
import { setJobs, areaOf, jobsFor, jobsMeta } from './engine/jobs.js';
import { fitWg, estimateWg } from './engine/wgestimate.js';
import { salarioTipo, setTaxes, semFilhos23, modoEntrada, pisoMensal } from './engine/ranking.js';
import { liquido } from './engine/netto.js';
import { rank, CRITERIA, RELIABLE_MIN, toCity, scoreCity, detailCompleteness, reasons } from './engine/ranking.js';
import { recommend, CEFR } from './engine/routes.js';
import { initTheme, setScene } from './ui/theme.js';
import { timeline } from './engine/timeline.js';
import { freshness, staleList } from './engine/freshness.js';
import { BLOCKS, KEY_FIELDS, nsLabel, NS_VALUE } from './ui/interview.js';
import { savingsChart } from './ui/chart.js';
import { NATIVE, UPD, updLabel, updNew, updAuto, updStart, updCheck, updOpen, updDismiss, updDismissed, onUpdate, registerSW } from './update.js';

const $ = s => document.querySelector(s);
const view = $('#view');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (x, d = 0) => (x == null || !Number.isFinite(+x) ? '—' : (+x).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }));
const eur = (x, d = 0) => (x == null ? '—' : `${nf(x, d)} €`);
const brl = x => (x == null ? '—' : `R$ ${nf(x)}`);
const dt = d => (d ? toDate(d).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }) : '—');
const dia = s => (s ? toDate(s).toLocaleDateString('pt-BR') : '—');
const CONF = { high: 'alta', medium: 'média', low: 'baixa' };

let D, P, S, FX, BASE = null, baseLoading = null;
const example = () => fetch('profile.example.json').then(r => r.json()).then(p => { delete p._aviso; return p; });

// ---------- pedacinhos de interface
function src(id, extra = '') {
  const s = D.sources[id];
  if (!id) return '<span class="src none">sem fonte</span>';
  if (id === 'voce') return '<span class="src you">valor seu</span>';
  return s?.url ? `<a class="src" href="${esc(s.url.startsWith('http') ? s.url : s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>${extra}` : `<span class="src">${esc(s?.name || id)}</span>`;
}
function stamp(v) {
  if (!v) return '';
  if (v.value === null || v.value === undefined) return `<span class="badge warn">dado incompleto</span>`;
  const f = freshness(v);
  return `<span class="stamp">coletado em ${dia(v.retrieved_at)} · confiança ${CONF[v.confidence] || '?'}${v.verify_before_use ? ' · <b>conferir antes de usar</b>' : ''}${f.stale ? ' · <span class="badge warn">vencido</span>' : ''}</span>`;
}
const val = (v, fmt = x => x) => (v?.value == null ? '<span class="badge warn">dado incompleto</span>' : esc(fmt(v.value)));
const ST = { atende: ['ok', '✓ atende'], falta: ['no', '✕ falta'], incerto: ['maybe', '? incerto'] };
const pill = s => `<span class="pill ${ST[s][0]}">${ST[s][1]}</span>`;
const card = (inner, cls = '') => `<section class="card ${cls}">${inner}</section>`;
const sign = (t, sub = '') => `<header class="sign"><h1>${t}</h1>${sub ? `<p>${sub}</p>` : ''}</header>`;
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2600); }

// ---------- cálculo do plano (usado no painel, simulador, rotas e impressão)
const OUTRA = { ags: 'outra', name: 'Outra cidade', wg_room: null, rent_m2: null };
const cityLabel = p => p.city.ags === 'outra' ? 'outra cidade (você digita o aluguel)' : p.cityDefault ? `${p.city.name} (padrão, troque no Plano)` : p.city.name;
// rota do plano: a que você escolheu > a que marcou na entrevista > a que mais combina com o perfil
const ROTA_PERFIL = () => { const r = P?.objetivo?.rota; return r && !['decidindo', 'nao_sei'].includes(r) && D.routes.some(x => x.id === r) ? r : null; };
function currentRoute() {
  let id = S.route || ROTA_PERFIL();
  if (!id) { const ev = recommend(D.routes, P || emptyProfile(), D.official, {}); id = (ev.find(x => x.overall !== 'falta') || ev[0]).id; }
  return D.routes.find(r => r.id === id) || D.routes[0];
}
const routeWhy = () => (S.route ? 'escolha sua' : ROTA_PERFIL() ? 'a que você marcou na entrevista' : 'a que mais combina com o seu perfil');
// reta "aluguel oficial → quarto em WG" (calculada uma vez, com as cidades pesquisadas)
let WGFIT;
function wgFit() {
  if (WGFIT !== undefined || !BASE) return WGFIT || null;
  const i = BASE.fields.indexOf('aluguel_novo');
  WGFIT = fitWg(D.detail.map(c => ({ m2: BASE.rows.find(r => r[0] === c.ags)?.[i], wg: c.wg_room?.value })));
  return WGFIT;
}
// cidade para o cálculo: as pesquisadas (detail.json) ou qualquer município da base, com o quarto em WG estimado
function cityFor(ags) {
  if (!ags) return null;
  if (ags === 'outra') return OUTRA;
  if (D.detailByAgs[ags]) return D.detailByAgs[ags];
  const row = BASE?.rows.find(r => r[0] === ags);
  if (!row) return null;
  const c = toCity(BASE.fields, row), f = wgFit(), v = estimateWg(f, c.aluguel_novo);
  return { ags, name: c.nome.split(',')[0], rent_m2: null, wg_room: v == null ? null : { value: v, source_id: 'inkar-bbsr', estimated: true,
    notes: `Estimativa: o aluguel de contrato novo desta cidade (~${nf(c.aluguel_novo, 1)} €/m², anúncios, BBSR/INKAR) comparado com as ${f.n} cidades que têm preço de WG pesquisado. Nessas cidades a estimativa errou até ${eur(Math.round(f.erroMax / 10) * 10)}: confira em anúncios (WG-Gesucht) e digite o valor real.` } };
}
function plan() {
  const route = currentRoute();
  const city = (S.cityChosen || S.city === 'outra' ? cityFor(S.city) : cityFor(S.cityAuto) || cityFor(S.city)) || D.detail[0];
  const cityDefault = !S.cityChosen && S.city !== 'outra';
  const costs = buildCosts({ items: D.items, official: D.official, route, city, user: S.costs, profile: P });
  const f = P?.financeiro || {};
  const fx = +S.fxManual || FX.value;
  const inp = {
    goalEUR: costs.totais.meta, fx, reserveBRL: +f.reserva_brl || 0, monthlyBRL: +f.aporte_brl || 0,
    growthPct: +f.crescimento_pct || 0, inflationPct: +f.inflacao_pct || 0, bufferPct: +f.buffer_pct || 0,
    targetDate: P?.objetivo?.chegada || null,
  };
  const sc = scenarios(inp);
  // quanto você terá na data-alvo (cenário realista), descontando os outros custos: vai para a regra "fundos"
  let fundosEUR = null;
  if (inp.targetDate && (inp.reserveBRL || inp.monthlyBRL)) {
    const meses = Math.max(0, (toDate(inp.targetDate).getFullYear() - new Date().getFullYear()) * 12 + toDate(inp.targetDate).getMonth() - new Date().getMonth());
    const r = simulate({ ...inp, goalEUR: 1e12, maxMonths: meses });
    const comp = costs.linhas.find(l => l.id === 'comprovacao')?.eur || 0;
    fundosEUR = r.series.at(-1).saved / fx - (costs.totais.meta - comp);
  }
  const rotas = recommend(D.routes, P || emptyProfile(), D.official, { fundosEUR });
  return { route, city, cityDefault, costs, inp, sc, fx, rotas, fundosEUR };
}
const naoSei = (prof, path) => getPath(prof, path) === NS_VALUE || (prof?.naosei || []).includes(path);
// lacuna = nem respondeu nem marcou "Não sei"
function gaps() { return P ? KEY_FIELDS.filter(k => { const v = getPath(P, k); return !naoSei(P, k) && (v === null || v === undefined || v === ''); }) : KEY_FIELDS; }
const qLabel = path => BLOCKS.flatMap(b => b.qs.map(q => ({ ...q, b: b.id }))).find(q => q.p === path);

// ---------- telas
const views = {};

views.painel = () => {
  if (!P) return sign('Wegweiser', 'Seu guia do sonho alemão: do perfil ao plano, com números que têm fonte.') +
    card(`<h2>Comece pela entrevista</h2><p>São 10 blocos curtos (A a J). Suas respostas ficam <b>só neste aparelho</b>. No fim você vê quanto juntar, em quanto tempo, qual visto combina e quais cidades olhar primeiro.</p>
    <div class="row"><a class="btn primary" href="#entrevista">Começar entrevista</a><button class="btn" data-act="exemplo">Ver com perfil de exemplo</button></div>
    <label class="btn ghost file">Carregar meu profile.json<input type="file" accept="application/json" data-act="import" hidden></label>`) + legal();
  const p = plan(), r = p.sc.realista, g = gaps(), velhos = staleList(D.official).filter(x => x.id !== 'cambio_eur_brl_reserva');
  const prox = timeline(P.objetivo.chegada || new Date(Date.now() + 3e10), p.route.id, S.timeline).find(m => !S.done['tl:' + m.id]);
  const melhor = p.rotas[0];
  return sign(`Olá! Rumo à Alemanha ${P.objetivo.chegada ? 'em ' + dt(P.objetivo.chegada) : ''}`, `Rota: <b>${esc(p.route.name)}</b> · Custos calculados com: <b>${esc(cityLabel(p))}</b>`) +
    updBanner() +
    `<div class="kpis">
      <div class="kpi"><small>Meta total</small><b>${eur(p.costs.totais.meta)}</b><span>${brl(p.costs.totais.meta * p.fx * (1 + (+P.financeiro.buffer_pct || 0) / 100))} com folga de ${nf(P.financeiro.buffer_pct)}%</span></div>
      <div class="kpi"><small>Prazo (realista)</small><b>${r.months == null ? 'não fecha' : r.months + ' meses'}</b><span>${r.date ? 'por volta de ' + dt(r.date) : 'aumente o aporte'}</span></div>
      <div class="kpi"><small>Guardar por mês p/ a data</small><b>${r.needMonthly == null ? '—' : brl(r.needMonthly)}</b><span>${P.objetivo.chegada ? 'para ' + dt(P.objetivo.chegada) : 'defina a data no bloco D'}</span></div>
    </div>` +
    pendencias(p, g, velhos) +
    card(`<h2>Próximo passo</h2>${prox ? `<p class="big">${esc(prox.label)}</p><p class="muted">até ${dia(prox.date.toISOString().slice(0, 10))} ${prox.late ? '<span class="badge warn">atrasado</span>' : ''}${prox.assumption ? ' · prazo sugerido (suposição, ajuste na linha do tempo)' : ''}</p>` : '<p>Tudo marcado. 🎉</p>'}<a href="#linha">Linha do tempo →</a>`) +
    card(`<h2>Vistos que mais combinam</h2><ul class="rlist">${p.rotas.slice(0, 3).map(x => `<li><a href="#rotas" data-act="abrirRota" data-id="${x.id}">${esc(x.name)}</a>${pill(x.overall)}</li>`).join('')}</ul><p class="small"><a href="#rotas">Ver as ${D.routes.length} rotas →</a></p>`) +
    card(`<h2>Cidades que mais combinam com você</h2><div id="topcities"><p class="muted">Calculando…</p></div><p class="small muted">${COMO_CURTO} <a href="#cidades">Ver o ranking e como a nota é feita →</a></p>`) +
    `<p class="row center"><a class="btn" href="#imprimir">🖨 Imprimir / PDF do plano</a></p>` + legal();
};
views.painel.after = async () => {
  if (!P) return;
  const b = await getBase();
  const r = rank(b, P, { detail: D.detailByAgs, limit: 3, wgFit: wgFit() });
  const el = $('#topcities');
  if (el) el.innerHTML = `<ol class="clist">${r.items.map(it => cityRow(it)).join('')}</ol>${r.items.length > 1 && r.items[0].final - r.items[r.items.length - 1].final <= 0.03 ? '<p class="small muted">As notas estão muito próximas: não é uma vencedora clara. Veja os detalhes de cada uma e compare vagas e quartos reais.</p>' : ''}`;
};

const COMO_CURTO = 'A nota junta 9 coisas com dado oficial: aluguel de contrato novo (BBSR 2024), salário menos aluguel (BBSR/BA 2023), transporte e serviços perto, ambiente internacional, trabalho na sua área (TI pelo BBSR; ou desemprego, BA), clima (média 1991–2020), tamanho, aeroporto e faculdades. Segurança e comunidade brasileira ainda não entram.';
function pendencias(p, g, velhos) {
  const itens = [];
  if (!p.costs.completo) itens.push(`${p.costs.faltando.length} custo(s) sem valor — a meta está abaixo do real. <a href="#plano">Completar</a>`);
  if (g.length) itens.push(`Perfil incompleto: ${g.map(k => esc(qLabel(k)?.l || k)).join(' · ')}. <a href="#perfil">Ver</a>`);
  if (velhos.length) itens.push(`Reconferir: ${velhos.map(v => esc(v.label)).join(', ')}`);
  return itens.length ? card(`<details class="pend"><summary>⚠ ${itens.length} pendência(s)</summary><ul>${itens.map(i => `<li>${i}</li>`).join('')}</ul></details>`, 'slim') : '';
}
function legal() {
  return `<footer class="legal"><p><b>Aviso:</b> o Wegweiser não é aconselhamento jurídico, financeiro ou migratório. Confirme tudo com o consulado, a Ausländerbehörde (autoridade de estrangeiros) ou um profissional. Nenhum resultado aqui significa "você será aprovado".</p><p class="by">by Riktarov</p></footer>`;
}

// ----- entrevista
views.entrevista = (arg) => {
  const i = Math.max(0, BLOCKS.findIndex(b => b.id === arg));
  const b = BLOCKS[i], prof = P || emptyProfile();
  const campo = q => {
    if (q.if && !q.if(prof)) return '';
    const v = getPath(prof, q.p), id = 'q-' + q.p.replace(/\./g, '-');
    let input;
    const ns = nsLabel(q), nsOn = naoSei(prof, q.p);
    const chip = (ov, ol, extra = '') => `<button type="button" role="radio" aria-checked="${v === ov}" class="chip ${v === ov ? 'on' : ''} ${extra}" data-set="${q.p}" data-v='${JSON.stringify(ov)}'>${esc(ol)}</button>`;
    if (q.t === 'choice') input = `<div class="chips" role="radiogroup" aria-labelledby="${id}">${q.o.map(([ov, ol]) => chip(ov, ol)).join('')}${ns ? chip(NS_VALUE, ns, 'ns') : ''}</div>`;
    else if (q.t === 'range') input = `<div class="range"><input id="${id}i" type="range" min="0" max="10" value="${v ?? 5}" data-path="${q.p}" data-num aria-labelledby="${id}"><output>${v ?? 5}</output></div>`;
    else input = `<input id="${id}i" type="${q.t === 'month' ? 'month' : q.t === 'number' ? 'number' : 'text'}" inputmode="${q.t === 'number' ? 'decimal' : 'text'}" ${q.min != null ? `min="${q.min}"` : ''} ${q.max != null ? `max="${q.max}"` : ''} value="${esc(q.t === 'month' && v ? String(v).slice(0, 7) : v ?? '')}" data-path="${q.p}" ${q.t === 'number' ? 'data-num' : ''} ${q.t === 'month' ? 'data-month' : ''} aria-labelledby="${id}">`;
    if ((q.t === 'number' || q.t === 'month') && ns) input = `<div class="row nsrow">${nsOn ? input.replace('value="', 'disabled value="') : input}<button type="button" class="chip ns ${nsOn ? 'on' : ''}" aria-pressed="${nsOn}" data-act="naosei" data-p="${q.p}">${esc(ns)}</button></div>`;
    return `<div class="q"><label id="${id}" for="${id}i">${esc(q.l)}</label>${q.help ? `<small class="muted">${esc(q.help)}</small>` : ''}${input}</div>`;
  };
  return `<div class="steps" aria-label="Blocos da entrevista">${BLOCKS.map((x, j) => `<a href="#entrevista/${x.id}" class="${j === i ? 'on' : j < i ? 'done' : ''}" aria-current="${j === i ? 'step' : 'false'}">${x.id}</a>`).join('')}</div>` +
    sign(`${b.icon} Bloco ${b.id}: ${b.title}`, b.help || `Bloco ${i + 1} de ${BLOCKS.length} · salva sozinho`) +
    card(b.qs.map(campo).join('')) +
    `<div class="row between">${i ? `<a class="btn" href="#entrevista/${BLOCKS[i - 1].id}">← Voltar</a>` : '<span></span>'}${i < BLOCKS.length - 1 ? `<a class="btn primary" href="#entrevista/${BLOCKS[i + 1].id}">Próximo →</a>` : '<a class="btn primary" href="#perfil">Ver resumo do perfil ✓</a>'}</div>`;
};

// ----- perfil (Checkpoint 0: resumo em uma tela + lacunas)
views.perfil = () => {
  if (!P) return sign('Perfil') + card('<p>Você ainda não tem perfil.</p><a class="btn primary" href="#entrevista">Começar entrevista</a>');
  const g = gaps();
  const linha = q => {
    const v = getPath(P, q.p), ns = naoSei(P, q.p);
    const vazio = !ns && (v === null || v === undefined || v === '');
    const txt = ns ? nsLabel(q) || 'Não sei' : q.t === 'choice' ? (q.o.find(o => o[0] === v)?.[1] ?? '') : q.t === 'month' && v ? dt(v) : v;
    return `<li class="${vazio ? 'gap' : ''}"><span>${esc(q.l)}</span><b>${vazio ? '—' : esc(txt)}</b></li>`;
  };
  return sign('Seu perfil', 'Fica só neste aparelho. Exporte para guardar uma cópia.') +
    (g.length ? card(`<p class="warnline">Lacunas importantes: ${g.map(k => `<a href="#entrevista/${qLabel(k)?.b}">${esc(qLabel(k)?.l)}</a>`).join(' · ')}</p>`, 'slim') : card('<p>✓ Perfil sem lacunas importantes.</p>', 'slim')) +
    BLOCKS.map(b => card(`<div class="row between"><h2>${b.icon} ${b.id} · ${b.title}</h2><a href="#entrevista/${b.id}">editar</a></div><ul class="kv">${b.qs.filter(q => !q.if || q.if(P)).map(linha).join('')}</ul>`)).join('') +
    card(`<h2>Guardar e levar</h2><div class="row"><button class="btn" data-act="export">Exportar profile.json</button><label class="btn file">Importar<input type="file" accept="application/json" data-act="import" hidden></label><button class="btn danger" data-act="apagar">Apagar meus dados</button></div>`);
};

// ----- simulador + montador de custos
views.plano = () => {
  const p = plan(), f = P?.financeiro || emptyProfile().financeiro;
  const linhas = ph => p.costs.linhas.filter(l => l.phase === ph).map(l => `<tr class="${l.kind}">
      <td>${esc(l.label)}${l.notes ? `<small class="muted">${esc(l.notes)}</small>` : ''}</td>
      <td class="num">${l.kind === 'faltando' || l.kind === 'seu' ? `<input type="number" inputmode="decimal" min="0" aria-label="${esc(l.label)} em euros" placeholder="€" value="${S.costs[l.id] ?? ''}" data-cost="${l.id}">` : eur(l.eur)}</td>
      <td><span class="tag ${l.kind}">${{ oficial: 'oficial', calculado: l.estimated ? 'estimado' : 'calculado', seu: 'seu', faltando: 'faltando' }[l.kind]}</span>${l.verify ? '<span class="tag verify" title="conferir antes de usar">conferir</span>' : ''}<br>${l.source_id && l.source_id !== 'voce' ? src(l.source_id) : ''}</td></tr>`).join('');
  const sc = p.sc;
  const cardSc = id => { const s = sc[id]; return `<div class="sc ${id}"><small>${s.label}</small><b>${s.months == null ? 'não fecha' : s.months + ' meses'}</b><span>${s.date ? dt(s.date) : '—'}</span><span class="muted small">câmbio ${nf(s.fxUsed, 2)} · meta ${eur(s.goalEURUsed)}${s.delay ? ` · +${s.delay} meses de visto` : ''}</span>${s.needMonthly != null ? `<span class="small">p/ a data: ${brl(s.needMonthly)}/mês</span>` : ''}</div>`; };
  const fxv = FX;
  const inp = (path, label, extra = '') => `<label class="f"><span>${label}</span><input type="number" inputmode="decimal" value="${esc(getPath(P || emptyProfile(), path) ?? '')}" data-path="${path}" data-num ${extra}></label>`;
  return sign('Plano: quanto e quando', 'Simulador de poupança + montador de custos') +
    respostaDireta(p, f) +
    card(`<h2>Escolhas</h2><div class="grid2">
      <label class="f"><span>Rota de visto</span><select data-st="route">${D.routes.map(r => `<option value="${r.id}" ${r.id === p.route.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label>
      <label class="f"><span>Cidade para calcular os custos</span><select data-st="city">${(D.detailByAgs[p.city.ags] || p.city.ags === 'outra' ? [] : [p.city]).concat(D.detail).map(c => `<option value="${c.ags}" ${c.ags === p.city.ags ? 'selected' : ''}>${esc(c.name)}${p.cityDefault && c.ags === p.city.ags ? ' (a melhor para você)' : ''}${c.wg_room?.estimated ? ' · WG estimado' : ''}</option>`).join('')}<option value="outra" ${p.city.ags === 'outra' ? 'selected' : ''}>Outra cidade (eu digito o aluguel)</option></select></label></div>
      <p class="small muted">Sem escolha sua, o cálculo usa <b>a cidade que mais combina com você</b> no ranking. A lista também traz as 10 cidades com preço de quarto em WG pesquisado (inverno 2026/27). Nas outras o preço do quarto é <b>estimado</b> pelo aluguel oficial. Para trocar de cidade: aqui, ou no botão "Calcular meu plano com esta cidade" na página de qualquer cidade.</p>`) +
    card(`<h2>Simulador</h2><div class="grid3">
      ${inp('financeiro.reserva_brl', 'Já guardado (R$)', 'min="0"')}
      ${inp('financeiro.aporte_brl', 'Guardo por mês (R$)', 'min="0"')}
      ${inp('financeiro.crescimento_pct', 'Aporte cresce por ano (%)', 'min="0"')}
      ${inp('financeiro.inflacao_pct', 'Inflação no Brasil (% ao ano)', 'min="0"')}
      ${inp('financeiro.buffer_pct', 'Folga de segurança (%)', 'min="0"')}
      <label class="f"><span>Chegada desejada</span><input type="month" value="${esc((P?.objetivo?.chegada || '').slice(0, 7))}" data-path="objetivo.chegada" data-month></label>
      <label class="f"><span>Câmbio (R$ por 1 €)</span><input type="number" step="0.01" inputmode="decimal" placeholder="${nf(fxv.value, 4)}" value="${S.fxManual || ''}" data-st="fxManual"></label>
    </div>
    <p class="stamp">Câmbio ${fxv.offline ? 'de reserva (sem internet)' : 'do BCE'}: ${nf(fxv.value, 4)} em ${dia(fxv.retrieved_at)} · ${src('ecb-frankfurter')}. O banco cobra spread e IOF por cima. Folga, inflação e cenários são <b>suposições suas</b>.</p>
    <div class="scs">${cardSc('otimista')}${cardSc('realista')}${cardSc('pessimista')}</div>
    ${savingsChart(sc, { w: Math.min(640, Math.max(320, innerWidth - 56)), h: innerWidth < 500 ? 220 : 240 })}
    <h3>O que mais pesa na meta</h3><ol>${p.costs.maiores.map(l => `<li>${esc(l.label)}: <b>${eur(l.eur)}</b>${l.kept ? ' (fica com você)' : ''}</li>`).join('')}</ol>
    <p class="muted small">Cenários: otimista = câmbio 5% melhor; pessimista = câmbio 10% pior, custos 15% acima e visto 2 meses atrasado.</p>`) +
    card(`<h2>Montador de custos · ${esc(p.route.name)} em ${esc(p.city.name)}</h2>
    ${p.costs.completo ? '' : `<p class="warnline">${p.costs.faltando.length} item(ns) faltando: preencha com o que você pesquisar (em €). Até lá a meta fica abaixo do real.</p>`}
    ${['antes', 'chegada', 'mensal'].map(ph => `<h3>${esc(D.phases[ph])}</h3><div class="tw"><table class="costs"><thead><tr><th>Item</th><th class="num">€</th><th>Origem</th></tr></thead><tbody>${linhas(ph)}</tbody>
      <tfoot><tr><td>Total</td><td class="num"><b>${eur(p.costs.totais[ph])}</b></td><td></td></tr></tfoot></table></div>`).join('')}
    <p><b>Meta (antes + chegada): ${eur(p.costs.totais.meta)}</b> ≈ ${brl(p.costs.totais.meta * p.fx)} sem folga.</p>
    ${p.costs.cobertura ? `<p class="${p.costs.cobertura.sobra < 0 ? 'warnline' : ''}">A comprovação libera ~${eur(p.costs.cobertura.fundosMes)}/mês; seus custos mensais preenchidos somam ${eur(p.costs.cobertura.mensal)} → ${p.costs.cobertura.sobra >= 0 ? 'sobra' : 'falta'} ${eur(Math.abs(p.costs.cobertura.sobra))}.</p>` : ''}`);
};

// salário que a pessoa quer x mediana do distrito (só comparação; não mexe na nota)
function desejoTxt(prof, sal) {
  const q = +prof?.objetivo?.salario_desejado;
  if (!(q > 0) || !(sal > 0)) return '';
  const d = Math.round((q / sal - 1) * 100);
  const juizo = d >= 10 ? 'acima da mediana daqui: possível, mas é pedir mais do que a metade das pessoas com a sua formação ganha' : d <= -10 ? 'abaixo da mediana daqui: dá para pedir mais' : 'perto da mediana daqui';
  return `<br><b>Você quer ~${eur(q)}</b>: ${Math.abs(d)}% ${d >= 0 ? 'acima' : 'abaixo'}, ${juizo}.`;
}

// quanto a área paga perto da média do país (setor parecido, Destatis): contexto, não salário da cidade
function setorTxt(prof) {
  const ar = areaOf(prof), st = ar && D.setores?.setores?.[ar.id];
  if (!st) return '';
  const d = Math.round((st.valor / D.setores.geral - 1) * 100);
  return `${esc(ar.l)}${ar.palpite ? ' (palpite)' : ''}: no país, o setor "${esc(st.setor)}" paga em média ${eur(st.valor)}/mês, ${d === 0 ? 'igual à' : `${Math.abs(d)}% ${d > 0 ? 'acima da' : 'abaixo da'}`} média de todos os setores (${eur(D.setores.geral)}). Parte da diferença vem de quanta gente com diploma o setor tem. ${src(D.setores.source_id)}`;
}

// "quanto guardar e onde morar" em poucas linhas (realista, com a folga que você marcou)
function respostaDireta(p, f) {
  const r = p.sc.realista, hoje = r.series[0].goal, tem = +f.reserva_brl || 0, falta = Math.max(0, hoje - tem);
  const rt = D.routes.find(x => x.id === p.route.id), ev = p.rotas.find(x => x.id === p.route.id);
  const prova = rt?.funds_proof?.forms?.some(x => /extrato/i.test(x)) ? 'Pode provar o dinheiro com extrato da sua conta: não precisa pôr tudo na conta bloqueada.' : rt?.funds_proof ? 'Provas aceitas: ' + rt.funds_proof.forms.slice(0, 3).map(x => x.split(' (')[0].split(' —')[0]).join(', ') + '.' : '';
  const ritmo = r.months == null ? `No ritmo de hoje (${brl(+f.aporte_brl || 0)}/mês) a conta <b>não fecha</b>: aumente o quanto guarda.` : r.months === 0 ? 'Você <b>já tem</b> o valor.' : `No ritmo de hoje (${brl(+f.aporte_brl || 0)}/mês) você chega lá em <b>${r.months} meses</b> (${dt(r.date)}).`;
  return card(`<h2>Resposta direta</h2><ul class="direct">
    <li><span>Onde morar</span><b id="bestcity">${p.cityDefault ? 'calculando…' : esc(p.city.name) + ' (escolha sua)'}</b><small id="bestwhy">${p.cityDefault ? '' : '<button class="linklike" data-act="cidadeAuto">voltar para a cidade que o app sugere</button>'}</small></li>
    <li id="salrow" hidden><span>Salário lá</span><b id="salval"></b><small id="salwhy"></small></li>
    <li><span>Visto</span><b>${esc(p.route.name)}</b> ${ev ? pill(ev.overall) : ''}<small>${routeWhy()} · <a href="#rotas" data-act="abrirRota" data-id="${p.route.id}">ver o que falta</a></small></li>
    <li><span>Guardar no total</span><b>${brl(hoje)}</b><small>${eur(r.goalEURUsed)} de custos${+f.buffer_pct ? ` + ${nf(+f.buffer_pct)}% de folga` : ''}, câmbio ${nf(r.fxUsed, 2)}${p.costs.completo ? '' : ` · <b>${p.costs.faltando.length} custo(s) sem valor</b>: o total real é maior`}<br>Se o euro ${[[1.1, 'subir 10%'], [1.2, 'subir 20%'], [0.9, 'cair 10%']].map(([k, t]) => `${t} (${nf(r.fxUsed * k, 2)}): ${brl(hoje * k)}`).join(' · ')}. Guardar parte em euro (conta em euro ou a Sperrkonto) protege desse risco.</small></li>
    <li><span>Falta juntar</span><b>${brl(falta)}</b><small>você já tem ${brl(tem)}</small></li>
    <li><span>Por mês</span><b>${r.needMonthly != null ? brl(r.needMonthly) : '—'}</b><small>${P?.objetivo?.chegada ? `para chegar em ${dt(P.objetivo.chegada)}` : 'defina a data de chegada para saber'}. ${ritmo}</small></li></ul>
    ${prova ? `<p class="small">💡 ${esc(prova).replace('não precisa', '<b>não precisa</b>')} ${rt?.funds_proof ? src(rt.funds_proof.source_id) : ''}</p>` : ''}
    <p class="small muted">Realista = câmbio de hoje e custos da tabela abaixo. Os cenários otimista e pessimista estão no simulador.</p>`);
}

views.plano.after = async () => {
  const b = await getBase();
  const prof = P || await example();
  const top = rank(b, prof, { detail: D.detailByAgs, limit: 10, wgFit: wgFit() }).items, best = top[0];
  if (!best) return;
  if (!S.cityChosen && S.city !== 'outra' && S.cityAuto !== best.city.ags) { S.cityAuto = best.city.ags; WGFIT = undefined; persist(); render(true); return; }
  const el = $('#bestcity'), w = $('#bestwhy');
  if (el && !S.cityChosen) el.innerHTML = `<a href="#cidade/${best.city.ags}">${esc(best.city.nome.split(',')[0])}</a> · nota ${Math.round(best.final * 100)}`;
  const ags = S.cityChosen ? S.city : best.city.ags, row = b.rows.find(r => r[0] === ags);
  if (row) {
    const c = toCity(b.fields, row), entrada = modoEntrada(prof) ? pisoMensal(prof) : null;
    const t = entrada ? { quem: 'de um emprego de entrada' } : salarioTipo(prof), sal = entrada ? entrada.bruto : c[t.campo], li = $('#salrow');
    const quarto = plan().costs.linhas.find(l => l.id === 'aluguel')?.eur;
    if (li && sal != null) {
      li.hidden = false;
      $('#salrow span').textContent = entrada ? 'Salário no começo' : 'Salário lá';
      const lq = liquido(sal, D.impostos?.values, { semFilhos23: semFilhos23(prof) });
            $('#salval').textContent = lq ? `~${eur(lq.liquido)} líquido/mês` : `~${eur(sal)} bruto/mês`;
      $('#salwhy').innerHTML = `${eur(sal)} bruto: ${entrada ? `salário mínimo da lei de ${entrada.ano} (${eur(entrada.hora, 2)}/h, ${entrada.sem} h por semana). Muitos empregos de entrada pagam um pouco mais. ${src('breg-mindestlohn')}` : `mediana ${esc(t.quem)} no distrito (BBSR/INKAR, dez/2023)`}${lq ? `. Líquido estimado: −${eur(lq.social)} de previdência, saúde e desemprego, −${eur(lq.imposto)} de imposto (2026, solteiro, classe I, sem igreja; ${src('estg-32a')})` : ''}${quarto ? ` · menos o quarto (~${eur(quarto)}) sobram ~${eur((lq ? lq.liquido : sal) - quarto)}${lq ? '' : ' antes dos impostos'}` : ''}. ${entrada ? '' : 'Quem está chegando costuma ganhar menos que a mediana.'}${desejoTxt(prof, sal)}${setorTxt(prof) ? `<br>${entrada ? '<b>Mais para a frente, quando você tiver a formação:</b> ' : ''}${setorTxt(prof)}` : ''}`;
    }
  }
  if (w && !S.cityChosen) {
    const m = reasons(best), perto = top.filter(x => best.final - x.final <= 0.03);
    // teste: quem continua no topo se o salário de quem chega for 20% menor que a mediana (não é dado, é um "e se")
    const entrada = modoEntrada(prof); // no modo "qualquer emprego" o salário é o mínimo da lei: não há o que reduzir
    const duro = new Set(entrada ? [] : rank(b, prof, { detail: D.detailByAgs, limit: 10, wgFit: wgFit(), salScale: 0.8 }).items.map(x => x.city.ags));
    const firmes = perto.filter(x => duro.has(x.city.ags)).map(x => x.city.nome.split(',')[0]);
    w.innerHTML = `a que mais combina com você entre as 10.943 cidades: ${m.pros.map(esc).join(', ')}${m.cons.length ? ` · contra: ${m.cons.map(esc).join(', ')}` : ''}.`
      + (perto.length > 1 ? `<br><b>Não é uma vencedora clara:</b> ${perto.length} cidades ficam a até 3 pontos da primeira (${perto.slice(0, 4).map(x => esc(x.city.nome.split(',')[0])).join(', ')}${perto.length > 4 ? ` e mais ${perto.length - 4}` : ''}). Use como lista curta e compare as vagas e os quartos que você achar de verdade. ${entrada ? 'Aqui a diferença vem do emprego de entrada, do aluguel e do transporte.' : firmes.length === perto.length ? 'Mesmo se o salário de quem chega for 20% menor que a mediana, todas continuam no topo.' : firmes.length ? `Se o salário de quem chega for 20% menor que a mediana, continuam no topo: ${firmes.slice(0, 4).map(esc).join(', ')}${firmes.length > 4 ? ` e mais ${firmes.length - 4}` : ''}.` : 'Se o salário de quem chega for 20% menor que a mediana, o topo muda.'} <a href="#cidades">Ver a lista</a>` : '');
  }
};

// ----- cidades (ranking de todos os municípios)
function cityRow(it, extra = '') {
  const c = it.city, m = reasons(it);
  return `<li class="city"><div class="row between"><a href="#cidade/${c.ags}"><b>${esc(c.nome.split(',')[0])}</b></a><b class="score" title="nota de 0 a 100">${Math.round(it.final * 100)}</b></div>
    <div class="meta">${esc(D_estado(c.uf))} · ${nf(c.pop)} hab.${c.detail?.wg_room?.value ? ' · <span class="tag det">quarto em WG</span>' : ''}</div>
    <p class="why-line">${m.pros.length ? m.pros.map(x => `<span class="pro">✓ ${esc(x)}</span>`).join('') : ''}${m.cons.map(x => `<span class="con">✗ ${esc(x)}</span>`).join('')}</p>${extra}</li>`;
}
let D_estado = uf => uf;
views.cidades = () => sign('Cidades', 'As 10.943 cidades da Alemanha, da que mais combina com você para a que menos') +
  card(`<details class="como"><summary>Como a nota é feita (toque para ver)</summary><ul>
    <li><b>Nota de 0 a 100</b> = o quanto a cidade combina com o que <b>você</b> marcou como importante na entrevista (bloco I).</li>
    <li><b>Custo de moradia</b>: aluguel de <b>contrato novo</b> por m² (anúncios do distrito, BBSR/INKAR 2024, ajustado pelo município com o Zensus 2022). Se você marcou o tipo de moradia e o orçamento (bloco G), a nota cai quando o quarto ou o apê passa do orçamento.</li>
    <li><b>Emprego de entrada</b> (Working Holiday e Au-pair, ou se você marcou "qualquer emprego" no bloco D): conta quantos estrangeiros em idade de trabalhar têm emprego com carteira no distrito, a parte das vagas que não pede formação e o desemprego. O salário vira o <b>mínimo da lei</b> (13,90 €/h em 2026; 14,60 € em 2027) menos o aluguel. Não mede o alemão que o emprego pede.</li>
    <li><b>Mercado de trabalho</b> (para quem quer trabalhar na área): se você marcou a <b>área de trabalho</b> (bloco B), conta quantas pessoas foram contratadas nessa área no distrito e na região em 12 meses (Agência Federal de Emprego, BA). Sem área, ou sem esse dado no distrito: desemprego do distrito (nov/2026) e distância até uma cidade de 100 mil+.</li>
    <li><b>Salário menos aluguel</b>: salário mediano bruto do distrito para a sua formação (técnico/Ausbildung, diploma ou todos), menos o aluguel que você vai pagar (quarto em WG ou apê de 40 m², pelo bloco G). Cidade barata com salário baixo não ganha só por ser barata. Fonte: BBSR/INKAR com dados da BA (dez/2023).</li>
    <li><b>TI</b>: se a sua área é TI, conta a parte dos empregos do distrito em TI e serviços científicos (BBSR/INKAR, 2023), em todos os 400 distritos.</li>
    <li><b>Clima</b>: médias de 1991–2020 do serviço de meteorologia (DWD), da estação mais perto. Conta o que você marcou na entrevista (inverno menos frio, sol ou neve).</li>
    <li><b>Transporte e serviços</b>: quantos moradores têm ônibus/trem frequente, mercado e clínico geral a até 1 km, e minutos até a estação de trem rápido (BBSR/INKAR, por município).</li>
    <li><b>Ambiente internacional</b>: % de estrangeiros no distrito (BBSR/INKAR). Não conta brasileiros, é só um sinal.</li>
    <li><b>Também entram</b>: tamanho da cidade, aeroporto grande perto e faculdades perto.</li>
    <li><b>Ainda não entram</b> (sem dado aberto confiável): segurança, vida cultural, comunidade brasileira e facilidade de achar moradia.</li>
    <li><span class="tag det">quarto em WG</span> = cidade com preço de quarto em república pesquisado (10 cidades, inverno 2026/27). Não é recomendação: são as que têm esse estudo publicado.</li>
    <li>Abaixo de cada cidade: <span class="pro">✓</span> o que puxou a nota para cima e <span class="con">✗</span> o que puxou para baixo.</li></ul></details>`, 'slim') +
  card(`<div class="filters">
    <label class="f wide"><span>Buscar</span><input type="search" value="${esc(S.q || '')}" data-st="q" placeholder="nome da cidade"></label>
    <label class="f"><span>Estado</span><select data-st="uf"><option value="">Todos</option>${BASE ? Object.entries(BASE.estados).sort((x, y) => x[1].localeCompare(y[1], 'de')).map(([k, v]) => `<option value="${k}" ${S.uf === k ? 'selected' : ''}>${esc(v)}</option>`).join('') : ''}</select></label>
    <label class="f"><span>Tamanho</span><select data-st="size">${[['', 'Todos'], ['grande', '100 mil+'], ['media', '20–100 mil'], ['pequena', 'até 20 mil']].map(([k, v]) => `<option value="${k}" ${(S.size || '') === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
    <label class="check"><input type="checkbox" data-st="allData" ${S.allData ? '' : 'checked'}> Mostrar só cidades com dados confiáveis (≥ ${RELIABLE_MIN}% completos)</label>
    ${(S.compare || []).length ? `<p><a class="btn" href="#comparar">Comparar ${S.compare.length} cidade(s) →</a></p>` : ''}`) +
  `<div id="rank">${BASE ? '' : '<p class="muted pad">Carregando os municípios…</p>'}</div>`;
views.cidades.after = async () => {
  const b = await getBase();
  if (!$('#rank')) return;
  if (!$('[data-st="uf"] option[value="01"]')) return render();
  const prof = P || await example();
  const r = rank(b, prof, { detail: D.detailByAgs, onlyReliable: !S.allData, state: S.uf || '', size: S.size || '', query: S.q || '', limit: S.limit || 50, wgFit: wgFit() });
  const w = Object.entries(r.weights).filter(([, x]) => x > 0);
  const usados = w.filter(([k]) => ['custo', 'emprego', 'clima', 'universidade', 'aeroporto', 'tamanho'].includes(k));
  $('#rank').innerHTML = `<p class="muted pad small">${P ? 'Pelo seu perfil' : 'Com o perfil de exemplo (faça a entrevista para usar o seu)'} · importância que você deu: ${usados.map(([k, x]) => `${esc(CRITERIA[k].label.replace(' (proxy)', ''))} ${x}/10`).join(' · ')} · ${nf(r.total)} cidades no filtro</p><ol class="clist">${r.items.map(it => cityRow(it, `<div class="small rowx"><details><summary>Ver a conta</summary>${explain(it)}</details><label class="check small"><input type="checkbox" data-cmp="${it.city.ags}" ${(S.compare || []).includes(it.city.ags) ? 'checked' : ''}> comparar</label></div>`)).join('')}</ol>
    ${r.total > r.items.length ? '<p class="center"><button class="btn" data-act="mais">Mostrar mais 50</button></p>' : ''}`;
};
function explain(it) {
  return `<table class="why"><thead><tr><th>Critério</th><th>Peso</th><th>Nota</th><th>Motivo</th></tr></thead><tbody>${it.parts.map(p => `<tr class="${p.score == null ? 'nodata' : ''}"><td>${esc(p.label)}</td><td>${p.weight}</td><td>${p.score == null ? '—' : Math.round(p.score * 100)}</td><td>${esc(p.why)}</td></tr>`).join('')}</tbody></table>
  <p class="small">Média das notas, pesada pela importância que você deu: ${Math.round(it.raw * 100)}. Como faltam dados (só ${it.completeness}% dos dados planejados existem para esta cidade), a nota é reduzida um pouco: × ${nf(it.factor, 2)} = <b>${Math.round(it.final * 100)}</b>.</p>`;
}

views.cidade = (ags) => `<div id="cdet"><p class="muted pad">Carregando…</p></div>`;
views.cidade.after = async (ags) => {
  const b = await getBase();
  const row = b.rows.find(r => r[0] === ags);
  const el = $('#cdet'); if (!el) return;
  if (!row) { el.innerHTML = card('<p>Município não encontrado.</p>'); return; }
  const c = toCity(b.fields, row); c.detail = D.detailByAgs[ags] || null;
  if (!c.detail?.wg_room?.value) c.wg_est = estimateWg(wgFit(), c.aluguel_novo);
  const it = scoreCity(c, P || await example());
  const fm = b.field_meta, d = c.detail;
  const lin = (l, v, m) => `<li><span>${l}</span><b>${v}</b>${m ? `<small>${src(m.source_id)} · ${dia(m.retrieved_at)} · confiança ${CONF[m.confidence]}${m.estimated ? ' · estimado' : ''}</small>` : ''}</li>`;
  el.innerHTML = sign(esc(c.nome), `${esc(b.estados[c.uf])} · distrito ${esc(b.distritos[c.kreis] || c.kreis)}`) +
    `<p class="row center"><button class="btn primary" data-act="usarCidade" data-ags="${c.ags}">${S.cityChosen && S.city === c.ags ? '✓ Cidade do seu plano' : 'Calcular meu plano com esta cidade'}</button></p>` +
    card(`<h2>Dados da cidade</h2><ul class="kv">${lin('População', nf(c.pop), fm.pop)}${lin('Área', nf(c.area_km2, 1) + ' km²', fm.area_km2)}${lin('Densidade', nf(c.dens) + ' hab/km²', fm.dens)}
      ${lin('Urbanização', ({ 1: 'densa', 2: 'média', 3: 'baixa' })[c.urb] || '—', fm.urb)}${lin('Cidade grande mais perto', c.gc_km === 0 ? 'é a própria' : `${esc(c.gc_nome)} · ${c.gc_km} km`, fm.gc_km)}
      ${lin('Aeroporto grande', `${esc(c.aero_iata)} · ${c.aero_km} km`, fm.aero_km)}${lin('Hochschule mais perto', `${nf(c.uni_km, 1)} km (${c.uni_25km} a até 25 km)`, fm.uni_km)}
      ${d?.rent_m2?.value != null ? lin('Aluguel frio médio (oficial)', `${eur(d.rent_m2.value, 2)}/m² · ~${eur(d.rent_m2.value * 50)} por 50 m²`, d.rent_m2)
        : lin('Aluguel frio médio (contratos antigos)', c.aluguel_m2 == null ? '<span class="badge warn">dado incompleto</span>' : `${eur(c.aluguel_m2, 2)}/m² · ~${eur(c.aluguel_m2 * 50)} por 50 m²`, fm.aluguel_m2)}
      ${lin('Aluguel de contrato novo (anúncios)', c.aluguel_novo == null ? '<span class="badge warn">dado incompleto</span>' : `~${eur(c.aluguel_novo, 1)}/m² · ~${eur(c.aluguel_novo * 40)} por 40 m²${c.aluguel_novo_kreis != null ? ` <small>(distrito: ${eur(c.aluguel_novo_kreis)}/m²)</small>` : ''}`, fm.aluguel_novo)}
      ${!d?.wg_room?.value && c.wg_est ? lin('Quarto em WG (estimado)', `~${eur(c.wg_est)} por mês`, { ...fm.aluguel_novo, notes: '' }) : ''}
      ${(() => { const ar = areaOf(P), j = ar && jobsFor(c.kreis, ar.id), jm = jobsMeta(); return ar ? lin(`Contratações em ${esc(ar.l)}`, j?.contr == null ? '<span class="badge warn">dado incompleto</span>' : `${nf(j.contr)} em 12 meses no distrito${j.reg != null ? ` · ${nf(j.reg)} na região (30 km)` : ''}${j.parte != null ? ` · ${nf(j.parte * 100, 1)}% dos empregos (Alemanha: ${nf((j.parteNac || 0) * 100, 1)}%)` : ''}`, jm ? { source_id: jm.source_id, retrieved_at: jm.retrieved_at, confidence: 'high' } : null) : ''; })()}
      ${lin('Salário mediano no distrito (bruto/mês)', c.salario_med == null ? '<span class="badge warn">dado incompleto</span>' : `${eur(c.salario_med)} todos · ${c.salario_tec == null ? '—' : eur(c.salario_tec)} com formação técnica · ${c.salario_acad == null ? '—' : eur(c.salario_acad)} com diploma`, fm.salario_med)}
      ${setorTxt(P || null) ? `<li><span>Sua área no país</span><b class="small">${setorTxt(P)}</b></li>` : ''}
      ${lin('Empregos em TI e ciências', c.ti_pct == null ? '<span class="badge warn">dado incompleto</span>' : `${nf(c.ti_pct, 1)}% dos empregos do distrito`, fm.ti_pct)}
      ${lin('Estrangeiros com emprego (por 100 em idade de trabalhar)', c.estrang_emp == null ? '<span class="badge warn">dado incompleto</span>' : nf(c.estrang_emp, 1), fm.estrang_emp)}
      ${lin('Vagas abertas sem exigir formação', c.helfer_vagas_pct == null ? '<span class="badge warn">dado incompleto</span>' : `${nf(c.helfer_vagas_pct, 1)}% das vagas`, fm.helfer_vagas_pct)}
      ${lin('Estrangeiros no distrito', c.estrang_pct == null ? '<span class="badge warn">dado incompleto</span>' : `${nf(c.estrang_pct, 1)}% da população`, fm.estrang_pct)}
      ${lin('Desemprego no distrito', c.desemprego == null ? '<span class="badge warn">dado incompleto</span>' : `${nf(c.desemprego, 1)}% (média do estado: ${nf(b.desemprego_uf?.valores?.[c.uf], 1)}%)`, fm.desemprego)}</ul>
      <p class="small muted">O aluguel do Zensus é a média dos contratos que já existiam em 2022. O de contrato novo vem de anúncios do distrito (BBSR) e é o mais perto do que você vai pagar ao alugar agora.</p>`) +
    card(`<h2>Transporte e serviços</h2>${c.onibus_pct == null ? '<p><span class="badge warn">dado incompleto</span></p>' : `<ul class="kv">
      ${lin('Ônibus/trem perto de casa', `${nf(c.onibus_pct)}% dos moradores`, fm.onibus_pct)}
      ${c.ice_min != null ? lin('Estação de trem rápido (IC/ICE)', `~${nf(c.ice_min)} min de carro`, fm.ice_min) : ''}
      ${c.polo_min != null ? lin('Cidade-polo mais perto', `~${nf(c.polo_min)} min de carro`, fm.polo_min) : ''}
      ${c.mercado_pct != null ? lin('Mercado a até 1 km', `${nf(c.mercado_pct)}% dos moradores`, fm.mercado_pct) : ''}
      ${c.medico_pct != null ? lin('Clínico geral a até 1 km', `${nf(c.medico_pct)}% dos moradores`, fm.medico_pct) : ''}
      ${c.internet_pct != null ? lin('Internet de 100 Mbit/s ou mais', `${nf(c.internet_pct)}% das casas`, fm.internet_pct) : ''}</ul>
      <p class="small muted">"Perto" = até 1 km. O ônibus/trem conta só pontos com 20 partidas ou mais por dia. O Deutschlandticket vale em todo ônibus, metrô e trem regional do país.</p>`}`) +
    card(`<h2>Clima</h2>${c.t_ano == null ? '<p><span class="badge warn">dado incompleto</span> sem estação do DWD a até 40 km.</p>' : `<ul class="kv">
      ${lin('Temperatura média no ano', nf(c.t_ano, 1) + ' °C', fm.t_ano)}${lin('Janeiro / julho (médias)', `${nf(c.t_jan, 1)} °C / ${nf(c.t_jul, 1)} °C`, fm.t_jan)}
      ${lin('Sol', nf(c.sol_h) + ' horas por ano', fm.sol_h)}${lin('Chuva', nf(c.chuva_mm) + ' mm por ano', fm.chuva_mm)}
      ${c.dias_quentes != null ? lin('Dias de calor (30 °C+)', nf(c.dias_quentes, 1) + ' por ano', fm.dias_quentes) : ''}${c.dias_geada != null ? lin('Dias de geada', nf(c.dias_geada) + ' por ano', fm.dias_geada) : ''}</ul>
      <p class="small muted">Estação ${esc(c.clima_estacao)}, a ${nf(c.clima_km, 1)} km do centro. Médias de 30 anos (1991–2020): um ano pode ser bem diferente. Para comparar: São Paulo tem média anual perto de 20 °C.</p>`}`) +
    (d ? card(`<h2>Pesquisa detalhada</h2><ul class="kv">
      <li><span>Quarto em WG</span><b>${val(d.wg_room, x => eur(x))}</b><small>${src(d.wg_room.source_id)} ${stamp(d.wg_room)}<br>${esc(d.wg_room.notes)}</small></li>
      <li><span>Ausländerbehörde</span><b>${val(d.auslaenderbehoerde)}</b><small>${esc(d.auslaenderbehoerde.notes)}</small></li>
      <li><span>Comunidade brasileira</span><b>${val(d.brazilian_community)}</b><small>${esc(d.brazilian_community.notes)}</small></li>
      <li><span>Observações</span><b>${d.highlights.map(esc).join(' · ')}</b><small>hipóteses, sem número</small></li></ul>`) : card('<p class="muted">Esta cidade ainda não tem preço de quarto em WG pesquisado. Para o seu plano, escolha "Outra cidade" na tela Plano e digite o valor que achar em anúncios (WG-Gesucht, por exemplo).</p>', 'slim')) +
    card(`<h2>Nota pelo seu perfil: ${Math.round(it.final * 100)}</h2>${(m => `<p class="why-line">${m.pros.map(x => `<span class="pro">✓ ${esc(x)}</span>`).join('')}${m.cons.map(x => `<span class="con">✗ ${esc(x)}</span>`).join('')}</p>${m.semDado.length ? `<p class="small muted">Não entrou (sem dado ainda): ${m.semDado.map(esc).join(', ')}.</p>` : ''}`)(reasons(it))}<details><summary>Ver a conta</summary>${explain({ ...it, city: c })}</details>`);
};

views.comparar = () => `<div id="cmp"><p class="muted pad">Carregando…</p></div>`;
views.comparar.after = async () => {
  const b = await getBase(), prof = P || await example();
  const cs = (S.compare || []).map(a => b.rows.find(r => r[0] === a)).filter(Boolean).map(r => { const c = toCity(b.fields, r); c.detail = D.detailByAgs[c.ags] || null; if (!c.detail?.wg_room?.value) c.wg_est = estimateWg(wgFit(), c.aluguel_novo); return { c, s: scoreCity(c, prof) }; });
  const el = $('#cmp'); if (!el) return;
  if (!cs.length) { el.innerHTML = sign('Comparar') + card('<p>Marque até 3 cidades em <a href="#cidades">Cidades</a>.</p>'); return; }
  const lin = (l, f) => `<tr><th>${l}</th>${cs.map(x => `<td>${f(x)}</td>`).join('')}</tr>`;
  el.innerHTML = sign('Comparar cidades') + card(`<div class="tw"><table class="cmp"><thead><tr><th></th>${cs.map(x => `<th><a href="#cidade/${x.c.ags}">${esc(x.c.nome.split(',')[0])}</a></th>`).join('')}</tr></thead><tbody>
    ${lin('Nota', x => `<b>${Math.round(x.s.final * 100)}</b>`)}${lin('Estado', x => esc(b.estados[x.c.uf]))}${lin('População', x => nf(x.c.pop))}
    ${lin('Aluguel de contrato novo', x => (x.c.aluguel_novo == null ? '<span class="badge warn">sem dado</span>' : '~' + eur(x.c.aluguel_novo, 1) + '/m²'))}
    ${lin('Aluguel antigo (Zensus 2022)', x => (x.c.aluguel_m2 == null ? '<span class="badge warn">sem dado</span>' : eur(x.c.aluguel_m2, 2) + '/m²'))}
    ${lin('Quarto em WG', x => (x.c.detail?.wg_room?.value ? val(x.c.detail.wg_room, v => eur(v)) : x.c.wg_est ? `~${eur(x.c.wg_est)} <small>estimado</small>` : '<span class="badge warn">sem dado</span>'))}
    ${lin('Salário mediano (bruto)', x => (x.c.salario_med == null ? '—' : `${eur(x.c.salario_med)}<br><small>técnico ${x.c.salario_tec == null ? '—' : eur(x.c.salario_tec)}</small>`))}
    ${lin('Empregos em TI', x => (x.c.ti_pct == null ? '—' : nf(x.c.ti_pct, 1) + '%'))}
    ${lin('Ônibus/trem perto', x => (x.c.onibus_pct == null ? '—' : nf(x.c.onibus_pct) + '%'))}${lin('Trem rápido (IC/ICE)', x => (x.c.ice_min == null ? '—' : `~${nf(x.c.ice_min)} min`))}
    ${lin('Estrangeiros empregados', x => (x.c.estrang_emp == null ? '—' : nf(x.c.estrang_emp, 0) + ' em 100'))}${lin('Vagas sem formação', x => (x.c.helfer_vagas_pct == null ? '—' : nf(x.c.helfer_vagas_pct, 0) + '%'))}
    ${lin('Estrangeiros', x => (x.c.estrang_pct == null ? '—' : nf(x.c.estrang_pct, 1) + '%'))}
    ${lin('Desemprego (distrito)', x => (x.c.desemprego == null ? '—' : nf(x.c.desemprego, 1) + '%'))}
    ${lin('Janeiro / julho', x => (x.c.t_jan == null ? '—' : `${nf(x.c.t_jan, 1)} / ${nf(x.c.t_jul, 1)} °C`))}${lin('Sol por ano', x => (x.c.sol_h == null ? '—' : nf(x.c.sol_h) + ' h'))}
    ${lin('Cidade grande', x => (x.c.gc_km === 0 ? 'é a própria' : `${esc(x.c.gc_nome)} ${x.c.gc_km} km`))}${lin('Aeroporto', x => `${esc(x.c.aero_iata)} ${x.c.aero_km} km`)}
    ${lin('Hochschulen até 25 km', x => x.c.uni_25km)}${lin('Dados completos', x => x.s.completeness + '%')}</tbody></table></div>
    <button class="btn" data-act="limparcmp">Limpar comparação</button>`);
};

// ----- rotas de visto
// como provar o dinheiro (lista oficial da embaixada no Brasil, por rota)
const proofBox = r => (r.funds_proof ? `<div class="proof"><b>Como provar o dinheiro (aceito pela embaixada no Brasil):</b><ul>${r.funds_proof.forms.map(f => `<li>${esc(f)}</li>`).join('')}</ul>${r.funds_proof.notes ? `<p class="small">${esc(r.funds_proof.notes)}</p>` : ''}<small>${src(r.funds_proof.source_id)} · conferido em ${esc(r.funds_proof.retrieved_at.split('-').reverse().join('/'))}</small></div>` : '');
views.rotas = () => {
  const p = plan();
  const top = p.rotas.filter(x => x.overall !== 'falta').slice(0, 3);
  const routeCard = ev => {
    const r = D.routes.find(x => x.id === ev.id);
    const fundos = r.funds_ref ? D.official[r.funds_ref] : null;
    const meses = r.funds_months || 12;
    return `<details class="route" id="rota-${r.id}"><summary><span class="rname">${esc(r.name)}</span>${pill(ev.overall)}</summary>
      <p>${esc(r.summary)}</p>
      <ul class="reqs">${ev.reqs.map(q => `<li>${pill(q.status)} <span>${esc(q.text)}</span>${q.why ? `<small class="muted">${esc(q.why)}</small>` : ''}<small>${src(q.source_id)}</small></li>`).join('')}</ul>
      ${r.points ? `<details><summary>Pontos da Chancenkarte (critérios conferidos)</summary><ul>${r.points.items.map(i => `<li>${i.points} pt · ${esc(i.text)}</li>`).join('')}</ul><p class="small muted">${esc(r.points.notes)}</p></details>` : ''}
      ${r.duration?.value ? `<p><b>Duração:</b> ${r.duration.value} ${esc(r.duration.unit)}</p>` : ''}
      ${fundos ? `<p><b>Dinheiro exigido:</b> ${eur(fundos.value)}/mês → ${eur(fundos.value * meses)} por ${meses} meses ${stamp(fundos)}</p>` : ''}
      ${proofBox(r)}
      <p><b>Trabalho:</b> ${esc(r.work.text)} <small>${src(r.work.source_id)}</small></p>
      <p><b>Depois:</b> ${r.next_status.map(n => esc(n.text)).join(' ')}</p>
      <details><summary>Documentos (checklist)</summary><ul>${r.checklist.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>
      <p class="small">Fontes: ${r.links.map(l => src(l)).join(' · ')}</p>
      <button class="btn small" data-act="usarRota" data-id="${r.id}">${p.route.id === r.id ? '✓ Rota do plano' : 'Usar no plano'}</button></details>`;
  };
  const byCat = Object.entries(D.routeCats).map(([cat, title]) => {
    const evs = p.rotas.filter(ev => D.routes.find(x => x.id === ev.id).cat === cat);
    return evs.length ? card(`<h2>${esc(title)}</h2>${evs.map(routeCard).join('')}`) : '';
  }).join('');
  const ev = p.rotas.find(x => x.id === p.route.id), rt = p.route;
  const faltas = ev.reqs.filter(q => q.status === 'falta'), incertos = ev.reqs.filter(q => q.status === 'incerto');
  // só sugere outra rota se faltar algo além de dinheiro (dinheiro se resolve guardando: ver Plano)
  const semFundos = x => x.reqs.some(q => q.status === 'falta' && q.id !== 'fundos');
  const alt = semFundos(ev) ? p.rotas.find(x => x.id !== rt.id && !semFundos(x)) : null;
  const passo = faltas[0] || incertos[0];
  const caminho = card(`<h2>Seu caminho</h2><p class="big"><b>${esc(rt.name)}</b> ${pill(ev.overall)}</p><p class="small muted">${routeWhy()}${S.route ? ' · <button class="linklike" data-act="rotaAuto">voltar para a sugestão do app</button>' : ''}</p>
    <p>${esc(rt.summary)}</p>
    ${faltas.length ? `<p><b>O que falta (${faltas.length}):</b></p><ul>${faltas.map(q => `<li>${esc(q.text)}${q.why ? ` <small class="muted">${esc(q.why)}</small>` : ''}</li>`).join('')}</ul>` : '<p>✓ Pelo seu perfil, nada aparece como faltando.</p>'}
    ${incertos.length ? `<details><summary>Para conferir (${incertos.length})</summary><ul>${incertos.map(q => `<li>${esc(q.text)}${q.why ? ` <small class="muted">${esc(q.why)}</small>` : ''}</li>`).join('')}</ul></details>` : ''}
    ${passo ? `<p class="next"><b>Próximo passo:</b> ${esc(passo.text)}</p>` : ''}
    ${proofBox(rt)}
    ${alt ? `<p class="warnline">Esta rota tem requisito faltando (além do dinheiro). A mais perto do seu perfil agora é <a href="#rotas" data-act="abrirRota" data-id="${alt.id}">${esc(alt.name)}</a>.</p>` : ''}
    <p class="small"><a href="#rotas" data-act="abrirRota" data-id="${rt.id}">Ver tudo desta rota ↓</a> · <a href="#plano">Quanto guardar →</a></p>`);
  return sign('Rotas de visto', `${D.routes.length} caminhos para a Alemanha comparados com o seu perfil`) +
    caminho +
    card(`<p class="warnline">${esc(D.routesDisclaimer)}</p>`, 'slim') +
    (top.length ? card(`<h2>Mais perto do seu perfil</h2><ul class="rlist">${top.map(x => `<li><a href="#rotas" data-act="abrirRota" data-id="${x.id}">${esc(x.name)}</a>${pill(x.overall)}</li>`).join('')}</ul><p class="small muted">Toque numa rota para ver o que atende, o que falta e o que é incerto.</p>`) : '') +
    byCat + card(`<h2>Longo prazo</h2><p>${esc(D.longTerm.text)}</p><span class="badge warn">dado incompleto</span>`) +
    card(`<p class="small muted">${esc(D.routesNotIncluded)}</p>`, 'slim') +
    card(`<h2>Consulados no Brasil</h2><ul>${D.consulates.posts.map(x => `<li>${esc(x.type)} · <b>${esc(x.city)}</b>${x.notes ? ` — ${esc(x.notes)}` : ''}</li>`).join('')}</ul><p>${esc(D.consulates.appointment.value)} Tempo de espera: <span class="badge warn">dado incompleto</span></p><p class="small">${src('aa-vertretungen-brasilien')} · ${src('brasil-diplo')}</p>`);
};

// ----- linha do tempo
views.linha = () => {
  const p = plan();
  if (!P?.objetivo?.chegada) return sign('Linha do tempo') + card('<p>Defina quando quer chegar (bloco D da entrevista).</p><a class="btn primary" href="#entrevista/D">Definir data</a>');
  const t = timeline(P.objetivo.chegada, p.route.id, S.timeline);
  return sign('Linha do tempo', `Contando de trás pra frente a partir de ${dt(P.objetivo.chegada)} · rota ${esc(p.route.name)}`) +
    card(`<p class="small muted">Os prazos são <b>sugestões</b> (não são regra oficial): ajuste quantos meses antes da chegada cada marco deve estar pronto.</p>
    <ol class="tl">${t.map(m => `<li class="${S.done['tl:' + m.id] ? 'done' : m.late ? 'late' : ''}">
      <label class="check"><input type="checkbox" data-done="tl:${m.id}" ${S.done['tl:' + m.id] ? 'checked' : ''}> <b>${esc(m.label)}</b></label>
      <div class="row"><span class="when">${dia(m.date.toISOString().slice(0, 10))}</span>${m.late && !S.done['tl:' + m.id] ? '<span class="badge warn">atrasado</span>' : ''}${m.source_id ? src(m.source_id) : `<label class="small">meses antes: <input class="tiny" type="number" step="0.5" value="${m.before}" data-tl="${m.id}"></label>`}</div></li>`).join('')}</ol>`);
};

// ----- checklists
views.checklists = () => sign('Checklists', 'Marque o que já fez (fica salvo no aparelho)') +
  Object.entries(D.checklists).map(([id, l]) => {
    const feitos = l.items.filter(i => S.done[id + ':' + i.id]).length;
    return card(`<div class="row between"><h2>${esc(l.title)}</h2><span class="muted">${feitos}/${l.items.length}</span></div>${l.incomplete ? '<p class="warnline">Lista com dado incompleto: não use para decidir.</p>' : ''}
      <ul class="checks">${l.items.map(i => `<li><label class="check"><input type="checkbox" data-done="${id}:${i.id}" ${S.done[id + ':' + i.id] ? 'checked' : ''}> ${esc(i.text)}</label>${i.source_id ? ` <small>${src(i.source_id)}</small>` : ''}</li>`).join('')}</ul>`);
  }).join('');

// ----- vida diária e animais
views.vida = () => {
  const o = D.official;
  const item = id => `<li><span>${esc(o[id].label)}</span><b>${o[id].currency === 'EUR' ? eur(o[id].value, 2) : esc(o[id].value)} <small>${esc(o[id].unit)}</small></b><small>${src(o[id].source_id)} ${stamp(o[id])}<br>${esc(o[id].notes)}</small></li>`;
  return sign('Vida diária', 'Valores oficiais com data da coleta') +
    card(`<h2>Contas fixas</h2><ul class="kv">${['deutschlandticket', 'rundfunkbeitrag', 'seguro_saude_estudante'].map(item).join('')}</ul>`) +
    card(`<h2>Regras da chegada e moradia</h2><ul class="kv">${['anmeldung_prazo', 'kaution_max', 'wg_media_nacional'].map(item).join('')}</ul>`) +
    card(`<h2>Trabalho</h2><ul class="kv">${['salario_minimo_hora', 'minijob_limite', 'estudante_dias_trabalho'].map(item).join('')}</ul>`) +
    card('<h2>Ainda sem dados conferidos</h2><p>Mercados e preços, telefonia (operadoras e MVNO), bancos, seguros além da saúde, lixo e reciclagem: <span class="badge warn">dado incompleto</span>. Próxima onda de coleta.</p>');
};
views.animais = () => sign('Animais de estimação') + card(`<p class="warnline">As regras de importação de animais do Brasil para a UE ainda <b>não foram conferidas</b> em fonte oficial. O app não mostra exigências até isso ser feito (regra: zero número inventado).</p>
  <p>Fontes oficiais a consultar: MAPA/Vigiagro (Brasil) e a regra da UE para animais vindos de fora do bloco.</p><a href="#checklists">Ver checklist de animais →</a>`);

// ----- fontes e dados (transparência)
views.fontes = () => {
  const vs = Object.entries(D.official);
  return sign('Fontes e dados', 'Tudo que o app usa, com fonte, data e confiança') +
    card(`<h2>Como os números funcionam</h2><ul><li>Todo número tem fonte, data da coleta e confiança (alta, média, baixa). Sem fonte confiável: "dado incompleto", nunca chute.</li>
      <li>Valores oficiais marcados com <b>conferir antes de usar</b> mudam com frequência.</li><li>Cada dado tem prazo de validade (câmbio 1 dia, custos 90 dias…); vencido aparece em laranja.</li>
      <li>Ranking: média ponderada pelos seus pesos × penalidade de dados (0,7 + 0,3 × completude). Critério sem dado não conta, e aparece como "sem dado".</li></ul>`) +
    card(`<h2>Valores oficiais e de referência</h2><div class="tw"><table class="src-t"><thead><tr><th>Dado</th><th>Valor</th><th>Fonte</th><th>Coleta</th><th>Conf.</th></tr></thead><tbody>
      ${vs.map(([, v]) => { const f = freshness(v); return `<tr class="${f.stale ? 'stale' : ''}"><td>${esc(v.label)}</td><td>${v.currency === 'EUR' ? eur(v.value, 2) : esc(v.value)} <small>${esc(v.unit)}</small></td><td>${src(v.source_id)}</td><td>${dia(v.retrieved_at)}${f.stale ? ' <span class="badge warn">vencido</span>' : ''}</td><td>${CONF[v.confidence]}${v.verify_before_use ? ' · conferir' : ''}</td></tr>`; }).join('')}
      <tr><td>Câmbio EUR→BRL (agora)</td><td>${nf(FX.value, 4)}</td><td>${src('ecb-frankfurter')}</td><td>${dia(FX.retrieved_at)}</td><td>${CONF[FX.confidence]}</td></tr></tbody></table></div>`) +
    card(`<h2>Camada Base (todos os municípios)</h2><div id="basemeta"><p class="muted">Carregando…</p></div>`) +
    card(`<h2>Catálogo de fontes</h2><ul class="srcs">${Object.entries(D.sources).filter(([k]) => k !== 'voce').map(([, s]) => `<li>${s.url?.startsWith('http') ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>` : esc(s.name)} <small class="muted">${esc(s.type)} · ${esc(s.license)}</small></li>`).join('')}</ul>`) +
    card(`<h2>Lacunas conhecidas</h2><ul><li>Aluguel por município (só há por grade ou distrito eleitoral no Zensus; a importar)</li><li>Clima (DWD), desemprego (Bundesagentur für Arbeit), serviços (OpenStreetMap), internet e transporte</li><li>Comunidade brasileira por distrito (estatística de estrangeiros)</li><li>Prazos da Ausländerbehörde e espera nos consulados</li><li>Importação de animais; cidadania; mercados, telefonia e bancos</li></ul>`);
};
views.fontes.after = async () => {
  const b = await getBase(); const el = $('#basemeta'); if (!el) return;
  el.innerHTML = `<p>${nf(b.rows.length)} municípios · gerado em ${dia(b.generated_at)} · ${esc(b.titulo_fonte)}</p><div class="tw"><table class="src-t"><thead><tr><th>Campo</th><th>Fonte</th><th>Coleta</th><th>Conf.</th><th>Obs.</th></tr></thead><tbody>${b.fields.map(f => { const m = b.field_meta[f]; return `<tr><td>${esc(f)}</td><td>${src(m.source_id)}</td><td>${dia(m.retrieved_at)}</td><td>${CONF[m.confidence]}${m.estimated ? ' · estimado' : ''}</td><td class="small">${esc(m.notes || m.unit || '')}</td></tr>`; }).join('')}</tbody></table></div>`;
};

// ----- mais / sobre
views.mais = () => sign('Mais') + `<nav class="menu">${[
  ['#perfil', '👤', 'Meu perfil', 'resumo, lacunas, exportar'], ['#entrevista', '📝', 'Entrevista', 'blocos A a J'], ['#linha', '🗓', 'Linha do tempo', 'marcos até a chegada'],
  ['#checklists', '✅', 'Checklists', 'documentos, mudança, 2 semanas'], ['#vida', '🛒', 'Vida diária', 'contas, regras, trabalho'], ['#animais', '🐾', 'Animais', 'importação e custos'],
  ['#comparar', '⚖️', 'Comparar cidades', 'lado a lado'], ['#fontes', '🔎', 'Fontes e dados', 'transparência'], ['#imprimir', '🖨', 'Imprimir / PDF', 'meu plano'], ['#sobre', 'ℹ️', 'Sobre e versão', 'atualização, aviso legal'],
].map(([h, i, t, s]) => `<a href="${h}"><span class="ic" aria-hidden="true">${i}</span><b>${t}</b><small>${s}</small></a>`).join('')}</nav>`;

function updBanner() {
  // a versão nova entra sozinha e em silêncio; o cartão só aparece quando é preciso instalar o APK de novo
  if (!updNew() || !UPD.needApk || updDismissed()) return '';
  return card(`<div class="row between"><div><b>Instale o app de novo</b><br><small class="muted">Esta atualização muda a parte do celular e não entra sozinha. Baixe e instale por cima: seus dados continuam.</small></div>
    <div class="row"><button class="btn small primary" data-act="updGet">Atualizar</button><button class="btn small ghost" data-act="updNo" aria-label="Agora não">×</button></div></div>`, 'upd');
}
views.sobre = () => {
  const botao = !NATIVE ? '<p class="small">No navegador o app se atualiza sozinho: a cada abertura ele confere a versão no servidor.</p>'
    : !updNew() ? '<button class="btn" data-act="updCheck">Procurar atualização</button>'
      : UPD.ready ? `<button class="btn primary" data-act="updGet">Usar a ${esc(updLabel())}</button><small class="muted"> Já foi baixada. Entra sozinha na próxima vez que abrir.</small>`
        : updAuto() ? '<button class="btn" data-act="updCheck">Procurar atualização</button><small class="muted"> O app baixa sozinho quando tiver internet.</small>'
          : '<button class="btn primary" data-act="updGet">Baixar atualização</button><small class="muted"> Abra o arquivo e toque em Atualizar: seus dados continuam.</small>';
  return sign('Sobre o Wegweiser', '"Wegweiser" é a placa de sinalização em alemão.') +
    card(`<h2>Versão</h2><p>Você está na versão <b>${esc(D.meta.version)}</b> · dados de ${dia(D.meta.data_version)}${updNew() ? ` · <b>versão ${esc(updLabel())} disponível</b>` : ''}</p>${NATIVE && UPD.mine ? `<p class="small muted">Build ${UPD.mine} (número interno do GitHub)</p>` : ''}${botao}`) +
    card(`<h2>Privacidade</h2><p>Seu perfil fica só neste aparelho (localStorage). O app só acessa a internet para buscar os próprios arquivos e o câmbio do BCE.</p>`) + legal();
};

// ----- impressão / PDF
views.imprimir = () => {
  if (!P) return sign('Imprimir') + card('<p>Faça a entrevista primeiro.</p>');
  const p = plan(), r = p.sc.realista;
  setTimeout(() => window.print(), 400);
  return sign('Meu plano — Wegweiser', `Gerado em ${new Date().toLocaleDateString('pt-BR')}`) +
    card(`<h2>Resumo</h2><ul class="kv"><li><span>Rota</span><b>${esc(p.route.name)}</b></li><li><span>Cidade dos custos</span><b>${esc(cityLabel(p))}</b></li>
    <li><span>Meta</span><b>${eur(p.costs.totais.meta)} (${brl(p.costs.totais.meta * p.fx)})</b></li><li><span>Prazo realista</span><b>${r.months ?? '—'} meses (${dt(r.date)})</b></li>
    <li><span>Aporte p/ a data</span><b>${brl(r.needMonthly)}</b></li><li><span>Custos faltando</span><b>${p.costs.faltando.length}</b></li></ul>`) +
    card(`<h2>Custos</h2><ul class="kv">${p.costs.linhas.map(l => `<li><span>${esc(l.label)}</span><b>${l.eur == null ? 'faltando' : eur(l.eur)}</b></li>`).join('')}</ul>`) +
    card(`<h2>Rotas</h2><ul>${p.rotas.map(x => `<li>${esc(x.name)}: ${ST[x.overall][1]}</li>`).join('')}</ul>`) +
    (P.objetivo.chegada ? card(`<h2>Linha do tempo</h2><ul>${timeline(P.objetivo.chegada, p.route.id, S.timeline).map(m => `<li>${dia(m.date.toISOString().slice(0, 10))} — ${esc(m.label)}</li>`).join('')}</ul>`) : '') + legal();
};

// ---------- base de municípios (carrega uma vez)
async function getBase() {
  if (BASE) return BASE;
  baseLoading = baseLoading || loadBase().then(b => { BASE = b; setJobs(b.empregos); D_estado = uf => b.estados[uf] || uf; return b; });
  return baseLoading;
}

// ---------- roteador
const TABS = { painel: 'painel', entrevista: 'mais', perfil: 'mais', plano: 'plano', cidades: 'cidades', cidade: 'cidades', comparar: 'cidades', rotas: 'rotas', linha: 'mais', checklists: 'mais', vida: 'mais', animais: 'mais', fontes: 'mais', mais: 'mais', sobre: 'mais', imprimir: 'mais' };
function render(keepScroll = false) {
  const [nome, arg] = (location.hash.slice(1) || 'painel').split('/');
  const v = views[nome] || views.painel;
  const y = window.scrollY;
  view.innerHTML = v(arg);
  document.querySelectorAll('.tabs a').forEach(a => a.setAttribute('aria-current', a.dataset.tab === (TABS[nome] || 'painel') ? 'page' : 'false'));
  document.body.dataset.view = nome;
  setScene(nome);
  if (keepScroll) window.scrollTo(0, y); else window.scrollTo(0, 0);
  if (v.after) v.after(arg);
}
window.addEventListener('hashchange', () => render());

// ---------- eventos
function persist() { if (P) saveProfile(P); saveState(S); }
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-set],[data-act]');
  if (!t) return;
  if (t.dataset.set) {
    P = P || emptyProfile();
    setPath(P, t.dataset.set, JSON.parse(t.dataset.v));
    persist(); render(true); return;
  }
  const a = t.dataset.act;
  if (a === 'naosei') {
    P = P || emptyProfile();
    const lst = new Set(P.naosei || []), path = t.dataset.p;
    if (lst.has(path)) lst.delete(path); else { lst.add(path); setPath(P, path, null); }
    P.naosei = [...lst]; persist(); render(true); return;
  }
  if (a === 'exemplo') { P = await example(); persist(); toast('Perfil de exemplo carregado: edite na entrevista'); render(); }
  if (a === 'export') exportProfile(P);
  if (a === 'apagar' && confirm('Apagar seu perfil e marcações deste aparelho? Não dá para desfazer (exporte antes se quiser guardar).')) { clearProfile(); P = null; S = loadState(); toast('Dados apagados'); location.hash = '#painel'; render(); }
  if (a === 'mais') { S.limit = (S.limit || 50) + 50; saveState(S); render(true); }
  if (a === 'abrirRota') { e.preventDefault(); const go = () => { const d = document.getElementById('rota-' + t.dataset.id); if (d) { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }; if (location.hash !== '#rotas') { location.hash = '#rotas'; setTimeout(go, 120); } else go(); return; }
  if (a === 'cidadeAuto') { S.cityChosen = false; S.city = ''; persist(); render(true); return; }
  if (a === 'rotaAuto') { delete S.route; persist(); render(true); return; }
  if (a === 'usarCidade') { S.city = t.dataset.ags; S.cityChosen = true; persist(); toast('Cidade usada no plano'); location.hash = 'plano'; return; }
  if (a === 'usarRota') { const id = t.dataset.id; S.route = id; persist(); toast('Rota usada no plano'); render(true); const d = document.getElementById('rota-' + id); if (d) d.open = true; }
  if (a === 'limparcmp') { S.compare = []; persist(); render(); }
  if (a === 'updGet') updOpen();
  if (a === 'updNo') { updDismiss(); toast('Fica em Sobre quando quiser atualizar'); render(true); }
  if (a === 'updCheck') { toast('Procurando…'); updCheck(true).then(() => toast(updNew() ? 'Tem versão nova' : 'Você está na versão mais nova')); }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.act === 'import' && t.files[0]) {
    try { P = await importProfile(t.files[0]); toast('Perfil importado'); render(); } catch (err) { toast('Não deu: ' + err.message); }
    return;
  }
  if (t.dataset.path) {
    P = P || emptyProfile();
    let v = t.value;
    if (t.dataset.num !== undefined) v = v === '' ? null : +v;
    if (t.dataset.month !== undefined) v = v ? v + '-01' : '';
    if (v !== null && v !== '') P.naosei = (P.naosei || []).filter(x => x !== t.dataset.path); // respondeu: sai do "Não sei"
    setPath(P, t.dataset.path, v); persist(); render(true); return;
  }
  if (t.dataset.cost) { const v = t.value === '' ? undefined : +t.value; if (v === undefined) delete S.costs[t.dataset.cost]; else S.costs[t.dataset.cost] = v; persist(); render(true); return; }
  if (t.dataset.st) { const k = t.dataset.st; S[k] = t.type === 'checkbox' ? (k === 'allData' ? !t.checked : t.checked) : t.value; if (k === 'city') S.cityChosen = true; if (['q', 'uf', 'size', 'allData'].includes(k)) S.limit = 50; persist(); render(true); return; }
  if (t.dataset.done) { S.done[t.dataset.done] = t.checked; if (!t.checked) delete S.done[t.dataset.done]; persist(); render(true); return; }
  if (t.dataset.tl) { S.timeline[t.dataset.tl] = +t.value; persist(); render(true); return; }
  if (t.dataset.cmp) { const s = new Set(S.compare || []); if (t.checked) { if (s.size >= 3) { t.checked = false; toast('Máximo de 3 cidades'); return; } s.add(t.dataset.cmp); } else s.delete(t.dataset.cmp); S.compare = [...s]; persist(); render(true); }
});
document.addEventListener('input', e => { if (e.target.type === 'range') { const o = e.target.nextElementSibling; if (o) o.textContent = e.target.value; } });

// ---------- início
(async function start() {
  initTheme(() => (location.hash.slice(1) || 'painel').split('/')[0]);
  try {
    D = await loadCore();
    setTaxes(D.impostos?.values);
  } catch (e) { view.innerHTML = card(`<p>Não consegui carregar os dados (${esc(e.message)}). Abra com internet uma vez para o app funcionar offline.</p>`); return; }
  P = loadProfile(); S = loadState(); S.costs = S.costs || {}; S.done = S.done || {}; S.timeline = S.timeline || {};
  FX = await loadFx(D.official);
  render();
  onUpdate(() => { if (/^(|#|#painel|#sobre)$/.test(location.hash)) render(true); });
  // versão nova do site: recarrega sozinho, mas nunca no meio de uma digitação
  registerSW(() => {
    const recarregar = () => location.reload();
    if (!document.activeElement?.matches('input,select,textarea')) recarregar();
    else document.addEventListener('focusout', () => setTimeout(recarregar, 300), { once: true });
  });
  updStart().then(() => updCheck());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) updCheck(); });
})();
