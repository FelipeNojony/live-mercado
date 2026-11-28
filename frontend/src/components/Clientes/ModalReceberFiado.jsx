/* ============================================================================
   SHEET DE RECEBIMENTO DE CADERNETA (ABATIMENTO OU QUITAÇÃO DE FIADO)
   Camada funcional em Liquid Glass (.sheet-box.glass)
   ============================================================================ */
import { useState, useEffect } from 'react';
import { supabase } from '../../services/supabaseClient.js';
import { formatarMoeda } from '../../utils/balancaParser.js';

export function ModalReceberFiado({ empresaId, usuarioId, caixaAtivo, aberto, cliente, aoFechar, aoConcluir }) {
  const [valorPago, setValorPago] = useState('');
  const [formaPagamento, setFormaPagamento] = useState('dinheiro');
  const [observacao, setObservacao] = useState('');
  const [processando, setProcessando] = useState(false);

  useEffect(() => {
    if (aberto && cliente) {
      setValorPago(Number(cliente.saldo_devedor || 0).toFixed(2));
      setFormaPagamento('dinheiro');
      setObservacao('');
    }
  }, [aberto, cliente]);

  if (!aberto || !cliente) return null;

  const saldoAtual = Number(cliente.saldo_devedor || 0);
  const valorNum = parseFloat(String(valorPago).replace(',', '.')) || 0;
  const saldoRestante = Math.max(0, Number((saldoAtual - valorNum).toFixed(2)));

  async function handleConfirmarRecebimento(e) {
    e.preventDefault();

    if (valorNum <= 0) {
      alert('Informe um valor maior que zero.');
      return;
    }

    if (valorNum > saldoAtual + 0.009) {
      alert('O valor recebido não pode ser maior que o saldo devedor atual.');
      return;
    }

    if (formaPagamento === 'dinheiro' && !caixaAtivo) {
      alert('Abra um turno no Controle de Caixa antes de receber pagamentos em dinheiro.');
      return;
    }

    setProcessando(true);

    const { error } = await supabase.rpc('registrar_pagamento_fiado', {
      p_empresa_id: empresaId,
      p_cliente_id: cliente.id,
      p_caixa_id: caixaAtivo ? caixaAtivo.id : null,
      p_usuario_id: usuarioId,
      p_valor_pago: valorNum,
      p_forma_pagamento: formaPagamento,
      p_observacao: observacao.trim() || null
    });

    setProcessando(false);

    if (error) {
      alert('Erro ao registrar recebimento: ' + error.message);
      return;
    }

    aoConcluir(`Recebido ${formatarMoeda(valorNum)} de ${cliente.nome}`);
    aoFechar();
  }

  return (
    <div className="sheet-backdrop" onKeyDown={(e) => e.key === 'Escape' && aoFechar()}>
      <div className="sheet-box glass" style={{ maxWidth: '460px' }} role="dialog" aria-label="Receber pagamento fiado">
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">Receber pagamento</h2>
            <div style={{ fontSize: '12px', color: 'var(--text-2)' }}>
              {cliente.nome}
            </div>
          </div>
          <button type="button" className="btn" onClick={aoFechar} aria-label="Fechar janela">
            Esc
          </button>
        </div>

        <form onSubmit={handleConfirmarRecebimento} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="card" style={{ background: 'var(--bg-2)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div className="cap">Saldo devedor atual</div>
              <div className="num" style={{ fontSize: '18px', fontWeight: 600, color: 'var(--orange)' }}>
                {formatarMoeda(saldoAtual)}
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <div className="cap">Restará após baixa</div>
              <div className="num" style={{ fontSize: '15px', fontWeight: 600 }}>
                {formatarMoeda(saldoRestante)}
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <div className="field-group">
              <label className="field-label" htmlFor="rec-valor">Valor recebido (R$) *</label>
              <input
                id="rec-valor"
                type="number"
                step="0.01"
                min="0.01"
                max={saldoAtual}
                className="field num"
                value={valorPago}
                onChange={(e) => setValorPago(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="rec-forma">Forma de pagamento</label>
              <select
                id="rec-forma"
                className="field"
                value={formaPagamento}
                onChange={(e) => setFormaPagamento(e.target.value)}
              >
                <option value="dinheiro">Dinheiro (entra no caixa)</option>
                <option value="pix">Pix</option>
                <option value="cartao_debito">Cartão de débito</option>
                <option value="cartao_credito">Cartão de crédito</option>
              </select>
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="rec-obs">Observação (opcional)</label>
            <input
              id="rec-obs"
              type="text"
              className="field"
              placeholder="Ex: Pagamento referente às compras da semana"
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '12px', borderTop: '.5px solid var(--sep)' }}>
            <button type="button" className="btn lg" onClick={aoFechar}>
              Cancelar
            </button>
            <button type="submit" className="btn pri lg" disabled={processando}>
              {processando ? 'Processando...' : 'Confirmar baixa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}