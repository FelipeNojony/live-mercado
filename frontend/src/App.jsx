/* ============================================================================
   COMPONENTE RAIZ (SHELL DO SISTEMA)
   Gerencia autenticação, permissões de acesso, navegação e tema claro/escuro
   ============================================================================ */
import { useState, useEffect } from 'react';
import { supabase } from './services/supabaseClient.js';
import { temPermissao } from './utils/permissoes.js';
import { TelaLogin } from './components/Auth/TelaLogin.jsx';
import { TelaDashboard } from './components/Dashboard/TelaDashboard.jsx';
import { TelaPDV } from './components/PDV/TelaPDV.jsx';
import { TelaEstoque } from './components/Estoque/TelaEstoque.jsx';
import { TelaCaixa } from './components/Caixa/TelaCaixa.jsx';
import { TelaClientes } from './components/Clientes/TelaClientes.jsx';
import { TelaEquipe } from './components/Equipe/TelaEquipe.jsx';
import { TelaConfiguracoes } from './components/Configuracoes/TelaConfiguracoes.jsx';
import './App.css';
import './responsivo.css';

const CHAVE_SESSAO_STORAGE = 'live_mercado_usuario_logado';

export default function App() {
  const [usuario, setUsuario] = useState(() => {
    try {
      const salvo = localStorage.getItem(CHAVE_SESSAO_STORAGE);
      return salvo ? JSON.parse(salvo) : null;
    } catch {
      return null;
    }
  });

  const [abaAtiva, setAbaAtiva] = useState('dashboard');
  const [menuMobileAberto, setMenuMobileAberto] = useState(false);
  const [temaEscuro, setTemaEscuro] = useState(false);
  const [empresa, setEmpresa] = useState(null);
  const [caixaAtivo, setCaixaAtivo] = useState(null);
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', temaEscuro);
  }, [temaEscuro]);

  useEffect(() => {
    if (!usuario) return;

    async function carregarContextoEmpresa() {
      setCarregando(true);

      const [resEmp, resCxa, resUsr] = await Promise.all([
        supabase.from('empresas').select('*').eq('id', usuario.empresa_id).single(),
        supabase
          .from('caixas')
          .select('*')
          .eq('empresa_id', usuario.empresa_id)
          .eq('status', 'aberto')
          .order('aberto_em', { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from('usuarios')
          .select('id, empresa_id, nome, email, perfil, permissoes, ativo')
          .eq('id', usuario.id)
          .single()
      ]);

      if (resEmp.data) setEmpresa(resEmp.data);
      setCaixaAtivo(resCxa.data || null);

      if (resUsr.data) {
        if (resUsr.data.ativo === false) {
          encerrarSessao();
          return;
        }
        setUsuario(resUsr.data);
        localStorage.setItem(CHAVE_SESSAO_STORAGE, JSON.stringify(resUsr.data));

        const ordemTelas = [
          { id: 'dashboard', perm: 'tela_dashboard' },
          { id: 'pdv', perm: 'tela_pdv' },
          { id: 'caixa', perm: 'tela_caixa' },
          { id: 'produtos', perm: 'tela_produtos' },
          { id: 'fiado', perm: 'tela_fiado' }
        ];
        const primeiraPermitida = ordemTelas.find((t) => temPermissao(resUsr.data, t.perm));
        if (primeiraPermitida) {
          setAbaAtiva((atual) => {
            const atualObj = ordemTelas.find((t) => t.id === atual);
            if (atualObj && !temPermissao(resUsr.data, atualObj.perm)) {
              return primeiraPermitida.id;
            }
            return atual;
          });
        }
      }

      setCarregando(false);
    }

    carregarContextoEmpresa();
  }, [usuario?.id]);

  function navegarPara(novaAba) {
    setAbaAtiva(novaAba);
    setMenuMobileAberto(false);
  }

  function handleAutenticar(usuarioAutenticado) {
    localStorage.setItem(CHAVE_SESSAO_STORAGE, JSON.stringify(usuarioAutenticado));
    setUsuario(usuarioAutenticado);

    if (usuarioAutenticado.perfil === 'admin' || usuarioAutenticado.permissoes?.tela_dashboard) {
      setAbaAtiva('dashboard');
    } else if (usuarioAutenticado.permissoes?.tela_pdv) {
      setAbaAtiva('pdv');
    }
  }

  function encerrarSessao() {
    localStorage.removeItem(CHAVE_SESSAO_STORAGE);
    setUsuario(null);
    setEmpresa(null);
    setCaixaAtivo(null);
    setMenuMobileAberto(false);
  }

  if (!usuario) {
    return (
      <TelaLogin
        temaEscuro={temaEscuro}
        aoAlternarTema={() => setTemaEscuro(!temaEscuro)}
        aoAutenticar={handleAutenticar}
      />
    );
  }

  if (carregando || !empresa) {
    return (
      <div style={{ padding: '24px', color: 'var(--text-2)' }}>
        Carregando ambiente de {usuario.nome}...
      </div>
    );
  }

  const ehAdmin = usuario.perfil === 'admin';
  const podeDashboard = temPermissao(usuario, 'tela_dashboard');
  const podePdv = temPermissao(usuario, 'tela_pdv');
  const podeCaixa = temPermissao(usuario, 'tela_caixa');
  const podeProdutos = temPermissao(usuario, 'tela_produtos');
  const podeFiado = temPermissao(usuario, 'tela_fiado');

  return (
    <div className="app-shell">
      {menuMobileAberto && (
        <div
          className="sidebar-mobile-backdrop"
          onClick={() => setMenuMobileAberto(false)}
        />
      )}

      <aside className={`app-sidebar glass ${menuMobileAberto ? 'aberto' : ''}`}>
        <div>
          <div className="sidebar-marca" style={{ justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div className="marca-quadrado">M</div>
              <div>
                <div className="marca-nome">Live Mercado</div>
                <div className="marca-sub">by Live Tech</div>
              </div>
            </div>

            {menuMobileAberto && (
              <button
                type="button"
                className="btn ter"
                onClick={() => setMenuMobileAberto(false)}
                aria-label="Fechar menu"
              >
                ✕
              </button>
            )}
          </div>

          {podeDashboard && (
            <div className="sidebar-secao">
              <div className="cap sidebar-secao-titulo">Gestão</div>
              <button
                type="button"
                className={`sidebar-item ${abaAtiva === 'dashboard' ? 'ativo' : ''}`}
                onClick={() => navegarPara('dashboard')}
              >
                <span className="sidebar-item-esq">
                  <span className="sidebar-icone">◫</span>
                  <span>Dashboard</span>
                </span>
              </button>
            </div>
          )}

          {(podePdv || podeCaixa) && (
            <div className="sidebar-secao">
              <div className="cap sidebar-secao-titulo">Operação</div>
              {podePdv && (
                <button
                  type="button"
                  className={`sidebar-item ${abaAtiva === 'pdv' ? 'ativo' : ''}`}
                  onClick={() => navegarPara('pdv')}
                >
                  <span className="sidebar-item-esq">
                    <span className="sidebar-icone">⌘</span>
                    <span>Frente de caixa (PDV)</span>
                  </span>
                  <span className="sidebar-contador">F8</span>
                </button>
              )}

              {podeCaixa && (
                <button
                  type="button"
                  className={`sidebar-item ${abaAtiva === 'caixa' ? 'ativo' : ''}`}
                  onClick={() => navegarPara('caixa')}
                >
                  <span className="sidebar-item-esq">
                    <span className="sidebar-icone">◈</span>
                    <span>Controle de caixa</span>
                  </span>
                </button>
              )}
            </div>
          )}

          {(podeProdutos || podeFiado) && (
            <div className="sidebar-secao">
              <div className="cap sidebar-secao-titulo">Retaguarda</div>
              {podeProdutos && (
                <button
                  type="button"
                  className={`sidebar-item ${abaAtiva === 'produtos' ? 'ativo' : ''}`}
                  onClick={() => navegarPara('produtos')}
                >
                  <span className="sidebar-item-esq">
                    <span className="sidebar-icone">▤</span>
                    <span>Produtos e estoque</span>
                  </span>
                </button>
              )}

              {podeFiado && (
                <button
                  type="button"
                  className={`sidebar-item ${abaAtiva === 'fiado' ? 'ativo' : ''}`}
                  onClick={() => navegarPara('fiado')}
                >
                  <span className="sidebar-item-esq">
                    <span className="sidebar-icone">◎</span>
                    <span>Clientes (fiado)</span>
                  </span>
                </button>
              )}
            </div>
          )}

          {ehAdmin && (
            <div className="sidebar-secao">
              <div className="cap sidebar-secao-titulo">Sistema</div>
              <button
                type="button"
                className={`sidebar-item ${abaAtiva === 'equipe' ? 'ativo' : ''}`}
                onClick={() => navegarPara('equipe')}
              >
                <span className="sidebar-item-esq">
                  <span className="sidebar-icone">❖</span>
                  <span>Equipe e acessos</span>
                </span>
              </button>

              <button
                type="button"
                className={`sidebar-item ${abaAtiva === 'configuracoes' ? 'ativo' : ''}`}
                onClick={() => navegarPara('configuracoes')}
              >
                <span className="sidebar-item-esq">
                  <span className="sidebar-icone">⚙</span>
                  <span>Configurações</span>
                </span>
              </button>
            </div>
          )}
        </div>

        <div className="sidebar-rodape">
          <div style={{ overflow: 'hidden' }}>
            <div style={{ fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {usuario.nome}
            </div>
            <div className="status-pill" style={{ fontSize: '11px', color: 'var(--text-2)' }}>
              <span
                className="dot"
                style={{ background: caixaAtivo ? 'var(--green)' : 'var(--orange)' }}
              ></span>
              <span>{caixaAtivo ? 'Caixa aberto' : 'Caixa fechado'}</span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '4px' }}>
            <button
              type="button"
              className="btn"
              onClick={() => setTemaEscuro(!temaEscuro)}
              aria-label="Alternar tema claro ou escuro"
              title="Alternar tema claro/escuro"
            >
              {temaEscuro ? '☀' : '☾'}
            </button>

            <button
              type="button"
              className="btn"
              onClick={encerrarSessao}
              aria-label="Sair do sistema"
              title="Sair / Trocar operador"
            >
              Sair
            </button>
          </div>
        </div>
      </aside>

      <div className="app-main">
        <header className="app-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              type="button"
              className="btn btn-menu-mobile"
              onClick={() => setMenuMobileAberto(true)}
              aria-label="Abrir menu de navegação"
            >
              ☰ Menu
            </button>

            <div>
              <h1 className="header-titulo">
                {abaAtiva === 'dashboard' && 'Dashboard'}
                {abaAtiva === 'pdv' && 'Frente de caixa'}
                {abaAtiva === 'caixa' && 'Controle de caixa'}
                {abaAtiva === 'produtos' && 'Produtos e estoque'}
                {abaAtiva === 'fiado' && 'Clientes e caderneta'}
                {abaAtiva === 'equipe' && 'Equipe e acessos'}
                {abaAtiva === 'configuracoes' && 'Configurações do sistema'}
              </h1>
              <p className="header-subtitulo">
                {empresa.nome_fantasia} · {ehAdmin ? 'Administrador' : 'Operador'}
              </p>
            </div>
          </div>

          <div className="header-acoes">
            <div className="gcap glass">
              <span className="gi">
                <span className="dot" style={{ background: 'var(--green)' }}></span>
                <span>Supabase conectado</span>
              </span>
            </div>
          </div>
        </header>

        <main className="app-conteudo">
          {abaAtiva === 'dashboard' && podeDashboard && (
            <TelaDashboard
              empresa={empresa}
              aoNavegar={(destino) => navegarPara(destino)}
            />
          )}

          {abaAtiva === 'pdv' && podePdv && (
            caixaAtivo ? (
              <TelaPDV empresa={empresa} usuario={usuario} caixaAtivo={caixaAtivo} />
            ) : (
              <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <div className="status-pill">
                  <span className="dot" style={{ background: 'var(--orange)' }}></span>
                  <span>O caixa está fechado. Abra um turno no Controle de Caixa para registrar vendas.</span>
                </div>
                {podeCaixa && (
                  <button type="button" className="btn pri" onClick={() => navegarPara('caixa')}>
                    Ir para Controle de caixa
                  </button>
                )}
              </div>
            )
          )}

          {abaAtiva === 'caixa' && podeCaixa && (
            <TelaCaixa
              empresa={empresa}
              usuario={usuario}
              caixaAtivo={caixaAtivo}
              aoAtualizarCaixa={(novoCaixa) => setCaixaAtivo(novoCaixa)}
            />
          )}

          {abaAtiva === 'produtos' && podeProdutos && (
            <TelaEstoque empresa={empresa} usuario={usuario} />
          )}

          {abaAtiva === 'fiado' && podeFiado && (
            <TelaClientes
              empresa={empresa}
              usuario={usuario}
              caixaAtivo={caixaAtivo}
            />
          )}

          {abaAtiva === 'equipe' && ehAdmin && (
            <TelaEquipe
              empresa={empresa}
              usuarioLogado={usuario}
            />
          )}

          {abaAtiva === 'configuracoes' && ehAdmin && (
            <TelaConfiguracoes
              empresa={empresa}
              temaEscuro={temaEscuro}
              aoAlternarTema={() => setTemaEscuro(!temaEscuro)}
              aoAtualizarEmpresa={(novaEmpresa) => setEmpresa(novaEmpresa)}
            />
          )}
        </main>
      </div>
    </div>
  );
}