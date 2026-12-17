"""Dados extras por município para a Camada Base (chamado por build-base.py).

- Clima (DWD, médias 1991–2020): estação mais próxima de cada município.
  Fonte: opendata.dwd.de/climate_environment/CDC/observations_germany/climate/multi_annual/mean_91-20/
- Aluguel (Zensus 2022, aluguel frio médio por m² em quadrículas de 1 km): cada quadrícula vai para o
  município cujo centro está mais perto (dentro do raio aproximado do município); média ponderada
  pelo número de apartamentos. É uma ESTIMATIVA (o Zensus não publica essa tabela por município em
  arquivo aberto) e é de maio/2022 — serve para comparar cidades, não para saber o preço de hoje.
"""
import json
import math
import os
import urllib.request

DWD = 'https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/multi_annual/mean_91-20/'
CLIMA = {  # arquivo DWD -> coluna (Jan, Jul, Jahr)
    'Temperatur': ('t_jan', 't_jul', 't_ano'),
    'Sonnenscheindauer': (None, None, 'sol_h'),
    'Niederschlag': (None, None, 'chuva_mm'),
    'Heissetage': (None, None, 'dias_quentes'),
    'Frosttage': (None, None, 'dias_geada'),
}
ZENSUS_MIETE = 'https://www.destatis.de/static/DE/zensus/gitterdaten/Durchschnittliche_Nettokaltmiete_und_Anzahl_der_Wohnungen.zip'


def km(lat1, lon1, lat2, lon2):
    p = math.pi / 180
    a = 0.5 - math.cos((lat2 - lat1) * p) / 2 + math.cos(lat1 * p) * math.cos(lat2 * p) * (1 - math.cos((lon2 - lon1) * p)) / 2
    return 12742 * math.asin(math.sqrt(a))


def _num(s):
    s = s.strip().replace(',', '.')
    try:
        return float(s)
    except ValueError:
        return None


def baixar_dwd(cache, forcar=False):
    os.makedirs(cache, exist_ok=True)
    for nome in CLIMA:
        for suf in ('', '_Stationsliste'):
            arq = os.path.join(cache, f'{nome}_1991-2020{suf}.txt')
            if forcar or not os.path.exists(arq):
                urllib.request.urlretrieve(DWD + f'{nome}_1991-2020{suf}.txt', arq)


def _ler_dwd(cache, nome):
    est = {}
    with open(os.path.join(cache, f'{nome}_1991-2020_Stationsliste.txt'), encoding='latin-1') as f:
        next(f)
        for ln in f:
            c = ln.split(';')
            if len(c) >= 4 and c[0].strip().isdigit():
                est[c[0].strip()] = (c[1].strip(), float(c[2]), float(c[3]))
    vals = {}
    with open(os.path.join(cache, f'{nome}_1991-2020.txt'), encoding='latin-1') as f:
        cab = [x.strip() for x in next(f).split(';')]
        ij, il, ia = cab.index('Jan.'), cab.index('Jul.'), cab.index('Jahr')
        for ln in f:
            c = ln.split(';')
            sid = c[0].strip()
            if sid in est and len(c) > ia:
                v = (_num(c[ij]), _num(c[il]), _num(c[ia]))
                if v[2] is not None:
                    vals[sid] = v
    return [(est[s][1], est[s][2], est[s][0], v) for s, v in vals.items()]


class _Grade:
    """índice espacial simples (células de ~0,25°) para achar o ponto mais perto rápido."""
    def __init__(self, pts, passo=0.25):
        self.p, self.passo, self.g = pts, passo, {}
        for i, (la, lo, *_) in enumerate(pts):
            self.g.setdefault((int(la // passo), int(lo // passo)), []).append(i)

    def perto(self, la, lo, anel_max=8):
        ci, cj = int(la // self.passo), int(lo // self.passo)
        melhor = None
        for r in range(anel_max + 1):
            for i in range(ci - r, ci + r + 1):
                for j in range(cj - r, cj + r + 1):
                    if max(abs(i - ci), abs(j - cj)) != r:
                        continue
                    for k in self.g.get((i, j), ()):
                        d = km(la, lo, self.p[k][0], self.p[k][1])
                        if melhor is None or d < melhor[0]:
                            melhor = (d, k)
            if melhor and melhor[0] < r * self.passo * 70:  # já não há nada mais perto em anéis de fora
                break
        return melhor


def clima(munis, cache):
    """devolve {ags: {t_jan, t_jul, t_ano, sol_h, chuva_mm, dias_quentes, dias_geada, estacao, km}}"""
    out = {m['ags']: {} for m in munis}
    for nome, (cj, cl, ca) in CLIMA.items():
        pts = _ler_dwd(cache, nome)
        g = _Grade(pts)
        for m in munis:
            if m['lat'] is None:
                continue
            r = g.perto(m['lat'], m['lon'])
            if r is None or r[0] > 40:  # estação longe demais: não usa
                continue
            d, k = r
            _, _, est, (vj, vl, va) = pts[k]
            o = out[m['ags']]
            if cj: o[cj] = vj
            if cl: o[cl] = vl
            o[ca] = va
            if nome == 'Temperatur':
                o['estacao'], o['km'] = est, round(d, 1)
    return out


# --- ETRS89-LAEA (EPSG:3035), fórmulas da EPSG Guidance Note 7-2
_A, _E2 = 6378137.0, 0.0066943800229
_E = math.sqrt(_E2)


def _q(phi):
    s = math.sin(phi)
    return (1 - _E2) * (s / (1 - _E2 * s * s) - (1 / (2 * _E)) * math.log((1 - _E * s) / (1 + _E * s)))


_P0, _L0 = math.radians(52), math.radians(10)
_QP, _Q0 = _q(math.pi / 2), _q(_P0)
_B0 = math.asin(_Q0 / _QP)
_RQ = _A * math.sqrt(_QP / 2)
_D = _A * (math.cos(_P0) / math.sqrt(1 - _E2 * math.sin(_P0) ** 2)) / (_RQ * math.cos(_B0))


def laea(lat, lon):
    phi, lam = math.radians(lat), math.radians(lon)
    b = math.asin(_q(phi) / _QP)
    B = _RQ * math.sqrt(2 / (1 + math.sin(_B0) * math.sin(b) + math.cos(_B0) * math.cos(b) * math.cos(lam - _L0)))
    x = 4321000 + B * _D * math.cos(b) * math.sin(lam - _L0)
    y = 3210000 + (B / _D) * (math.cos(_B0) * math.sin(b) - math.sin(_B0) * math.cos(b) * math.cos(lam - _L0))
    return x, y


def aluguel(munis, csv_1km):
    """devolve {ags: (aluguel_m2, n_apartamentos, n_quadriculas)} — estimativa por quadrículas de 1 km."""
    centros = []
    for m in munis:
        if m['lat'] is None or not m['area']:
            continue
        x, y = laea(m['lat'], m['lon'])
        raio = max(1.0, 1.15 * math.sqrt(m['area'] / math.pi)) + 0.7  # km; +0,7 = meia diagonal da quadrícula
        centros.append((x, y, raio, m['ags']))
    passo = 10000
    idx = {}
    for i, (x, y, *_r) in enumerate(centros):
        idx.setdefault((int(x // passo), int(y // passo)), []).append(i)
    soma = {}
    with open(csv_1km, encoding='utf-8-sig') as f:
        cab = next(f).strip().split(';')
        ix, iy, im, iw = cab.index('x_mp_1km'), cab.index('y_mp_1km'), cab.index('durchschnMieteQM'), cab.index('AnzahlWohnungen')
        for ln in f:
            c = ln.rstrip('\n').split(';')
            m2 = _num(c[im])  # decimal com vírgula: "7,82"
            ns = c[iw].replace(',', '').replace('.', '').strip()  # milhar com vírgula: "1,000" = mil
            n = int(ns) if ns.isdigit() else 0
            if m2 is None or not n:
                continue
            x, y = float(c[ix]), float(c[iy])
            gi, gj = int(x // passo), int(y // passo)
            melhor = None
            for i in range(gi - 2, gi + 3):
                for j in range(gj - 2, gj + 3):
                    for k in idx.get((i, j), ()):
                        cx, cy, raio, ags = centros[k]
                        d = math.hypot(x - cx, y - cy) / 1000
                        if d <= raio and (melhor is None or d < melhor[0]):
                            melhor = (d, ags)
            if melhor:
                s = soma.setdefault(melhor[1], [0.0, 0.0, 0])
                s[0] += m2 * n
                s[1] += n
                s[2] += 1
    return {ags: (round(a / n, 2), int(n), q) for ags, (a, n, q) in soma.items() if n >= 30}


# --- desemprego por distrito (Kreis): Statistik der BA, mês mais recente, lido das páginas de
#     arbeitslosenzahlen.de (que reproduzem a tabela da BA; o portal da BA recusou acesso automático)
ALO_SITE = 'https://arbeitslosenzahlen.de/arbeitslosenquote/'
LAENDER = {'01': 'schleswig-holstein', '02': 'hamburg', '03': 'niedersachsen', '04': 'bremen',
           '05': 'nordrhein-westfalen', '06': 'hessen', '07': 'rheinland-pfalz', '08': 'baden-wuerttemberg',
           '09': 'bayern', '10': 'saarland', '11': 'berlin', '12': 'brandenburg', '13': 'mecklenburg-vorpommern',
           '14': 'sachsen', '15': 'sachsen-anhalt', '16': 'thueringen'}


def _norm(s):
    import re
    s = s.lower()
    for a, b in (('ä', 'ae'), ('ö', 'oe'), ('ü', 'ue'), ('ß', 'ss')):
        s = s.replace(a, b)
    s = re.sub(r'\(stadt\)|,.*$|\bstaedteregion\b|\bregionalverband\b|\blandkreis\b|\bkreis\b|\bstadtkreis\b', ' ', s)
    s = re.sub(r'\bi\.\s*d\.\s*', 'id', s)
    s = re.sub(r'[^a-z0-9]+', '', s)
    return s


def _tabelas(arq):
    import html as H
    import re
    t = open(arq, encoding='utf-8', errors='ignore').read()
    out = []
    for tb in re.findall(r'<table.*?</table>', t, flags=re.S):
        linhas = []
        for tr in re.findall(r'<tr.*?</tr>', tb, flags=re.S):
            cel = [re.sub(r'\s+', ' ', H.unescape(re.sub(r'<[^>]+>', ' ', c))).strip()
                   for c in re.findall(r'<t[dh][^>]*>(.*?)</t[dh]>', tr, flags=re.S)]
            linhas.append([c for c in cel if c])
        out.append(linhas)
    return out


def _pct(s):
    return _num(s.replace('%', '').replace(' ', ''))


def desemprego(cache, distritos_tipo, forcar=False):
    """distritos_tipo: {kreis: (nome, tipo_GV)}. Devolve ({kreis: (quota, arbeitslose)}, {uf: quota}, mes, nao_casados)."""
    import time
    os.makedirs(cache, exist_ok=True)
    porkreis, poruf, mes, falta = {}, {}, None, []
    for uf, slug in LAENDER.items():
        arq = os.path.join(cache, slug + '.html')
        if forcar or not os.path.exists(arq):
            req = urllib.request.Request(ALO_SITE + slug, headers={'User-Agent': 'wegweiser-build/0.4 (open data pipeline)'})
            with urllib.request.urlopen(req, timeout=60) as r, open(arq, 'wb') as f:
                f.write(r.read())
            time.sleep(3)
        tabs = _tabelas(arq)
        serie = next((t for t in tabs if t and t[0] and t[0][0] == 'Monat'), None)
        if serie and len(serie) > 1:
            mes = mes or serie[1][0]
            poruf[uf] = _pct(serie[1][1])
        kreise = next((t for t in tabs if t and len(t[0]) > 1 and t[0][1].startswith('Kreis')), None)
        cand = {k: v for k, v in distritos_tipo.items() if k.startswith(uf)}
        if len(cand) == 1:  # cidade-estado (Berlim, Hamburgo)
            porkreis[next(iter(cand))] = (poruf.get(uf), None)
            continue
        for row in (kreise or [])[1:]:
            nome, q, n = row[1], _pct(row[2]), _num(row[4].replace('.', '')) if len(row) > 4 else None
            cidade = '(Stadt)' in nome or not any(w in nome for w in ('Landkreis', 'Kreis', 'kreis', 'Regionalverband', 'Städteregion'))
            alvo = _norm(nome)
            achou = [k for k, (nm, tp) in cand.items() if _norm(nm) == alvo]
            if len(achou) > 1:
                achou = [k for k in achou if (distritos_tipo[k][1] in ('41', '42')) == cidade] or achou
            if len(achou) == 1:
                porkreis[achou[0]] = (q, int(n) if n is not None else None)
            else:
                falta.append((uf, nome, achou))
    return porkreis, poruf, mes, falta


# ---------------------------------------------------------------- empregos por área (BA, Regionalreport über Beschäftigte)
# mesmas áreas de js/engine/jobs.js (o teste confere que batem)
AREAS = {
    'ti': ['43'], 'saude': ['81', '82'], 'educacao': ['83', '84'], 'engenharia': ['25', '26', '27'],
    'construcao': ['31', '32', '33', '34'], 'industria': ['21', '22', '23', '24', '28'], 'logistica': ['51', '52'],
    'comercio': ['61', '62'], 'hotelaria': ['29', '63'], 'escritorio': ['71', '72', '73'], 'midia': ['92', '93', '94'],
    'ciencia': ['41', '42', '91'], 'servicos': ['53', '54'], 'agro': ['11', '12'],
}


def empregos(munis, arq, raio_km=30):
    """Lê scripts/cache/bst/empregos.json (baixar-empregos.py) e devolve o bloco 'empregos' da base:
    por distrito e área [empregados, contratações em 4 trimestres, contratações na região até raio_km].
    Soma de grupos com algum valor em sigilo ('*') vira None (nunca chute)."""
    if not os.path.exists(arq):
        return None
    d = json.load(open(arq))
    # centro de cada distrito = média dos municípios ponderada pela população
    cen = {}
    for m in munis:
        if m['lat'] is None or not m.get('pop'):
            continue
        c = cen.setdefault(m['kreis'], [0.0, 0.0, 0])
        c[0] += m['lat'] * m['pop']; c[1] += m['lon'] * m['pop']; c[2] += m['pop']
    cen = {k: (a / p, b / p) for k, (a, b, p) in cen.items() if p}

    def soma(v, cods, i):
        xs = [v.get(c, [None, None])[i] for c in cods if c in v]
        return None if not xs or any(x is None for x in xs) else sum(xs)
    kre, nac_e, nac_t = {}, {a: 0 for a in AREAS}, {a: 0 for a in AREAS}
    for k, v in d['kreise'].items():
        tot = v.get('tot', [None, None])
        linha = {'tot': tot}
        for a, cods in AREAS.items():
            linha[a] = [soma(v, cods, 0), soma(v, cods, 1)]
            if linha[a][0] is not None and tot[0]:
                nac_e[a] += linha[a][0]; nac_t[a] += tot[0]
        kre[k] = linha
    # região: soma das contratações dos distritos com centro até raio_km (inclui o próprio)
    for k, linha in kre.items():
        if k not in cen:
            continue
        viz = [x for x in kre if x in cen and km(*cen[k], *cen[x]) <= raio_km]
        for a in AREAS:
            vs = [kre[x][a][1] for x in viz]
            linha[a].append(None if any(x is None for x in vs) else sum(vs))
    return {'mes': d['mes'], 'raio_km': raio_km, 'areas': AREAS, 'kreise': kre,
            'nacional': {a: round(nac_e[a] / nac_t[a], 5) for a in AREAS if nac_t[a]},
            'faltam': sorted(d.get('falhas', {}))}
