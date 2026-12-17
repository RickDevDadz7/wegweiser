# Changelog

## 0.7.0 — 2026-12-17
- feat: modo **"qualquer emprego no começo"** para quem chega sem formação (Working Holiday e Au-pair entram nele sozinhos; nas outras rotas é uma pergunta nova no bloco D). O ranking deixa de procurar cidade para TI e procura onde é mais fácil começar:
  - quantos estrangeiros em idade de trabalhar têm emprego com carteira no distrito (BBSR/INKAR 2023);
  - que parte das vagas abertas não pede formação (BA via INKAR);
  - desemprego e parte dos empregos de nível ajudante.
  Quem vai estudar TI depois ainda ganha um pequeno peso (15%) pelos empregos de TI.
- feat: o salário desse modo é o **salário mínimo da lei** (13,90 €/h em 2026; 14,60 €/h a partir de 1º/1/2027, pela data de chegada do perfil), 40 h por semana, em líquido, menos o quarto. O peso do emprego é no mínimo 8 e o do salário cai pela metade, para não contar o aluguel duas vezes.
- feat: página da cidade e comparação mostram estrangeiros empregados e vagas sem formação.
- feat: o Plano deixa claro, nesse modo, que o salário é o mínimo e mostra o salário da área só "mais para a frente".
- data: 3 indicadores novos do INKAR por distrito (400): emprego de estrangeiros, vagas sem formação e empregos de ajudante.
- test: 43 testes.

## 0.6.1 — 2026-12-17
- feat: o Plano e o Painel avisam quando o topo é um **empate** (cidades a até 3 pontos da primeira) e dizem quais continuam no topo se o salário de quem chega for 20% menor que a mediana. É um teste de "e se", não um dado.
- test: 41 testes.

## 0.6.0 — 2026-12-17
- fix: **atualização em silêncio**. A versão nova entra sozinha quando o app vai para o fundo, sem cartão nem aviso. O cartão só aparece quando é preciso instalar o APK de novo. No site, a página recarrega sem mostrar mensagem.
- feat: **aluguel de contrato novo** em todas as cidades: anúncios do distrito (BBSR/INKAR, 2024), ajustados pelo município com o Zensus 2022. Em Berlim, por exemplo, é ~17 €/m² contra 7,82 €/m² dos contratos antigos. O custo de moradia e o "salário menos aluguel" passam a usar esse valor.
- feat: a estimativa do quarto em WG agora usa o aluguel de contrato novo: R² 0,93 (antes 0,78), erro máximo ~64 € (antes ~180 €).
- feat: o ranking usa o **tipo de moradia** e o **orçamento** do bloco G (quarto em WG ou apê de 40 m²). A nota cai quando passa do orçamento.
- feat: **salário líquido** estimado para 2026: imposto de renda do § 32a EStG, previdência, saúde (taxa extra média 2,9%), desemprego e seguro de cuidados, com fonte oficial para cada valor. O "salário menos aluguel" e o Plano usam o líquido.
- feat: critério novo **Transporte e serviços perto**: ônibus/trem frequente, mercado e clínico geral a até 1 km, minutos até a estação IC/ICE (BBSR/INKAR, por município). O peso segue o bloco F (carro pesa menos).
- feat: critério novo **Ambiente internacional** (% de estrangeiros no distrito). É só um sinal e não conta brasileiros.
- feat: o Plano mostra o total a guardar com o euro 10% e 20% mais caro e 10% mais barato.
- feat: Chancenkarte com os **12 critérios de pontos da lei** (§ 20b e anexo do AufenthG): idade, inglês C1, experiência, profissão em falta, estadia anterior e alemão A2. Pergunta nova no bloco A.
- feat: a página da cidade ganhou um bloco de transporte e serviços (incluindo internet de 100 Mbit/s) e mostra o aluguel novo e os estrangeiros. A comparação também.
- data: 9 fontes novas (leis e tabelas de 2026). Base de 2,1 MB para 2,5 MB.
- test: 40 testes.

## 0.5.3 — 2026-12-17
- feat: **salário desejado** no perfil (bloco D, opcional, € bruto por mês). Fica como comparação e não muda a nota das cidades:
  - no Plano, mostra quanto o valor está acima ou abaixo da mediana de quem tem a sua formação na cidade escolhida;
  - nos vistos com salário mínimo (Blaue Karte e profissionais experientes), vira uma pista ("parece encaminhado" / "pode faltar"). O status continua "incerto", porque quem decide é a oferta de emprego. Na Blaue Karte, o limite menor (45.934,20 €/ano) só vale para TI; nas outras áreas a pista usa 50.700 €.
- test: 37 testes.

## 0.5.2 — 2026-12-17
- feat: **quanto a sua área paga no país**: para cada uma das 14 áreas, o salário médio do setor mais parecido (Destatis, abril/2025, tempo integral). Ex.: TI ("Information und Kommunikation") paga em média 6.141 €/mês, 28% acima da média de todos os setores (4.784 €). Aparece no Plano, junto do salário da cidade, e na página de cada cidade. O app avisa que parte da diferença vem de quanta gente com diploma o setor tem, e não transforma isso em salário de TI por cidade.
- data: salário por profissão e estado (Entgeltatlas da BA) **não entrou**: com a sua permissão, a API foi testada, mas a BA recusa acessos de fora do site dela (403 na chave e no token). O portal de estatística da BA também segue respondendo 429.
- test: 36 testes.

## 0.5.1 — 2026-12-17
- feat: **salário** por distrito em todas as cidades (400 de 401 distritos): salário mediano bruto/mês de tempo integral de todos os empregos, de quem tem formação profissional (técnico/Ausbildung) e de quem tem diploma (BBSR/INKAR com dados da BA, dez/2023, licença dl-de/by-2-0).
- feat: novo critério do ranking **"Salário menos aluguel"**: o salário que vale para a sua formação, menos o aluguel de 50 m². O peso padrão é o maior entre custo e emprego, para que cidade barata com salário baixo não ganhe só por ser barata. Tem controle próprio no bloco I.
- feat: **TI em todos os distritos**: para quem trabalha com TI, a nota de trabalho usa a parte dos empregos do distrito em TI e serviços científicos (BBSR/INKAR, 2023). Antes era "dado incompleto". O texto avisa que a conta junta TI com ciências.
- feat: Plano mostra "Salário lá" e quanto sobra depois do quarto (antes dos impostos); página da cidade e comparação mostram salário e % de TI.
- data: o download por distrito da BA (contratações por profissão) continua bloqueado pelo portal (429). Os 3 distritos que vieram ficam fora da base até a cobertura passar de 90%, para não deixar o ranking desigual.
- infra: o servidor do INKAR usa uma raiz nova da GoDaddy que o sistema ainda não tem. O script usa a versão cruzada oficial (assinada pela raiz G2, já confiável), confere a impressão digital e mantém a verificação ligada.
- test: 35 testes.

## 0.5.0 — 2026-12-17
- feat: **Plano direto** — cartão "Resposta direta" no topo: onde morar (a cidade que mais combina com você, entre as 10.943), qual visto, quanto guardar no total, quanto falta, quanto por mês até a data e em quantos meses você chega no ritmo de hoje.
- feat: o cálculo de custos usa **qualquer cidade**. Sem escolha sua, usa a melhor do ranking. Nas cidades sem pesquisa de WG o quarto é **estimado** pelo aluguel oficial (Zensus 2022), com uma reta calculada na hora com as 10 cidades pesquisadas. A estimativa mostra o erro máximo nessas cidades (~180 €) e pede para conferir. Botão "Calcular meu plano com esta cidade" na página de cada cidade.
- feat: **Rotas — "Seu caminho"**: a rota do plano em destaque, com o que falta, o que conferir, o próximo passo e as provas de dinheiro aceitas. Sugere outra rota só se faltar algo além de dinheiro. Quem marcou "Ainda estou decidindo" passa a ver a rota que mais combina com o perfil (antes era sempre a Chancenkarte).
- feat: **como provar o dinheiro**, por rota, segundo as páginas oficiais das Representações da Alemanha no Brasil (conferidas em 17/12/2026). Na Chancenkarte vale **extrato da sua própria conta** (não precisa pôr tudo na conta bloqueada), além de conta bloqueada, oferta de meio período e declaração de compromisso. Estudo e curso de alemão: conta bloqueada, bolsa ou declaração de compromisso (sem extrato).
- fix: **Working Holiday** com os valores da embaixada no Brasil: 442 €/mês × 3 meses = 1.326 €, mais 1.140 € sem hospedagem paga e 750 € sem passagem de volta (antes: 600 € × 4, valor de outra embaixada).
- fix: "Ir procurar faculdade lá" agora tem valor: 1.091 €/mês (13.092 €/ano), fonte da embaixada no Brasil.
- feat: entrevista pergunta **a área de trabalho** (14 áreas, ligadas aos grupos de profissão da BA). Se a área não for marcada, o app dá um palpite pelo que você escreveu (ex.: "Python" → TI) e avisa que é palpite.
- feat (preparado): nota de "Mercado de trabalho" **pela sua área**: contratações em 12 meses no distrito e na região (30 km), parte da área nos empregos e desemprego. Fonte: Regionalreport über Beschäftigte da BA, por distrito. O download é lento porque o portal limita os acessos, então os números entram na 0.5.1. Até lá a nota usa desemprego e distância e avisa que falta o dado da área.
- test: 32 testes (áreas iguais no app e no script, nota de emprego por área, estimativa de WG, provas de dinheiro com fonte, Working Holiday 1.326 €).

## 0.4.1 — 2026-12-17
- fix: o aviso de atualização mostrava o número do build do GitHub ("versão 3", "usar versão 3") em vez da versão do app. Agora o GitHub publica a versão junto (`versao: 0.4.1`) e o aviso e a tela Sobre mostram "Nova versão do Wegweiser: 0.4.1 · Você está na 0.4.0" e o botão "Usar a 0.4.1". O build fica só como número interno em Sobre.

## 0.4.0 — 2026-12-17
- data: clima de 10.939 cidades (DWD, médias 1991–2020 da estação mais perto: temperatura do ano, de janeiro e julho, sol, chuva, dias de calor e de geada).
- data: aluguel frio médio por m² de 9.589 cidades (Zensus 2022, quadrículas de 1 km juntadas por cidade; conferido: até ~2% do número oficial de Berlim, Munique, Frankfurt e Stuttgart).
- data: desemprego dos 401 distritos, novembro de 2026 (Statistik der BA, lida em arbeitslosenzahlen.de porque o portal da BA bloqueou acesso automático; conferido por amostra com relatórios regionais).
- data: preço de quarto em WG de 10 cidades (WG-Gesucht/MMI inverno 2026/27 e texto de imprensa do empirica): Hamburgo, Colônia, Frankfurt, Bonn, Freiburg, Siegen, Greifswald e Wolfsburg entraram. Munique corrigida para 12,89 €/m² (a VDIV tinha escrito 12,98). 6 fontes novas (56).
- feat: ranking com 3 critérios novos de verdade: custo (aluguel do Zensus), mercado de trabalho (desemprego 60% + cidade grande perto 40%) e clima pela sua preferência. Página da cidade com cartão de clima e aluguel/desemprego com fonte.
- feat: entrevista com "Não sei" em quase toda pergunta (também em números e datas), mais opções (namorando, pós-graduação, "tanto faz", "em parte", "a pé", "o que for mais barato", 4 rotas novas no objetivo) e pergunta nova de clima. "Não sei" não conta como lacuna e vira "incerto" nos vistos.
- perf: ranking 12× mais rápido (formatador de número criado uma vez só).
- test: 28 testes (5 novos).

## 0.3.0 — 2026-12-17
- fix: tabelas (custos, comparar, fontes) piscavam — a animação das estrelas usava a classe `tw`, já usada nas tabelas. Agora `sc-tw`.
- fix: retângulo ao tocar nos botões no Android (tap highlight) removido; botões afundam de leve ao tocar.
- feat: cada cidade mostra em linguagem simples por que ganhou a nota (✓ o que ajudou, ✗ o que atrapalhou); "Como a nota é feita" explica que hoje só 4 critérios têm dado para todas as cidades.
- feat: Berlim deixa de parecer recomendação: o painel mostra "Custos calculados com: Berlim (padrão)"; o Plano explica por que só Berlim, Munique e Leipzig têm aluguel pesquisado e ganha "Outra cidade (eu digito o aluguel)".
- ui: painel mais curto (pendências juntas num item que abre, 3 vistos e 3 cidades), filtros de cidades em 2 colunas, nomes sem jargão ("Dados da cidade", "Pesquisa detalhada").

## 0.2.0 — 2026-12-17
- feat: 19 rotas para a Alemanha (antes 4): Working Holiday, Au-pair, curso de alemão, busca de vaga de faculdade e de Ausbildung, Fachkraft, profissional experiente, TI sem diploma, parceria de reconhecimento, pesquisa, voluntariado, negócio próprio/freelancer, reunião familiar, cidadania alemã por descendência e cidadania europeia. Agrupadas por tipo, cada uma abre e fecha.
- feat: paisagens da Alemanha desenhadas em SVG (6 de dia, 6 de noite) que trocam conforme a página: castelo nos Alpes, lago alpino, vale do Reno / catedral de Colônia, Portão de Brandemburgo, Floresta Negra / mercado de Natal, porto de Hamburgo. À noite: céu estrelado, lua e neve caindo.
- feat: botão sol/lua — o círculo nasce no botão e se abre até trocar a tela inteira de tema (View Transitions; com alternativa para navegadores sem suporte). O tema escolhido fica salvo.
- feat: entrevista pergunta ascendência alemã, cônjuge na Alemanha, Working Holiday já usado e anos de experiência em TI.
- data: 22 fontes novas (50 no total) e 6 valores oficiais novos (Working Holiday 600 €/mês por 4 meses, mesada de au-pair 280 €, 1.091 € de curso de alemão e busca de Ausbildung, 45.630 € e 55.770 € de salário mínimo).
- test: 22 testes (3 novos: Working Holiday, todas as rotas com fonte e categoria, custos de 4 meses).

## 0.1.0 — 2026-12-17 (MVP, local, ainda não publicado)
- feat: app PWA mobile-first (HTML/CSS/JS puros, sem framework), tema claro/escuro, visual de placa de sinalização alemã.
- feat: entrevista A–J dentro do app; perfil só no aparelho; exportar/importar `profile.json`.
- feat: simulador de poupança com 3 cenários, gráfico SVG e "quanto guardar por mês"; montador de custos com origem de cada número.
- feat: ranking explicável dos 10.943 municípios (Camada Base) + Camada Detalhe de Berlim, Munique e Leipzig; comparador de até 3 cidades.
- feat: 4 rotas de visto (Chancenkarte, estudo, Ausbildung, Blue Card) com atende/falta/incerto; linha do tempo; checklists; vida diária; fontes e dados.
- feat: atualização automática igual ao TAIREN (service worker no site; Capgo OTA + GitHub Releases no APK).
- data: 17 valores oficiais com fonte e data; catálogo com 28 fontes; pipeline Destatis + Wikidata.
- test: 19 testes dos motores; validador de dados.
