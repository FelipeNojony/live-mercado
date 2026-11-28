/* ============================================================================
   COMPONENTE RAIZ (SHELL DO SISTEMA)
   Gerencia navegação entre módulos, tema claro/escuro e contexto da empresa
   ============================================================================ */
import { useState, useEffect } from 'react';
import { supabase } from './services/supabaseClient.js';
import { TelaPDV } from './components/PDV/TelaPDV.jsx';
import { TelaEstoque } from './components/Estoque/TelaEstoque.jsx';
import { TelaCaixa } from './components/Caixa/TelaCaixa.jsx';
import './App.css';

const EMPRESA_PILOTO_ID = '11111111-1111-1111-1111-111111111111';
const USUARIO_PILOTO_ID = '22222222-2222-2222-2222-222222222222';

export default function App() {
  const [abaAtiva, setAbaAtiva] = useState('pdv');
  const [temaEscuro, setTemaEscuro] = useState(false);
  const [empresa, setEmpresa] = useState(null);
  const [usuario, setUsuario] = useState(null);
  const [caixaAtivo, setCaixaAtivo] = useState(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', temaEscuro);
  }, [temaEscuro]);

  useEffect(() => {
    async function inicializarContexto() {
      const [resEmp, resUsr, resCxa] = await Promise.all([
        supabase.from('empresas').select('*').eq('id', EMPRESA_PILOTO_ID).single(),
        supabase.from('usuarios').select('*').eq('id', USUARIO_PILOTO_ID).single(),
        supabase
          .from('caixas')
          .select('*')
          .eq('empresa_id', EMPRESA_PILOTO_ID)
          .eq('status', 'aberto')
          .order('aberto_em', { ascending: false })
          .limit(1)
          .maybeSingle()
      ]);

      if (resEmp.data) setEmpresa(resEmp.data);
      if (resUsr.data) setUsuario(resUsr.data);
      setCaixaAtivo(resCxa.data || null);
      setCarregando(false);
    }

    inicializarContexto();
  }, []);

  if (carregando) {
    return (
      <div style={{ padding: '24px', color: 'var(--text-2)' }}>
        Carregando Live Stock...
      </div>
    );
  }

  return (
    <div className="app-shell">
      <aside className="app-sidebar glass">
        <div>
          <div className="sidebar-marca">
            <div className="marca-quadrado">M</div>
            <div>
              <div className="marca-nome">Live Stock</div>
              <div className="marca-sub">by Live Tech</div>
            </div>
          </div>

          <div className="sidebar-secao">
            <div className="cap sidebar-secao-titulo">Operação</div>
            <button
              type="button"
              className={`sidebar-item ${abaAtiva === 'pdv' ? 'ativo' : ''}`}
              onClick={() => setAbaAtiva('pdv')}
            >
              <span className="sidebar-item-esq">
                <span className="sidebar-icone">⌘</span>
                <span>Frente de caixa (PDV)</span>
              </span>
              <span className="sidebar-contador">F8</span>
            </button>

            <button
              type="button"
              className={`sidebar-item ${abaAtiva === 'caixa' ? 'ativo' : ''}`}
              onClick={() => setAbaAtiva('caixa')}
            >
              <span className="sidebar-item-esq">
                <span className="sidebar-icone">◈</span>
                <span>Controle de caixa</span>
              </span>
            </button>
          </div>

          <div className="sidebar-secao">
            <div className="cap sidebar-secao-titulo">Retaguarda</div>
            <button
              type="button"
              className={`sidebar-item ${abaAtiva === 'produtos' ? 'ativo' : ''}`}
              onClick={() => setAbaAtiva('produtos')}
            >
              <span className="sidebar-item-esq">
                <span className="sidebar-icone">▤</span>
                <span>Produtos e estoque</span>
              </span>
            </button>

            <button
              type="button"
              className={`sidebar-item ${abaAtiva === 'fiado' ? 'ativo' : ''}`}
              onClick={() => setAbaAtiva('fiado')}
            >
              <span className="sidebar-item-esq">
                <span className="sidebar-icone">◎</span>
                <span>Clientes (fiado)</span>
              </span>
            </button>
          </div>
        </div>

        <div className="sidebar-rodape">
          <div>
            <div style={{ fontWeight: 500 }}>{usuario?.nome || 'Operador'}</div>
            <div className="status-pill" style={{ fontSize: '11px', color: 'var(--text-2)' }}>
              <span
                className="dot"
                style={{ background: caixaAtivo ? 'var(--green)' : 'var(--orange)' }}
              ></span>
              <span>{caixaAtivo ? 'Caixa aberto' : 'Caixa fechado'}</span>
            </div>
          </div>

          <button
            type="button"
            className="btn"
            onClick={() => setTemaEscuro(!temaEscuro)}
            aria-label="Alternar tema claro ou escuro"
            title="Alternar tema claro/escuro"
          >
            {temaEscuro ? '☀' : '☾'}
          </button>
        </div>
      </aside>

      <div className="app-main">
        <header className="app-header">
          <div>
            <h1 className="header-titulo">
              {abaAtiva === 'pdv' && 'Frente de caixa'}
              {abaAtiva === 'caixa' && 'Controle de caixa'}
              {abaAtiva === 'produtos' && 'Produtos e estoque'}
              {abaAtiva === 'fiado' && 'Clientes e caderneta'}
            </h1>
            <p className="header-subtitulo">
              {empresa?.nome_fantasia} · Recibo não-fiscal ativo
            </p>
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
          {abaAtiva === 'pdv' && empresa && usuario && (
            caixaAtivo ? (
              <TelaPDV empresa={empresa} usuario={usuario} caixaAtivo={caixaAtivo} />
            ) : (
              <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div className="status-pill">
                  <span className="dot" style={{ background: 'var(--orange)' }}></span>
                  <span>O caixa está fechado. Abra um turno no Controle de Caixa para registrar vendas.</span>
                </div>
                <button type="button" className="btn pri" onClick={() => setAbaAtiva('caixa')}>
                  Ir para Controle de caixa
                </button>
              </div>
            )
          )}

          {abaAtiva === 'caixa' && empresa && usuario && (
            <TelaCaixa
              empresa={empresa}
              usuario={usuario}
              caixaAtivo={caixaAtivo}
              aoAtualizarCaixa={(novoCaixa) => setCaixaAtivo(novoCaixa)}
            />
          )}

          {abaAtiva === 'produtos' && empresa && usuario && (
            <TelaEstoque empresa={empresa} usuario={usuario} />
          )}

          {abaAtiva === 'fiado' && (
            <div className="card">
              <div className="status-pill">
                <span className="dot" style={{ background: 'var(--blue)' }}></span>
                <span>Módulo em construção — último bloco operacional do MVP.</span>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}