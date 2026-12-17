#!/usr/bin/env python3
"""Baixa do INKAR (BBSR) os indicadores por distrito que o ranking usa:
  236 Medianeinkommen                    salário mediano bruto/mês (tempo integral, local de trabalho)
  241 Medianeinkommen anerk. Berufsabschluss   idem, quem tem formação profissional (técnico/Ausbildung)
  242 Medianeinkommen akad. Berufsabschluss    idem, quem tem diploma universitário
  111 Beschäftigte in IT- und naturwiss. Dienstleistungsberufen   % dos empregos com carteira
  58  Angebotsmieten (Wiedervermietung inserierter Wohnungen)       aluguel de anúncio = contrato novo, €/m²
  143 Ausländeranteil                                               % de estrangeiros na população
  30/29 Offene Stellen Fachkraft / Spezialist                        vagas abertas na BA por nível
  31  Offene Stellen Helfer                                         % das vagas abertas que não pedem formação
  89  Beschäftigte Helfer                                          % dos empregos que são de nível ajudante
  70  Beschäftigtenquote Ausländer                                 empregados com carteira por 100 estrangeiros em idade de trabalhar
  Por município (GEM):
  356 Pkw-Fahrzeit zum nächsten IC/ICE-Bahnhof                      minutos de carro até estação de trem rápido
  357 Pkw-Fahrzeit zum nächsten Oberzentrum                         minutos até a cidade-polo
  368 Nahversorgung ÖV-Haltestelle                                  % que mora perto de ponto de ônibus/trem com bom serviço
  360 Nahversorgung Supermarkt   362 Hausarzt   553 Breitband        % que mora perto de mercado / médico; internet rápida
Licença: Datenlizenz Deutschland – Namensnennung 2.0 ("BBSR Bonn"; link www.bbsr.bund.de).
Saída: scripts/cache/inkar/<grupo>.json. Poucos pedidos (2 por indicador), com pausa.

Certificado: o servidor do INKAR usa a raiz nova "GoDaddy TLS Root CA - R1", que ainda não está nas listas
do sistema nem da Mozilla. Usamos a versão CRUZADA dessa raiz (assinada pela "Go Daddy Root CA - G2", que o
sistema já confia), baixada de https://certs.godaddy.com/repository/ e guardada em scripts/certs/.
A verificação continua ligada e vai até a G2; o script confere a impressão digital antes de usar.
"""
import hashlib, json, os, ssl, subprocess, sys, time, urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(RAIZ, 'scripts', 'cache', 'inkar')
CROSS = os.path.join(RAIZ, 'scripts', 'certs', 'godaddy-tls-root-r1-cross-g2.pem')
CROSS_SHA256 = '7BCB0F2F2D1031A6AF8D61BAA835D2835A3B8BCC26D94A3B048B1655FB81298C'
B = 'https://www.inkar.de/'
GRUPOS = [('236', 'KRE'), ('241', 'KRE'), ('242', 'KRE'), ('111', 'KRE'), ('58', 'KRE'), ('143', 'KRE'), ('30', 'KRE'), ('29', 'KRE'),
          ('31', 'KRE'), ('89', 'KRE'), ('70', 'KRE'),
          ('356', 'GEM'), ('357', 'GEM'), ('368', 'GEM'), ('360', 'GEM'), ('362', 'GEM'), ('553', 'GEM')]


def contexto():
    der = ssl.PEM_cert_to_DER_cert(open(CROSS).read())
    if hashlib.sha256(der).hexdigest().upper() != CROSS_SHA256:
        sys.exit('certificado cruzado da GoDaddy diferente do conferido: parei')
    ok = subprocess.run(['openssl', 'verify', CROSS], capture_output=True, text=True)  # assinado por raiz do sistema?
    if ok.returncode != 0:
        sys.exit('o certificado cruzado não fecha com as raízes do sistema: parei\n' + ok.stdout + ok.stderr)
    ctx = ssl.create_default_context()  # raízes do sistema, verificação ligada
    ctx.load_verify_locations(CROSS)
    return ctx


def post(ctx, path, body):
    req = urllib.request.Request(B + path, data=json.dumps(body).encode(),
                                 headers={'Content-Type': 'application/json; charset=utf-8',
                                          'User-Agent': 'wegweiser-build/0.5 (open data pipeline)'})
    with urllib.request.urlopen(req, timeout=90, context=ctx) as r:
        j = json.loads(r.read().decode('utf-8'))
    return json.loads(j) if isinstance(j, str) else j


def main():
    os.makedirs(CACHE, exist_ok=True)
    ctx = contexto()
    so = set(sys.argv[1:])
    for g, lv in GRUPOS:
        if so and g not in so: continue
        m = post(ctx, 'Wizard/GetM%C3%B6glich', {'IndicatorCollection': [{'Gruppe': g}], 'TimeCollection': '',
                                                 'SpaceCollection': [{'level': lv}]})
        times = m['Möglich']
        ano = max(int(t['Zeit']) for t in times if str(t['Zeit']).isdigit())
        tc = [{'group': t['Gruppe'], 'indicator': t['IndID'], 'level': t['RaumID'], 'time': t['ZeitID']}
              for t in times if str(t['Zeit']) == str(ano)]
        d = post(ctx, 'Table/GetDataTable', {'IndicatorCollection': [{'Gruppe': g}], 'TimeCollection': tc,
                                             'SpaceCollection': [{'level': lv}], 'pageorder': '1'})
        val = {x['Schlüssel']: x['Wert'] for x in d['Daten'] if x.get('Wert') is not None}
        nome = next((t['Indikator'] for t in times if str(t['Zeit']) == str(ano)), '')
        arq = g + ('' if lv == 'KRE' else '_' + lv) + '.json'
        json.dump({'grupo': g, 'nivel': lv, 'ano': ano, 'nome': nome, 'valores': val}, open(os.path.join(CACHE, arq), 'w'), ensure_ascii=False)
        print(g, lv, ano, len(val), nome, flush=True)
        time.sleep(2)


if __name__ == '__main__':
    main()
