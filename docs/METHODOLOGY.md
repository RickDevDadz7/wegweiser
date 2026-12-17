# Metodologia — como os números e rankings são calculados

## 1. Camada Base (todos os municípios)
`scripts/build-base.py` gera `data/cities/base.json` sem digitação manual:

| Campo | Fonte | Como |
|---|---|---|
| nome, AGS, estado, distrito, população, área, densidade, coordenadas, urbanização | Destatis, Gemeindeverzeichnis (3º tri/2026; população de 31/12/2025 com base no Zensus 2022) | lido da planilha oficial (registros "Satzart 60") |
| cidade grande mais próxima | cálculo | município ≥ 100 mil hab. mais perto, em linha reta (haversine) |
| aeroporto | Wikidata | aeroportos na Alemanha com ≥ 1 milhão de passageiros/ano; linha reta |
| Hochschule | Wikidata | universidades, FH, TU, escolas de artes; mais perto + quantas a até 25 km |
| `completeness` | cálculo | campos com dado ÷ 15 campos planejados |

Campos planejados ainda sem fonte aberta automatizada: aluguel por município, quarto em WG, clima, desemprego, serviços, internet, transporte, comunidade brasileira. Eles ficam `null` e baixam a completude (hoje ~47% na base).

## 2. Camada Detalhe
`data/cities/detail.json`, pesquisada à mão (Onda 1 começou com Berlim, Munique e Leipzig). Cada campo é um valor com fonte; sem fonte = `null` + `"unknown"`.

## 3. Ranking de cidades
Para cada critério com peso > 0 no seu perfil (Bloco I), o motor dá uma nota de 0 a 1 e o motivo:

| Critério | Nota |
|---|---|
| Custo de moradia | (900 − preço do quarto em WG) ÷ 600, entre 0 e 1. Só onde há Camada Detalhe |
| Mercado de trabalho (proxy) | 1 − km até cidade de 100 mil+ ÷ 80. É um **proxy** até entrar o dado de desemprego |
| Universidades | 0,6 × (1 − km até a Hochschule ÷ 40) + 0,4 × min(Hochschulen a 25 km ÷ 10, 1) |
| Aeroporto | 1 − km ÷ 150 |
| Tamanho | tabela pela sua preferência (grande 100 mil+, média 20–100 mil, pequena até 20 mil) |
| Clima, comunidade, segurança, cultura, pet, moradia | sem dado ainda → "sem dado" (não entram na conta) |

- **Nota bruta** = média ponderada só dos critérios que têm dado naquela cidade.
- **Penalidade de dado pobre** = 0,7 + 0,3 × completude. **Nota final** = bruta × penalidade.
- Filtro "só dados confiáveis" (ligado por padrão): completude ≥ 45% (todos os campos centrais da base presentes).
- Toda linha do ranking mostra a completude e, ao abrir "Por que essa nota?", o peso, a nota e o motivo de cada critério.

## 4. Montador de custos
`data/costs/items.json`: cada item é **oficial** (`ref` → `official.json`), **calculado** (ex.: comprovação = valor mensal da rota × 12; Kaution = 3 × aluguel, teto legal do § 551 BGB, marcado como estimado) ou **seu** (você digita). Item sem valor fica "faltando" e o app avisa que a meta está abaixo do real.

Meta = custos de "antes de ir" + "ao chegar" (a comprovação financeira entra, porque precisa estar junta antes do visto, mesmo voltando para você depois).

## 5. Simulador de poupança
- Mês a mês: guardado += aporte; o aporte cresce `crescimento%` ao ano (aplicado por mês).
- Meta em R$ no mês m = meta € × (1 + folga%) × câmbio × (1 + inflação%)^(m/12).
- "Quanto guardar por mês": busca binária no aporte até bater a meta no prazo.
- Cenários (suposições, não dados): otimista = câmbio 5% melhor; realista; pessimista = câmbio 10% pior, custos 15% acima e visto 2 meses atrasado.
- Câmbio: taxa de referência do BCE do dia (api.frankfurter.dev); sem internet, a última salva ou a de reserva com data.

## 6. Rotas de visto
Cada requisito tem uma regra (`check`) que compara o seu perfil: **atende**, **falta** ou **incerto** (falta informação ou depende de terceiros). Pontos da Chancenkarte: só os critérios conferidos em fonte; os demais aparecem como "ver fonte". O app nunca diz "aprovado".

## 7. Linha do tempo
Marcos calculados de trás pra frente a partir da data de chegada. Os prazos são **sugestões editáveis**, exceto os que têm fonte (ex.: Anmeldung em até 2 semanas, § 17 BMG).

## 8. Validade dos dados
Cada valor tem `retrieved_at` e `ttl_days` (câmbio 1 dia, regras oficiais 90–365 dias, leis 730). Passou do prazo → aparece "vencido" e entra no alerta do painel.
