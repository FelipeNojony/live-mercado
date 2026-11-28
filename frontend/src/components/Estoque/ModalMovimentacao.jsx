/* ============================================================================
   SHEET DE MOVIMENTAÇÃO DE ESTOQUE (ENTRADA, PERDA/AVARIA E AJUSTE)
   Camada funcional em Liquid Glass (.sheet-box.glass)
   ============================================================================ */
import { useState, useEffect } from 'react';
import { supabase } from '../../services/supabaseClient.js';

export function ModalMovimentacao({ empresaId, usuarioId, aberto, produto, aoFechar, aoConcluir }) {
  const [tipo, setTipo] = useState('entrada_compra');
  const [quantidade, setQuantidade] = useState('');
  const [usarFatorCaixa, setUsarFatorCaixa] = useState(false);
  const [custoTotalOuUnitario, setCustoTotalOuUnitario] = useState('');
  const [dataValidade, setDataValidade] = useState('');
  const [observacao, setObservacao] = useState('');
  const [processando, setProcessando] = useState(false);

  useEffect(() => {
    if (aberto && produto) {
      setTipo('entrada_compra');
      setQuantidade('');
      setUsarFatorCaixa(false);
      setCustoTotalOuUnitario(String(produto.preco_custo || ''));
      setDataValidade('');
      setObservacao('');
    }
  }, [aberto, produto]);

  if (!aberto || !produto) return null;

  const qtdDigitada = parseFloat(quantidade) || 0;
  const fator = usarFatorCaixa ? Number(produto.fator_conversao || 1) : 1;
  const quantidadeRealUnidades = Number((qtdDigitada * fator).toFixed(3));

  async function handleSalvarMovimento(e) {
    e.preventDefault();
    if (quantidadeRealUnidades <= 0) {
      alert('Informe uma quantidade maior que zero.');
      return;
    }

    setProcessando(true);
    let loteCriadoId = null;

    // 1. Se for entrada e tiver data de validade, cria o lote para monitoramento
    if (tipo === 'entrada_compra' && dataValidade) {
      const { data: lote, error: erroLote } = await supabase
        .from('lotes_validade')
        .insert([{
          empresa_id: empresaId,
          produto_id: produto.id,
          quantidade_inicial: quantidadeRealUnidades,
          quantidade_atual: quantidadeRealUnidades,
          data_validade: dataValidade
        }])
        .select()
        .single();

      if (!erroLote && lote) {
        loteCriadoId = lote.id;
      }
    }

    // 2. Grava a movimentação imutável (a trigger atualiza produtos.estoque_atual)
    const custoInformado = parseFloat(custoTotalOuUnitario);
    const { error } = await supabase.from('movimentacoes_estoque').insert([{
      empresa_id: empresaId,
      produto_id: produto.id,
      lote_id: loteCriadoId,
      usuario_id: usuarioId,
      tipo,
      quantidade: quantidadeRealUnidades,
      custo_unitario: tipo === 'entrada_compra' && !isNaN(custoInformado) ? custoInformado : null,
      documento_referencia: tipo === 'entrada_compra' ? 'Entrada manual' : 'Ajuste retaguarda',
      observacao: observacao.trim() || null
    }]);

    setProcessando(false);

    if (error) {
      alert('Erro ao registrar movimentação: ' + error.message);
      return;
    }

    aoConcluir(`Movimentação registrada (${quantidadeRealUnidades} ${produto.unidade_medida})`);
    aoFechar();
  }

  return (
    <div className="sheet-backdrop" onKeyDown={(e) => e.key === 'Escape' && aoFechar()}>
      <div className="sheet-box glass" role="dialog" aria-label="Movimentar estoque">
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">Movimentar estoque</h2>
            <div style={{ fontSize: '12px', color: 'var(--text-2)' }}>
              {produto.nome} · Saldo atual: <strong className="num">{produto.estoque_atual} {produto.unidade_medida}</strong>
            </div>
          </div>
          <button type="button" className="btn" onClick={aoFechar} aria-label="Fechar janela">
            Esc
          </button>
        </div>

        <form onSubmit={handleSalvarMovimento} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="field-group">
            <label className="field-label" htmlFor="mov-tipo">Tipo de operação</label>
            <select
              id="mov-tipo"
              className="field"
              value={tipo}
              onChange={(e) => setTipo(e.target.value)}
            >
              <option value="entrada_compra">Entrada de compra (+)</option>
              <option value="perda_avaria">Perda, quebra ou vencimento (-)</option>
              <option value="ajuste_entrada">Ajuste de inventário — Sobra (+)</option>
              <option value="ajuste_saida">Ajuste de inventário — Falta (-)</option>
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <div className="field-group">
              <label className="field-label" htmlFor="mov-qtd">
                Quantidade {usarFatorCaixa ? `(em fardos de ${produto.fator_conversao})` : `(${produto.unidade_medida})`}
              </label>
              <input
                id="mov-qtd"
                type="number"
                step="0.001"
                min="0.001"
                className="field num"
                placeholder="0"
                value={quantidade}
                onChange={(e) => setQuantidade(e.target.value)}
                required
                autoFocus
              />
            </div>

            {tipo === 'entrada_compra' ? (
              <div className="field-group">
                <label className="field-label" htmlFor="mov-custo">Novo custo unitário (R$)</label>
                <input
                  id="mov-custo"
                  type="number"
                  step="0.01"
                  min="0"
                  className="field num"
                  value={custoTotalOuUnitario}
                  onChange={(e) => setCustoTotalOuUnitario(e.target.value)}
                />
              </div>
            ) : (
              <div className="field-group">
                <label className="field-label">Impacto no saldo</label>
                <div className="field" style={{ display: 'flex', alignItems: 'center', background: 'var(--bg-2)', color: 'var(--text-2)' }}>
                  <span className="num">
                    {tipo === 'ajuste_entrada' ? '+' : '-'}{quantidadeRealUnidades} {produto.unidade_medida}
                  </span>
                </div>
              </div>
            )}
          </div>

          {tipo === 'entrada_compra' && Number(produto.fator_conversao) > 1 && (
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={usarFatorCaixa}
                onChange={(e) => setUsarFatorCaixa(e.target.checked)}
              />
              <span>
                Multiplicar pelo fardo ({produto.fator_conversao} {produto.unidade_medida}/cx) → Total: <strong className="num">{quantidadeRealUnidades} {produto.unidade_medida}</strong>
              </span>
            </label>
          )}

          {tipo === 'entrada_compra' && (
            <div className="field-group">
              <label className="field-label" htmlFor="mov-validade">Data de validade deste lote (opcional)</label>
              <input
                id="mov-validade"
                type="date"
                className="field"
                value={dataValidade}
                onChange={(e) => setDataValidade(e.target.value)}
              />
            </div>
          )}

          <div className="field-group">
            <label className="field-label" htmlFor="mov-obs">Motivo ou observação</label>
            <input
              id="mov-obs"
              type="text"
              className="field"
              placeholder={tipo === 'perda_avaria' ? 'Ex: Embalagem rasgada no depósito' : 'Opcional...'}
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '12px', borderTop: '.5px solid var(--sep)' }}>
            <button type="button" className="btn lg" onClick={aoFechar}>
              Cancelar
            </button>
            <button type="submit" className="btn pri lg" disabled={processando}>
              {processando ? 'Gravando...' : 'Confirmar movimentação'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}