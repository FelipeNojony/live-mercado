/* ============================================================================
   TELA DE FRENTE DE CAIXA (PDV)
   Leitura rápida de código de barras/balança, atalhos F2/F4/F8 e recibo não-fiscal
   ============================================================================ */
import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '../../services/supabaseClient.js';
import { formatarMoeda } from '../../utils/balancaParser.js';
import { temPermissao } from '../../utils/permissoes.js';
import { ModalPagamento } from './ModalPagamento.jsx';
import './TelaPDV.css';

export function TelaPDV({ empresa, usuario, caixaAtivo }) {
  const [produtos, setProdutos] = useState([]);
  const [termoBusca, setTermoBusca] = useState('');
  const [carrinho, setCarrinho] = useState([]);
  const [indiceSelecionado, setIndiceSelecionado] = useState(null);
  const [modalPagamentoAberto, setModalPagamentoAberto] = useState(false);
  const [reciboAtual, setReciboAtual] = useState(null);
  const [toastTexto, setToastTexto] = useState(null);

  const inputBuscaRef = useRef(null);

  const podeCancelarItem = temPermissao(usuario, 'acao_cancelar_item');

  function exibirToast(msg) {
    setToastTexto(msg);
    setTimeout(() => setToastTexto(null), 3200);
  }

  const carregarProdutos = useCallback(async () => {
    const { data } = await supabase
      .from('produtos')
      .select('*')
      .eq('empresa_id', empresa.id)
      .eq('ativo', true)
      .order('nome');

    if (data) setProdutos(data);
  }, [empresa.id]);

  useEffect(() => {
    carregarProdutos();
  }, [carregarProdutos]);

  // Mantém o foco no leitor de código de barras quando nenhum modal está aberto
  useEffect(() => {
    if (!modalPagamentoAberto && !reciboAtual) {
      inputBuscaRef.current?.focus();
    }
  }, [modalPagamentoAberto, reciboAtual]);

  const subtotalCarrinho = Number(
    carrinho.reduce((acc, item) => acc + Number(item.subtotal || 0), 0).toFixed(2)
  );

  const totalItensCarrinho = carrinho.reduce(
    (acc, item) => acc + (item.unidade_medida === 'KG' ? 1 : Number(item.quantidade || 0)),
    0
  );

  /**
   * Adiciona um produto ao carrinho (agrupa unidades iguais ou insere nova linha)
   */
  const adicionarAoCarrinho = useCallback((produto, quantidade = 1, precoCustomizado = null) => {
    const qtdNum = Number(quantidade) || 1;
    const precoUnit = precoCustomizado !== null ? Number(precoCustomizado) : Number(produto.preco_venda || 0);

    setCarrinho((anterior) => {
      const idxExistente = anterior.findIndex(
        (item) => item.produto_id === produto.id && produto.unidade_medida !== 'KG'
      );

      if (idxExistente >= 0) {
        const atualizado = [...anterior];
        const novaQtd = Number((atualizado[idxExistente].quantidade + qtdNum).toFixed(3));
        atualizado[idxExistente] = {
          ...atualizado[idxExistente],
          quantidade: novaQtd,
          subtotal: Number((novaQtd * precoUnit).toFixed(2))
        };
        setIndiceSelecionado(idxExistente);
        return atualizado;
      }

      const novoItem = {
        produto_id: produto.id,
        codigo_barras: produto.codigo_barras || '',
        nome: produto.nome,
        unidade_medida: produto.unidade_medida || 'UN',
        quantidade: qtdNum,
        preco_unitario: precoUnit,
        subtotal: Number((qtdNum * precoUnit).toFixed(2))
      };

      const novaLista = [...anterior, novoItem];
      setIndiceSelecionado(novaLista.length - 1);
      return novaLista;
    });

    setTermoBusca('');
    inputBuscaRef.current?.focus();
  }, []);

  /**
   * Remove um item do carrinho respeitando a permissão acao_cancelar_item
   */
  const removerItemCarrinho = useCallback(
    (indiceAlvo) => {
      if (!podeCancelarItem) {
        exibirToast('Sem permissão para cancelar itens no PDV.');
        return;
      }

      setCarrinho((anterior) => {
        if (anterior.length === 0) return anterior;
        const idx = indiceAlvo !== null && indiceAlvo !== undefined ? indiceAlvo : anterior.length - 1;
        const filtrados = anterior.filter((_, i) => i !== idx);
        setIndiceSelecionado(filtrados.length > 0 ? filtrados.length - 1 : null);
        return filtrados;
      });

      inputBuscaRef.current?.focus();
    },
    [podeCancelarItem]
  );

  // Atalhos globais de teclado do PDV (F2 Busca, F4 Cancelar Item, F8 Receber)
  useEffect(() => {
    function handleKeyDown(e) {
      if (modalPagamentoAberto || reciboAtual) return;

      if (e.key === 'F2') {
        e.preventDefault();
        inputBuscaRef.current?.focus();
        inputBuscaRef.current?.select();
      } else if (e.key === 'F4') {
        e.preventDefault();
        if (carrinho.length > 0) {
          removerItemCarrinho(indiceSelecionado);
        }
      } else if (e.key === 'F8') {
        e.preventDefault();
        if (carrinho.length > 0) {
          setModalPagamentoAberto(true);
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalPagamentoAberto, reciboAtual, carrinho.length, indiceSelecionado, removerItemCarrinho]);

  /**
   * Interpreta código bipado (suporta multiplicador ex: 3*789..., etiqueta de balança EAN-13 prefixo 2 ou busca por nome)
   */
  function handleSubmeterBusca(e) {
    e.preventDefault();
    const entrada = termoBusca.trim();
    if (!entrada) return;

    let multiplicador = 1;
    let codigoOuNome = entrada;

    // Suporta prefixo de quantidade: Ex: "3*789123456" ou "2xArroz"
    const matchMulti = entrada.match(/^(\d+(?:[.,]\d+)?)[*xX](.+)$/);
    if (matchMulti) {
      multiplicador = parseFloat(matchMulti[1].replace(',', '.')) || 1;
      codigoOuNome = matchMulti[2].trim();
    }

    // 1. Tenta código de barras exato
    const porEan = produtos.find(
      (p) => p.codigo_barras && p.codigo_barras.trim() === codigoOuNome
    );
    if (porEan) {
      adicionarAoCarrinho(porEan, multiplicador);
      return;
    }

    // 2. Tenta etiqueta de balança EAN-13 iniciada por '2' (2CCCCPPPPPPD)
    if (/^2\d{12}$/.test(codigoOuNome)) {
      const codInterno = codigoOuNome.slice(1, 5).replace(/^0+/, '');
      const valorOuPeso = parseInt(codigoOuNome.slice(7, 12), 10) / 100;
      const prodBalanca = produtos.find(
        (p) => p.codigo_barras === codInterno || p.codigo_barras === codigoOuNome.slice(1, 5)
      );

      if (prodBalanca && Number(prodBalanca.preco_venda) > 0) {
        const pesoCalculado = Number((valorOuPeso / Number(prodBalanca.preco_venda)).toFixed(3));
        adicionarAoCarrinho(prodBalanca, pesoCalculado > 0 ? pesoCalculado : 1);
        return;
      }
    }

    // 3. Se houver apenas 1 resultado filtrado pelo nome, lança direto
    const resultadosNome = produtos.filter((p) =>
      p.nome.toLowerCase().includes(codigoOuNome.toLowerCase())
    );

    if (resultadosNome.length === 1) {
      adicionarAoCarrinho(resultadosNome[0], multiplicador);
      return;
    }

    if (resultadosNome.length === 0) {
      exibirToast(`Produto "${codigoOuNome}" não encontrado.`);
    }
  }

  // Sugestões em tempo real enquanto o operador digita o nome
  const termoLimpoSugestao = termoBusca.replace(/^(\d+(?:[.,]\d+)?)[*xX]/, '').trim();
  const sugestoesBusca =
    termoLimpoSugestao.length >= 2
      ? produtos
          .filter(
            (p) =>
              p.nome.toLowerCase().includes(termoLimpoSugestao.toLowerCase()) ||
              (p.codigo_barras && p.codigo_barras.includes(termoLimpoSugestao))
          )
          .slice(0, 6)
      : [];

  /**
   * Grava a venda no Supabase via RPC e gera o comprovante não-fiscal
   */
  async function confirmarVendaFinal({ desconto, total, troco, pagamentos, clienteId, clienteNome }) {
    const itensPayload = carrinho.map((item) => ({
      produto_id: item.produto_id,
      quantidade: item.quantidade,
      preco_unitario: item.preco_unitario,
      subtotal: item.subtotal
    }));

    const { data, error } = await supabase.rpc('registrar_venda_pdv', {
      p_empresa_id: empresa.id,
      p_caixa_id: caixaAtivo.id,
      p_usuario_id: usuario.id,
      p_cliente_id: clienteId,
      p_subtotal: subtotalCarrinho,
      p_desconto: desconto,
      p_total: total,
      p_troco: troco,
      p_itens: itensPayload,
      p_pagamentos: pagamentos
    });

    if (error) {
      alert('Erro ao finalizar venda: ' + error.message);
      return;
    }

    const numeroVenda = data?.numero_venda || '—';

    setReciboAtual({
      numeroVenda,
      dataHora: new Date().toLocaleString('pt-BR'),
      operador: usuario.nome,
      clienteNome,
      itens: [...carrinho],
      subtotal: subtotalCarrinho,
      desconto,
      total,
      troco,
      pagamentos
    });

    setCarrinho([]);
    setIndiceSelecionado(null);
    setModalPagamentoAberto(false);
    carregarProdutos();
    exibirToast(`Venda #${numeroVenda} registrada com sucesso`);
  }

  function imprimirComprovante() {
    window.print();
  }

  return (
    <div className="pdv-container" style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: '12px', alignItems: 'start' }}>
      {/* Coluna Esquerda: Leitor + Cupom em Aberto */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div className="card" style={{ position: 'relative' }}>
          <form onSubmit={handleSubmeterBusca} style={{ display: 'flex', gap: '8px' }}>
            <input
              ref={inputBuscaRef}
              type="text"
              className="field lg"
              style={{ flex: 1, fontSize: '14px' }}
              placeholder="Bipe o código de barras, digite qtd*código ou busque o produto (F2)..."
              value={termoBusca}
              onChange={(e) => setTermoBusca(e.target.value)}
              autoFocus
            />
            <button type="submit" className="btn pri lg">
              Adicionar
            </button>
          </form>

          {/* Lista rápida de sugestões ao digitar nome */}
          {sugestoesBusca.length > 0 && (
            <div
              className="card"
              style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                zIndex: 20,
                marginTop: '4px',
                padding: '6px',
                boxShadow: 'var(--sh-sheet)'
              }}
            >
              {sugestoesBusca.map((prod) => (
                <button
                  key={prod.id}
                  type="button"
                  onClick={() => adicionarAoCarrinho(prod, 1)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 10px',
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--text)',
                    borderRadius: 'var(--r-sm)',
                    cursor: 'pointer',
                    textAlign: 'left'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 500 }}>{prod.nome}</div>
                    <div className="mono" style={{ fontSize: '11px', color: 'var(--text-2)' }}>
                      {prod.codigo_barras || 'Sem EAN'} · Estoque: {prod.estoque_atual} {prod.unidade_medida}
                    </div>
                  </div>
                  <strong className="num" style={{ color: 'var(--accent-text)' }}>
                    {formatarMoeda(prod.preco_venda)}
                  </strong>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Tabela de Itens da Venda Atual */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div className="cap">Itens da venda atual ({carrinho.length})</div>
            {podeCancelarItem && carrinho.length > 0 && (
              <button
                type="button"
                className="btn ter"
                style={{ color: 'var(--red)' }}
                onClick={() => removerItemCarrinho(indiceSelecionado)}
              >
                Cancelar selecionado (F4)
              </button>
            )}
          </div>

          <div style={{ overflowX: 'auto', border: '.5px solid var(--sep)', borderRadius: 'var(--r-sm)', minHeight: '320px' }}>
            <table className="tabela-finder">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Produto</th>
                  <th className="col-num">Qtd</th>
                  <th className="col-num">Unitário</th>
                  <th className="col-num">Subtotal</th>
                  {podeCancelarItem && <th style={{ textAlign: 'right' }}>Ação</th>}
                </tr>
              </thead>
              <tbody>
                {carrinho.length === 0 ? (
                  <tr>
                    <td colSpan={podeCancelarItem ? 6 : 5} style={{ textAlign: 'center', padding: '48px 16px', color: 'var(--text-2)' }}>
                      Caixa livre. Bipe um produto ou pesquise acima para iniciar a venda.
                    </td>
                  </tr>
                ) : (
                  carrinho.map((item, idx) => {
                    const selecionado = idx === indiceSelecionado;
                    return (
                      <tr
                        key={`${item.produto_id}-${idx}`}
                        onClick={() => setIndiceSelecionado(idx)}
                        style={{
                          background: selecionado ? 'var(--fill-h)' : 'transparent',
                          cursor: 'pointer'
                        }}
                      >
                        <td className="mono">{idx + 1}</td>
                        <td style={{ fontWeight: 500 }}>{item.nome}</td>
                        <td className="col-num">
                          {item.quantidade} {item.unidade_medida}
                        </td>
                        <td className="col-num">{formatarMoeda(item.preco_unitario)}</td>
                        <td className="col-num" style={{ fontWeight: 600 }}>
                          {formatarMoeda(item.subtotal)}
                        </td>
                        {podeCancelarItem && (
                          <td style={{ textAlign: 'right' }}>
                            <button
                              type="button"
                              className="btn ter"
                              style={{ color: 'var(--red)' }}
                              onClick={(e) => {
                                e.stopPropagation();
                                removerItemCarrinho(idx);
                              }}
                            >
                              Remover
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Coluna Direita: Resumo Financeiro e Atalhos */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="cap">Resumo do cupom</div>

          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-2)' }}>
            <span>Volumes</span>
            <span className="num">{totalItensCarrinho}</span>
          </div>

          <div style={{ paddingTop: '10px', borderTop: '.5px solid var(--sep)' }}>
            <div className="cap">Total a pagar</div>
            <div className="num" style={{ fontSize: '28px', fontWeight: 700, color: 'var(--accent-text)', marginTop: '4px' }}>
              {formatarMoeda(subtotalCarrinho)}
            </div>
          </div>

          <button
            type="button"
            className="btn pri lg"
            style={{ width: '100%', justifyContent: 'center' }}
            disabled={carrinho.length === 0}
            onClick={() => setModalPagamentoAberto(true)}
          >
            Finalizar venda (F8)
          </button>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', color: 'var(--text-2)' }}>
          <div className="cap" style={{ marginBottom: '2px' }}>Atalhos do teclado</div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Buscar / Bipar</span>
            <strong className="mono">F2</strong>
          </div>
          {podeCancelarItem && (
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Cancelar item</span>
              <strong className="mono">F4</strong>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Receber / Fechar</span>
            <strong className="mono">F8</strong>
          </div>
        </div>
      </div>

      {/* Sheet de Pagamento Misto */}
      <ModalPagamento
        empresaId={empresa.id}
        usuario={usuario}
        subtotal={subtotalCarrinho}
        aberto={modalPagamentoAberto}
        aoFechar={() => setModalPagamentoAberto(false)}
        aoConfirmarVenda={confirmarVendaFinal}
      />

      {/* Sheet de Comprovante Não-Fiscal após conclusão */}
      {reciboAtual && (
        <div className="sheet-backdrop" onKeyDown={(e) => e.key === 'Escape' && setReciboAtual(null)}>
          <div className="sheet-box glass" style={{ maxWidth: '380px' }} role="dialog" aria-label="Comprovante não-fiscal">
            <div className="sheet-header">
              <h2 className="sheet-title">Comprovante · Venda #{reciboAtual.numeroVenda}</h2>
              <button type="button" className="btn" onClick={() => setReciboAtual(null)}>
                Esc
              </button>
            </div>

            <div
              className="card"
              style={{
                background: 'var(--bg)',
                fontFamily: 'monospace',
                fontSize: '12px',
                lineHeight: 1.45,
                display: 'flex',
                flexDirection: 'column',
                gap: '8px'
              }}
            >
              <div style={{ textAlign: 'center', borderBottom: '1px dashed var(--sep-2)', paddingBottom: '8px' }}>
                <strong>{empresa.nome_fantasia}</strong>
                {empresa.cnpj && <div>CNPJ: {empresa.cnpj}</div>}
                {empresa.endereco && <div>{empresa.endereco}</div>}
                {empresa.telefone && <div>Tel: {empresa.telefone}</div>}
                <div style={{ marginTop: '4px', fontWeight: 600 }}>*** RECIBO NÃO-FISCAL ***</div>
              </div>

              <div>
                <div>Venda: #{reciboAtual.numeroVenda} · {reciboAtual.dataHora}</div>
                <div>Operador: {reciboAtual.operador}</div>
                {reciboAtual.clienteNome && <div>Cliente: {reciboAtual.clienteNome}</div>}
              </div>

              <div style={{ borderTop: '1px dashed var(--sep-2)', borderBottom: '1px dashed var(--sep-2)', padding: '6px 0' }}>
                {reciboAtual.itens.map((it, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                    <span>{it.quantidade}x {it.nome}</span>
                    <span>{formatarMoeda(it.subtotal)}</span>
                  </div>
                ))}
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Subtotal:</span>
                  <span>{formatarMoeda(reciboAtual.subtotal)}</span>
                </div>
                {reciboAtual.desconto > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Desconto:</span>
                    <span>-{formatarMoeda(reciboAtual.desconto)}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '13px', marginTop: '2px' }}>
                  <span>TOTAL PAGO:</span>
                  <span>{formatarMoeda(reciboAtual.total)}</span>
                </div>

                {reciboAtual.pagamentos.map((p, idx) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-2)' }}>
                    <span>• {p.forma_pagamento.replace('_', ' ')}</span>
                    <span>{formatarMoeda(p.valor)}</span>
                  </div>
                ))}

                {reciboAtual.troco > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2px' }}>
                    <span>Troco:</span>
                    <span>{formatarMoeda(reciboAtual.troco)}</span>
                  </div>
                )}
              </div>

              <div style={{ textAlign: 'center', borderTop: '1px dashed var(--sep-2)', paddingTop: '8px', color: 'var(--text-2)' }}>
                {empresa.mensagem_recibo || 'Obrigado pela preferência! Volte sempre.'}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '12px' }}>
              <button type="button" className="btn" onClick={imprimirComprovante}>
                Imprimir
              </button>
              <button type="button" className="btn pri" onClick={() => setReciboAtual(null)} autoFocus>
                Nova venda
              </button>
            </div>
          </div>
        </div>
      )}

      {toastTexto && (
        <div className="toast-container glass">
          <span className="dot" style={{ background: 'var(--green)' }}></span>
          <span>{toastTexto}</span>
        </div>
      )}
    </div>
  );
}