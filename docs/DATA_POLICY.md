# Política de dados

1. **Zero número inventado.** Todo valor tem `value`, `unit`, `currency`, `source_id`, `retrieved_at`, `confidence` (`high` | `medium` | `low`) e `notes`. Nome e link da fonte ficam no catálogo `data/sources.json` (referenciados por `source_id`, para não repetir o mesmo link 30 vezes). Sem fonte confiável: `value: null` + `status: "unknown"`, e o app mostra "dado incompleto".
2. **Valores oficiais** (taxas, Sperrkonto, Blue Card, Deutschlandticket, Rundfunkbeitrag, regras de caução, animais…) só de fonte oficial, com `verify_before_use: true`. O app mostra a data da coleta ao lado.
3. **Validade:** `ttl_days` por valor. Câmbio 1 dia; custos 90; regras oficiais 90–365; leis 730.
4. **Validação obrigatória:** `node scripts/validate-data.mjs` falha se faltar fonte, data ou confiança, se uma fonte citada não existir no catálogo ou se a base tiver menos de 10 mil municípios. Roda no GitHub Actions antes de publicar.
5. **Direitos:** guardamos fatos + link, com texto próprio. Fontes pagas ou protegidas (ex.: empirica) servem só como conferência, citadas, sem copiar tabela.
6. **Licenças das fontes:** Destatis (uso com citação), Wikidata (CC0), BCE (dados públicos), leis em gesetze-im-internet.de. Ver `data/sources.json`.
7. **Privacidade:** o perfil fica no navegador (localStorage) ou em `profile.json` local, que está no `.gitignore`. Nada do perfil vai para servidor. Só `profile.example.json` (sem dados reais) fica no repositório.
8. **Rastreabilidade da Camada Base:** `base.json` guarda `field_meta` por campo (fonte, data, confiança, se é estimado) e é sempre gerado por script repetível (`python3 scripts/build-base.py --baixar`).
