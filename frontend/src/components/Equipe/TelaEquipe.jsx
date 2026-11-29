/* ============================================================================
   TELA ADMINISTRATIVA: EQUIPE E PERMISSÕES DE ACESSO
   Exibe os funcionários em cards clicáveis para configuração granular
   ============================================================================ */
import { useState, useEffect } from 'react';
import { supabase } from '../../services/supabaseClient.js';
import { LISTA_PERMISSOES_TELAS, LISTA_PERMISSOES_FUNCOES } from '../../utils/permissoes.js';
import { ModalNovoFuncionario } from './ModalNovoFuncionario.jsx';
import { ModalPermissoesFuncionario } from './ModalPermissoesFuncionario.jsx';
import './TelaEquipe.css';

export function TelaEquipe({ empresa, usuarioLogado }) {
  const [funcionarios, setFuncionarios] = useState([]);
  const [carregando, setCarregando] = useState(true);

  const [modalNovoAberto, setModalNovoAberto] = useState(false);
  const [modalPermissoesAberto, setModalPermissoesAberto] = useState(false);
  const [funcionarioSelecionado, setFuncionarioSelecionado] = useState(null);
  const [toastTexto, setToastTexto] = useState(null);

  useEffect(() => {
    carregarEquipe();
  }, [empresa.id]);

  function exibirToast(msg) {
    setToastTexto(msg);
    setTimeout(() => setToastTexto(null), 3500);
  }

  async function carregarEquipe() {
    setCarregando(true);
    const { data } = await supabase
      .from('usuarios')
      .select('id, empresa_id, nome, email, perfil, permissoes, ativo, created_at')
      .eq('empresa_id', empresa.id)
      .order('nome');

    if (data) setFuncionarios(data);
    setCarregando(false);
  }

  const totalPermissoesSistema = LISTA_PERMISSOES_TELAS.length + LISTA_PERMISSOES_FUNCOES.length;

  function contarPermissoesAtivas(func) {
    if (func.perfil === 'admin') return `${totalPermissoesSistema} de ${totalPermissoesSistema} (Total)`;
    const mapa = func.permissoes || {};
    const ativas = Object.values(mapa).filter(Boolean).length;
    return `${ativas} de ${totalPermissoesSistema} liberadas`;
  }

  function obterIniciais(nome) {
    return nome
      .split(' ')
      .slice(0, 2)
      .map((parte) => parte[0]?.toUpperCase() || '')
      .join('');
  }

  const totalAdmins = funcionarios.filter((f) => f.perfil === 'admin').length;
  const totalAtivos = funcionarios.filter((f) => f.ativo !== false).length;

  return (
    <div className="equipe-container">
      {/* 3 KPIs Sólidos */}
      <section className="equipe-kpis">
        <div className="card">
          <div className="cap">Total da equipe</div>
          <div className="kpi-valor">{funcionarios.length}</div>
          <div className="kpi-sub">Colaboradores cadastrados</div>
        </div>

        <div className="card">
          <div className="cap">Acessos ativos</div>
          <div className="kpi-valor" style={{ color: 'var(--green)' }}>{totalAtivos}</div>
          <div className="kpi-sub">Podem entrar no sistema</div>
        </div>

        <div className="card">
          <div className="cap">Administradores</div>
          <div className="kpi-valor">{totalAdmins}</div>
          <div className="kpi-sub">Gestão completa da loja</div>
        </div>
      </section>

      {/* Painel Principal com Cards Clicáveis */}
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div className="equipe-toolbar">
          <div style={{ fontSize: '12.5px', color: 'var(--text-2)' }}>
            Clique no card de um funcionário para escolher quais telas e funções ele pode acessar.
          </div>

          <button type="button" className="btn pri" onClick={() => setModalNovoAberto(true)}>
            + Novo funcionário
          </button>
        </div>

        {carregando ? (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-2)' }}>
            Carregando equipe...
          </div>
        ) : (
          <div className="equipe-grade-cards">
            {funcionarios.map((func) => {
              const estaAtivo = func.ativo !== false;

              return (
                <button
                  key={func.id}
                  type="button"
                  className="equipe-card"
                  onClick={() => {
                    setFuncionarioSelecionado(func);
                    setModalPermissoesAberto(true);
                  }}
                >
                  <div className="equipe-card-topo">
                    <div className="equipe-avatar">{obterIniciais(func.nome)}</div>
                    <div style={{ overflow: 'hidden' }}>
                      <div className="equipe-card-nome">{func.nome}</div>
                      <div className="equipe-card-email">{func.email}</div>
                    </div>
                  </div>

                  <div className="equipe-card-rodape">
                    <span className="status-pill">
                      <span
                        className="dot"
                        style={{ background: estaAtivo ? (func.perfil === 'admin' ? 'var(--blue)' : 'var(--green)') : 'var(--red)' }}
                      ></span>
                      <span>
                        {!estaAtivo ? 'Bloqueado' : func.perfil === 'admin' ? 'Administrador' : 'Operador'}
                      </span>
                    </span>

                    <span>{contarPermissoesAtivas(func)}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <ModalNovoFuncionario
        empresaId={empresa.id}
        aberto={modalNovoAberto}
        aoFechar={() => setModalNovoAberto(false)}
        aoSalvar={(msg) => {
          carregarEquipe();
          exibirToast(msg);
        }}
      />

      <ModalPermissoesFuncionario
        aberto={modalPermissoesAberto}
        funcionario={funcionarioSelecionado}
        usuarioLogadoId={usuarioLogado.id}
        aoFechar={() => setModalPermissoesAberto(false)}
        aoSalvar={(msg) => {
          carregarEquipe();
          exibirToast(msg);
        }}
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