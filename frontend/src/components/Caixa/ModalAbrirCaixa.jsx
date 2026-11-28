/* ============================================================================
   SHEET DE ABERTURA DE TURNO DE CAIXA
   Camada funcional em Liquid Glass (.sheet-box.glass)
   ============================================================================ */
import { useState } from 'react';
import { supabase } from '../../services/supabaseClient.js';

export function ModalAbrirCaixa({ empresaId, usuarioId, aberto, aoFechar, aoAbrirCaixa }) {
  const [valorAbertura, setValorAbertura] = useState('150.00');
  const [observacao, setObservacao] = useState('');
  const [salvando, setSalvando] = useState(false);

  if (!aberto) return null;

  async function handleConfirmarAbertura(e) {
    e.preventDefault();
    const valorNum = parseFloat(String(valorAbertura).replace(',', '.'));

    if (isNaN(valorNum) || valorNum < 0) {
      alert('Informe um valor inicial válido para o fundo de troco.');
      return;
    }

    setSalvando(true);

    const { data, error } = await supabase
      .from('caixas')
      .insert([{
        empresa_id: empresaId,
        usuario_abertura_id: usuarioId,
        status: 'aberto',
        valor_abertura: valorNum,
        observacao: observacao.trim() || null
      }])
      .select()
      .single();

    setSalvando(false);

    if (error) {
      alert('Erro ao abrir caixa: ' + error.message);
      return;
    }

    setObservacao('');
    aoAbrirCaixa(data);
    aoFechar();
  }

  return (
    <div className="sheet-backdrop" onKeyDown={(e) => e.key === 'Escape' && aoFechar()}>
      <div className="sheet-box glass" style={{ maxWidth: '440px' }} role="dialog" aria-label="Abrir caixa">
        <div className="sheet-header">
          <h2 className="sheet-title">Abrir turno de caixa</h2>
          <button type="button" className="btn" onClick={aoFechar} aria-label="Fechar janela">
            Esc
          </button>
        </div>

        <form onSubmit={handleConfirmarAbertura} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="field-group">
            <label className="field-label" htmlFor="cxa-valor-inicial">Fundo de troco inicial na gaveta (R$)</label>
            <input
              id="cxa-valor-inicial"
              type="number"
              step="0.01"
              min="0"
              className="field num"
              value={valorAbertura}
              onChange={(e) => setValorAbertura(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="cxa-obs-abertura">Observação de abertura (opcional)</label>
            <input
              id="cxa-obs-abertura"
              type="text"
              className="field"
              placeholder="Ex: Turno manhã · R$ 50 em moedas"
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '12px', borderTop: '.5px solid var(--sep)' }}>
            <button type="button" className="btn lg" onClick={aoFechar}>
              Cancelar
            </button>
            <button type="submit" className="btn pri lg" disabled={salvando}>
              {salvando ? 'Abrindo...' : 'Confirmar abertura'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}