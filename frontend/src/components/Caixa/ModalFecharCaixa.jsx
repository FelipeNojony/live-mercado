/* ============================================================================
   SHEET DE FECHAMENTO CEGO DE CAIXA
   O operador informa a contagem física antes de visualizar o saldo esperado
   ============================================================================ */
import { useState, useEffect } from 'react';
import { supabase } from '../../services/supabaseClient.js';
import { formatarMoeda } from '../../utils/balancaParser.js';

export function ModalFecharCaixa({ caixaAtivo, usuarioId, saldoEsperadoGaveta, aberto, aoFechar, aoFecharCaixa }) {
  const [valorContado, setValorContado] = useState('');
  const [observacao, setObservacao] = useState('');
  const [processando, setProcessando] = useState(false);

  useEffect(() => {
    if (aberto) {
      setValorContado('');
      setObservacao('');
    }
  }, [aberto]);

  if (!aberto || !caixaAtivo) return null;

  async function handleConfirmarFechamento(e) {
    e.preventDefault();
    const contadoNum = parseFloat(String(valorContado).replace(',', '.'));

    if (isNaN(contadoNum) || contadoNum < 0) {
      alert('Informe o valor total contado na gaveta.');
      return;
    }

    setProcessando(true);

    const esperado = Number(saldoEsperadoGaveta.toFixed(2));
    const diferenca = Number((contadoNum - esperado).toFixed(2));

    const { error } = await supabase
      .from('caixas')
      .update({
        status: 'fechado',
        usuario_fechamento_id: usuarioId,
        valor_fechamento_informado: contadoNum,
        valor_fechamento_calculado: esperado,
        diferenca_quebra: diferenca,
        observacao: observacao.trim() || caixaAtivo.observacao,
        fechado_em: new Date().toISOString()
      })
      .eq('id', caixaAtivo.id);

    setProcessando(false);

    if (error) {
      alert('Erro ao fechar caixa: ' + error.message);
      return;
    }

    aoFecharCaixa(diferenca);
    aoFechar();
  }

  return (
    <div className="sheet-backdrop" onKeyDown={(e) => e.key === 'Escape' && aoFechar()}>
      <div className="sheet-box glass" style={{ maxWidth: '480px' }} role="dialog" aria-label="Fechar caixa">
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">Fechamento cego de caixa</h2>
            <div style={{ fontSize: '12px', color: 'var(--text-2)' }}>
              Conte o dinheiro físico da gaveta antes de confirmar o encerramento
            </div>
          </div>
          <button type="button" className="btn" onClick={aoFechar} aria-label="Fechar janela">
            Esc
          </button>
        </div>

        <form onSubmit={handleConfirmarFechamento} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="card" style={{ background: 'var(--bg-2)', padding: '10px 12px' }}>
            <div className="status-pill" style={{ fontSize: '12px', color: 'var(--text-2)' }}>
              <span className="dot" style={{ background: 'var(--blue)' }}></span>
              <span>
                Fundo de troco na abertura: <strong className="num">{formatarMoeda(caixaAtivo.valor_abertura)}</strong>
              </span>
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="cxa-contagem-fisica">
              Total em dinheiro contado na gaveta (R$) *
            </label>
            <input
              id="cxa-contagem-fisica"
              type="number"
              step="0.01"
              min="0"
              className="field num"
              style={{ height: '34px', fontSize: '15px', fontWeight: 600 }}
              placeholder="0,00"
              value={valorContado}
              onChange={(e) => setValorContado(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="cxa-obs-fechamento">Justificativa ou observação do turno</label>
            <input
              id="cxa-obs-fechamento"
              type="text"
              className="field"
              placeholder="Opcional (ex: Comprovantes de cartão conferidos)"
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '12px', borderTop: '.5px solid var(--sep)' }}>
            <button type="button" className="btn lg" onClick={aoFechar}>
              Cancelar
            </button>
            <button type="submit" className="btn pri lg" disabled={processando}>
              {processando ? 'Encerrando...' : 'Encerrar turno'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}