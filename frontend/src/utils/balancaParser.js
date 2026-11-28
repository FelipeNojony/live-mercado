/* ============================================================================
   INTERPRETADOR DE LEITOR E ETIQUETAS DE BALANÇA (EAN-13)
   Suporta multiplicador (ex: 5*7891000100103) e etiquetas começadas em '2'
   ============================================================================ */
export function interpretarEntradaPDV(entradaBruta) {
  const texto = String(entradaBruta || '').trim();
  if (!texto) return { valido: false };

  let quantidade = 1;
  let codigo = texto;

  // Verifica padrão de multiplicador (ex: "3*7891000100103")
  if (texto.includes('*')) {
    const partes = texto.split('*');
    const qtdInformada = parseFloat(partes[0].replace(',', '.'));
    if (!isNaN(qtdInformada) && qtdInformada > 0 && partes[1]) {
      quantidade = qtdInformada;
      codigo = partes[1].trim();
    }
  }

  // Etiqueta de balança (13 dígitos começando com '2')
  if (codigo.length === 13 && codigo.startsWith('2') && /^\d+$/.test(codigo)) {
    const codigoProdutoBalanca = codigo.substring(1, 5);
    const centavosEtiqueta = parseInt(codigo.substring(6, 12), 10);
    return {
      valido: true,
      ehBalanca: true,
      codigoBusca: codigoProdutoBalanca,
      valorTotalEtiqueta: centavosEtiqueta / 100,
      quantidade: 1
    };
  }

  return {
    valido: true,
    ehBalanca: false,
    codigoBusca: codigo,
    quantidade
  };
}

export function formatarMoeda(valor) {
  return Number(valor || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });
}