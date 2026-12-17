# Wegweiser — o guia do sonho alemão

> *Wegweiser* = placa de sinalização, em alemão. **by Riktarov**

Guia interativo que descobre seu perfil por entrevista e mostra, com números que têm fonte e data: **quanto juntar, em quanto tempo, qual visto combina, quais cidades olhar e o que fazer** até chegar na Alemanha.

**English summary:** Wegweiser is a lightweight offline-first web app (plus an Android wrapper) that helps Brazilians plan a move to Germany: savings simulator with scenarios, cost builder, explainable ranking of all ~10,900 German municipalities from open official data, visa-route checker, timeline and checklists. Every number carries source, date and confidence. Not legal advice.

## O que tem (v0.1.0)
- **Entrevista A–J** (pessoal, formação, idiomas, objetivo, dinheiro, estilo de vida, moradia, documentos, prioridades, projeto). O perfil fica **só no seu aparelho**.
- **Simulador de poupança**: meses até a meta, data, quanto guardar por mês para a data-alvo, 3 cenários e gráfico.
- **Montador de custos** por rota e cidade, mostrando se cada número é oficial, calculado, seu ou faltando.
- **Cidades**: ranking explicável de **todos os 10.943 municípios** (Camada Base: Destatis + Wikidata) + Camada Detalhe (Berlim, Munique, Leipzig), comparador.
- **19 rotas para a Alemanha**: Chancenkarte, Working Holiday, Au-pair, estudo, Ausbildung, curso de alemão, Blaue Karte, Fachkraft, TI sem diploma, voluntariado, negócio próprio, família, cidadania por descendência e mais — atende / falta / incerto, sem prometer aprovação.
- **Visual**: paisagens da Alemanha desenhadas (dia e noite) que trocam por página; botão sol/lua com transição em círculo.
- Linha do tempo, checklists, vida diária, fontes e dados, impressão/PDF.
- **Atualização automática** igual ao TAIREN (veja abaixo). Funciona offline.

## Como rodar no PC
```bash
cd ~/projetos/wegweiser
python3 -m http.server 8765
```
Abra http://localhost:8765 (no celular, na mesma rede: `http://IP-do-PC:8765`).

```bash
npm test                          # 19 testes dos motores (Node, sem instalar nada)
node scripts/validate-data.mjs    # falha se algum dado não tiver fonte, data ou confiança
python3 scripts/build-base.py --baixar   # refaz a Camada Base com dados novos
```

## Atualização automática
- **Site (GitHub Pages):** o service worker confere a versão no servidor a cada abertura; quando chega versão nova, o app recarrega sozinho (nunca no meio de uma digitação).
- **App Android:** o GitHub Actions monta o APK e um pacote `wegweiser-web.zip` com as telas a cada push. O app instalado baixa esse pacote sozinho (plugin Capgo, sem servidor pago) e troca na próxima vez que abrir. Só quando muda a parte nativa (`scripts/apk-min.txt`) é preciso instalar o APK de novo.

## Estrutura
```
index.html, sw.js, manifest.webmanifest
assets/   css e ícones           js/        app, dados, perfil, atualização, telas
js/engine motores (poupança, custos, ranking, rotas, linha do tempo, validade)
data/     JSON com fonte + schema/ + sources.json + meta.json
scripts/  build-base.py, validate-data.mjs, build-www.mjs, make-icons.py
tests/    testes dos motores     docs/      METHODOLOGY, DATA_POLICY, CHANGELOG
```

## Aviso legal
O Wegweiser **não é aconselhamento jurídico, financeiro ou migratório**. Regras e valores mudam: confirme sempre com o consulado, a Ausländerbehörde ou um profissional. Nenhum resultado significa "você será aprovado".

## Contribuir com dados
Todo valor novo precisa de fonte (em `data/sources.json`), data da coleta e confiança; rode `node scripts/validate-data.mjs` antes de mandar. Regras em [docs/DATA_POLICY.md](docs/DATA_POLICY.md).

## Licença
Código: MIT. Dados: com atribuição às fontes, respeitando a licença de cada uma.
