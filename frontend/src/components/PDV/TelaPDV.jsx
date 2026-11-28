/* ============================================================================
   TELA PRINCIPAL DO PDV (FRENTE DE CAIXA)
   Operação orientada a teclado/leitor, persistência local e impressão 80mm
   ============================================================================ */
import { useState, useEffect, useRef } from 'react';
import { supabase } from '../../services/supabaseClient.js';
import { interpretarEntradaPDV, formatarMoeda } from '../../utils/balancaParser.js';
import { ModalBuscaProduto } from './ModalBuscaProduto.jsx';
import { ModalPagamento } from './ModalPagamento.jsx';
import { CupomNaoFiscal } from './CupomNaoFiscal.jsx';
import './TelaPDV.css';

const CHAVE_STORAGE_CARRINHO = 'live_mercado_pdv_carrinho';

export function TelaPDV({ empresa, usuario, caixaAtivo }) {
  const [carrinho, setCarrinho] = useState(() => {
    const salvo = localStorage.getItem(CHAVE_STORAGE_CARRINHO);
    return salvo ? JSON.parse(salvo) : [];
  });

  const [codigoInput, setCodigoInput] = useState('');
  const [statusOperacao, setStatusOperacao] = useState({ cor: 'var(--green)', texto: 'Caixa livre · Aguardando leitura' });
  const [toastTexto, setToastTexto] = useState(null);
  const [modalBuscaAberto, setModalBuscaAberto] = useState(false);
  const [modalPagamentoAberto, setModalPagamentoAberto] = useState(false);
  const [ultimaVendaImpressao, setUltimaVendaImpressao] = useState(null);

  const inputLeitorRef = useRef(null);

  useEffect(() => {
    localStorage.setItem(CHAVE_STORAGE_CARRINHO, JSON.stringify(carrinho));
  }, [carrinho]);

  useEffect(() => {
    if (!modalBuscaAberto && !modalPagamentoAberto) {
      inputLeitorRef.current?.focus();
    }
  }, [modalBuscaAberto, modalPagamentoAberto, carrinho]);

  useEffect(() => {
    function gerenciarAtalhos(e) {
      if (modalBuscaAberto || modalPagamentoAberto) return;

      if (e.key === 'F2') {
        e.preventDefault();
        setModalBuscaAberto(true);
      } else if (e.key === 'F4') {
        e.preventDefault();
        removerUltimoItem();
      } else if (e.key === 'F8' && carrinho.length > 0) {
        e.preventDefault();
        setModalPagamentoAberto(true);
      }
    }

    window.addEventListener('keydown', gerenciarAtalhos);
    return () => window.removeEventListener('keydown', gerenciarAtalhos);
  }, [carrinho, modalBuscaAberto, modalPagamentoAberto]);

  const subtotalCarrinho = carrinho.reduce((acc, item) => acc + item.subtotal, 0);

  function exibirToast(texto) {
    setToastTexto(texto);
    setTimeout(() => setToastTexto(null), 3000);
  }

  async function handleLerCodigo(e) {
    e.preventDefault();
    const leitura = interpretarEntradaPDV(codigoInput);
    setCodigoInput('');

    if (!leitura.valido) return;

    const { data: produto, error } = await supabase
      .from('produtos')
      .select('*')
      .eq('empresa_id', empresa.id)
      .eq('codigo_barras', leitura.codigoBusca)
      .eq('ativo', true)
      .maybeSingle();

    if (error || !produto) {
      setStatusOperacao({
        cor: 'var(--red)',
        texto: `Código não encontrado: ${leitura.codigoBusca}`
      });
      return;
    }

    let quantidadeFinal = leitura.quantidade;
    if (leitura.ehBalanca && produto.preco_venda > 0) {
      quantidadeFinal = Number((leitura.valorTotalEtiqueta / produto.preco_venda).toFixed(3));
    }

    adicionarAoCarrinho(produto, quantidadeFinal);
  }

  function adicionarAoCarrinho(produto, quantidade) {
    setStatusOperacao({
      cor: 'var(--blue)',
      texto: `Registrado: ${produto.nome} (${quantidade} ${produto.unidade_medida})`
    });

    setCarrinho((anterior) => {
      const idx = anterior.findIndex((item) => item.produto_id === produto.id);

      if (idx > -1) {
        const atualizado = [...anterior];
        const novaQtd = Number((atualizado[idx].quantidade + quantidade).toFixed(3));
        atualizado[idx] = {
          ...atualizado[idx],
          quantidade: novaQtd,
          subtotal: Number((novaQtd * produto.preco_venda).toFixed(2))
        };
        return atualizado;
      }

      return [
        ...anterior,
        {
          produto_id: produto.id,
          nome: produto.nome,
          unidade_medida: produto.unidade_medida,
          quantidade,
          preco_unitario: Number(produto.preco_venda),
          subtotal: Number((quantidade * produto.preco_venda).toFixed(2))
        }
      ];
    });
  }

  function removerUltimoItem() {
    if (carrinho.length === 0) return;
    setCarrinho((prev) => prev.slice(0, -1));
    setStatusOperacao({ cor: 'var(--orange)', texto: 'Último item cancelado' });
  }

  async function confirmarVendaFinal(dadosPagamento) {
    const { data, error } = await supabase.rpc('registrar_venda_pdv', {
      p_empresa_id: empresa.id,
      p_caixa_id: caixaAtivo.id,
      p_usuario_id: usuario.id,
      p_cliente_id: dadosPagamento.clienteId,
      p_subtotal: subtotalCarrinho,
      p_desconto: dadosPagamento.desconto,
      p_total: dadosPagamento.total,
      p_troco: dadosPagamento.troco,
      p_itens: carrinho,
      p_pagamentos: dadosPagamento.pagamentos
    });

    if (error) {
      alert('Erro ao registrar venda: ' + error.message);
      return;
    }

    const vendaConcluida = {
      numero_venda: data.numero_venda,
      itens: carrinho,
      subtotal: subtotalCarrinho,
      desconto: dadosPagamento.desconto,
      total: dadosPagamento.total,
      troco: dadosPagamento.troco,
      pagamentos: dadosPagamento.pagamentos,
      clienteNome: dadosPagamento.clienteNome
    };

    setUltimaVendaImpressao(vendaConcluida);
    setModalPagamentoAberto(false);
    setCarrinho([]);
    localStorage.removeItem(CHAVE_STORAGE_CARRINHO);
    setStatusOperacao({ cor: 'var(--green)', texto: 'Caixa livre · Aguardando leitura' });
    exibirToast(`Venda #${data.numero_venda} registrada`);

    setTimeout(() => window.print(), 200);
  }

  return (
    <>
      <div className="pdv-grid">
        <section className="card pdv-painel-lista">
          <form onSubmit={handleLerCodigo} className="pdv-barra-leitor">
            <input
              ref={inputLeitorRef}
              type="text"
              className="field pdv-input-leitor"
              value={codigoInput}
              onChange={(e) => setCodigoInput(e.target.value)}
              placeholder="Bipe o código de barras ou digite QTD*CÓDIGO (ex: 7891000100103)..."
              aria-label="Código de barras do produto"
            />
            <button type="submit" className="btn lg">Adicionar</button>
          </form>

          <div className="pdv-tabela-scroll">
            <table className="tabela-finder">
              <thead>
                <tr>
                  <th style={{ width: '40px' }}>#</th>
                  <th>Produto</th>
                  <th className="col-num">Qtd</th>
                  <th className="col-num">Unitário</th>
                  <th className="col-num">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {carrinho.map((item, idx) => (
                  <tr key={item.produto_id}>
                    <td className="mono">{idx + 1}</td>
                    <td style={{ fontWeight: 500 }}>{item.nome}</td>
                    <td className="col-num">{item.quantidade} {item.unidade_medida}</td>
                    <td className="col-num">{formatarMoeda(item.preco_unitario)}</td>
                    <td className="col-num" style={{ fontWeight: 600 }}>{formatarMoeda(item.subtotal)}</td>
                  </tr>
                ))}

                {carrinho.length === 0 && (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-2)' }}>
                      Nenhum item no carrinho. Bipe um produto ou pressione F2 para buscar.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <aside className="card pdv-painel-lateral">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div className="pdv-kpi-total">
              <div className="cap">Total da compra</div>
              <div className="pdv-valor-total">{formatarMoeda(subtotalCarrinho)}</div>
              <div style={{ fontSize: '12px', color: 'var(--text-2)' }}>
                {carrinho.length} {carrinho.length === 1 ? 'item' : 'itens'} na lista
              </div>
            </div>

            <div className="status-pill">
              <span className="dot" style={{ background: statusOperacao.cor }}></span>
              <span>{statusOperacao.texto}</span>
            </div>
          </div>

          <div className="pdv-acoes-lista">
            <button type="button" className="btn pdv-atalho-linha" onClick={() => setModalBuscaAberto(true)}>
              <span>Buscar produto</span>
              <span className="mono" style={{ color: 'var(--text-2)' }}>F2</span>
            </button>

            <button
              type="button"
              className="btn pdv-atalho-linha"
              disabled={carrinho.length === 0}
              onClick={removerUltimoItem}
            >
              <span>Cancelar último item</span>
              <span className="mono" style={{ color: 'var(--text-2)' }}>F4</span>
            </button>

            <button
              type="button"
              className="btn pri lg pdv-atalho-linha"
              disabled={carrinho.length === 0}
              onClick={() => setModalPagamentoAberto(true)}
            >
              <span>Finalizar venda</span>
              <span className="mono" style={{ color: 'var(--on-accent)', opacity: 0.85 }}>F8</span>
            </button>
          </div>
        </aside>
      </div>

      <ModalBuscaProduto
        empresaId={empresa.id}
        aberto={modalBuscaAberto}
        aoFechar={() => setModalBuscaAberto(false)}
        aoSelecionar={adicionarAoCarrinho}
      />

      <ModalPagamento
        empresaId={empresa.id}
        aberto={modalPagamentoAberto}
        subtotal={subtotalCarrinho}
        aoFechar={() => setModalPagamentoAberto(false)}
        aoConfirmarVenda={confirmarVendaFinal}
      />

      {toastTexto && (
        <div className="toast-container glass">
          <span className="dot" style={{ background: 'var(--green)' }}></span>
          <span>{toastTexto}</span>
        </div>
      )}

      <CupomNaoFiscal empresa={empresa} venda={ultimaVendaImpressao} />
    </>
  );
}