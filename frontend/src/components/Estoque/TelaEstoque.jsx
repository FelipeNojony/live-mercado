/* ============================================================================
   TELA DE RETAGUARDA: PRODUTOS, ESTOQUE, VALIDADE E IMPORTAÇÃO DE XML
   ============================================================================ */
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../services/supabaseClient.js';
import { formatarMoeda } from '../../utils/balancaParser.js';
import { temPermissao } from '../../utils/permissoes.js';
import { ModalProduto } from './ModalProduto.jsx';
import { ModalMovimentacao } from './ModalMovimentacao.jsx';
import { ModalImportarXML } from './ModalImportarXML.jsx';
import './TelaEstoque.css';

export function TelaEstoque({ empresa, usuario }) {
  const [produtos, setProdutos] = useState([]);
  const [lotesProximos, setLotesProximos] = useState([]);
  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('todos');
  const [carregando, setCarregando] = useState(true);

  const [modalProdutoAberto, setModalProdutoAberto] = useState(false);
  const [produtoEmEdicao, setProdutoEmEdicao] = useState(null);
  const [modalMovAberto, setModalMovAberto] = useState(false);
  const [produtoMovimentacao, setProdutoMovimentacao] = useState(null);
  const [modalXmlAberto, setModalXmlAberto] = useState(false);
  const [toastTexto, setToastTexto] = useState(null);

  const podeEditarEstoque = temPermissao(usuario, 'acao_editar_estoque');
  const diasAlertaValidade = Number(empresa.dias_alerta_validade || 30);

  const buscarDadosBanco = useCallback(async () => {
    const hoje = new Date();
    const limiteDias = new Date();
    limiteDias.setDate(hoje.getDate() + diasAlertaValidade);

    const [resProd, resLotes] = await Promise.all([
      supabase
        .from('produtos')
        .select('*')
        .eq('empresa_id', empresa.id)
        .eq('ativo', true)
        .order('nome'),
      supabase
        .from('lotes_validade')
        .select('id, produto_id, data_validade, quantidade_atual')
        .eq('empresa_id', empresa.id)
        .gt('quantidade_atual', 0)
        .lte('data_validade', limiteDias.toISOString().split('T')[0])
        .order('data_validade')
    ]);

    if (resProd.data) setProdutos(resProd.data);
    if (resLotes.data) setLotesProximos(resLotes.data);
    setCarregando(false);
  }, [empresa.id, diasAlertaValidade]);

  useEffect(() => {
    buscarDadosBanco();
  }, [buscarDadosBanco]);

  function exibirToast(msg) {
    setToastTexto(msg);
    setTimeout(() => setToastTexto(null), 3000);
  }

  function recarregarAposAcao(msg) {
    setCarregando(true);
    buscarDadosBanco();
    exibirToast(msg);
  }

  const valorTotalCusto = produtos.reduce(
    (acc, p) => acc + Math.max(0, Number(p.estoque_atual)) * Number(p.preco_custo),
    0
  );

  const itensEstoqueBaixo = produtos.filter(
    (p) => Number(p.estoque_atual) <= Number(p.estoque_minimo)
  );

  const idsProdutosVencendo = new Set(lotesProximos.map((l) => l.produto_id));

  const produtosFiltrados = produtos.filter((p) => {
    const bateBusca =
      !busca.trim() ||
      p.nome.toLowerCase().includes(busca.toLowerCase()) ||
      (p.codigo_barras && p.codigo_barras.includes(busca.trim()));

    if (!bateBusca) return false;
    if (filtroStatus === 'baixo') return Number(p.estoque_atual) <= Number(p.estoque_minimo);
    if (filtroStatus === 'vencendo') return idsProdutosVencendo.has(p.id);
    return true;
  });

  function obterStatusProduto(prod) {
    const atual = Number(prod.estoque_atual);
    const minimo = Number(prod.estoque_minimo);

    if (atual <= 0) return { cor: 'var(--red)', texto: 'Sem estoque' };
    if (atual <= minimo) return { cor: 'var(--orange)', texto: 'Estoque baixo' };
    if (idsProdutosVencendo.has(prod.id)) return { cor: 'var(--orange)', texto: 'Vence em breve' };
    return { cor: 'var(--green)', texto: 'Normal' };
  }

  function obterProximaValidade(produtoId) {
    const lote = lotesProximos.find((l) => l.produto_id === produtoId);
    if (!lote) return '—';
    const [ano, mes, dia] = lote.data_validade.split('-');
    return `${dia}/${mes}/${ano}`;
  }

  return (
    <div className="estoque-container">
      <section className="estoque-kpis">
        <div className="card">
          <div className="cap">Produtos ativos</div>
          <div className="kpi-valor">{produtos.length}</div>
          <div className="kpi-sub">Itens no catálogo</div>
        </div>

        <div className="card">
          <div className="cap">Capital em estoque</div>
          <div className="kpi-valor">{formatarMoeda(valorTotalCusto)}</div>
          <div className="kpi-sub">Calculado a preço de custo</div>
        </div>

        <div className="card">
          <div className="cap">Reposição necessária</div>
          <div className="kpi-valor" style={{ color: itensEstoqueBaixo.length > 0 ? 'var(--orange)' : 'inherit' }}>
            {itensEstoqueBaixo.length}
          </div>
          <div className="kpi-sub">Abaixo ou no mínimo</div>
        </div>

        <div className="card">
          <div className="cap">Atenção validade</div>
          <div className="kpi-valor" style={{ color: idsProdutosVencendo.size > 0 ? 'var(--orange)' : 'inherit' }}>
            {idsProdutosVencendo.size}
          </div>
          <div className="kpi-sub">Vencem nos próximos {diasAlertaValidade} dias</div>
        </div>
      </section>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div className="estoque-toolbar">
          <div className="estoque-filtros-esq">
            <input
              type="text"
              className="field"
              style={{ width: '240px' }}
              placeholder="Filtrar por nome ou EAN..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />

            <button
              type="button"
              className={`chip ${filtroStatus === 'todos' ? 'ativo' : ''}`}
              onClick={() => setFiltroStatus('todos')}
            >
              Todos ({produtos.length})
            </button>

            <button
              type="button"
              className={`chip ${filtroStatus === 'baixo' ? 'ativo' : ''}`}
              onClick={() => setFiltroStatus('baixo')}
            >
              <span className="dot" style={{ background: 'var(--orange)' }}></span>
              <span>Estoque baixo ({itensEstoqueBaixo.length})</span>
            </button>

            <button
              type="button"
              className={`chip ${filtroStatus === 'vencendo' ? 'ativo' : ''}`}
              onClick={() => setFiltroStatus('vencendo')}
            >
              <span className="dot" style={{ background: 'var(--red)' }}></span>
              <span>Vencendo ({idsProdutosVencendo.size})</span>
            </button>
          </div>

          {podeEditarEstoque && (
            <div className="estoque-acoes-dir">
              <button type="button" className="btn" onClick={() => setModalXmlAberto(true)}>
                Importar XML NF-e
              </button>

              <button
                type="button"
                className="btn pri"
                onClick={() => {
                  setProdutoEmEdicao(null);
                  setModalProdutoAberto(true);
                }}
              >
                + Novo produto
              </button>
            </div>
          )}
        </div>

        <div className="estoque-tabela-wrapper">
          <table className="tabela-finder">
            <thead>
              <tr>
                <th>Status</th>
                <th>Produto</th>
                <th>Código EAN</th>
                <th className="col-num">Custo</th>
                <th className="col-num">Venda</th>
                <th className="col-num">Saldo</th>
                <th>Próx. validade</th>
                {podeEditarEstoque && <th style={{ textAlign: 'right' }}>Ações</th>}
              </tr>
            </thead>
            <tbody>
              {carregando ? (
                <tr>
                  <td colSpan={podeEditarEstoque ? 8 : 7} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-2)' }}>
                    Carregando catálogo...
                  </td>
                </tr>
              ) : produtosFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={podeEditarEstoque ? 8 : 7} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-2)' }}>
                    Nenhum produto encontrado para o filtro atual.
                  </td>
                </tr>
              ) : (
                produtosFiltrados.map((prod) => {
                  const status = obterStatusProduto(prod);
                  return (
                    <tr key={prod.id}>
                      <td>
                        <span className="status-pill">
                          <span className="dot" style={{ background: status.cor }}></span>
                          <span>{status.texto}</span>
                        </span>
                      </td>
                      <td style={{ fontWeight: 500 }}>{prod.nome}</td>
                      <td className="mono">{prod.codigo_barras || '—'}</td>
                      <td className="col-num">{formatarMoeda(prod.preco_custo)}</td>
                      <td className="col-num" style={{ fontWeight: 600 }}>{formatarMoeda(prod.preco_venda)}</td>
                      <td className="col-num">
                        <strong>{prod.estoque_atual}</strong> {prod.unidade_medida}
                      </td>
                      <td className="mono">{obterProximaValidade(prod.id)}</td>
                      {podeEditarEstoque && (
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '4px' }}>
                            <button
                              type="button"
                              className="btn ter"
                              onClick={() => {
                                setProdutoMovimentacao(prod);
                                setModalMovAberto(true);
                              }}
                            >
                              Movimentar
                            </button>
                            <button
                              type="button"
                              className="btn ter"
                              onClick={() => {
                                setProdutoEmEdicao(prod);
                                setModalProdutoAberto(true);
                              }}
                            >
                              Editar
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {podeEditarEstoque && modalProdutoAberto && (
        <ModalProduto
          empresaId={empresa.id}
          usuarioId={usuario.id}
          produtoEdicao={produtoEmEdicao}
          aoFechar={() => setModalProdutoAberto(false)}
          aoSalvar={recarregarAposAcao}
        />
      )}

      {podeEditarEstoque && modalMovAberto && produtoMovimentacao && (
        <ModalMovimentacao
          empresaId={empresa.id}
          usuarioId={usuario.id}
          produto={produtoMovimentacao}
          aoFechar={() => setModalMovAberto(false)}
          aoConcluir={recarregarAposAcao}
        />
      )}

      {podeEditarEstoque && modalXmlAberto && (
        <ModalImportarXML
          empresaId={empresa.id}
          usuarioId={usuario.id}
          produtosExistentes={produtos}
          aberto={modalXmlAberto}
          aoFechar={() => setModalXmlAberto(false)}
          aoConcluir={recarregarAposAcao}
        />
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