/* ============================================================================
   SHEET DE CADASTRO E EDIÇÃO DE PRODUTO
   Camada funcional em Liquid Glass (.sheet-box.glass)
   ============================================================================ */
import { useState, useEffect } from 'react';
import { supabase } from '../../services/supabaseClient.js';

export function ModalProduto({ empresaId, usuarioId, aberto, produtoEdicao, aoFechar, aoSalvar }) {
  const [nome, setNome] = useState('');
  const [codigoBarras, setCodigoBarras] = useState('');
  const [unidadeMedida, setUnidadeMedida] = useState('UN');
  const [fatorConversao, setFatorConversao] = useState('1');
  const [precoCusto, setPrecoCusto] = useState('');
  const [precoVenda, setPrecoVenda] = useState('');
  const [estoqueMinimo, setEstoqueMinimo] = useState('5');
  const [estoqueInicial, setEstoqueInicial] = useState('0');
  const [produtoPesavel, setProdutoPesavel] = useState(false);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!aberto) return;

    if (produtoEdicao) {
      setNome(produtoEdicao.nome || '');
      setCodigoBarras(produtoEdicao.codigo_barras || '');
      setUnidadeMedida(produtoEdicao.unidade_medida || 'UN');
      setFatorConversao(String(produtoEdicao.fator_conversao || 1));
      setPrecoCusto(String(produtoEdicao.preco_custo || 0));
      setPrecoVenda(String(produtoEdicao.preco_venda || 0));
      setEstoqueMinimo(String(produtoEdicao.estoque_minimo || 0));
      setEstoqueInicial('0');
      setProdutoPesavel(Boolean(produtoEdicao.produto_pesavel));
    } else {
      setNome('');
      setCodigoBarras('');
      setUnidadeMedida('UN');
      setFatorConversao('1');
      setPrecoCusto('');
      setPrecoVenda('');
      setEstoqueMinimo('5');
      setEstoqueInicial('0');
      setProdutoPesavel(false);
    }
  }, [aberto, produtoEdicao]);

  const custoNum = parseFloat(precoCusto) || 0;
  const vendaNum = parseFloat(precoVenda) || 0;
  const margemPercentual = custoNum > 0 ? (((vendaNum - custoNum) / custoNum) * 100).toFixed(1) : '0.0';

  async function handleSubmit(e) {
    e.preventDefault();
    if (!nome.trim() || vendaNum <= 0) {
      alert('Preencha o nome do produto e um preço de venda maior que zero.');
      return;
    }

    setSalvando(true);

    const payload = {
      empresa_id: empresaId,
      nome: nome.trim(),
      codigo_barras: codigoBarras.trim() || null,
      unidade_medida: unidadeMedida,
      fator_conversao: parseFloat(fatorConversao) || 1,
      preco_custo: custoNum,
      preco_venda: vendaNum,
      estoque_minimo: parseFloat(estoqueMinimo) || 0,
      produto_pesavel: produtoPesavel,
      updated_at: new Date().toISOString()
    };

    if (produtoEdicao) {
      const { error } = await supabase
        .from('produtos')
        .update(payload)
        .eq('id', produtoEdicao.id);

      setSalvando(false);
      if (error) {
        alert('Erro ao atualizar produto: ' + error.message);
        return;
      }
      aoSalvar('Produto atualizado');
    } else {
      const { data: novoProd, error } = await supabase
        .from('produtos')
        .insert([{ ...payload, estoque_atual: 0 }])
        .select()
        .single();

      if (error) {
        setSalvando(false);
        alert('Erro ao cadastrar produto: ' + error.message);
        return;
      }

      // Se informou estoque inicial, gera movimentação para a trigger somar o saldo
      const qtdInicial = parseFloat(estoqueInicial) || 0;
      if (qtdInicial > 0 && novoProd) {
        await supabase.from('movimentacoes_estoque').insert([{
          empresa_id: empresaId,
          produto_id: novoProd.id,
          usuario_id: usuarioId,
          tipo: 'ajuste_entrada',
          quantidade: qtdInicial,
          custo_unitario: custoNum,
          documento_referencia: 'Saldo inicial',
          observacao: 'Cadastro inicial do produto'
        }]);
      }

      setSalvando(false);
      aoSalvar('Produto cadastrado com sucesso');
    }

    aoFechar();
  }

  if (!aberto) return null;

  return (
    <div className="sheet-backdrop" onKeyDown={(e) => e.key === 'Escape' && aoFechar()}>
      <div className="sheet-box glass" role="dialog" aria-label={produtoEdicao ? 'Editar produto' : 'Novo produto'}>
        <div className="sheet-header">
          <h2 className="sheet-title">{produtoEdicao ? 'Editar produto' : 'Novo produto'}</h2>
          <button type="button" className="btn" onClick={aoFechar} aria-label="Fechar janela">
            Esc
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="field-group">
            <label className="field-label" htmlFor="prod-nome">Nome do produto *</label>
            <input
              id="prod-nome"
              type="text"
              className="field"
              placeholder="Ex: Açúcar Refinado 1kg"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px 110px', gap: '8px' }}>
            <div className="field-group">
              <label className="field-label" htmlFor="prod-ean">Código de barras (EAN)</label>
              <input
                id="prod-ean"
                type="text"
                className="field mono"
                placeholder="Bipe ou digite..."
                value={codigoBarras}
                onChange={(e) => setCodigoBarras(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="prod-un">Unidade</label>
              <select
                id="prod-un"
                className="field"
                value={unidadeMedida}
                onChange={(e) => setUnidadeMedida(e.target.value)}
              >
                <option value="UN">UN (Unidade)</option>
                <option value="KG">KG (Quilo)</option>
                <option value="LT">LT (Litro)</option>
                <option value="CX">CX (Caixa)</option>
                <option value="PCT">PCT (Pacote)</option>
              </select>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="prod-fator" title="Quantas unidades vêm dentro de 1 caixa/fardo">
                Unid. p/ fardo
              </label>
              <input
                id="prod-fator"
                type="number"
                step="0.001"
                min="0.001"
                className="field num"
                value={fatorConversao}
                onChange={(e) => setFatorConversao(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 110px', gap: '8px' }}>
            <div className="field-group">
              <label className="field-label" htmlFor="prod-custo">Preço de custo (R$)</label>
              <input
                id="prod-custo"
                type="number"
                step="0.01"
                min="0"
                className="field num"
                placeholder="0,00"
                value={precoCusto}
                onChange={(e) => setPrecoCusto(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="prod-venda">
                Preço de venda (R$) * <span style={{ color: 'var(--accent-text)' }}>({margemPercentual}%)</span>
              </label>
              <input
                id="prod-venda"
                type="number"
                step="0.01"
                min="0.01"
                className="field num"
                placeholder="0,00"
                value={precoVenda}
                onChange={(e) => setPrecoVenda(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="prod-min">Estoque mínimo</label>
              <input
                id="prod-min"
                type="number"
                step="0.001"
                min="0"
                className="field num"
                value={estoqueMinimo}
                onChange={(e) => setEstoqueMinimo(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '4px' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={produtoPesavel}
                onChange={(e) => setProdutoPesavel(e.target.checked)}
              />
              <span>Produto pesado em balança (etiqueta EAN-13)</span>
            </label>

            {!produtoEdicao && (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <label className="field-label" htmlFor="prod-inicial">Estoque inicial:</label>
                <input
                  id="prod-inicial"
                  type="number"
                  step="0.001"
                  min="0"
                  className="field num"
                  style={{ width: '84px' }}
                  value={estoqueInicial}
                  onChange={(e) => setEstoqueInicial(e.target.value)}
                />
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '12px', borderTop: '.5px solid var(--sep)' }}>
            <button type="button" className="btn lg" onClick={aoFechar}>
              Cancelar
            </button>
            <button type="submit" className="btn pri lg" disabled={salvando}>
              {salvando ? 'Salvando...' : 'Salvar produto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}