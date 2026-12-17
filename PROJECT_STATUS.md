# PROJECT_STATUS — Wegweiser

Atualizado: 2026-12-17 · Skill: Software Lab · Versão: 0.7.0 · Repo: https://github.com/RickDevDadz7/wegweiser (público)

## Pronto [V]
- Motores com testes (43/43): poupança, custos, ranking (com área de trabalho), rotas, linha do tempo, validade, estimativa de WG.
- 0.7.0: modo "qualquer emprego no começo" (Working Holiday/Au-pair): emprego de entrada por distrito e salário mínimo da lei.
- 0.6.1: aviso de empate no topo do ranking e teste com salário 20% menor.
- 0.6.0: aluguel de contrato novo, salário líquido 2026, transporte e serviços, ambiente internacional, câmbio em cenários, Chancenkarte com 12 critérios, atualização silenciosa.
- 0.5.3: salário desejado no perfil (comparação no Plano e pista nos vistos com salário mínimo).
- 0.5.2: quanto cada área paga no país (setor parecido, Destatis abr/2025). Entgeltatlas da BA recusa acesso de fora (403).
- 0.5.1: salário por distrito (BBSR/INKAR) e critério "Salário menos aluguel"; TI por distrito pelo INKAR em todos os 400 distritos.
- 0.5.0: Plano com "Resposta direta" (onde morar, quanto guardar, por mês), Rotas com "Seu caminho", provas de dinheiro aceitas pela embaixada no Brasil, Working Holiday corrigido (1.326 €).
- Camada Base: 10.943 municípios (Destatis 30/09/2026 + Wikidata) com clima DWD (10.939), aluguel Zensus 2022 (9.589) e desemprego BA nov/2026 (401 distritos). `build-base.py` repetível (~25 s).
- Camada Detalhe: 11 cidades, 10 com preço de quarto em WG (Leipzig ainda sem).
- 19 rotas para a Alemanha com fonte (Working Holiday, Au-pair, curso de alemão, estudo, Ausbildung, Chancenkarte, Blaue Karte, Fachkraft, TI sem diploma, voluntariado, negócio próprio, família, cidadania etc.). 56 fontes, 23 valores oficiais. `validate-data.mjs` OK.
- Visual 0.2.0: 12 paisagens SVG (dia/noite) que trocam por página; botão sol/lua com transição em círculo (View Transitions). Testado no navegador do app em 375 px, 18 telas sem erro de JS.
- Atualização automática do site: service worker testado no Brave sem janela (0.1.0). Parte Android: Capgo OTA + Releases (igual ao TAIREN).

## Chave do APK [V]
- Arquivo e senha ficam **fora do repo** em `~/.config/wegweiser-chave/` (`wegweiser.jks` + `senha.txt`). Guarde uma cópia (pendrive/nuvem privada): sem ela, um APK futuro não instala por cima.
- No GitHub, como segredos: `WEGWEISER_KS_B64` e `WEGWEISER_KS_PASS`.

## Decisões pendentes do Rick [T]
1. Licença MIT para o código (proposta; arquivo LICENSE já no repo — trocar se quiser outra).
2. Fazer a entrevista no app (Fase 0) com os dados reais — fica só no celular.

## Próximas ondas de dados
Feito na 0.4.0: aluguel por município (Zensus por grade), clima (DWD), desemprego por distrito (BA). Em espera: empregados e contratações por profissão em cada distrito (BA, Regionalreport, 401 arquivos; o portal limita acessos com 429, então `scripts/baixar-empregos.py` vai devagar e continua de onde parou; depois `python3 scripts/build-base.py`). Falta: desemprego direto da API da BA, vagas abertas por cidade (API Jobsuche deu 403), serviços (OSM), comunidade brasileira (estatística de estrangeiros), Ausländerbehörde, animais (MAPA/UE), mercados/telefonia/bancos, Onda 1 completa (16 capitais + 300 mil+ + cidades universitárias). Rotas: conferir salário mínimo 2026 de TI sem diploma, regras de trabalho do curso de alemão e da busca de vaga de faculdade.
