// Entrevista (Blocos A a J). Cada pergunta grava num caminho do perfil.
// Toda pergunta de escolha ganha "Não sei" automaticamente (valor 'nao_sei', tratado como "sem informação").
// Números e datas também têm "Não sei": o valor fica vazio e o caminho entra em perfil.naosei.
// ns: false = sem "Não sei"; nsl = texto do botão (padrão "Não sei").
import { AREAS } from '../engine/jobs.js';

const NIV = [['nenhum', 'Nenhum'], ['A1', 'A1'], ['A2', 'A2'], ['B1', 'B1'], ['B2', 'B2'], ['C1', 'C1'], ['C2', 'C2']];
const SN = [[true, 'Sim'], [false, 'Não']];

export const BLOCKS = [
  { id: 'A', title: 'Pessoal', icon: '👤', qs: [
    { p: 'pessoal.idade', l: 'Sua idade', t: 'number', min: 14, max: 99, ns: false },
    { p: 'pessoal.cidadania_ue', l: 'Tem cidadania de algum país da União Europeia (ex.: italiana, portuguesa)?', t: 'choice', o: SN, help: 'Isso muda tudo: cidadão da UE não precisa de visto para morar e trabalhar na Alemanha.' },
    { p: 'pessoal.ascendencia_alema', l: 'Tem pai, mãe ou antepassado alemão?', t: 'choice', o: SN, help: 'Se não souber, vale perguntar na família: avós ou bisavós alemães contam. Se sim, você talvez já seja alemão (rota de cidadania por descendência).' },
    { p: 'pessoal.wh_usado', l: 'Já fez Working Holiday na Alemanha?', t: 'choice', o: SN, ns: false },
    { p: 'pessoal.estadia_de_6m', l: 'Já morou legalmente na Alemanha por 6 meses seguidos nos últimos 5 anos?', t: 'choice', o: SN, ns: false, help: 'Vale 1 ponto na Chancenkarte.' },
    { p: 'pessoal.estado_civil', l: 'Estado civil', t: 'choice', o: [['solteiro', 'Solteiro(a)'], ['namorando', 'Namorando'], ['casado', 'Casado(a) / união estável'], ['separado', 'Divorciado(a) / viúvo(a)'], ['outro', 'Outro / prefiro não dizer']], ns: false },
    { p: 'pessoal.dependentes', l: 'Filhos ou dependentes que vão junto', t: 'number', min: 0, max: 10, nsl: 'Ainda não sei' },
    { p: 'pessoal.conjuge_na_alemanha', l: 'Seu cônjuge vai morar (ou já mora) na Alemanha com visto?', t: 'choice', o: [[true, 'Sim'], [false, 'Não / não tenho cônjuge']] },
    { p: 'pessoal.parceiro_elegivel', l: 'Se vai com parceiro(a): ele(a) também cumpre os requisitos da Chancenkarte?', t: 'choice', o: [[true, 'Sim'], [false, 'Não / vou sozinho']], help: 'Se não sabe o que a Chancenkarte pede, marque "Não sei": a tela de Rotas explica.' },
    { p: 'pessoal.saude', l: 'Alguma necessidade de saúde que pesa na escolha da cidade ou do seguro? (opcional)', t: 'text' },
    { p: 'pessoal.animais.tem', l: 'Vai levar animal de estimação?', t: 'choice', o: SN, nsl: 'Ainda não sei' },
    { p: 'pessoal.animais.descricao', l: 'Se sim: espécie, raça, porte, idade, quantos, vacinas', t: 'text', if: p => p.pessoal.animais.tem },
  ] },
  { id: 'B', title: 'Formação e experiência', icon: '🎓', qs: [
    { p: 'formacao.nivel', l: 'Sua formação mais alta (concluída)', t: 'choice', o: [['fundamental', 'Fundamental'], ['cursando_medio', 'Médio em andamento'], ['medio', 'Ensino médio'], ['tecnico', 'Curso técnico'], ['cursando_superior', 'Superior em andamento'], ['superior', 'Superior completo'], ['pos', 'Pós, mestrado ou doutorado']], ns: false },
    { p: 'formacao.curso', l: 'Qual curso? (e se está terminando, qual)', t: 'text' },
    { p: 'formacao.conclusao', l: 'Quando termina (ou terminou) o curso atual?', t: 'month' },
    { p: 'formacao.reconhecido', l: 'Seu diploma já foi reconhecido na Alemanha (Anerkennung)?', t: 'choice', o: [['sim', 'Sim, total'], ['parcial', 'Parcial'], ['nao', 'Não / ainda não pedi']], help: 'Não sabe se precisa? O site anabin/Anerkennung in Deutschland mostra; marque "Não sei" por enquanto.' },
    { p: 'formacao.experiencia_anos', l: 'Anos de experiência na área (nos últimos 5 anos)', t: 'number', min: 0, max: 50 },
    { p: 'formacao.experiencia_ti', l: 'Anos de experiência em TI (nos últimos 7 anos) — 0 se não for da área', t: 'number', min: 0, max: 50 },
    { p: 'formacao.area_trabalho', l: 'Em que área quer trabalhar na Alemanha?', t: 'choice', o: [...Object.entries(AREAS).map(([k, v]) => [k, v.l]), ['outra', 'Outra área']], nsl: 'Ainda não sei', help: 'O ranking de cidades usa isso: conta quantas pessoas são contratadas na sua área em cada distrito (dados oficiais da BA). Sem experiência ainda? Marque a área em que vai se formar.' },
    { p: 'formacao.area', l: 'Detalhe da área (opcional, ex.: Python, back-end)', t: 'text' },
    { p: 'formacao.portfolio', l: 'Portfólio (GitHub, Behance…) — opcional', t: 'text' },
  ] },
  { id: 'C', title: 'Idiomas', icon: '🗣️', qs: [
    { p: 'idiomas.alemao', l: 'Alemão hoje', t: 'choice', o: NIV, help: 'Não sabe seu nível? Marque "Não sei" e faça um teste grátis (ex.: o do Goethe-Institut) depois.' },
    { p: 'idiomas.alemao_meta', l: 'Meta de alemão antes de ir', t: 'choice', o: NIV, nsl: 'Ainda não sei' },
    { p: 'idiomas.ingles', l: 'Inglês hoje', t: 'choice', o: NIV },
    { p: 'idiomas.certificados', l: 'Certificados que já tem (opcional)', t: 'text' },
  ] },
  { id: 'D', title: 'Objetivo', icon: '🧭', qs: [
    { p: 'objetivo.rota', l: 'O que pretende fazer?', t: 'choice', o: [['estudo', 'Estudar (Studienkolleg / faculdade)'], ['ausbildung', 'Ausbildung (formação paga)'], ['chancenkarte', 'Chancenkarte (procurar emprego)'], ['bluecard', 'Trabalhar com diploma (Blue Card)'], ['fachkraft', 'Trabalhar com formação reconhecida'], ['workingholiday', 'Working Holiday'], ['aupair', 'Au-pair'], ['sprachkurs', 'Curso de alemão lá'], ['selbststaendig', 'Abrir negócio / freelancer'], ['studienplatzsuche', 'Ir procurar faculdade lá'], ['ausbildungsplatzsuche', 'Ir procurar Ausbildung lá'], ['anerkennungspartnerschaft', 'Reconhecer o diploma trabalhando'], ['familia', 'Morar com cônjuge/família'], ['decidindo', 'Ainda estou decidindo']], ns: false, help: 'Não sabe qual combina? Marque "Ainda estou decidindo": a tela de Rotas mostra as mais perto do seu perfil.' },
    { p: 'objetivo.chegada', l: 'Quando quer chegar na Alemanha?', t: 'month', nsl: 'Ainda não sei', help: 'Sem data, o app não calcula quanto guardar por mês nem a linha do tempo (dá para pôr depois).' },
    { p: 'objetivo.trabalho_inicial', l: 'Quando chegar, o que você quer?', t: 'choice', o: [['qualquer', 'Qualquer emprego que aparecer (para começar e juntar dinheiro)'], ['minha_area', 'Só emprego na minha área']], nsl: 'Ainda não sei', help: 'Com "qualquer emprego", o ranking procura onde estrangeiros conseguem emprego com mais facilidade e onde há vagas sem exigir formação, e conta o salário mínimo da lei. Sem resposta, vale "qualquer emprego" para Working Holiday e Au-pair.' },
    { p: 'objetivo.aceita', l: 'O que aceita fazer no começo?', t: 'text' },
    { p: 'objetivo.salario_desejado', l: 'Quanto quer ganhar por mês no começo (€ bruto, antes dos impostos)?', t: 'number', min: 0, max: 30000, nsl: 'Ainda não sei', help: 'O app compara com o salário mediano de quem tem a sua formação em cada cidade e com o salário mínimo de vistos como a Blue Card. Não muda a nota das cidades.' },
  ] },
  { id: 'E', title: 'Dinheiro', icon: '💶', qs: [
    { p: 'financeiro.reserva_brl', l: 'Quanto já tem guardado (R$)', t: 'number', min: 0 },
    { p: 'financeiro.aporte_brl', l: 'Quanto consegue guardar por mês (R$)', t: 'number', min: 0 },
    { p: 'financeiro.crescimento_pct', l: 'Quanto esse valor pode crescer por ano (%)', t: 'number', min: 0, max: 200, help: 'Ex.: aumento de salário. É uma suposição sua; se não souber, 0 é o mais seguro.' },
    { p: 'financeiro.renda_brl', l: 'Renda mensal (R$) — opcional', t: 'number', min: 0 },
    { p: 'financeiro.dividas_brl', l: 'Dívidas (R$) — opcional', t: 'number', min: 0 },
    { p: 'financeiro.ajuda_familia', l: 'Ajuda da família? (opcional)', t: 'text' },
    { p: 'financeiro.risco', l: 'Tolerância a risco', t: 'choice', o: [['baixo', 'Baixa: quero folga'], ['medio', 'Média'], ['alto', 'Alta: vou com o mínimo']], nsl: 'Não sei (uso média)' },
    { p: 'financeiro.bolsa', l: 'Vai buscar bolsa de estudo?', t: 'choice', o: SN, nsl: 'Talvez' },
  ] },
  { id: 'F', title: 'Estilo de vida', icon: '🌲', qs: [
    { p: 'estilo.tamanho', l: 'Tamanho de cidade que prefere', t: 'choice', o: [['grande', 'Grande (100 mil+)'], ['media', 'Média (20–100 mil)'], ['pequena', 'Pequena (até 20 mil)'], ['tanto_faz', 'Tanto faz']], nsl: 'Ainda não sei' },
    { p: 'estilo.clima_pref', l: 'Clima: o que pesa mais para você?', t: 'choice', o: [['menos_frio', 'Inverno menos frio'], ['sol', 'Mais dias de sol'], ['frio', 'Gosto de frio e neve'], ['tanto_faz', 'Tanto faz']], nsl: 'Não sei', help: 'Usa as médias oficiais do serviço de meteorologia alemão (DWD) de cada cidade.' },
    { p: 'estilo.clima', l: 'Algo mais sobre clima (opcional)', t: 'text' },
    { p: 'estilo.natureza', l: 'Natureza perto é importante?', t: 'choice', o: [[true, 'Sim'], ['tanto_faz', 'Tanto faz'], [false, 'Não']] },
    { p: 'estilo.noite', l: 'Vida noturna é importante?', t: 'choice', o: [[true, 'Sim'], ['tanto_faz', 'Tanto faz'], [false, 'Não']] },
    { p: 'estilo.comunidade_br', l: 'Quer comunidade brasileira por perto?', help: 'Ainda não há dado aberto de brasileiros por cidade; o ranking usa a % de estrangeiros como sinal de ambiente internacional.', t: 'choice', o: [[true, 'Sim'], ['tanto_faz', 'Tanto faz'], [false, 'Não']] },
    { p: 'estilo.transporte', l: 'Como prefere se locomover?', help: 'Muda o peso de "Transporte e serviços perto" no ranking: ônibus, bicicleta ou a pé pesam mais; carro pesa menos.', t: 'choice', o: [['bicicleta', 'Bicicleta'], ['transporte', 'Transporte público'], ['a_pe', 'A pé'], ['carro', 'Carro'], ['misto', 'Um pouco de tudo']] },
    { p: 'estilo.remoto', l: 'Vai trabalhar remoto?', t: 'choice', o: [[true, 'Sim'], ['parcial', 'Em parte'], [false, 'Não']], nsl: 'Ainda não sei' },
  ] },
  { id: 'G', title: 'Moradia', icon: '🏠', qs: [
    { p: 'moradia.tipo', l: 'Tipo de moradia', t: 'choice', o: [['wg', 'WG (apartamento compartilhado)'], ['residencia', 'Residência estudantil'], ['ape', 'Apê sozinho'], ['casa', 'Casa em cidade pequena'], ['barato', 'O que for mais barato']], nsl: 'Ainda não sei' },
    { p: 'moradia.mobiliado', l: 'Precisa ser mobiliado?', t: 'choice', o: [[true, 'Sim'], ['tanto_faz', 'Tanto faz'], [false, 'Não']] },
    { p: 'moradia.orcamento_eur', l: 'Orçamento de aluguel por mês (€)', t: 'number', min: 0, help: 'Referência: quarto em WG custa uns 510 € na média do país (inverno 2026/27). O ranking baixa a nota das cidades onde o quarto (ou o apê de 40 m², se você marcou apê) passa deste valor.' },
  ] },
  { id: 'H', title: 'Documentos', icon: '📄', qs: [
    { p: 'documentos.passaporte_validade', l: 'Validade do passaporte', t: 'month', nsl: 'Não tenho / não sei' },
    { p: 'documentos.certidoes', l: 'Certidões (nascimento etc.) atualizadas?', t: 'choice', o: SN },
    { p: 'documentos.antecedentes', l: 'Antecedentes criminais emitidos?', t: 'choice', o: SN },
    { p: 'documentos.apostila', l: 'Documentos já apostilados?', t: 'choice', o: SN },
    { p: 'documentos.traducao', l: 'Traduções juramentadas feitas?', t: 'choice', o: SN },
    { p: 'documentos.cnh', l: 'Tem CNH?', t: 'choice', o: SN, ns: false },
  ] },
  { id: 'I', title: 'Prioridades', icon: '⚖️', help: 'De 0 (não importa) a 10 (muito importante). Vira o peso do ranking de cidades.', qs: [
    { p: 'prioridades.custo', l: 'Custo baixo', t: 'range' },
    { p: 'prioridades.emprego', l: 'Facilidade de arrumar emprego', t: 'range', help: 'Se você quer "qualquer emprego" ao chegar (Working Holiday e Au-pair), o app conta este peso como no mínimo 8.' },
    { p: 'prioridades.salario', l: 'Salário (o que sobra depois do aluguel)', t: 'range', help: 'Sem mexer aqui, vale o mesmo peso que o maior entre custo e emprego: cidade barata com salário baixo não ganha só por ser barata.' },
    { p: 'prioridades.transporte', l: 'Transporte público e serviços perto', t: 'range', help: 'Sem mexer aqui: peso 7 se você prefere ônibus, bicicleta ou ir a pé; 2 se prefere carro; 4 se não disse (bloco F).' },
    { p: 'prioridades.internacional', l: 'Ambiente internacional (muitos estrangeiros)', t: 'range', help: 'Sem mexer aqui: peso 6 se quer comunidade brasileira por perto, 1 se não quer, 3 se tanto faz (bloco F).' },
    { p: 'prioridades.universidade', l: 'Universidades', t: 'range' },
    { p: 'prioridades.moradia', l: 'Facilidade de moradia', t: 'range' },
    { p: 'prioridades.clima', l: 'Clima', t: 'range' },
    { p: 'prioridades.comunidade', l: 'Comunidade brasileira', t: 'range' },
    { p: 'prioridades.seguranca', l: 'Segurança', t: 'range' },
    { p: 'prioridades.cultura', l: 'Vida cultural', t: 'range' },
    { p: 'prioridades.pet', l: 'Bom para animais', t: 'range' },
    { p: 'prioridades.aeroporto', l: 'Aeroporto perto', t: 'range' },
  ] },
  { id: 'J', title: 'Este projeto', icon: '🛠️', qs: [
    { p: 'projeto.horas_dia', l: 'Quantas horas por dia consegue dedicar ao plano?', t: 'number', min: 0, max: 24 },
    { p: 'projeto.primeiro', l: 'O que quer ver pronto primeiro?', t: 'choice', o: [['simulador', 'Quanto juntar e em quanto tempo'], ['cidades', 'Qual cidade'], ['rotas', 'Qual visto'], ['checklists', 'O que fazer']], nsl: 'Tanto faz' },
  ] },
];

// lacunas do perfil: perguntas importantes sem resposta
export const NS_VALUE = 'nao_sei';
// texto do "Não sei" de cada pergunta (ou null quando não faz sentido)
export const nsLabel = q => (q.ns === false || q.t === 'range' || q.t === 'text' ? null : q.nsl || 'Não sei');

export const KEY_FIELDS = ['pessoal.idade', 'formacao.nivel', 'idiomas.alemao', 'idiomas.ingles', 'objetivo.rota', 'objetivo.chegada', 'financeiro.reserva_brl', 'financeiro.aporte_brl', 'estilo.tamanho'];
