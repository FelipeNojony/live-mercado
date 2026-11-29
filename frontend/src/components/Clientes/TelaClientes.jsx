/* ============================================================================
   TELA DE RETAGUARDA: CLIENTES E CONTROLE DE CADERNETA (FIADO)
   ============================================================================ */
import { useState, useEffect } from 'react';
import { supabase } from '../../services/supabaseClient.js';
import { formatarMoeda } from '../../utils/balancaParser.js';
import { temPermissao } from '../../utils/permissoes.js';
import { ModalCliente } from './ModalCliente.jsx';
import { ModalReceberFiado } from './ModalReceberFiado.jsx';
import { ModalExtratoCliente } from './ModalExtratoCliente.jsx';
import './TelaClientes.css';

export function TelaClientes({ empresa, usuario, caixaAtivo }) {
  const [clientes, setClientes] = useState([]);
  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('todos');
  const [carregando, setCarregando] = useState(true);

  const [modalClienteAberto, setModalClienteAberto] = useState(false);
  const [clienteEmEdicao, setClienteEmEdicao] = useState(null);
  const [modalReceberAberto, setModalReceberAberto] = useState(false);
  const [clienteRecebimento, setClienteRecebimento] = useState(null);
  const [modalExtratoAberto, setModalExtratoAberto] = useState(false);
  const [clienteExtrato, setClienteExtrato] = useState(null);
  const [toastTexto, setToastTexto] = useState(null);

  const podeReceberFiado = temPermissao(usuario, 'acao_receber_fiado');

  useEffect(() => {
    carregarClientes();
  }, [empresa.id]);

  function exibirToast(msg) {
    setToastTexto(msg);
    setTimeout(() => setToastTexto(null), 3200);
  }

  async function carregarClientes() {
    setCarregando(true);

    const { data } = await supabase
      .from('clientes')
      .select('*')
      .eq('empresa_id', empresa.id)
      .eq('ativo', true)
      .order('nome');

    if (data) setClientes(data);
    setCarregando(false);
  }

  const totalAReceber = clientes.reduce(
    (acc, c) => acc + Math.max(0, Number(c.saldo_devedor || 0)),
    0
  );

  const clientesComSaldo = clientes.filter((c) => Number(c.saldo_devedor || 0) > 0);

  const clientesAcimaLimite = clientes.filter((c) => {
    const limite = Number(c.limite_credito || 0);
    const saldo = Number(c.saldo_devedor || 0);
    return limite > 0 && saldo >= limite;
  });

  const clientesFiltrados = clientes.filter((c) => {
    const bateBusca =
      !busca.trim() ||
      c.nome.toLowerCase().includes(busca.toLowerCase()) ||
      (c.telefone && c.telefone.includes(busca.trim()));

    if (!bateBusca) return false;
    if (filtroStatus === 'devedores') return Number(c.saldo_devedor || 0) > 0;
    if (filtroStatus === 'limite') {
      const limite = Number(c.limite_credito || 0);
      return limite > 0 && Number(c.saldo_devedor || 0) >= limite;
    }
    return true;
  });

  function obterStatusCliente(cli) {
    const saldo = Number(cli.saldo_devedor || 0);
    const limite = Number(cli.limite_credito || 0);

    if (saldo <= 0) {
      return { cor: 'var(--green)', texto: 'Em dia' };
    }
    if (limite > 0 && saldo >= limite) {
      return { cor: 'var(--red)', texto: 'Limite atingido' };
    }
    return { cor: 'var(--orange)', texto: 'Saldo em aberto' };
  }

  return (
    <div className="clientes-container">
      <section className="clientes-kpis">
        <div className="card">
          <div className="cap">Total a receber</div>
          <div className="kpi-valor" style={{ color: totalAReceber > 0 ? 'var(--orange)' : 'inherit' }}>
            {formatarMoeda(totalAReceber)}
          </div>
          <div className="kpi-sub">Soma das cadernetas em aberto</div>
        </div>

        <div className="card">
          <div className="cap">Clientes com saldo</div>
          <div className="kpi-valor">{clientesComSaldo.length}</div>
          <div className="kpi-sub">De {clientes.length} clientes cadastrados</div>
        </div>

        <div className="card">
          <div className="cap">Limite atingido</div>
          <div className="kpi-valor" style={{ color: clientesAcimaLimite.length > 0 ? 'var(--red)' : 'inherit' }}>
            {clientesAcimaLimite.length}
          </div>
          <div className="kpi-sub">Clientes no teto de crédito</div>
        </div>
      </section>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div className="clientes-toolbar">
          <div className="clientes-filtros-esq">
            <input
              type="text"
              className="field"
              style={{ width: '240px' }}
              placeholder="Buscar cliente por nome ou telefone..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />

            <button
              type="button"
              className={`chip ${filtroStatus === 'todos' ? 'ativo' : ''}`}
              onClick={() => setFiltroStatus('todos')}
            >
              Todos ({clientes.length})
            </button>

            <button
              type="button"
              className={`chip ${filtroStatus === 'devedores' ? 'ativo' : ''}`}
              onClick={() => setFiltroStatus('devedores')}
            >
              <span className="dot" style={{ background: 'var(--orange)' }}></span>
              <span>Com saldo ({clientesComSaldo.length})</span>
            </button>

            <button
              type="button"
              className={`chip ${filtroStatus === 'limite' ? 'ativo' : ''}`}
              onClick={() => setFiltroStatus('limite')}
            >
              <span className="dot" style={{ background: 'var(--red)' }}></span>
              <span>Limite atingido ({clientesAcimaLimite.length})</span>
            </button>
          </div>

          <button
            type="button"
            className="btn pri"
            onClick={() => {
              setClienteEmEdicao(null);
              setModalClienteAberto(true);
            }}
          >
            + Novo cliente
          </button>
        </div>

        <div className="clientes-tabela-wrapper">
          <table className="tabela-finder">
            <thead>
              <tr>
                <th>Status</th>
                <th>Cliente</th>
                <th>Telefone</th>
                <th className="col-num">Limite</th>
                <th className="col-num">Saldo devedor</th>
                <th style={{ textAlign: 'right' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {carregando ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '24px', color: 'var(--text-2)' }}>
                    Carregando clientes...
                  </td>
                </tr>
              ) : clientesFiltrados.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '24px', color: 'var(--text-2)' }}>
                    Nenhum cliente encontrado para o filtro atual.
                  </td>
                </tr>
              ) : (
                clientesFiltrados.map((cli) => {
                  const status = obterStatusCliente(cli);
                  const saldo = Number(cli.saldo_devedor || 0);

                  return (
                    <tr key={cli.id}>
                      <td>
                        <span className="status-pill">
                          <span className="dot" style={{ background: status.cor }}></span>
                          <span>{status.texto}</span>
                        </span>
                      </td>
                      <td style={{ fontWeight: 500 }}>
                        <div>{cli.nome}</div>
                        {cli.observacao && (
                          <div style={{ fontSize: '11px', color: 'var(--text-2)', fontWeight: 400 }}>
                            {cli.observacao}
                          </div>
                        )}
                      </td>
                      <td className="mono">{cli.telefone || '—'}</td>
                      <td className="col-num">{formatarMoeda(cli.limite_credito || 0)}</td>
                      <td className="col-num" style={{ fontWeight: 600, color: saldo > 0 ? 'var(--orange)' : 'inherit' }}>
                        {formatarMoeda(saldo)}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '4px' }}>
                          {saldo > 0 && podeReceberFiado && (
                            <button
                              type="button"
                              className="btn pri"
                              onClick={() => {
                                setClienteRecebimento(cli);
                                setModalReceberAberto(true);
                              }}
                            >
                              Receber
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn ter"
                            onClick={() => {
                              setClienteExtrato(cli);
                              setModalExtratoAberto(true);
                            }}
                          >
                            Extrato
                          </button>
                          <button
                            type="button"
                            className="btn ter"
                            onClick={() => {
                              setClienteEmEdicao(cli);
                              setModalClienteAberto(true);
                            }}
                          >
                            Editar
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <ModalCliente
        empresaId={empresa.id}
        limitePadrao={empresa.limite_fiado_padrao}
        aberto={modalClienteAberto}
        clienteEdicao={clienteEmEdicao}
        aoFechar={() => setModalClienteAberto(false)}
        aoSalvar={(msg) => {
          carregarClientes();
          exibirToast(msg);
        }}
      />

      {podeReceberFiado && (
        <ModalReceberFiado
          empresaId={empresa.id}
          usuarioId={usuario.id}
          caixaAtivo={caixaAtivo}
          aberto={modalReceberAberto}
          cliente={clienteRecebimento}
          aoFechar={() => setModalReceberAberto(false)}
          aoConcluir={(msg) => {
            carregarClientes();
            exibirToast(msg);
          }}
        />
      )}

      <ModalExtratoCliente
        empresaId={empresa.id}
        aberto={modalExtratoAberto}
        cliente={clienteExtrato}
        aoFechar={() => setModalExtratoAberto(false)}
      />

      {toastTexto && (
        <div className="toast-container glass">
          <span className="dot" style={{ background: 'var(--green)' }}></span>
          <span>{toastTexto}</span>
        </div>
      )}
    </div>
  );
}