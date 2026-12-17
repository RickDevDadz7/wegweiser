// Linha do tempo: marcos calculados de trás pra frente a partir da data de chegada.
// Os prazos aqui são SUPOSIÇÕES editáveis (não são dados oficiais): o app mostra isso em cada marco.
import { addMonths, toDate } from './savings.js';

export const MILESTONES = [
  { id: 'idioma', label: 'Certificado de idioma pronto', before: 10, routes: null },
  { id: 'candidaturas', label: 'Candidaturas (Studienkolleg / universidades)', before: 9, routes: ['estudo'] },
  { id: 'busca', label: 'Buscar vaga de Ausbildung', before: 9, routes: ['ausbildung'] },
  { id: 'oferta', label: 'Conseguir oferta de emprego', before: 6, routes: ['bluecard', 'fachkraft', 'berufserfahrene', 'it_sem_diploma', 'anerkennungspartnerschaft'] },
  { id: 'familia_aupair', label: 'Achar família anfitriã e assinar o contrato', before: 6, routes: ['aupair'] },
  { id: 'vaga_voluntariado', label: 'Conseguir vaga na organização de voluntariado', before: 6, routes: ['freiwilligendienst'] },
  { id: 'matricula_curso', label: 'Matrícula e pagamento do curso de alemão', before: 5, routes: ['sprachkurs'] },
  { id: 'plano_negocio', label: 'Plano de negócio e prova de capital prontos', before: 6, routes: ['selbststaendig'] },
  { id: 'stag_pedido', label: 'Juntar certidões da família e pedir a Feststellung ao BVA', before: 18, routes: ['cidadania_alema'] },
  { id: 'documentos', label: 'Documentos apostilados e traduzidos', before: 6, routes: null },
  { id: 'reconhecimento', label: 'Pedir reconhecimento do diploma (se precisar)', before: 8, routes: ['chancenkarte', 'bluecard', 'fachkraft', 'anerkennungspartnerschaft'] },
  { id: 'sperrkonto', label: 'Sperrkonto aberta e com depósito', before: 4, routes: ['estudo', 'chancenkarte', 'ausbildung', 'workingholiday', 'sprachkurs', 'ausbildungsplatzsuche'] },
  { id: 'consulado', label: 'Entrevista no consulado (agende cedo: espera desconhecida)', before: 3, routes: null },
  { id: 'visto', label: 'Visto aprovado (previsão)', before: 1, routes: null },
  { id: 'passagem', label: 'Passagem e moradia temporária', before: 1, routes: null },
  { id: 'chegada', label: 'Chegada na Alemanha', before: 0, routes: null },
  { id: 'anmeldung', label: 'Anmeldung (até 2 semanas depois de mudar)', before: -0.5, routes: null, source_id: 'bmg-17' },
];

export function timeline(arrival, routeId, overrides = {}, today = new Date()) {
  return MILESTONES
    .filter(m => !m.routes || !routeId || m.routes.includes(routeId))
    .map(m => {
      const before = overrides[m.id] ?? m.before;
      const meses = Math.trunc(before), dias = Math.round((before - meses) * 30);
      const d = addMonths(toDate(arrival), -meses);
      d.setDate(d.getDate() - dias);
      return { ...m, before, date: d, late: d < today, assumption: !m.source_id };
    })
    .sort((a, b) => a.date - b.date);
}
