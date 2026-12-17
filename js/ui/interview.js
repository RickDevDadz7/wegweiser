// Entrevista (Blocos A a J). Cada pergunta grava num caminho do perfil.
const NIV = [['nenhum', 'Nenhum'], ['A1', 'A1'], ['A2', 'A2'], ['B1', 'B1'], ['B2', 'B2'], ['C1', 'C1'], ['C2', 'C2']];
const SN = [[true, 'Sim'], [false, 'Não']];

export const BLOCKS = [
  { id: 'A', title: 'Pessoal', icon: '👤', qs: [
    { p: 'pessoal.idade', l: 'Sua idade', t: 'number', min: 14, max: 99 },
    { p: 'pessoal.cidadania_ue', l: 'Tem cidadania de algum país da União Europeia (ex.: italiana, portuguesa)?', t: 'choice', o: SN, help: 'Isso muda tudo: cidadão da UE não precisa de visto para morar e trabalhar na Alemanha.' },
    { p: 'pessoal.ascendencia_alema', l: 'Tem pai, mãe ou antepassado alemão?', t: 'choice', o: [[true, 'Sim'], [false, 'Não'], ['nao_sei', 'Não sei']], help: 'Se sim, você talvez já seja alemão (rota de cidadania por descendência).' },
    { p: 'pessoal.wh_usado', l: 'Já fez Working Holiday na Alemanha?', t: 'choice', o: SN },
    { p: 'pessoal.estado_civil', l: 'Estado civil', t: 'choice', o: [['solteiro', 'Solteiro(a)'], ['casado', 'Casado(a) / união estável'], ['outro', 'Outro']] },
    { p: 'pessoal.dependentes', l: 'Filhos ou dependentes que vão junto', t: 'number', min: 0, max: 10 },
    { p: 'pessoal.conjuge_na_alemanha', l: 'Seu cônjuge vai morar (ou já mora) na Alemanha com visto?', t: 'choice', o: [[true, 'Sim'], [false, 'Não']] },
    { p: 'pessoal.parceiro_elegivel', l: 'Se vai com parceiro(a): ele(a) também cumpre os requisitos da Chancenkarte?', t: 'choice', o: [[true, 'Sim'], [false, 'Não / vou sozinho']] },
    { p: 'pessoal.saude', l: 'Alguma necessidade de saúde que pesa na escolha da cidade ou do seguro? (opcional)', t: 'text' },
    { p: 'pessoal.animais.tem', l: 'Vai levar animal de estimação?', t: 'choice', o: SN },
    { p: 'pessoal.animais.descricao', l: 'Se sim: espécie, raça, porte, idade, quantos, vacinas', t: 'text', if: p => p.pessoal.animais.tem },
  ] },
  { id: 'B', title: 'Formação e experiência', icon: '🎓', qs: [
    { p: 'formacao.nivel', l: 'Sua formação mais alta (concluída)', t: 'choice', o: [['medio', 'Ensino médio'], ['tecnico', 'Curso técnico'], ['cursando_superior', 'Superior em andamento'], ['superior', 'Superior completo']] },
    { p: 'formacao.curso', l: 'Qual curso? (e se está terminando, qual)', t: 'text' },
    { p: 'formacao.conclusao', l: 'Quando termina (ou terminou) o curso atual?', t: 'month' },
    { p: 'formacao.reconhecido', l: 'Seu diploma já foi reconhecido na Alemanha (Anerkennung)?', t: 'choice', o: [['sim', 'Sim, total'], ['parcial', 'Parcial'], ['nao', 'Não'], ['nao_sei', 'Não sei']] },
    { p: 'formacao.experiencia_anos', l: 'Anos de experiência na área (nos últimos 5 anos)', t: 'number', min: 0, max: 50 },
    { p: 'formacao.experiencia_ti', l: 'Anos de experiência em TI (nos últimos 7 anos) — 0 se não for da área', t: 'number', min: 0, max: 50 },
    { p: 'formacao.area', l: 'Área de atuação', t: 'text' },
    { p: 'formacao.portfolio', l: 'Portfólio (GitHub, Behance…) — opcional', t: 'text' },
  ] },
  { id: 'C', title: 'Idiomas', icon: '🗣️', qs: [
    { p: 'idiomas.alemao', l: 'Alemão hoje', t: 'choice', o: NIV },
    { p: 'idiomas.alemao_meta', l: 'Meta de alemão antes de ir', t: 'choice', o: NIV },
    { p: 'idiomas.ingles', l: 'Inglês hoje', t: 'choice', o: NIV },
    { p: 'idiomas.certificados', l: 'Certificados que já tem (opcional)', t: 'text' },
  ] },
  { id: 'D', title: 'Objetivo', icon: '🧭', qs: [
    { p: 'objetivo.rota', l: 'O que pretende fazer?', t: 'choice', o: [['estudo', 'Estudar (Studienkolleg / faculdade)'], ['ausbildung', 'Ausbildung (formação paga)'], ['chancenkarte', 'Chancenkarte (procurar emprego)'], ['bluecard', 'Trabalhar com diploma (Blue Card)'], ['fachkraft', 'Trabalhar com formação reconhecida'], ['workingholiday', 'Working Holiday'], ['aupair', 'Au-pair'], ['sprachkurs', 'Curso de alemão lá'], ['selbststaendig', 'Abrir negócio / freelancer'], ['decidindo', 'Ainda estou decidindo']] },
    { p: 'objetivo.chegada', l: 'Quando quer chegar na Alemanha?', t: 'month' },
    { p: 'objetivo.aceita', l: 'O que aceita fazer no começo?', t: 'text' },
  ] },
  { id: 'E', title: 'Dinheiro', icon: '💶', qs: [
    { p: 'financeiro.reserva_brl', l: 'Quanto já tem guardado (R$)', t: 'number', min: 0 },
    { p: 'financeiro.aporte_brl', l: 'Quanto consegue guardar por mês (R$)', t: 'number', min: 0 },
    { p: 'financeiro.crescimento_pct', l: 'Quanto esse valor pode crescer por ano (%)', t: 'number', min: 0, max: 200, help: 'Ex.: aumento de salário. É uma suposição sua.' },
    { p: 'financeiro.renda_brl', l: 'Renda mensal (R$) — opcional', t: 'number', min: 0 },
    { p: 'financeiro.dividas_brl', l: 'Dívidas (R$) — opcional', t: 'number', min: 0 },
    { p: 'financeiro.ajuda_familia', l: 'Ajuda da família? (opcional)', t: 'text' },
    { p: 'financeiro.risco', l: 'Tolerância a risco', t: 'choice', o: [['baixo', 'Baixa: quero folga'], ['medio', 'Média'], ['alto', 'Alta: vou com o mínimo']] },
    { p: 'financeiro.bolsa', l: 'Vai buscar bolsa de estudo?', t: 'choice', o: SN },
  ] },
  { id: 'F', title: 'Estilo de vida', icon: '🌲', qs: [
    { p: 'estilo.tamanho', l: 'Tamanho de cidade que prefere', t: 'choice', o: [['grande', 'Grande (100 mil+)'], ['media', 'Média (20–100 mil)'], ['pequena', 'Pequena'], ['tanto_faz', 'Tanto faz']] },
    { p: 'estilo.clima', l: 'Clima: o que prefere ou não suporta?', t: 'text' },
    { p: 'estilo.natureza', l: 'Natureza perto é importante?', t: 'choice', o: SN },
    { p: 'estilo.noite', l: 'Vida noturna é importante?', t: 'choice', o: SN },
    { p: 'estilo.comunidade_br', l: 'Quer comunidade brasileira por perto?', t: 'choice', o: SN },
    { p: 'estilo.transporte', l: 'Como prefere se locomover?', t: 'choice', o: [['bicicleta', 'Bicicleta'], ['transporte', 'Transporte público'], ['carro', 'Carro']] },
    { p: 'estilo.remoto', l: 'Vai trabalhar remoto?', t: 'choice', o: SN },
  ] },
  { id: 'G', title: 'Moradia', icon: '🏠', qs: [
    { p: 'moradia.tipo', l: 'Tipo de moradia', t: 'choice', o: [['wg', 'WG (apartamento compartilhado)'], ['residencia', 'Residência estudantil'], ['ape', 'Apê sozinho'], ['casa', 'Casa em cidade pequena']] },
    { p: 'moradia.mobiliado', l: 'Precisa ser mobiliado?', t: 'choice', o: SN },
    { p: 'moradia.orcamento_eur', l: 'Orçamento de aluguel por mês (€)', t: 'number', min: 0 },
  ] },
  { id: 'H', title: 'Documentos', icon: '📄', qs: [
    { p: 'documentos.passaporte_validade', l: 'Validade do passaporte', t: 'month' },
    { p: 'documentos.certidoes', l: 'Certidões (nascimento etc.) atualizadas?', t: 'choice', o: SN },
    { p: 'documentos.antecedentes', l: 'Antecedentes criminais emitidos?', t: 'choice', o: SN },
    { p: 'documentos.apostila', l: 'Documentos já apostilados?', t: 'choice', o: SN },
    { p: 'documentos.traducao', l: 'Traduções juramentadas feitas?', t: 'choice', o: SN },
    { p: 'documentos.cnh', l: 'Tem CNH?', t: 'choice', o: SN },
  ] },
  { id: 'I', title: 'Prioridades', icon: '⚖️', help: 'De 0 (não importa) a 10 (muito importante). Vira o peso do ranking de cidades.', qs: [
    { p: 'prioridades.custo', l: 'Custo baixo', t: 'range' },
    { p: 'prioridades.emprego', l: 'Facilidade de arrumar emprego', t: 'range' },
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
    { p: 'projeto.primeiro', l: 'O que quer ver pronto primeiro?', t: 'choice', o: [['simulador', 'Quanto juntar e em quanto tempo'], ['cidades', 'Qual cidade'], ['rotas', 'Qual visto'], ['checklists', 'O que fazer']] },
  ] },
];

// lacunas do perfil: perguntas importantes sem resposta
export const KEY_FIELDS = ['pessoal.idade', 'formacao.nivel', 'idiomas.alemao', 'idiomas.ingles', 'objetivo.rota', 'objetivo.chegada', 'financeiro.reserva_brl', 'financeiro.aporte_brl', 'estilo.tamanho'];
