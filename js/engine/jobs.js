// Área de trabalho → grupos de profissão da BA (KldB 2010, 2 dígitos).
// Os números por distrito vêm do "Regionalreport über Beschäftigte" (base.json → empregos).
export const AREAS = {
  ti: { l: 'TI / programação', k: ['43'] },
  saude: { l: 'Saúde e enfermagem', k: ['81', '82'] },
  educacao: { l: 'Educação, cuidado e área social', k: ['83', '84'] },
  engenharia: { l: 'Engenharia, mecânica e eletricidade', k: ['25', '26', '27'] },
  construcao: { l: 'Construção, obras e arquitetura', k: ['31', '32', '33', '34'] },
  industria: { l: 'Indústria e produção', k: ['21', '22', '23', '24', '28'] },
  logistica: { l: 'Logística, transporte e motorista', k: ['51', '52'] },
  comercio: { l: 'Vendas e comércio', k: ['61', '62'] },
  hotelaria: { l: 'Hotelaria, cozinha e turismo', k: ['29', '63'] },
  escritorio: { l: 'Escritório, administração e finanças', k: ['71', '72', '73'] },
  midia: { l: 'Marketing, mídia, design e artes', k: ['92', '93', '94'] },
  ciencia: { l: 'Ciências e pesquisa', k: ['41', '42', '91'] },
  servicos: { l: 'Limpeza, segurança e serviços gerais', k: ['53', '54'] },
  agro: { l: 'Agricultura, jardinagem e natureza', k: ['11', '12'] },
};

// palavras do texto livre (curso / área) que apontam uma área — só um palpite, mostrado como palpite
const PISTAS = [
  ['ti', /python|program|desenvolv|software|inform[aá]tica|\bti\b|\bit\b|dados|web|java|sistemas|computa|redes|devops|front|back.?end/i],
  ['saude', /enferm|sa[uú]de|m[eé]dic|fisio|farm|odonto|cuidador de idoso|pflege/i],
  ['engenharia', /engenh|mec[aâ]nic|eletr|mecatr|automa/i],
  ['construcao', /constru|obra|pedreir|arquitet|eletricista predial|encanad/i],
  ['logistica', /log[ií]stic|motorista|transporte|armaz[eé]m/i],
  ['hotelaria', /cozinh|gastron|hotel|turismo|gar[cç]om|chef/i],
  ['escritorio', /administra|contab|finan|secret[aá]ri|rh\b|recursos humanos|direito/i],
  ['comercio', /vendas|vendedor|com[eé]rcio|varejo/i],
  ['educacao', /pedagog|professor|educa|social|creche|erzieher/i],
  ['midia', /design|marketing|publicid|jornal|m[uú]sic|fotograf|v[ií]deo/i],
];

// área do perfil: a escolhida na entrevista, senão um palpite pelo que a pessoa escreveu
export function areaOf(p) {
  const a = p?.formacao?.area_trabalho;
  if (a && AREAS[a]) return { id: a, ...AREAS[a], palpite: false };
  if (a === 'outra' || a === 'nao_sei') return null;
  const txt = [p?.formacao?.area, p?.formacao?.curso, p?.objetivo?.aceita].filter(Boolean).join(' ');
  for (const [id, re] of PISTAS) if (re.test(txt)) return { id, ...AREAS[id], palpite: true };
  return null;
}

let J = null; // base.empregos
export const setJobs = e => { J = e && e.kreise ? e : null; };
export const jobsMeta = () => J;

// números da área no distrito: empregados, contratações em 12 meses, contratações na região (até 30 km), parte da área no total
export function jobsFor(kreis, areaId) {
  if (!J) return null;
  const k = J.kreise[kreis], a = J.areas?.[areaId] ? areaId : null;
  if (!k || !a) return null;
  const [emp, contr, reg] = k[a] || [];
  const [empT, contrT] = k.tot || [];
  const nac = J.nacional?.[a];
  return { emp, contr, reg, empT, contrT, parte: emp != null && empT ? emp / empT : null, parteNac: nac ?? null };
}
