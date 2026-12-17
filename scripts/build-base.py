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
import extras  # noqa: E402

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
                     'universidade', 'aluguel_m2', 'quarto_wg', 'clima', 'desemprego', 'servicos', 'aluguel_novo', 'transporte', 'estrangeiros', 'emprego_entrada',
                     'internet', 'transporte', 'comunidade_brasileira', 'salario', 'ti_emprego']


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
    estados, distritos, munis, titulo, dist_tipo = {}, {}, [], '', {}
    for r in xlsx.rows(gv):
        r = r + [''] * (20 - len(r))
        if not titulo and r[0].startswith('Gemeinden'):
            titulo = r[0]
        if r[0] == '10':
            estados[r[2]] = r[7]
        elif r[0] == '40':
            distritos[r[2] + r[3] + r[4]] = r[7]
            dist_tipo[r[2] + r[3] + r[4]] = (r[7], r[1])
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

    # --- clima (DWD 1991–2020, estação mais próxima) e aluguel (Zensus 2022, quadrículas de 1 km)
    dwd = os.path.join(CACHE, 'dwd')
    extras.baixar_dwd(dwd, forcar)
    clima = extras.clima(munis, dwd)
    datas['dwd'] = date.fromtimestamp(os.path.getmtime(os.path.join(dwd, 'Temperatur_1991-2020.txt'))).isoformat()
    zcsv = os.path.join(CACHE, 'zensus', 'Zensus2022_Durchschn_Nettokaltmiete_Anzahl_der_Wohnungen_1km-Gitter.csv')
    if not os.path.exists(zcsv):
        import zipfile
        zz = os.path.join(CACHE, 'zensus', 'miete.zip')
        os.makedirs(os.path.dirname(zz), exist_ok=True)
        if not os.path.exists(zz):
            baixar(extras.ZENSUS_MIETE, zz)
        with zipfile.ZipFile(zz) as z:
            n = [x for x in z.namelist() if x.endswith('_1km-Gitter.csv')][0]
            with z.open(n) as a, open(zcsv, 'wb') as b:
                b.write(a.read())
    alug = extras.aluguel(munis, zcsv)
    zzip = os.path.join(CACHE, 'zensus', 'miete.zip')  # data do download (o CSV guarda a data do arquivo original)
    datas['zensus'] = date.fromtimestamp(os.path.getmtime(zzip if os.path.exists(zzip) else zcsv)).isoformat()
    alo, alo_uf, alo_mes, alo_falta = extras.desemprego(os.path.join(CACHE, 'alo'), dist_tipo, forcar)
    datas['alo'] = date.fromtimestamp(os.path.getmtime(os.path.join(CACHE, 'alo', 'bayern.html'))).isoformat()
    print('desemprego:', len(alo), 'distritos,', alo_mes, '| sem casar:', alo_falta)
    emp = extras.empregos(munis, os.path.join(CACHE, 'bst', 'empregos.json'))
    if emp and len(emp['kreise']) < 0.9 * len(distritos):
        print('empregos BA: só', len(emp['kreise']), 'distritos (menos de 90%): fica de fora para não deixar o ranking desigual')
        emp = None
    if emp:
        datas['bst'] = date.fromtimestamp(os.path.getmtime(os.path.join(CACHE, 'bst', 'empregos.json'))).isoformat()
        print('empregos:', len(emp['kreise']), 'distritos | faltam:', emp['faltam'])
    ink = {}
    for g in ('236', '241', '242', '111', '58', '143', '31', '89', '70', '356_GEM', '357_GEM', '368_GEM', '360_GEM', '362_GEM', '553_GEM'):
        f = os.path.join(CACHE, 'inkar', g + '.json')
        if os.path.exists(f):
            ink[g] = json.load(open(f))
            datas['inkar'] = date.fromtimestamp(os.path.getmtime(f)).isoformat()
    print('inkar:', {g: (v['ano'], len(v['valores'])) for g, v in ink.items()})
    def kv(g, k, nd=0):
        v = ink.get(g, {}).get('valores', {}).get(k)
        return None if v is None else round(v, nd) if nd else int(round(v))
    def gv(g, ags, nd=0):  # indicador por município (GEM)
        v = ink.get(g + '_GEM', {}).get('valores', {}).get(ags)
        return None if v is None else round(v, nd) if nd else int(round(v))
    # aluguel de contrato novo: anúncio do distrito (INKAR) x diferença do município dentro do distrito (Zensus)
    zk = {}
    for m in munis:
        a = alug.get(m['ags'])
        if a and a[1]: zk.setdefault(m['kreis'], [0, 0]); zk[m['kreis']][0] += a[0] * a[1]; zk[m['kreis']][1] += a[1]
    def novo(m):
        k = ink.get('58', {}).get('valores', {}).get(m['kreis'])
        if k is None: return None
        a, z = alug.get(m['ags']), zk.get(m['kreis'])
        if not a or not z or not z[1]: return round(k, 1)
        r = a[0] / (z[0] / z[1])
        return round(k * max(0.75, min(1.3, r)), 1)  # limita: o anúncio do distrito pesa mais que o detalhe
    print('clima:', sum(1 for v in clima.values() if 't_ano' in v), '| aluguel zensus:', len(alug))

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
        cl = clima.get(m['ags'], {})
        al = alug.get(m['ags'])
        tem.update({'cidade_grande': gc is not None, 'aeroporto': ga is not None, 'universidade': gu is not None,
                    'clima': 't_ano' in cl, 'aluguel_m2': al is not None,
                    'desemprego': (alo.get(m['kreis']) or (None,))[0] is not None,
                    'salario': kv('236', m['kreis']) is not None, 'ti_emprego': kv('111', m['kreis']) is not None,
                    'aluguel_novo': kv('58', m['kreis']) is not None, 'transporte': gv('368', m['ags']) is not None,
                    'estrangeiros': kv('143', m['kreis']) is not None, 'emprego_entrada': kv('70', m['kreis']) is not None})
        comp = round(100 * sum(tem.values()) / len(CAMPOS_PLANEJADOS))
        linhas.append([m['ags'], m['nome'], m['uf'], m['kreis'], m['pop'], m['area'], m['dens'],
                       m['lat'], m['lon'], m['urb'],
                       gc[0] if gc else None, gc[1] if gc else None,
                       ga[0] if ga else None, ga[1] if ga else None,
                       gu, nu25,
                       cl.get('t_ano'), cl.get('t_jan'), cl.get('t_jul'), cl.get('sol_h'), cl.get('chuva_mm'),
                       cl.get('dias_quentes'), cl.get('dias_geada'), cl.get('estacao'), cl.get('km'),
                       al[0] if al else None, al[1] if al else None,
                       (alo.get(m['kreis']) or (None,))[0],
                       kv('236', m['kreis']), kv('241', m['kreis']), kv('242', m['kreis']), kv('111', m['kreis'], 1),
                       novo(m), kv('58', m['kreis']), kv('143', m['kreis'], 1),
                       kv('70', m['kreis'], 1), kv('31', m['kreis'], 1), kv('89', m['kreis'], 1),
                       gv('356', m['ags']), gv('357', m['ags']), gv('368', m['ags']), gv('360', m['ags']), gv('362', m['ags']), gv('553', m['ags']),
                       comp])

    fonte_gv = {'source_id': 'destatis-gv', 'retrieved_at': datas['gv'], 'confidence': 'high', 'estimated': False}
    base = {
        'schema': 'base-cities/1',
        'generated_at': hoje,
        'note': 'Gerado por scripts/build-base.py. Não editar à mão.',
        'titulo_fonte': titulo,
        'campos_planejados': CAMPOS_PLANEJADOS,
        'fields': ['ags', 'nome', 'uf', 'kreis', 'pop', 'area_km2', 'dens', 'lat', 'lon', 'urb',
                   'gc_nome', 'gc_km', 'aero_iata', 'aero_km', 'uni_km', 'uni_25km',
                   't_ano', 't_jan', 't_jul', 'sol_h', 'chuva_mm', 'dias_quentes', 'dias_geada', 'clima_estacao', 'clima_km',
                   'aluguel_m2', 'aluguel_n', 'desemprego', 'salario_med', 'salario_tec', 'salario_acad', 'ti_pct',
                   'aluguel_novo', 'aluguel_novo_kreis', 'estrang_pct', 'estrang_emp', 'helfer_vagas_pct', 'helfer_emp_pct', 'ice_min', 'polo_min', 'onibus_pct', 'mercado_pct', 'medico_pct', 'internet_pct',
                   'completeness'],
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
            **{k: {'source_id': 'dwd-mean-9120', 'retrieved_at': datas['dwd'], 'confidence': 'high' if k != 'dias_quentes' else 'medium',
                   'estimated': True, 'unit': u,
                   'notes': 'média 1991–2020 da estação do DWD mais próxima (até 40 km); não é medida no centro da cidade'}
               for k, u in (('t_ano', '°C'), ('t_jan', '°C'), ('t_jul', '°C'), ('sol_h', 'horas de sol/ano'),
                            ('chuva_mm', 'mm/ano'), ('dias_quentes', 'dias/ano com máxima >= 30 °C'),
                            ('dias_geada', 'dias/ano com mínima < 0 °C'))},
            'clima_estacao': {'source_id': 'dwd-mean-9120', 'retrieved_at': datas['dwd'], 'confidence': 'high',
                              'notes': 'nome da estação meteorológica usada'},
            'clima_km': {'source_id': 'dwd-mean-9120', 'retrieved_at': datas['dwd'], 'confidence': 'high', 'unit': 'km',
                         'estimated': True, 'notes': 'distância em linha reta do centro do município até a estação'},
            'aluguel_m2': {'source_id': 'zensus2022-miete', 'retrieved_at': datas['zensus'], 'confidence': 'medium',
                           'estimated': True, 'unit': '€/m² (aluguel frio, sem contas)',
                           'notes': 'Zensus 2022 (maio/2022), conferido: fica até ~2% acima do número oficial por cidade (ex.: Berlim 7,82 x 7,67; Munique 12,99 x 12,89). Média dos aluguéis EXISTENTES nas quadrículas de 1 km '
                                    'atribuídas ao município, ponderada por nº de apartamentos. Contratos novos hoje '
                                    'costumam ser bem mais caros. Use para comparar cidades, não como preço atual.'},
            'aluguel_n': {'source_id': 'zensus2022-miete', 'retrieved_at': datas['zensus'], 'confidence': 'medium',
                          'unit': 'apartamentos alugados na amostra', 'notes': 'menos de 30: o valor não é mostrado'},
            'desemprego': {'source_id': 'ba-alo-kreise', 'retrieved_at': datas['alo'], 'confidence': 'medium',
                           'unit': '% (todos os civis economicamente ativos)',
                           'notes': f'taxa de desemprego do DISTRITO (Kreis) inteiro, {alo_mes}. Estatística da BA, lida em '
                                    'arbeitslosenzahlen.de (o portal da BA recusou acesso automático); conferida por amostra '
                                    'com relatórios regionais da BA/IHK. Estrangeiros costumam ter taxa bem maior.'},
            **{k: {'source_id': 'inkar-bbsr', 'retrieved_at': datas.get('inkar'), 'confidence': 'medium',
                   'unit': '€ bruto por mês (mediana, tempo integral)',
                   'notes': f'{q} do DISTRITO (Kreis), dez/{ink.get(g, {}).get("ano")}, no local de trabalho. Dado da '
                            'BA publicado pelo BBSR (INKAR). O valor do país no INKAR (3.888 €) fica ~2% acima do '
                            'oficial da BA (3.796 €): use para comparar cidades. Salário de quem chega costuma ser menor.'}
               for k, g, q in (('salario_med', '236', 'Salário mediano de todos os empregos'),
                               ('salario_tec', '241', 'Salário mediano de quem tem formação profissional (técnico/Ausbildung)'),
                               ('salario_acad', '242', 'Salário mediano de quem tem diploma universitário'))},
            'ti_pct': {'source_id': 'inkar-bbsr', 'retrieved_at': datas.get('inkar'), 'confidence': 'medium',
                       'unit': '% dos empregos com carteira',
                       'notes': f'Parte dos empregos do DISTRITO em profissões de TI e de serviços científicos (BBSR/INKAR, '
                                f'{ink.get("111", {}).get("ano")}). Junta TI com ciências: é um sinal de vagas de TI, não a contagem exata.'},
            'aluguel_novo': {'source_id': 'inkar-bbsr', 'retrieved_at': datas.get('inkar'), 'confidence': 'medium', 'estimated': True,
                             'unit': '€/m² (aluguel frio de contrato novo)',
                             'notes': f'Estimado: aluguel de ANÚNCIO do distrito (BBSR/INKAR, {ink.get("58", {}).get("ano")}, apartamentos '
                                      'anunciados para alugar de novo) ajustado pela diferença do município dentro do distrito no Zensus '
                                      '2022 (no máximo -25% / +30%). É o mais perto do que você vai pagar ao alugar agora.'},
            'aluguel_novo_kreis': {'source_id': 'inkar-bbsr', 'retrieved_at': datas.get('inkar'), 'confidence': 'medium',
                                   'unit': '€/m² (média do distrito, arredondada no INKAR)',
                                   'notes': 'Wiedervermietungsmieten inserierter Wohnungen (Angebotsmieten), BBSR-Wohnungsmarktbeobachtung, via INKAR. '
                                            'O INKAR publica em euros inteiros.'},
            'estrang_pct': {'source_id': 'inkar-bbsr', 'retrieved_at': datas.get('inkar'), 'confidence': 'high', 'unit': '% da população',
                            'notes': f'Estrangeiros no DISTRITO ({ink.get("143", {}).get("ano")}). Sinal de ambiente internacional; não conta brasileiros.'},
            'estrang_emp': {'source_id': 'inkar-bbsr', 'retrieved_at': datas.get('inkar'), 'confidence': 'high',
                            'unit': 'empregados com carteira por 100 estrangeiros em idade de trabalhar',
                            'notes': f'DISTRITO, {ink.get("70", {}).get("ano")}. Mostra o quanto estrangeiros conseguem emprego formal lá: quanto maior, mais fácil entrar no mercado. Inclui quem vive na Alemanha há anos.'},
            'helfer_vagas_pct': {'source_id': 'inkar-bbsr', 'retrieved_at': datas.get('inkar'), 'confidence': 'medium', 'unit': '% das vagas abertas',
                                 'notes': f'DISTRITO, {ink.get("31", {}).get("ano")}. Parte das vagas abertas na BA que não pedem formação (nível Helfer). É uma parcela, não a quantidade de vagas.'},
            'helfer_emp_pct': {'source_id': 'inkar-bbsr', 'retrieved_at': datas.get('inkar'), 'confidence': 'high', 'unit': '% dos empregos com carteira',
                               'notes': f'DISTRITO, {ink.get("89", {}).get("ano")}. Parte dos empregos no local de trabalho que são de nível ajudante (sem formação).'},
            **{k: {'source_id': 'inkar-bbsr', 'retrieved_at': datas.get('inkar'), 'confidence': 'medium', 'estimated': True, 'unit': u,
                   'notes': f'{q} (BBSR/INKAR, por município, {ink.get(g + "_GEM", {}).get("ano")}).'}
               for k, g, u, q in (('ice_min', '356', 'minutos de carro', 'Tempo médio de carro até a estação de trem rápido (IC/ICE) mais próxima'),
                                  ('polo_min', '357', 'minutos de carro', 'Tempo médio de carro até a cidade-polo (Oberzentrum) mais próxima'),
                                  ('onibus_pct', '368', '% dos moradores', 'Moradores a até 1 km de um ponto de ônibus/trem com 20+ partidas por dia'),
                                  ('mercado_pct', '360', '% dos moradores', 'Moradores a até 1 km de supermercado ou discount'),
                                  ('medico_pct', '362', '% dos moradores', 'Moradores a até 1 km de um clínico geral (Hausarzt)'),
                                  ('internet_pct', '553', '% das casas', 'Casas com internet fixa de 100 Mbit/s ou mais'))},
            'completeness': {'source_id': 'wegweiser', 'retrieved_at': hoje, 'confidence': 'high', 'unit': '%',
                             'notes': 'campos com dado / campos planejados'},
        },
        'estados': estados,
        'desemprego_uf': {'mes': alo_mes, 'source_id': 'ba-alo-kreise', 'retrieved_at': datas['alo'], 'valores': alo_uf},
        'distritos': distritos,
        'empregos': ({**emp, 'source_id': 'ba-regionalreport-bst', 'retrieved_at': datas['bst'],
                      'notes': 'empregados com carteira (SvB) no local de trabalho em março; contratações = begonnene '
                               'Beschäftigungsverhältnisse dos 4 últimos trimestres (inclui troca de emprego); região = '
                               'distritos com centro até 30 km. Grupo com número em sigilo fica sem dado.'} if emp else None),
        'aeroportos': [{k: a[k] for k in ('iata', 'nome', 'pax')} for a in sorted(aeros, key=lambda a: -a['pax'])],
        'rows': linhas,
    }
    os.makedirs(os.path.dirname(SAIDA), exist_ok=True)
    with open(SAIDA, 'w', encoding='utf-8') as f:
        json.dump(base, f, ensure_ascii=False, separators=(',', ':'))
    print('ok:', SAIDA, round(os.path.getsize(SAIDA) / 1024), 'KB,', len(linhas), 'municípios')


if __name__ == '__main__':
    main()
