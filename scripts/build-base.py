#!/usr/bin/env python3
"""Camada Base: gera data/cities/base.json com TODOS os municípios da Alemanha.

Fontes (abertas, nada digitado à mão):
  - Destatis, Gemeindeverzeichnis (GV-ISys), Quartalsausgabe: nome, código, estado, distrito,
    população, área, densidade, coordenadas do centro e grau de urbanização.
  - Wikidata (CC0): aeroportos alemães com >= 1 milhão de passageiros/ano e Hochschulen.

Uso:
  python3 scripts/build-base.py            # usa o cache se existir
  python3 scripts/build-base.py --baixar   # baixa as fontes de novo

Campos que ainda não têm fonte aberta automatizada (aluguel por município, clima, desemprego,
serviços, internet, transporte, comunidade brasileira) ficam null e baixam o data_completeness.
"""
import json
import math
import os
import sys
import urllib.parse
import urllib.request
from datetime import date

sys.path.insert(0, os.path.dirname(__file__))
import xlsx  # noqa: E402

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(RAIZ, 'scripts', 'cache')
SAIDA = os.path.join(RAIZ, 'data', 'cities', 'base.json')
UA = 'wegweiser-build/0.1 (open data pipeline)'

GV_URL = ('https://www.destatis.de/DE/Themen/Laender-Regionen/Regionales/Gemeindeverzeichnis/'
          'Administrativ/Archiv/GVAuszugQ/AuszugGV3QAktuell.xlsx?__blob=publicationFile&v=22')
GV_PAGE = ('https://www.destatis.de/DE/Themen/Laender-Regionen/Regionales/Gemeindeverzeichnis/'
           'Administrativ/Archiv/GVAuszugQ/AuszugGV3QAktuell.html')
SPARQL = 'https://query.wikidata.org/sparql'
Q_AIRPORTS = '''SELECT ?a ?aLabel ?iata ?coord (MAX(?p) AS ?pax) WHERE {
 ?a wdt:P17 wd:Q183; wdt:P238 ?iata; wdt:P625 ?coord; wdt:P3872 ?p.
 FILTER NOT EXISTS { ?a wdt:P576 ?end }
 SERVICE wikibase:label { bd:serviceParam wikibase:language "de". } }
GROUP BY ?a ?aLabel ?iata ?coord HAVING (MAX(?p) >= 1000000)'''
Q_UNIS = '''SELECT DISTINCT ?u ?uLabel ?coord WHERE {
 VALUES ?t { wd:Q3918 wd:Q875538 wd:Q1371037 wd:Q15936437 wd:Q1336920 wd:Q2467461 wd:Q902104 wd:Q38723 }
 ?u wdt:P31 ?t; wdt:P17 wd:Q183; wdt:P625 ?coord.
 FILTER NOT EXISTS { ?u wdt:P576 ?end }
 SERVICE wikibase:label { bd:serviceParam wikibase:language "de". } }'''

# campos planejados por município (o completeness conta sobre todos eles)
CAMPOS_PLANEJADOS = ['populacao', 'area', 'coordenadas', 'urbanizacao', 'cidade_grande', 'aeroporto',
                     'universidade', 'aluguel_m2', 'quarto_wg', 'clima', 'desemprego', 'servicos',
                     'internet', 'transporte', 'comunidade_brasileira']


def baixar(url, destino, params=None, accept=None):
    if params:
        url = url + '?' + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={'User-Agent': UA, **({'Accept': accept} if accept else {})})
    with urllib.request.urlopen(req, timeout=120) as r, open(destino, 'wb') as f:
        f.write(r.read())
    print('baixado:', os.path.basename(destino))


def km(lat1, lon1, lat2, lon2):
    p = math.pi / 180
    a = (math.sin((lat2 - lat1) * p / 2) ** 2
         + math.cos(lat1 * p) * math.cos(lat2 * p) * math.sin((lon2 - lon1) * p / 2) ** 2)
    return 12742 * math.asin(math.sqrt(a))


def ponto(wkt):  # "Point(lon lat)"
    lon, lat = wkt[wkt.index('(') + 1:-1].split()
    return float(lat), float(lon)


def num(s, conv=float):
    s = (s or '').replace(',', '.').strip()
    try:
        return conv(float(s)) if s else None
    except ValueError:
        return None


def main():
    os.makedirs(CACHE, exist_ok=True)
    gv = os.path.join(CACHE, 'gv.xlsx')
    ap = os.path.join(CACHE, 'airports.json')
    un = os.path.join(CACHE, 'unis.json')
    forcar = '--baixar' in sys.argv
    if forcar or not os.path.exists(gv):
        baixar(GV_URL, gv)
    if forcar or not os.path.exists(ap):
        baixar(SPARQL, ap, {'query': Q_AIRPORTS}, 'application/sparql-results+json')
    if forcar or not os.path.exists(un):
        baixar(SPARQL, un, {'query': Q_UNIS}, 'application/sparql-results+json')
    hoje = date.today().isoformat()
    datas = {k: date.fromtimestamp(os.path.getmtime(p)).isoformat() for k, p in (('gv', gv), ('ap', ap), ('un', un))}

    # --- municípios (Satzart 60) + nomes de estados (10) e distritos (40)
    estados, distritos, munis, titulo = {}, {}, [], ''
    for r in xlsx.rows(gv):
        r = r + [''] * (20 - len(r))
        if not titulo and r[0].startswith('Gemeinden'):
            titulo = r[0]
        if r[0] == '10':
            estados[r[2]] = r[7]
        elif r[0] == '40':
            distritos[r[2] + r[3] + r[4]] = r[7]
        elif r[0] == '60':
            lat, lon = num(r[15]), num(r[14])
            munis.append({
                'ags': r[2] + r[3] + r[4] + r[6], 'nome': r[7], 'uf': r[2], 'kreis': r[2] + r[3] + r[4],
                'area': num(r[8]), 'pop': num(r[9], int), 'dens': num(r[12], int),
                'lat': lat, 'lon': lon, 'urb': num(r[18], int),
            })
    print('municípios:', len(munis), '| estados:', len(estados), '|', titulo)

    # --- aeroportos (um por item; Basel-Mulhouse aparece com 3 códigos)
    aeros = {}
    for b in json.load(open(ap))['results']['bindings']:
        a = b['a']['value']
        if a not in aeros:
            lat, lon = ponto(b['coord']['value'])
            aeros[a] = {'iata': b['iata']['value'], 'nome': b['aLabel']['value'], 'lat': lat, 'lon': lon,
                        'pax': int(float(b['pax']['value']))}
    aeros = list(aeros.values())
    unis = {}
    for b in json.load(open(un))['results']['bindings']:
        if b['u']['value'] not in unis:
            lat, lon = ponto(b['coord']['value'])
            unis[b['u']['value']] = {'nome': b['uLabel']['value'], 'lat': lat, 'lon': lon}
    unis = list(unis.values())
    grandes = [m for m in munis if (m['pop'] or 0) >= 100000 and m['lat'] is not None]
    print('aeroportos:', len(aeros), '| hochschulen:', len(unis), '| großstädte:', len(grandes))

    linhas = []
    for m in munis:
        tem = {'populacao': m['pop'] is not None, 'area': m['area'] is not None,
               'coordenadas': m['lat'] is not None, 'urbanizacao': m['urb'] is not None}
        gc = ga = gu = None
        nu25 = None
        if m['lat'] is not None:
            d, g = min((km(m['lat'], m['lon'], c['lat'], c['lon']), c) for c in grandes)
            gc = (g['nome'].split(',')[0], round(d))
            d, a = min(((km(m['lat'], m['lon'], x['lat'], x['lon']), i) for i, x in enumerate(aeros)))
            ga = (aeros[a]['iata'], round(d))
            dists = [km(m['lat'], m['lon'], u['lat'], u['lon']) for u in unis]
            gu = round(min(dists), 1)
            nu25 = sum(1 for x in dists if x <= 25)
        tem.update({'cidade_grande': gc is not None, 'aeroporto': ga is not None, 'universidade': gu is not None})
        comp = round(100 * sum(tem.values()) / len(CAMPOS_PLANEJADOS))
        linhas.append([m['ags'], m['nome'], m['uf'], m['kreis'], m['pop'], m['area'], m['dens'],
                       m['lat'], m['lon'], m['urb'],
                       gc[0] if gc else None, gc[1] if gc else None,
                       ga[0] if ga else None, ga[1] if ga else None,
                       gu, nu25, comp])

    fonte_gv = {'source_id': 'destatis-gv', 'retrieved_at': datas['gv'], 'confidence': 'high', 'estimated': False}
    base = {
        'schema': 'base-cities/1',
        'generated_at': hoje,
        'note': 'Gerado por scripts/build-base.py. Não editar à mão.',
        'titulo_fonte': titulo,
        'campos_planejados': CAMPOS_PLANEJADOS,
        'fields': ['ags', 'nome', 'uf', 'kreis', 'pop', 'area_km2', 'dens', 'lat', 'lon', 'urb',
                   'gc_nome', 'gc_km', 'aero_iata', 'aero_km', 'uni_km', 'uni_25km', 'completeness'],
        'field_meta': {
            'ags': {**fonte_gv, 'unit': 'Amtlicher Gemeindeschlüssel'},
            'nome': fonte_gv, 'uf': fonte_gv, 'kreis': fonte_gv,
            'pop': {**fonte_gv, 'unit': 'habitantes', 'notes': 'Bevölkerung 31.12.2025, base Zensus 2022'},
            'area_km2': {**fonte_gv, 'unit': 'km²'},
            'dens': {**fonte_gv, 'unit': 'hab/km²'},
            'lat': {**fonte_gv, 'notes': 'centro geográfico do município'}, 'lon': fonte_gv,
            'urb': {**fonte_gv, 'notes': 'Grad der Verstädterung: 1 densa, 2 média, 3 baixa'},
            'gc_nome': {'source_id': 'destatis-gv', 'retrieved_at': datas['gv'], 'confidence': 'medium',
                        'estimated': True, 'notes': 'calculado: cidade >= 100 mil hab mais próxima, em linha reta'},
            'gc_km': {'source_id': 'destatis-gv', 'retrieved_at': datas['gv'], 'confidence': 'medium', 'unit': 'km',
                      'estimated': True, 'notes': 'distância em linha reta entre centros (não é distância de estrada)'},
            'aero_iata': {'source_id': 'wikidata', 'retrieved_at': datas['ap'], 'confidence': 'medium', 'estimated': True,
                          'notes': 'aeroportos na Alemanha com >= 1 milhão de passageiros/ano segundo o Wikidata'},
            'aero_km': {'source_id': 'wikidata', 'retrieved_at': datas['ap'], 'confidence': 'medium', 'unit': 'km',
                        'estimated': True, 'notes': 'linha reta'},
            'uni_km': {'source_id': 'wikidata', 'retrieved_at': datas['un'], 'confidence': 'medium', 'unit': 'km',
                       'estimated': True, 'notes': 'Hochschule mais próxima (universidade, FH, TU, artes) no Wikidata'},
            'uni_25km': {'source_id': 'wikidata', 'retrieved_at': datas['un'], 'confidence': 'medium', 'unit': 'Hochschulen',
                         'estimated': True, 'notes': 'quantas Hochschulen a até 25 km'},
            'completeness': {'source_id': 'wegweiser', 'retrieved_at': hoje, 'confidence': 'high', 'unit': '%',
                             'notes': 'campos com dado / campos planejados'},
        },
        'estados': estados,
        'distritos': distritos,
        'aeroportos': [{k: a[k] for k in ('iata', 'nome', 'pax')} for a in sorted(aeros, key=lambda a: -a['pax'])],
        'rows': linhas,
    }
    os.makedirs(os.path.dirname(SAIDA), exist_ok=True)
    with open(SAIDA, 'w', encoding='utf-8') as f:
        json.dump(base, f, ensure_ascii=False, separators=(',', ':'))
    print('ok:', SAIDA, round(os.path.getsize(SAIDA) / 1024), 'KB,', len(linhas), 'municípios')


if __name__ == '__main__':
    main()
