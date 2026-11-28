/* ============================================================================
   SHEET DE EXTRATO DA CADERNETA DO CLIENTE
   Unifica compras penduradas no PDV e pagamentos abatidos em ordem cronológica
   ============================================================================ */
import { useState, useEffect } from 'react';
import { supabase } from '../../services/supabaseClient.js';
import { formatarMoeda } from '../../utils/balancaParser.js';

export function ModalExtratoCliente({ empresaId, aberto, cliente, aoFechar }) {
  const [lancamentos, setLancamentos] = useState([]);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    if (!aberto || !cliente) return;

    async function carregarExtrato() {
      setCarregando(true);

      const [resVendas, resPagamentos] = await Promise.all([
        supabase
          .from('vendas')
          .select('id, numero_venda, total, created_at, venda_pagamentos(forma_pagamento, valor), venda_itens(quantidade, preco_unitario, produtos(nome))')
          .eq('empresa_id', empresaId)
          .eq('cliente_id', cliente.id)
          .eq('status', 'concluida')
          .order('created_at', { ascending: false })
          .limit(30),
        supabase
          .from('cliente_pagamentos_fiado')
          .select('id, valor_pago, forma_pagamento, observacao, created_at')
          .eq('empresa_id', empresaId)
          .eq('cliente_id', cliente.id)
          .order('created_at', { ascending: false })
          .limit(30)
      ]);

      const listaUnificada = [];

      // Mapeia apenas a parcela que foi lançada como 'fiado' em cada venda
      (resVendas.data || []).forEach((v) => {
        const valorFiado = (v.venda_pagamentos || [])
          .filter((p) => p.forma_pagamento === 'fiado')
          .reduce((acc, p) => acc + Number(p.valor), 0);

        if (valorFiado > 0) {
          const resumoItens = (v.venda_itens || [])
            .map((i) => `${i.quantidade}x ${i.produtos?.nome || 'Item'}`)
            .join(', ');

          listaUnificada.push({
            id: `v-${v.id}`,
            tipo: 'compra',
            data: v.created_at,
            descricao: `Compra #${v.numero_venda}${resumoItens ? ` (${resumoItens})` : ''}`,
            valor: valorFiado
          });
        }
      });

      // Mapeia os abatimentos/pagamentos feitos pelo cliente
      (resPagamentos.data || []).forEach((p) => {
        listaUnificada.push({
          id: `p-${p.id}`,
          tipo: 'pagamento',
          data: p.created_at,
          descricao: `Pagamento (${p.forma_pagamento.replace('_', ' ')})${p.observacao ? ` · ${p.observacao}` : ''}`,
          valor: Number(p.valor_pago)
        });
      });

      // Ordena do mais recente para o mais antigo
      listaUnificada.sort((a, b) => new Date(b.data) - new Date(a.data));

      setLancamentos(listaUnificada);
      setCarregando(false);
    }

    carregarExtrato();
  }, [aberto, empresaId, cliente]);

  if (!aberto || !cliente) return null;

  function formatarData(isoString) {
    return new Date(isoString).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  return (
    <div className="sheet-backdrop" onKeyDown={(e) => e.key === 'Escape' && aoFechar()}>
      <div className="sheet-box glass" style={{ maxWidth: '680px' }} role="dialog" aria-label="Extrato da caderneta">
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">Extrato · {cliente.nome}</h2>
            <div style={{ fontSize: '12px', color: 'var(--text-2)' }}>
              Saldo devedor atual: <strong className="num" style={{ color: 'var(--orange)' }}>{formatarMoeda(cliente.saldo_devedor)}</strong>
            </div>
          </div>
          <button type="button" className="btn" onClick={aoFechar} aria-label="Fechar extrato">
            Esc
          </button>
        </div>

        <div style={{ maxHeight: '360px', overflowY: 'auto', background: 'var(--bg)', borderRadius: 'var(--r-md)', border: '.5px solid var(--sep-2)' }}>
          <table className="tabela-finder">
            <thead>
              <tr>
                <th>Movimento</th>
                <th>Data</th>
                <th>Descrição</th>
                <th className="col-num">Valor</th>
              </tr>
            </thead>
            <tbody>
              {carregando ? (
                <tr>
                  <td colSpan="4" style={{ textAlign: 'center', color: 'var(--text-2)', padding: '20px' }}>
                    Carregando histórico...
                  </td>
                </tr>
              ) : lancamentos.length === 0 ? (
                <tr>
                  <td colSpan="4" style={{ textAlign: 'center', color: 'var(--text-2)', padding: '20px' }}>
                    Nenhuma movimentação registrada para este cliente.
                  </td>
                </tr>
              ) : (
                lancamentos.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <span className="status-pill">
                        <span
                          className="dot"
                          style={{ background: item.tipo === 'pagamento' ? 'var(--green)' : 'var(--orange)' }}
                        ></span>
                        <span>{item.tipo === 'pagamento' ? 'Abatimento' : 'Compra'}</span>
                      </span>
                    </td>
                    <td className="mono">{formatarData(item.data)}</td>
                    <td style={{ maxWidth: '300px', whiteSpace: 'normal', lineHeight: 1.35, padding: '6px 10px' }}>
                      {item.descricao}
                    </td>
                    <td className="col-num" style={{ fontWeight: 600 }}>
                      {item.tipo === 'pagamento' ? '-' : '+'}{formatarMoeda(item.valor)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '12px', marginTop: '12px', borderTop: '.5px solid var(--sep)' }}>
          <button type="button" className="btn pri" onClick={aoFechar}>
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}