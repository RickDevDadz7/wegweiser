#!/usr/bin/env python3
"""Baixa do INKAR (BBSR) os indicadores por distrito que o ranking usa:
  236 Medianeinkommen                    salário mediano bruto/mês (tempo integral, local de trabalho)
  241 Medianeinkommen anerk. Berufsabschluss   idem, quem tem formação profissional (técnico/Ausbildung)
  242 Medianeinkommen akad. Berufsabschluss    idem, quem tem diploma universitário
  111 Beschäftigte in IT- und naturwiss. Dienstleistungsberufen   % dos empregos com carteira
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
GRUPOS = ['236', '241', '242', '111']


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
    for g in GRUPOS:
        m = post(ctx, 'Wizard/GetM%C3%B6glich', {'IndicatorCollection': [{'Gruppe': g}], 'TimeCollection': '',
                                                 'SpaceCollection': [{'level': 'KRE'}]})
        times = m['Möglich']
        ano = max(int(t['Zeit']) for t in times if str(t['Zeit']).isdigit())
        tc = [{'group': t['Gruppe'], 'indicator': t['IndID'], 'level': t['RaumID'], 'time': t['ZeitID']}
              for t in times if str(t['Zeit']) == str(ano)]
        d = post(ctx, 'Table/GetDataTable', {'IndicatorCollection': [{'Gruppe': g}], 'TimeCollection': tc,
                                             'SpaceCollection': [{'level': 'KRE'}], 'pageorder': '1'})
        val = {x['Schlüssel']: x['Wert'] for x in d['Daten'] if x.get('Wert') is not None}
        json.dump({'grupo': g, 'ano': ano, 'valores': val}, open(os.path.join(CACHE, g + '.json'), 'w'))
        print(g, ano, len(val), 'distritos', flush=True)
        time.sleep(2)


if __name__ == '__main__':
    main()
