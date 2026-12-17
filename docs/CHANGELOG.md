# Changelog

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
