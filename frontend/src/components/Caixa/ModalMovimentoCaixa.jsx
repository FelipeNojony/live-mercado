/* ============================================================================
   SHEET DE SANGRIA E SUPRIMENTO DE CAIXA
   Camada funcional em Liquid Glass (.sheet-box.glass)
   ============================================================================ */
import { useState, useEffect } from 'react';
import { supabase } from '../../services/supabaseClient.js';

export function ModalMovimentoCaixa({ empresaId, caixaId, usuarioId, tipoInicial, aberto, aoFechar, aoConcluir }) {
  const [tipo, setTipo] = useState(tipoInicial || 'sangria');
  const [valor, setValor] = useState('');
  const [motivo, setMotivo] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (aberto) {
      setTipo(tipoInicial || 'sangria');
      setValor('');
      setMotivo('');
    }
  }, [aberto, tipoInicial]);

  if (!aberto) return null;

  async function handleRegistrarMovimento(e) {
    e.preventDefault();
    const valorNum = parseFloat(String(valor).replace(',', '.'));

    if (isNaN(valorNum) || valorNum <= 0) {
      alert('Informe um valor maior que zero.');
      return;
    }

    if (!motivo.trim()) {
      alert('Informe o motivo da movimentação.');
      return;
    }

    setSalvando(true);

    const { error } = await supabase.from('caixa_movimentos').insert([{
      empresa_id: empresaId,
      caixa_id: caixaId,
      usuario_id: usuarioId,
      tipo,
      valor: valorNum,
      motivo: motivo.trim()
    }]);

    setSalvando(false);

    if (error) {
      alert('Erro ao registrar movimento: ' + error.message);
      return;
    }

    aoConcluir(tipo === 'sangria' ? 'Sangria registrada' : 'Suprimento registrado');
    aoFechar();
  }

  return (
    <div className="sheet-backdrop" onKeyDown={(e) => e.key === 'Escape' && aoFechar()}>
      <div className="sheet-box glass" style={{ maxWidth: '460px' }} role="dialog" aria-label="Movimentar gaveta">
        <div className="sheet-header">
          <h2 className="sheet-title">
            {tipo === 'sangria' ? 'Registrar sangria (retirada)' : 'Registrar suprimento (entrada)'}
          </h2>
          <button type="button" className="btn" onClick={aoFechar} aria-label="Fechar janela">
            Esc
          </button>
        </div>

        <form onSubmit={handleRegistrarMovimento} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <div className="field-group">
              <label className="field-label" htmlFor="mov-cxa-tipo">Operação</label>
              <select
                id="mov-cxa-tipo"
                className="field"
                value={tipo}
                onChange={(e) => setTipo(e.target.value)}
              >
                <option value="sangria">Sangria (- gaveta)</option>
                <option value="suprimento">Suprimento (+ gaveta)</option>
              </select>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="mov-cxa-valor">Valor (R$) *</label>
              <input
                id="mov-cxa-valor"
                type="number"
                step="0.01"
                min="0.01"
                className="field num"
                placeholder="0,00"
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                required
                autoFocus
              />
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="mov-cxa-motivo">Motivo *</label>
            <input
              id="mov-cxa-motivo"
              type="text"
              className="field"
              placeholder={tipo === 'sangria' ? 'Ex: Retirada para cofre / Pagamento entrega' : 'Ex: Reforço de notas de R$ 2 e R$ 5'}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              required
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '12px', borderTop: '.5px solid var(--sep)' }}>
            <button type="button" className="btn lg" onClick={aoFechar}>
              Cancelar
            </button>
            <button type="submit" className="btn pri lg" disabled={salvando}>
              {salvando ? 'Salvando...' : 'Confirmar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}