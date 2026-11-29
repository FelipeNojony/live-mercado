/* ============================================================================
   SHEET DE FINALIZAÇÃO E PAGAMENTO MISTO (ATALHO F8)
   Camada funcional em Liquid Glass (.sheet-box.glass)
   ============================================================================ */
import { useState, useEffect } from 'react';
import { supabase } from '../../services/supabaseClient.js';
import { formatarMoeda } from '../../utils/balancaParser.js';
import { temPermissao } from '../../utils/permissoes.js';

export function ModalPagamento({ empresaId, usuario, subtotal, aberto, aoFechar, aoConfirmarVenda }) {
  const [desconto, setDesconto] = useState(0);
  const [formaAtual, setFormaAtual] = useState('dinheiro');
  const [valorAtual, setValorAtual] = useState('');
  const [pagamentos, setPagamentos] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [clienteSelecionado, setClienteSelecionado] = useState('');
  const [processando, setProcessando] = useState(false);

  const podeDarDesconto = temPermissao(usuario, 'acao_dar_desconto');
  const podeVenderFiado = temPermissao(usuario, 'acao_vender_fiado');

  useEffect(() => {
    if (!aberto) return;

    setDesconto(0);
    setFormaAtual('dinheiro');
    setValorAtual(subtotal.toFixed(2));
    setPagamentos([]);
    setClienteSelecionado('');

    async function carregarClientes() {
      const { data } = await supabase
        .from('clientes')
        .select('id, nome, saldo_devedor')
        .eq('empresa_id', empresaId)
        .eq('ativo', true)
        .order('nome');
      if (data) setClientes(data);
    }

    if (podeVenderFiado) {
      carregarClientes();
    }
  }, [aberto, subtotal, empresaId, podeVenderFiado]);

  if (!aberto) return null;

  const descontoAplicado = podeDarDesconto ? Number(desconto || 0) : 0;
  const totalLiquido = Math.max(0, subtotal - descontoAplicado);
  const totalPago = pagamentos.reduce((acc, p) => acc + p.valor, 0);
  const restante = Math.max(0, Number((totalLiquido - totalPago).toFixed(2)));
  const troco = Math.max(0, Number((totalPago - totalLiquido).toFixed(2)));

  function adicionarPagamento(e) {
    e.preventDefault();
    const valorNum = parseFloat(String(valorAtual).replace(',', '.'));
    if (isNaN(valorNum) || valorNum <= 0) return;

    if (formaAtual === 'fiado' && !clienteSelecionado) {
      alert('Selecione um cliente cadastrado para lançar no fiado.');
      return;
    }

    const novaLista = [...pagamentos, { forma_pagamento: formaAtual, valor: valorNum }];
    setPagamentos(novaLista);

    const novoTotalPago = novaLista.reduce((acc, p) => acc + p.valor, 0);
    const novoRestante = Math.max(0, totalLiquido - novoTotalPago);
    setValorAtual(novoRestante > 0 ? novoRestante.toFixed(2) : '');
  }

  async function finalizar() {
    if (restante > 0.009) return;
    setProcessando(true);
    const clienteObj = clientes.find((c) => c.id === clienteSelecionado);

    await aoConfirmarVenda({
      desconto: descontoAplicado,
      total: totalLiquido,
      troco,
      pagamentos,
      clienteId: clienteSelecionado || null,
      clienteNome: clienteObj ? clienteObj.nome : null
    });
    setProcessando(false);
  }

  return (
    <div className="sheet-backdrop" onKeyDown={(e) => e.key === 'Escape' && aoFechar()}>
      <div className="sheet-box glass" role="dialog" aria-label="Finalizar venda">
        <div className="sheet-header">
          <h2 className="sheet-title">Finalizar venda</h2>
          <button type="button" className="btn" onClick={aoFechar} aria-label="Fechar pagamento">
            Esc
          </button>
        </div>

        <div className="card" style={{ background: 'var(--bg-2)', marginBottom: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-2)' }}>Subtotal</span>
            <span className="num">{formatarMoeda(subtotal)}</span>
          </div>

          {podeDarDesconto && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label className="field-label" htmlFor="campo-desconto">Desconto (R$)</label>
              <input
                id="campo-desconto"
                type="number"
                step="0.01"
                min="0"
                className="field num"
                style={{ width: '100px', textAlign: 'right' }}
                value={desconto}
                onChange={(e) => {
                  const desc = parseFloat(e.target.value) || 0;
                  setDesconto(desc);
                  setValorAtual(Math.max(0, subtotal - desc - totalPago).toFixed(2));
                }}
              />
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '8px', borderTop: '.5px solid var(--sep)', fontWeight: 600, fontSize: '15px' }}>
            <span>Total a pagar</span>
            <span className="num" style={{ color: 'var(--accent-text)' }}>{formatarMoeda(totalLiquido)}</span>
          </div>
        </div>

        <form onSubmit={adicionarPagamento} style={{ display: 'grid', gridTemplateColumns: '1fr 120px 84px', gap: '8px', marginBottom: '10px' }}>
          <select className="field" value={formaAtual} onChange={(e) => setFormaAtual(e.target.value)}>
            <option value="dinheiro">Dinheiro</option>
            <option value="pix">Pix</option>
            <option value="cartao_debito">Cartão de débito</option>
            <option value="cartao_credito">Cartão de crédito</option>
            {podeVenderFiado && <option value="fiado">Fiado (caderneta)</option>}
          </select>

          <input
            type="number"
            step="0.01"
            className="field num"
            placeholder="Valor"
            value={valorAtual}
            onChange={(e) => setValorAtual(e.target.value)}
          />

          <button type="submit" className="btn">Lançar</button>
        </form>

        {formaAtual === 'fiado' && podeVenderFiado && (
          <div className="field-group" style={{ marginBottom: '10px' }}>
            <label className="field-label">Cliente da caderneta</label>
            <select
              className="field"
              value={clienteSelecionado}
              onChange={(e) => setClienteSelecionado(e.target.value)}
            >
              <option value="">Selecione um cliente...</option>
              {clientes.map((cli) => (
                <option key={cli.id} value={cli.id}>
                  {cli.nome} (Devedor: {formatarMoeda(cli.saldo_devedor)})
                </option>
              ))}
            </select>
          </div>
        )}

        {pagamentos.length > 0 && (
          <div className="card" style={{ padding: '6px 10px', marginBottom: '12px' }}>
            {pagamentos.map((p, idx) => (
              <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: '28px', borderBottom: idx < pagamentos.length - 1 ? '.5px solid var(--sep)' : 'none' }}>
                <span>{p.forma_pagamento.replace('_', ' ')}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <strong className="num">{formatarMoeda(p.valor)}</strong>
                  <button
                    type="button"
                    className="btn ter"
                    style={{ color: 'var(--red)' }}
                    onClick={() => setPagamentos(pagamentos.filter((_, i) => i !== idx))}
                  >
                    Remover
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '12px', borderTop: '.5px solid var(--sep)' }}>
          <div className="status-pill">
            {restante > 0 ? (
              <>
                <span className="dot" style={{ background: 'var(--orange)' }}></span>
                <span>Falta pagar: <strong className="num">{formatarMoeda(restante)}</strong></span>
              </>
            ) : (
              <>
                <span className="dot" style={{ background: 'var(--green)' }}></span>
                <span>Troco: <strong className="num">{formatarMoeda(troco)}</strong></span>
              </>
            )}
          </div>

          <button
            type="button"
            className="btn pri lg"
            disabled={restante > 0.009 || processando}
            onClick={finalizar}
          >
            {processando ? 'Salvando...' : 'Concluir e imprimir'}
          </button>
        </div>
      </div>
    </div>
  );
}