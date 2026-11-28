/* ============================================================================
   PARSER NATIVO DE XML DA NF-E (PADRÃO SEFAZ BRASIL)
   Usa o DOMParser embutido no navegador para extrair itens sem servidor externo
   ============================================================================ */

/**
 * Busca o texto interno da primeira tag encontrada dentro de um nó XML
 */
function lerTag(elementoPai, nomeTag) {
  if (!elementoPai) return '';
  const lista = elementoPai.getElementsByTagName(nomeTag);
  return lista.length > 0 ? lista[0].textContent.trim() : '';
}

/**
 * Lê o conteúdo de um arquivo XML de NF-e e retorna dados estruturados
 * @param {string} textoXml - Conteúdo bruto do arquivo .xml
 */
export function lerXmlNfe(textoXml) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(textoXml, 'text/xml');

  const erroParse = doc.getElementsByTagName('parsererror');
  if (erroParse.length > 0) {
    throw new Error('Arquivo XML inválido ou corrompido.');
  }

  const infNFe = doc.getElementsByTagName('infNFe')[0];
  if (!infNFe) {
    throw new Error('Este arquivo não parece ser uma NF-e válida (tag infNFe ausente).');
  }

  const ide = doc.getElementsByTagName('ide')[0];
  const emit = doc.getElementsByTagName('emit')[0];

  const numeroNota = lerTag(ide, 'nNF') || 'S/N';
  const fornecedor = lerTag(emit, 'xNome') || 'Fornecedor não identificado';

  const tagsDet = Array.from(doc.getElementsByTagName('det'));
  const itens = tagsDet.map((det, index) => {
    const prod = det.getElementsByTagName('prod')[0];
    const eanBruto = lerTag(prod, 'cEAN');
    // A SEFAZ preenche "SEM GTIN" quando o produto não possui código de barras
    const eanLimpo = eanBruto && eanBruto !== 'SEM GTIN' ? eanBruto : '';

    const unidadeNota = (lerTag(prod, 'uCom') || 'UN').toUpperCase();
    const qtdNota = parseFloat(lerTag(prod, 'qCom')) || 0;
    const valorUnitarioNota = parseFloat(lerTag(prod, 'vUnCom')) || 0;
    const valorTotalNota = parseFloat(lerTag(prod, 'vProd')) || 0;

    return {
      indice: index + 1,
      codigoFornecedor: lerTag(prod, 'cProd'),
      ean: eanLimpo,
      nome: lerTag(prod, 'xProd'),
      ncm: lerTag(prod, 'NCM'),
      cfop: lerTag(prod, 'CFOP'),
      unidadeNota,
      qtdNota,
      valorUnitarioNota,
      valorTotalNota
    };
  });

  return {
    numeroNota,
    fornecedor,
    itens
  };
}