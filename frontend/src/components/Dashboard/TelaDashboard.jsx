/* ============================================================================
   TELA DE DASHBOARD GERENCIAL (VISÃO DO DONO DO MERCADO)
   Consolida faturamento, lucro estimado, auditoria de caixa, curva A e alertas
   ============================================================================ */
import { useState, useEffect } from 'react';
import { supabase } from '../../services/supabaseClient.js';
import { formatarMoeda } from '../../utils/balancaParser.js';
import './TelaDashboard.css';

export function TelaDashboard({ empresa, aoNavegar }) {
  const [periodo, setPeriodo] = useState('hoje'); // 'hoje' | 'ontem' | '7dias' | 'mes'
  const [carregando, setCarregando] = useState(true);

  const [vendasPeriodo, setVendasPeriodo] = useState([]);
  const [movimentosCaixa, setMovimentosCaixa] = useState([]);
  const [perdasEstoque, setPerdasEstoque] = useState([]);
  const [turnosFechados, setTurnosFechados] = useState([]);
  const [mapaUsuarios, setMapaUsuarios] = useState({});
  const [alertas, setAlertas] = useState({
    estoqueBaixo: 0,
    vencendo30Dias: 0,
    clientesNoLimite: 0
  });

  useEffect(() => {
    carregarDashboard();
  }, [empresa.id, periodo]);

  /**
   * Calcula a janela inicial e final em ISO conforme o botão de período ativo
   */
  function obterIntervaloDatas(filtro) {
    const agora = new Date();
    const inicio = new Date(agora);
    const fim = new Date(agora);

    fim.setHours(23, 59, 59, 999);

    if (filtro === 'hoje') {
      inicio.setHours(0, 0, 0, 0);
    } else if (filtro === 'ontem') {
      inicio.setDate(agora.getDate() - 1);
      inicio.setHours(0, 0, 0, 0);
      fim.setDate(agora.getDate() - 1);
      fim.setHours(23, 59, 59, 999);
    } else if (filtro === '7dias') {
      inicio.setDate(agora.getDate() - 6);
      inicio.setHours(0, 0, 0, 0);
    } else if (filtro === 'mes') {
      inicio.setDate(1);
      inicio.setHours(0, 0, 0, 0);
    }

    return {
      inicioISO: inicio.toISOString(),
      fimISO: fim.toISOString()
    };
  }

  async function carregarDashboard() {
    setCarregando(true);
    const { inicioISO, fimISO } = obterIntervaloDatas(periodo);

    const hoje = new Date();
    const limite30Dias = new Date();
    limite30Dias.setDate(hoje.getDate() + 30);

    const [
      resVendas,
      resMovCaixa,
      resPerdas,
      resTurnos,
      resUsuarios,
      resProdutos,
      resLotes,
      resClientes
    ] = await Promise.all([
      supabase
        .from('vendas')
        .select('id, numero_venda, subtotal, desconto, total, troco, created_at, venda_pagamentos(forma_pagamento, valor), venda_itens(produto_id, quantidade, preco_unitario, subtotal, produtos(nome, preco_custo))')
        .eq('empresa_id', empresa.id)
        .eq('status', 'concluida')
        .gte('created_at', inicioISO)
        .lte('created_at', fimISO),
      supabase
        .from('caixa_movimentos')
        .select('id, tipo, valor, motivo, created_at')
        .eq('empresa_id', empresa.id)
        .gte('created_at', inicioISO)
        .lte('created_at', fimISO),
      supabase
        .from('movimentacoes_estoque')
        .select('id, quantidade, custo_unitario, produtos(preco_custo)')
        .eq('empresa_id', empresa.id)
        .eq('tipo', 'perda_avaria')
        .gte('created_at', inicioISO)
        .lte('created_at', fimISO),
      supabase
        .from('caixas')
        .select('*')
        .eq('empresa_id', empresa.id)
        .eq('status', 'fechado')
        .order('fechado_em', { ascending: false })
        .limit(8),
      supabase
        .from('usuarios')
        .select('id, nome')
        .eq('empresa_id', empresa.id),
      supabase
        .from('produtos')
        .select('id, estoque_atual, estoque_minimo')
        .eq('empresa_id', empresa.id)
        .eq('ativo', true),
      supabase
        .from('lotes_validade')
        .select('produto_id')
        .eq('empresa_id', empresa.id)
        .gt('quantidade_atual', 0)
        .lte('data_validade', limite30Dias.toISOString().split('T')[0]),
      supabase
        .from('clientes')
        .select('id, saldo_devedor, limite_credito')
        .eq('empresa_id', empresa.id)
        .eq('ativo', true)
    ]);

    if (resVendas.data) setVendasPeriodo(resVendas.data);
    if (resMovCaixa.data) setMovimentosCaixa(resMovCaixa.data);
    if (resPerdas.data) setPerdasEstoque(resPerdas.data);
    if (resTurnos.data) setTurnosFechados(resTurnos.data);

    // Mapeia ID -> Nome dos funcionários para exibir na auditoria de caixa
    const dictUsuarios = {};
    (resUsuarios.data || []).forEach((u) => {
      dictUsuarios[u.id] = u.nome;
    });
    setMapaUsuarios(dictUsuarios);

    // Calcula contadores de alerta da retaguarda
    const qtdBaixo = (resProdutos.data || []).filter(
      (p) => Number(p.estoque_atual) <= Number(p.estoque_minimo)
    ).length;

    const idsVencendo = new Set((resLotes.data || []).map((l) => l.produto_id));

    const qtdLimite = (resClientes.data || []).filter((c) => {
      const lim = Number(c.limite_credito || 0);
      return lim > 0 && Number(c.saldo_devedor || 0) >= lim;
    }).length;

    setAlertas({
      estoqueBaixo: qtdBaixo,
      vencendo30Dias: idsVencendo.size,
      clientesNoLimite: qtdLimite
    });

    setCarregando(false);
  }

  /* ==========================================================================
     CÁLCULOS FINANCEIROS E OPERACIONAIS DO PERÍODO
     ========================================================================== */
  const faturamentoBruto = vendasPeriodo.reduce(
    (acc, v) => acc + Number(v.total || 0),
    0
  );

  let custoTotalVendido = 0;
  const mapaTopProdutos = {};

  vendasPeriodo.forEach((venda) => {
    (venda.venda_itens || []).forEach((item) => {
      const qtd = Number(item.quantidade || 0);
      const custoUnit = Number(item.produtos?.preco_custo || 0);
      const subItem = Number(item.subtotal || 0);
      const nomeProd = item.produtos?.nome || 'Produto removido';

      custoTotalVendido += qtd * custoUnit;

      if (!mapaTopProdutos[item.produto_id]) {
        mapaTopProdutos[item.produto_id] = {
          nome: nomeProd,
          quantidade: 0,
          faturamento: 0
        };
      }
      mapaTopProdutos[item.produto_id].quantidade += qtd;
      mapaTopProdutos[item.produto_id].faturamento += subItem;
    });
  });

  const lucroBruto = Math.max(0, faturamentoBruto - custoTotalVendido);
  const margemMedia =
    faturamentoBruto > 0 ? ((lucroBruto / faturamentoBruto) * 100).toFixed(1) : '0.0';

  const ticketMedio =
    vendasPeriodo.length > 0 ? faturamentoBruto / vendasPeriodo.length : 0;

  const totalSangrias = movimentosCaixa
    .filter((m) => m.tipo === 'sangria')
    .reduce((acc, m) => acc + Number(m.valor || 0), 0);

  const totalPerdas = perdasEstoque.reduce((acc, p) => {
    const custo = Number(p.custo_unitario ?? p.produtos?.preco_custo ?? 0);
    return acc + Number(p.quantidade || 0) * custo;
  }, 0);

  const totalSaidas = totalSangrias + totalPerdas;

  // Distribuição líquida por meio de pagamento
  const porForma = {
    pix: 0,
    dinheiro: 0,
    cartao_debito: 0,
    cartao_credito: 0,
    fiado: 0
  };

  vendasPeriodo.forEach((venda) => {
    const trocoVenda = Number(venda.troco || 0);
    (venda.venda_pagamentos || []).forEach((pag) => {
      const val = Number(pag.valor || 0);
      if (pag.forma_pagamento === 'dinheiro') {
        porForma.dinheiro += Math.max(0, val - trocoVenda);
      } else if (porForma[pag.forma_pagamento] !== undefined) {
        porForma[pag.forma_pagamento] += val;
      }
    });
  });

  const totalMeios = Object.values(porForma).reduce((acc, v) => acc + v, 0);

  const listaFormasVisual = [
    { chave: 'pix', rotulo: 'Pix', valor: porForma.pix, cor: 'var(--green)' },
    { chave: 'dinheiro', rotulo: 'Dinheiro (líquido)', valor: porForma.dinheiro, cor: 'var(--accent)' },
    { chave: 'cartao_debito', rotulo: 'Cartão de débito', valor: porForma.cartao_debito, cor: 'var(--blue)' },
    { chave: 'cartao_credito', rotulo: 'Cartão de crédito', valor: porForma.cartao_credito, cor: 'var(--blue)' },
    { chave: 'fiado', rotulo: 'Fiado (caderneta)', valor: porForma.fiado, cor: 'var(--orange)' }
  ];

  // Ranking Top 5 produtos mais vendidos
  const top5Produtos = Object.values(mapaTopProdutos)
    .sort((a, b) => b.faturamento - a.faturamento)
    .slice(0, 5);

  function formatarDataHora(isoString) {
    if (!isoString) return '—';
    return new Date(isoString).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  return (
    <div className="dash-container">
      {/* Barra de Filtro de Período */}
      <div className="card dash-toolbar">
        <div className="dash-periodos">
          <span className="cap" style={{ marginRight: '4px' }}>Período:</span>
          {[
            { id: 'hoje', label: 'Hoje' },
            { id: 'ontem', label: 'Ontem' },
            { id: '7dias', label: 'Últimos 7 dias' },
            { id: 'mes', label: 'Este mês' }
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              className={`chip ${periodo === item.id ? 'ativo' : ''}`}
              onClick={() => setPeriodo(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button type="button" className="btn" onClick={carregarDashboard} disabled={carregando}>
          {carregando ? 'Atualizando...' : 'Atualizar dados'}
        </button>
      </div>

      {/* 4 KPIs Principais */}
      <section className="dash-kpis">
        <div className="card">
          <div className="cap">Faturamento bruto</div>
          <div className="dash-kpi-valor" style={{ color: 'var(--accent-text)' }}>
            {formatarMoeda(faturamentoBruto)}
          </div>
          <div className="dash-kpi-sub">
            {vendasPeriodo.length} {vendasPeriodo.length === 1 ? 'venda concluída' : 'vendas concluídas'}
          </div>
        </div>

        <div className="card">
          <div className="cap">Lucro bruto estimado</div>
          <div className="dash-kpi-valor" style={{ color: 'var(--green)' }}>
            {formatarMoeda(lucroBruto)}
          </div>
          <div className="dash-kpi-sub">Margem média de {margemMedia}%</div>
        </div>

        <div className="card">
          <div className="cap">Ticket médio</div>
          <div className="dash-kpi-valor">{formatarMoeda(ticketMedio)}</div>
          <div className="dash-kpi-sub">Média por cliente atendido</div>
        </div>

        <div className="card">
          <div className="cap">Saídas e perdas</div>
          <div className="dash-kpi-valor" style={{ color: totalSaidas > 0 ? 'var(--orange)' : 'inherit' }}>
            {formatarMoeda(totalSaidas)}
          </div>
          <div className="dash-kpi-sub">
            Sangrias ({formatarMoeda(totalSangrias)}) · Perdas ({formatarMoeda(totalPerdas)})
          </div>
        </div>
      </section>

      {/* Meio: Entradas por Pagamento + Radar de Alertas */}
      <section className="dash-grade-meio">
        <div className="card">
          <div className="cap">Entradas por forma de pagamento</div>
          <div className="dash-pag-lista">
            {listaFormasVisual.map((forma) => {
              const pct = totalMeios > 0 ? ((forma.valor / totalMeios) * 100).toFixed(0) : 0;
              return (
                <div key={forma.chave} className="dash-pag-item">
                  <div className="dash-pag-topo">
                    <span>{forma.rotulo}</span>
                    <span className="num">
                      <strong>{formatarMoeda(forma.valor)}</strong>{' '}
                      <span style={{ color: 'var(--text-2)' }}>({pct}%)</span>
                    </span>
                  </div>
                  <div className="dash-barra-trilho">
                    <div
                      className="dash-barra-preenchimento"
                      style={{ width: `${pct}%`, background: forma.cor }}
                    ></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card">
          <div className="cap">Radar de atenção da loja</div>
          <div className="dash-alertas-lista">
            <div className="dash-alerta-linha">
              <span className="status-pill">
                <span
                  className="dot"
                  style={{ background: alertas.estoqueBaixo > 0 ? 'var(--orange)' : 'var(--green)' }}
                ></span>
                <span>
                  <strong>{alertas.estoqueBaixo}</strong>{' '}
                  {alertas.estoqueBaixo === 1 ? 'produto para repor' : 'produtos para repor'}
                </span>
              </span>
              <button type="button" className="btn ter" onClick={() => aoNavegar('produtos')}>
                Ver estoque
              </button>
            </div>

            <div className="dash-alerta-linha">
              <span className="status-pill">
                <span
                  className="dot"
                  style={{ background: alertas.vencendo30Dias > 0 ? 'var(--red)' : 'var(--green)' }}
                ></span>
                <span>
                  <strong>{alertas.vencendo30Dias}</strong>{' '}
                  {alertas.vencendo30Dias === 1 ? 'item vence em 30 dias' : 'itens vencem em 30 dias'}
                </span>
              </span>
              <button type="button" className="btn ter" onClick={() => aoNavegar('produtos')}>
                Conferir
              </button>
            </div>

            <div className="dash-alerta-linha">
              <span className="status-pill">
                <span
                  className="dot"
                  style={{ background: alertas.clientesNoLimite > 0 ? 'var(--red)' : 'var(--green)' }}
                ></span>
                <span>
                  <strong>{alertas.clientesNoLimite}</strong>{' '}
                  {alertas.clientesNoLimite === 1 ? 'cliente no limite do fiado' : 'clientes no limite do fiado'}
                </span>
              </span>
              <button type="button" className="btn ter" onClick={() => aoNavegar('fiado')}>
                Abrir caderneta
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Inferior: Auditoria de Caixa dos Funcionários + Curva A (Top 5 Produtos) */}
      <section className="dash-grade-inferior">
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div className="cap">Auditoria de fechamento de caixa</div>
            <button type="button" className="btn ter" onClick={() => aoNavegar('caixa')}>
              Ver todos
            </button>
          </div>

          <div className="dash-tabela-wrapper">
            <table className="tabela-finder">
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Operador</th>
                  <th>Fechado em</th>
                  <th className="col-num">Contado</th>
                  <th className="col-num">Diferença</th>
                </tr>
              </thead>
              <tbody>
                {turnosFechados.length === 0 ? (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center', color: 'var(--text-2)', padding: '20px' }}>
                      Nenhum fechamento de caixa registrado ainda.
                    </td>
                  </tr>
                ) : (
                  turnosFechados.map((turno) => {
                    const diff = Number(turno.diferenca_quebra || 0);
                    const cor = diff === 0 ? 'var(--green)' : diff > 0 ? 'var(--blue)' : 'var(--red)';
                    const rotulo = diff === 0 ? 'Bateu' : diff > 0 ? 'Sobra' : 'Quebra';
                    const idOperador = turno.usuario_fechamento_id || turno.usuario_abertura_id;

                    return (
                      <tr key={turno.id}>
                        <td>
                          <span className="status-pill">
                            <span className="dot" style={{ background: cor }}></span>
                            <span>{rotulo}</span>
                          </span>
                        </td>
                        <td style={{ fontWeight: 500 }}>{mapaUsuarios[idOperador] || 'Operador'}</td>
                        <td className="mono">{formatarDataHora(turno.fechado_em)}</td>
                        <td className="col-num">{formatarMoeda(turno.valor_fechamento_informado)}</td>
                        <td className="col-num" style={{ fontWeight: 600 }}>
                          {diff > 0 ? `+${formatarMoeda(diff)}` : formatarMoeda(diff)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="cap">Top 5 produtos mais vendidos</div>
          <div className="dash-tabela-wrapper">
            <table className="tabela-finder">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Produto</th>
                  <th className="col-num">Qtd</th>
                  <th className="col-num">Total</th>
                </tr>
              </thead>
              <tbody>
                {top5Produtos.length === 0 ? (
                  <tr>
                    <td colSpan="4" style={{ textAlign: 'center', color: 'var(--text-2)', padding: '20px' }}>
                      Nenhuma venda registrada neste período.
                    </td>
                  </tr>
                ) : (
                  top5Produtos.map((prod, idx) => (
                    <tr key={idx}>
                      <td className="mono">{idx + 1}</td>
                      <td style={{ fontWeight: 500 }}>{prod.nome}</td>
                      <td className="col-num">{prod.quantidade}</td>
                      <td className="col-num" style={{ fontWeight: 600 }}>
                        {formatarMoeda(prod.faturamento)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}