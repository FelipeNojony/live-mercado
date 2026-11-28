/* ============================================================================
   TELA DE CONTROLE DE CAIXA (TURNO ATUAL, SANGRIA/SUPRIMENTO E HISTÓRICO)
   ============================================================================ */
import { useState, useEffect } from 'react';
import { supabase } from '../../services/supabaseClient.js';
import { formatarMoeda } from '../../utils/balancaParser.js';
import { ModalAbrirCaixa } from './ModalAbrirCaixa.jsx';
import { ModalMovimentoCaixa } from './ModalMovimentoCaixa.jsx';
import { ModalFecharCaixa } from './ModalFecharCaixa.jsx';
import './TelaCaixa.css';

export function TelaCaixa({ empresa, usuario, caixaAtivo, aoAtualizarCaixa }) {
  const [vendasTurno, setVendasTurno] = useState([]);
  const [movimentosTurno, setMovimentosTurno] = useState([]);
  const [recebimentosFiado, setRecebimentosFiado] = useState([]);
  const [historicoTurnos, setHistoricoTurnos] = useState([]);
  const [carregando, setCarregando] = useState(true);

  const [modalAbrirAberto, setModalAbrirAberto] = useState(false);
  const [modalMovAberto, setModalMovAberto] = useState(false);
  const [tipoMovModal, setTipoMovModal] = useState('sangria');
  const [modalFecharAberto, setModalFecharAberto] = useState(false);
  const [toastTexto, setToastTexto] = useState(null);

  useEffect(() => {
    carregarDadosCaixa();
  }, [empresa.id, caixaAtivo?.id]);

  function exibirToast(msg) {
    setToastTexto(msg);
    setTimeout(() => setToastTexto(null), 3500);
  }

  async function carregarDadosCaixa() {
    setCarregando(true);

    // 1. Busca histórico dos últimos 15 turnos fechados
    const { data: hist } = await supabase
      .from('caixas')
      .select('*')
      .eq('empresa_id', empresa.id)
      .eq('status', 'fechado')
      .order('fechado_em', { ascending: false })
      .limit(15);

    if (hist) setHistoricoTurnos(hist);

    // 2. Se houver caixa aberto, carrega vendas, sangrias/suprimentos e recebimentos de fiado
    if (caixaAtivo) {
      const [resVendas, resMovs, resFiado] = await Promise.all([
        supabase
          .from('vendas')
          .select('id, numero_venda, total, troco, status, created_at, venda_pagamentos(forma_pagamento, valor)')
          .eq('caixa_id', caixaAtivo.id)
          .eq('status', 'concluida')
          .order('created_at', { ascending: false }),
        supabase
          .from('caixa_movimentos')
          .select('*')
          .eq('caixa_id', caixaAtivo.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('cliente_pagamentos_fiado')
          .select('valor_pago, forma_pagamento')
          .eq('caixa_id', caixaAtivo.id)
      ]);

      if (resVendas.data) setVendasTurno(resVendas.data);
      if (resMovs.data) setMovimentosTurno(resMovs.data);
      if (resFiado.data) setRecebimentosFiado(resFiado.data);
    } else {
      setVendasTurno([]);
      setMovimentosTurno([]);
      setRecebimentosFiado([]);
    }

    setCarregando(false);
  }

  // Totais por forma de pagamento no turno atual
  const totaisPagamento = {
    dinheiroLiquido: 0,
    pix: 0,
    cartao_debito: 0,
    cartao_credito: 0,
    fiado: 0
  };

  vendasTurno.forEach((venda) => {
    const trocoVenda = Number(venda.troco || 0);
    (venda.venda_pagamentos || []).forEach((pag) => {
      const val = Number(pag.valor || 0);
      if (pag.forma_pagamento === 'dinheiro') {
        // Desconta o troco devolvido para apurar o dinheiro real que ficou na gaveta
        totaisPagamento.dinheiroLiquido += Math.max(0, val - trocoVenda);
      } else if (totaisPagamento[pag.forma_pagamento] !== undefined) {
        totaisPagamento[pag.forma_pagamento] += val;
      }
    });
  });

  // Soma recebimentos de fiado pagos no balcão durante este turno
  let fiadoRecebidoDinheiro = 0;
  recebimentosFiado.forEach((rec) => {
    if (rec.forma_pagamento === 'dinheiro') {
      fiadoRecebidoDinheiro += Number(rec.valor_pago || 0);
    }
  });

  const totalSuprimentos = movimentosTurno
    .filter((m) => m.tipo === 'suprimento')
    .reduce((acc, m) => acc + Number(m.valor), 0);

  const totalSangrias = movimentosTurno
    .filter((m) => m.tipo === 'sangria')
    .reduce((acc, m) => acc + Number(m.valor), 0);

  const faturamentoBrutoTurno = vendasTurno.reduce((acc, v) => acc + Number(v.total), 0);

  // Saldo esperado em espécie (gaveta) = Abertura + Vendas Dinheiro + Receb. Fiado Dinheiro + Suprimentos - Sangrias
  const saldoEsperadoGaveta =
    Number(caixaAtivo?.valor_abertura || 0) +
    totaisPagamento.dinheiroLiquido +
    fiadoRecebidoDinheiro +
    totalSuprimentos -
    totalSangrias;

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
    <div className="caixa-container">
      {/* Banner quando o caixa está fechado */}
      {!caixaAtivo && !carregando && (
        <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="status-pill">
            <span className="dot" style={{ background: 'var(--orange)' }}></span>
            <span>Nenhum turno de caixa aberto no momento. Abra um turno para liberar vendas no PDV.</span>
          </div>
          <button type="button" className="btn pri" onClick={() => setModalAbrirAberto(true)}>
            Abrir turno de caixa
          </button>
        </div>
      )}

      {/* Painel do Turno Ativo */}
      {caixaAtivo && (
        <>
          <div className="card caixa-toolbar">
            <div className="status-pill">
              <span className="dot" style={{ background: 'var(--green)' }}></span>
              <span>
                Turno aberto em <strong>{formatarDataHora(caixaAtivo.aberto_em)}</strong> · Fundo inicial:{' '}
                <strong className="num">{formatarMoeda(caixaAtivo.valor_abertura)}</strong>
              </span>
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setTipoMovModal('suprimento');
                  setModalMovAberto(true);
                }}
              >
                + Suprimento
              </button>

              <button
                type="button"
                className="btn"
                onClick={() => {
                  setTipoMovModal('sangria');
                  setModalMovAberto(true);
                }}
              >
                - Sangria
              </button>

              <button type="button" className="btn pri" onClick={() => setModalFecharAberto(true)}>
                Fechar caixa
              </button>
            </div>
          </div>

          <section className="caixa-kpis">
            <div className="card">
              <div className="cap">Vendas no turno</div>
              <div className="kpi-valor">{formatarMoeda(faturamentoBrutoTurno)}</div>
              <div className="kpi-sub">{vendasTurno.length} {vendasTurno.length === 1 ? 'venda concluída' : 'vendas concluídas'}</div>
            </div>

            <div className="card">
              <div className="cap">Dinheiro em gaveta</div>
              <div className="kpi-valor" style={{ color: 'var(--accent-text)' }}>
                {formatarMoeda(saldoEsperadoGaveta)}
              </div>
              <div className="kpi-sub">Abertura + vendas dinheiro ± mov.</div>
            </div>

            <div className="card">
              <div className="cap">Suprimentos</div>
              <div className="kpi-valor">{formatarMoeda(totalSuprimentos)}</div>
              <div className="kpi-sub">Reforços de troco no turno</div>
            </div>

            <div className="card">
              <div className="cap">Sangrias</div>
              <div className="kpi-valor">{formatarMoeda(totalSangrias)}</div>
              <div className="kpi-sub">Retiradas da gaveta</div>
            </div>
          </section>

          <section className="caixa-grade-dupla">
            {/* Resumo por Meio de Pagamento */}
            <div className="card">
              <div className="cap">Entradas por pagamento</div>
              <div className="caixa-resumo-lista">
                <div className="caixa-resumo-linha">
                  <span>Dinheiro (líquido)</span>
                  <strong className="num">{formatarMoeda(totaisPagamento.dinheiroLiquido)}</strong>
                </div>
                <div className="caixa-resumo-linha">
                  <span>Pix</span>
                  <strong className="num">{formatarMoeda(totaisPagamento.pix)}</strong>
                </div>
                <div className="caixa-resumo-linha">
                  <span>Cartão de débito</span>
                  <strong className="num">{formatarMoeda(totaisPagamento.cartao_debito)}</strong>
                </div>
                <div className="caixa-resumo-linha">
                  <span>Cartão de crédito</span>
                  <strong className="num">{formatarMoeda(totaisPagamento.cartao_credito)}</strong>
                </div>
                <div className="caixa-resumo-linha">
                  <span>Fiado (caderneta)</span>
                  <strong className="num">{formatarMoeda(totaisPagamento.fiado)}</strong>
                </div>
              </div>
            </div>

            {/* Sangrias e Suprimentos do Turno */}
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div className="cap">Sangrias e suprimentos do turno</div>
              <div style={{ overflowX: 'auto', border: '.5px solid var(--sep)', borderRadius: 'var(--r-sm)' }}>
                <table className="tabela-finder">
                  <thead>
                    <tr>
                      <th>Tipo</th>
                      <th>Horário</th>
                      <th>Motivo</th>
                      <th className="col-num">Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {movimentosTurno.length === 0 ? (
                      <tr>
                        <td colSpan="4" style={{ textAlign: 'center', color: 'var(--text-2)', padding: '18px' }}>
                          Nenhuma sangria ou suprimento registrado neste turno.
                        </td>
                      </tr>
                    ) : (
                      movimentosTurno.map((mov) => (
                        <tr key={mov.id}>
                          <td>
                            <span className="status-pill">
                              <span
                                className="dot"
                                style={{ background: mov.tipo === 'suprimento' ? 'var(--green)' : 'var(--orange)' }}
                              ></span>
                              <span>{mov.tipo === 'suprimento' ? 'Suprimento' : 'Sangria'}</span>
                            </span>
                          </td>
                          <td className="mono">{formatarDataHora(mov.created_at)}</td>
                          <td>{mov.motivo}</td>
                          <td className="col-num" style={{ fontWeight: 600 }}>
                            {mov.tipo === 'sangria' ? '-' : '+'}{formatarMoeda(mov.valor)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </>
      )}

      {/* Histórico de Turnos Fechados */}
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div className="cap">Histórico de turnos fechados</div>
        <div style={{ overflowX: 'auto', border: '.5px solid var(--sep)', borderRadius: 'var(--r-sm)' }}>
          <table className="tabela-finder">
            <thead>
              <tr>
                <th>Conferência</th>
                <th>Abertura</th>
                <th>Fechamento</th>
                <th className="col-num">Esperado</th>
                <th className="col-num">Contado</th>
                <th className="col-num">Diferença</th>
              </tr>
            </thead>
            <tbody>
              {historicoTurnos.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', color: 'var(--text-2)', padding: '20px' }}>
                    Nenhum turno fechado anteriormente.
                  </td>
                </tr>
              ) : (
                historicoTurnos.map((turno) => {
                  const diff = Number(turno.diferenca_quebra || 0);
                  const corStatus = diff === 0 ? 'var(--green)' : diff > 0 ? 'var(--blue)' : 'var(--red)';
                  const textoStatus = diff === 0 ? 'Bateu exato' : diff > 0 ? 'Sobra' : 'Quebra';

                  return (
                    <tr key={turno.id}>
                      <td>
                        <span className="status-pill">
                          <span className="dot" style={{ background: corStatus }}></span>
                          <span>{textoStatus}</span>
                        </span>
                      </td>
                      <td className="mono">{formatarDataHora(turno.aberto_em)}</td>
                      <td className="mono">{formatarDataHora(turno.fechado_em)}</td>
                      <td className="col-num">{formatarMoeda(turno.valor_fechamento_calculado)}</td>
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
      </section>

      {/* Modais (Sheets em Liquid Glass) */}
      <ModalAbrirCaixa
        empresaId={empresa.id}
        usuarioId={usuario.id}
        aberto={modalAbrirAberto}
        aoFechar={() => setModalAbrirAberto(false)}
        aoAbrirCaixa={(novoCaixa) => {
          aoAtualizarCaixa(novoCaixa);
          exibirToast('Turno de caixa aberto');
        }}
      />

      {caixaAtivo && (
        <>
          <ModalMovimentoCaixa
            empresaId={empresa.id}
            caixaId={caixaAtivo.id}
            usuarioId={usuario.id}
            tipoInicial={tipoMovModal}
            aberto={modalMovAberto}
            aoFechar={() => setModalMovAberto(false)}
            aoConcluir={(msg) => {
              carregarDadosCaixa();
              exibirToast(msg);
            }}
          />

          <ModalFecharCaixa
            caixaAtivo={caixaAtivo}
            usuarioId={usuario.id}
            saldoEsperadoGaveta={saldoEsperadoGaveta}
            aberto={modalFecharAberto}
            aoFechar={() => setModalFecharAberto(false)}
            aoFecharCaixa={(diferenca) => {
              aoAtualizarCaixa(null);
              const textoDiff =
                diferenca === 0
                  ? 'Caixa fechado · Bateu exato!'
                  : diferenca > 0
                  ? `Caixa fechado · Sobra de ${formatarMoeda(diferenca)}`
                  : `Caixa fechado · Quebra de ${formatarMoeda(Math.abs(diferenca))}`;
              exibirToast(textoDiff);
            }}
          />
        </>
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