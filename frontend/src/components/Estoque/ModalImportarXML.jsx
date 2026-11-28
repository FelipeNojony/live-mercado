/* ============================================================================
   SHEET DE IMPORTAÇÃO DE XML DA NF-E
   Cruza itens da nota com o catálogo pelo EAN e dá entrada atômica no estoque
   ============================================================================ */
import { useState } from 'react';
import { supabase } from '../../services/supabaseClient.js';
import { lerXmlNfe } from '../../utils/xmlNfeParser.js';
import { formatarMoeda } from '../../utils/balancaParser.js';

export function ModalImportarXML({ empresaId, usuarioId, produtosExistentes, aberto, aoFechar, aoConcluir }) {
  const [dadosNota, setDadosNota] = useState(null);
  const [itensRevisao, setItensRevisao] = useState([]);
  const [importando, setImportando] = useState(false);

  if (!aberto) return null;

  function handleSelecionarArquivo(e) {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;

    const leitor = new FileReader();
    leitor.onload = (evento) => {
      try {
        const resultado = lerXmlNfe(evento.target.result);
        setDadosNota({
          numeroNota: resultado.numeroNota,
          fornecedor: resultado.fornecedor
        });

        // Cruza cada item da nota com os produtos já cadastrados pelo código de barras
        const preparados = resultado.itens.map((item) => {
          const encontrado = item.ean
            ? produtosExistentes.find((p) => p.codigo_barras === item.ean)
            : null;

          const fatorInicial = encontrado ? Number(encontrado.fator_conversao || 1) : 1;
          const custoUnitarioCalculado = Number((item.valorUnitarioNota / fatorInicial).toFixed(2));
          // Sugere margem de 30% se for produto novo
          const precoVendaSugerido = encontrado
            ? Number(encontrado.preco_venda)
            : Number((custoUnitarioCalculado * 1.3).toFixed(2));

          return {
            ...item,
            produtoId: encontrado ? encontrado.id : null,
            nomeFinal: encontrado ? encontrado.nome : item.nome,
            fatorConversao: fatorInicial,
            precoVenda: precoVendaSugerido,
            dataValidade: ''
          };
        });

        setItensRevisao(preparados);
      } catch (err) {
        alert(err.message);
      }
    };
    leitor.readAsText(arquivo);
  }

  function atualizarLinha(indice, campo, valor) {
    setItensRevisao((prev) =>
      prev.map((item, idx) => (idx === indice ? { ...item, [campo]: valor } : item))
    );
  }

  async function confirmarEntradaNota() {
    if (itensRevisao.length === 0) return;
    setImportando(true);

    try {
      for (const item of itensRevisao) {
        const fator = Math.max(1, parseFloat(item.fatorConversao) || 1);
        const qtdUnidades = Number((item.qtdNota * fator).toFixed(3));
        const custoUnitarioReal = Number((item.valorUnitarioNota / fator).toFixed(2));
        const vendaFinal = parseFloat(item.precoVenda) || custoUnitarioReal;

        let produtoIdAlvo = item.produtoId;

        // Se o produto ainda não existe no mercado, cadastra automaticamente
        if (!produtoIdAlvo) {
          const { data: criado, error: erroCriacao } = await supabase
            .from('produtos')
            .insert([{
              empresa_id: empresaId,
              nome: item.nomeFinal.trim(),
              codigo_barras: item.ean || null,
              unidade_medida: 'UN',
              fator_conversao: fator,
              preco_custo: custoUnitarioReal,
              preco_venda: vendaFinal,
              estoque_atual: 0,
              estoque_minimo: 5,
              ncm: item.ncm || null,
              cfop: item.cfop || null
            }])
            .select()
            .single();

          if (erroCriacao) throw erroCriacao;
          produtoIdAlvo = criado.id;
        } else {
          // Atualiza o preço de venda e fator caso o operador tenha ajustado na tabela
          await supabase
            .from('produtos')
            .update({
              preco_venda: vendaFinal,
              fator_conversao: fator,
              updated_at: new Date().toISOString()
            })
            .eq('id', produtoIdAlvo);
        }

        // Registra lote de validade se preenchido
        let loteId = null;
        if (item.dataValidade) {
          const { data: lote } = await supabase
            .from('lotes_validade')
            .insert([{
              empresa_id: empresaId,
              produto_id: produtoIdAlvo,
              quantidade_inicial: qtdUnidades,
              quantidade_atual: qtdUnidades,
              data_validade: item.dataValidade
            }])
            .select()
            .single();

          if (lote) loteId = lote.id;
        }

        // Registra a movimentação (a trigger soma o saldo e atualiza o custo no produto)
        const { error: erroMov } = await supabase.from('movimentacoes_estoque').insert([{
          empresa_id: empresaId,
          produto_id: produtoIdAlvo,
          lote_id: loteId,
          usuario_id: usuarioId,
          tipo: 'entrada_compra',
          quantidade: qtdUnidades,
          custo_unitario: custoUnitarioReal,
          documento_referencia: `NF-e ${dadosNota.numeroNota}`,
          observacao: `Importado de ${dadosNota.fornecedor}`
        }]);

        if (erroMov) throw erroMov;
      }

      aoConcluir(`NF-e ${dadosNota.numeroNota} importada (${itensRevisao.length} itens)`);
      setDadosNota(null);
      setItensRevisao([]);
      aoFechar();
    } catch (err) {
      alert('Erro durante a importação da NF-e: ' + err.message);
    } finally {
      setImportando(false);
    }
  }

  return (
    <div className="sheet-backdrop" onKeyDown={(e) => e.key === 'Escape' && aoFechar()}>
      <div className="sheet-box glass" style={{ maxWidth: '860px' }} role="dialog" aria-label="Importar XML da NF-e">
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">Importar XML da NF-e</h2>
            <div style={{ fontSize: '12px', color: 'var(--text-2)' }}>
              {dadosNota
                ? `Nota #${dadosNota.numeroNota} · ${dadosNota.fornecedor}`
                : 'Selecione o arquivo .xml enviado pelo fornecedor para dar entrada automática'}
            </div>
          </div>
          <button type="button" className="btn" onClick={aoFechar} aria-label="Fechar importador">
            Esc
          </button>
        </div>

        {!dadosNota ? (
          <div className="card" style={{ background: 'var(--bg-2)', textAlign: 'center', padding: '28px' }}>
            <p style={{ marginBottom: '12px', color: 'var(--text-2)' }}>
              O sistema lê os códigos de barras (EAN), converte fardos em unidades e atualiza o custo automaticamente.
            </p>
            <input type="file" accept=".xml" onChange={handleSelecionarArquivo} />
          </div>
        ) : (
          <>
            <div style={{ maxHeight: '340px', overflowY: 'auto', background: 'var(--bg)', borderRadius: 'var(--r-md)', border: '.5px solid var(--sep-2)', marginBottom: '14px' }}>
              <table className="tabela-finder">
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>Produto</th>
                    <th className="col-num">Qtd XML</th>
                    <th className="col-num">Un/Fardo</th>
                    <th className="col-num">Custo Un.</th>
                    <th className="col-num">Venda (R$)</th>
                    <th>Validade</th>
                  </tr>
                </thead>
                <tbody>
                  {itensRevisao.map((item, idx) => {
                    const fator = Math.max(1, parseFloat(item.fatorConversao) || 1);
                    const custoReal = item.valorUnitarioNota / fator;

                    return (
                      <tr key={idx}>
                        <td>
                          <span className="status-pill">
                            <span
                              className="dot"
                              style={{ background: item.produtoId ? 'var(--green)' : 'var(--blue)' }}
                            ></span>
                            <span>{item.produtoId ? 'Cadastrado' : 'Novo'}</span>
                          </span>
                        </td>
                        <td>
                          <input
                            type="text"
                            className="field"
                            style={{ width: '100%', height: '24px' }}
                            value={item.nomeFinal}
                            onChange={(e) => atualizarLinha(idx, 'nomeFinal', e.target.value)}
                          />
                        </td>
                        <td className="col-num">
                          {item.qtdNota} {item.unidadeNota}
                        </td>
                        <td className="col-num">
                          <input
                            type="number"
                            min="1"
                            className="field num"
                            style={{ width: '64px', height: '24px', textAlign: 'right' }}
                            value={item.fatorConversao}
                            onChange={(e) => atualizarLinha(idx, 'fatorConversao', e.target.value)}
                          />
                        </td>
                        <td className="col-num">{formatarMoeda(custoReal)}</td>
                        <td className="col-num">
                          <input
                            type="number"
                            step="0.01"
                            className="field num"
                            style={{ width: '80px', height: '24px', textAlign: 'right' }}
                            value={item.precoVenda}
                            onChange={(e) => atualizarLinha(idx, 'precoVenda', e.target.value)}
                          />
                        </td>
                        <td>
                          <input
                            type="date"
                            className="field"
                            style={{ height: '24px', fontSize: '12px' }}
                            value={item.dataValidade}
                            onChange={(e) => atualizarLinha(idx, 'dataValidade', e.target.value)}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '12px', borderTop: '.5px solid var(--sep)' }}>
              <button
                type="button"
                className="btn ter"
                onClick={() => {
                  setDadosNota(null);
                  setItensRevisao([]);
                }}
              >
                Trocar arquivo XML
              </button>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="button" className="btn lg" onClick={aoFechar}>
                  Cancelar
                </button>
                <button type="button" className="btn pri lg" disabled={importando} onClick={confirmarEntradaNota}>
                  {importando ? 'Importando...' : `Confirmar entrada (${itensRevisao.length} itens)`}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}