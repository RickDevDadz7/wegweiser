# Changelog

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
