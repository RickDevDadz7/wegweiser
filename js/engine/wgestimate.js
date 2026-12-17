// Estimativa do preço de quarto em WG para cidades sem pesquisa própria.
// Reta calculada NA HORA com as cidades que têm preço de WG pesquisado (detail.json) contra o aluguel
// de contrato novo por m² (anúncios, BBSR/INKAR) da mesma cidade: R² 0,93 contra 0,78 com o Zensus 2022. Nada fixo no código: mudou a pesquisa, muda a reta.
export function fitWg(points) {
  const p = points.filter(x => Number.isFinite(x.m2) && Number.isFinite(x.wg));
  if (p.length < 5) return null;
  const n = p.length, mx = p.reduce((s, x) => s + x.m2, 0) / n, my = p.reduce((s, x) => s + x.wg, 0) / n;
  const sxx = p.reduce((s, x) => s + (x.m2 - mx) ** 2, 0), sxy = p.reduce((s, x) => s + (x.m2 - mx) * (x.wg - my), 0);
  if (!sxx) return null;
  const b = sxy / sxx, a = my - b * mx;
  const erros = p.map(x => Math.abs(x.wg - (a + b * x.m2)));
  const sst = p.reduce((s, x) => s + (x.wg - my) ** 2, 0), sse = erros.reduce((s, e) => s + e * e, 0);
  return { a, b, n, erroMax: Math.max(...erros), r2: sst ? 1 - sse / sst : null, min: Math.min(...p.map(x => x.wg)), m2min: Math.min(...p.map(x => x.m2)), m2max: Math.max(...p.map(x => x.m2)) };
}

// valor arredondado a 10 €; nunca abaixo do quarto mais barato pesquisado (a reta não vale muito fora da faixa)
export function estimateWg(fit, m2) {
  if (!fit || !Number.isFinite(m2)) return null;
  return Math.max(fit.min, Math.round((fit.a + fit.b * m2) / 10) * 10);
}
