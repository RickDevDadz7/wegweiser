#!/usr/bin/env python3
"""Baixa o Regionalreport über Beschäftigte (BA) de cada distrito e guarda, para TODAS as profissões
(KldB 2010, os 37 grupos de 2 dígitos, ex.: 43 = Informatik/TI, 81 = saúde):
  - empregados com carteira (SvB) no distrito (local de trabalho), março do ano;
  - contratações (begonnene Beschäftigungsverhältnisse) nos últimos 4 trimestres.
Saída: scripts/cache/bst/empregos.json (o build-base.py lê). Vai devagar (20 s entre arquivos; 15 min de pausa
se o portal responder 429; distritos mais populosos primeiro) e apaga o xlsx depois de ler.
Uso: python3 scripts/baixar-ti.py [AAAAMM]   (padrão 202603)
"""
import json, os, sys, time, urllib.request, urllib.error
sys.path.insert(0, os.path.dirname(__file__))
import xlsx  # noqa: E402

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(RAIZ, 'scripts', 'cache', 'bst')
MES = sys.argv[1] if len(sys.argv) > 1 else '202603'
URL = 'https://statistik.arbeitsagentur.de/Statistikdaten/Detail/{m}/iiia6/beschaeftigung-reg-bst-reg/bst-reg-{k}-0-{m}-xlsx.xlsx?__blob=publicationFile&v=1'
UA = 'wegweiser-build/0.5 (open data pipeline)'


def val(x):
    """célula da BA -> número; '*' (sigilo, número muito pequeno) -> None; '-' -> 0."""
    x = (x or '').strip()
    if x in ('-', '–'): return 0
    try: return int(round(float(x)))
    except ValueError: return None


def ler(p):
    """Lê pela POSIÇÃO da coluna (a linha "1 | 2 | 3 …" diz onde fica cada trimestre), para um '*' não empurrar os números."""
    def tab(sheet):
        cols, out = None, {}
        for r in xlsx.rows(p, f'xl/worksheets/{sheet}.xml'):
            cel = [(x or '').strip() for x in r]
            if cols is None:
                if '1' in cel and '2' in cel and '5' in cel and cel.index('2') == cel.index('1') + 1:
                    i = cel.index('1'); cols = [i, i + 1, i + 2, i + 3, i + 4]
                continue
            cod = next((x for x in cel if x), '')
            if cod == 'Insgesamt' and 'tot' not in out: out['tot'] = [val(cel[j]) if j < len(cel) else None for j in cols]
            elif len(cod) == 2 and cod.isdigit() and cod not in out: out[cod] = [val(cel[j]) if j < len(cel) else None for j in cols]
        return out
    est = tab('sheet9')    # Tabelle 2.4: estoque; col "1" = último trimestre
    con = tab('sheet16')   # Tabelle 4.3: contratações; cols "1".."4" = últimos 4 trimestres
    if 'tot' not in est: return None
    def soma(v):
        if not v or any(x is None for x in v[:4]): return None
        return sum(v[:4])
    return {k: [est[k][0], soma(con.get(k))] for k in est}


def main():
    os.makedirs(CACHE, exist_ok=True)
    base = json.load(open(os.path.join(RAIZ, 'data', 'cities', 'base.json')))
    f = base['fields']; ik, ip = f.index('kreis'), f.index('pop')
    pop = {}
    for r in base['rows']: pop[r[ik]] = pop.get(r[ik], 0) + (r[ip] or 0)
    ordem = sorted(base['distritos'], key=lambda k: -pop.get(k, 0))  # distritos mais populosos primeiro
    saida = os.path.join(CACHE, 'empregos.json')
    res = json.load(open(saida)) if os.path.exists(saida) else {'mes': MES, 'kreise': {}, 'falhas': {}}
    for k in ordem:
        if k in res['kreise']: continue
        arq = os.path.join(CACHE, k + '.xlsx')
        esperas = erros = 0
        while True:
            try:
                req = urllib.request.Request(URL.format(m=MES, k=k), headers={'User-Agent': UA})
                with urllib.request.urlopen(req, timeout=90) as r, open(arq, 'wb') as fo: fo.write(r.read())
                v = ler(arq)
                if v: res['kreise'][k] = v; res['falhas'].pop(k, None)
                else: res['falhas'][k] = 'sem tabela'
                break
            except urllib.error.HTTPError as e:
                if e.code == 429 and esperas < 12:
                    esperas += 1; print('429: esperando 15 min', flush=True); time.sleep(900); continue
                res['falhas'][k] = f'HTTP {e.code}'; break
            except Exception as e:  # noqa: BLE001
                erros += 1
                if erros < 3: time.sleep(30); continue
                res['falhas'][k] = str(e)[:80]; break
            finally:
                if os.path.exists(arq): os.remove(arq)
        json.dump(res, open(saida, 'w'))
        v = res['kreise'].get(k)
        print(k, (v or {}).get('tot'), (v or {}).get('43'), res['falhas'].get(k, ''), flush=True)
        time.sleep(20)
    print('fim:', len(res['kreise']), 'ok,', len(res['falhas']), 'falhas', flush=True)


if __name__ == '__main__':
    main()
