"""Leitor mínimo de .xlsx só com a biblioteca padrão (o PC não tem openpyxl).
Devolve as linhas de uma planilha como listas de strings (célula vazia = '')."""
import re
import zipfile
import xml.etree.ElementTree as ET

NS = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}


def _col(ref):
    letras = re.match(r'[A-Z]+', ref).group(0)
    n = 0
    for ch in letras:
        n = n * 26 + (ord(ch) - 64)
    return n - 1


def rows(path, sheet='xl/worksheets/sheet2.xml'):
    with zipfile.ZipFile(path) as z:
        shared = []
        if 'xl/sharedStrings.xml' in z.namelist():
            root = ET.fromstring(z.read('xl/sharedStrings.xml'))
            for si in root.findall('m:si', NS):
                shared.append(''.join(t.text or '' for t in si.iter('{%s}t' % NS['m'])))
        with z.open(sheet) as f:
            for _, el in ET.iterparse(f):
                if el.tag != '{%s}row' % NS['m']:
                    continue
                linha = []
                for c in el.findall('m:c', NS):
                    i = _col(c.get('r'))
                    while len(linha) <= i:
                        linha.append('')
                    v = c.find('m:v', NS)
                    if v is None:
                        isv = c.find('m:is', NS)
                        val = ''.join(t.text or '' for t in isv.iter('{%s}t' % NS['m'])) if isv is not None else ''
                    elif c.get('t') == 's':
                        val = shared[int(v.text)]
                    else:
                        val = v.text or ''
                    linha[i] = val.strip()
                yield linha
                el.clear()
