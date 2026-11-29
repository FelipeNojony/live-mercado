/* ============================================================================
   SHEET DE PERMISSÕES E ACESSOS DO FUNCIONÁRIO
   Abre ao clicar no card do colaborador para liberar/bloquear telas e funções
   ============================================================================ */
import { useState, useEffect } from 'react';
import { supabase } from '../../services/supabaseClient.js';
import { LISTA_PERMISSOES_TELAS, LISTA_PERMISSOES_FUNCOES } from '../../utils/permissoes.js';

export function ModalPermissoesFuncionario({ aberto, funcionario, usuarioLogadoId, aoFechar, aoSalvar }) {
  const [nome, setNome] = useState('');
  const [perfil, setPerfil] = useState('operador');
  const [ativo, setAtivo] = useState(true);
  const [permissoes, setPermissoes] = useState({});
  const [novaSenha, setNovaSenha] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (aberto && funcionario) {
      setNome(funcionario.nome || '');
      setPerfil(funcionario.perfil || 'operador');
      setAtivo(funcionario.ativo !== false);
      setPermissoes(funcionario.permissoes || {});
      setNovaSenha('');
    }
  }, [aberto, funcionario]);

  if (!aberto || !funcionario) return null;

  const ehProprioAdmin = funcionario.id === usuarioLogadoId;

  function alternarPermissao(chave) {
    setPermissoes((prev) => ({
      ...prev,
      [chave]: !prev[chave]
    }));
  }

  function marcarTodas(valor) {
    const mapa = {};
    [...LISTA_PERMISSOES_TELAS, ...LISTA_PERMISSOES_FUNCOES].forEach((item) => {
      mapa[item.chave] = valor;
    });
    setPermissoes(mapa);
  }

  async function handleSalvarAcessos(e) {
    e.preventDefault();
    if (!nome.trim()) return;

    setSalvando(true);

    const { error } = await supabase
      .from('usuarios')
      .update({
        nome: nome.trim(),
        perfil: ehProprioAdmin ? 'admin' : perfil,
        ativo: ehProprioAdmin ? true : ativo,
        permissoes,
        updated_at: new Date().toISOString()
      })
      .eq('id', funcionario.id);

    if (error) {
      setSalvando(false);
      alert('Erro ao salvar permissões: ' + error.message);
      return;
    }

    // Se o administrador digitou uma nova senha, atualiza a criptografia no banco
    if (novaSenha.trim().length >= 4) {
      await supabase.rpc('redefinir_senha_funcionario', {
        p_usuario_id: funcionario.id,
        p_nova_senha: novaSenha.trim()
      });
    }

    setSalvando(false);
    aoSalvar(`Acessos de ${nome.trim()} atualizados`);
    aoFechar();
  }

  return (
    <div className="sheet-backdrop" onKeyDown={(e) => e.key === 'Escape' && aoFechar()}>
      <div className="sheet-box glass" style={{ maxWidth: '640px' }} role="dialog" aria-label="Configurar acessos do funcionário">
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">Acessos · {funcionario.nome}</h2>
            <div style={{ fontSize: '12px', color: 'var(--text-2)' }}>
              {funcionario.email}
            </div>
          </div>
          <button type="button" className="btn" onClick={aoFechar} aria-label="Fechar janela">
            Esc
          </button>
        </div>

        <form onSubmit={handleSalvarAcessos} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {/* Dados básicos e status de acesso */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr 110px', gap: '8px' }}>
            <div className="field-group">
              <label className="field-label" htmlFor="edit-func-nome">Nome</label>
              <input
                id="edit-func-nome"
                type="text"
                className="field"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="edit-func-perfil">Perfil</label>
              <select
                id="edit-func-perfil"
                className="field"
                value={perfil}
                disabled={ehProprioAdmin}
                onChange={(e) => setPerfil(e.target.value)}
              >
                <option value="operador">Operador</option>
                <option value="admin">Administrador</option>
              </select>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="edit-func-status">Situação</label>
              <select
                id="edit-func-status"
                className="field"
                value={ativo ? 'true' : 'false'}
                disabled={ehProprioAdmin}
                onChange={(e) => setAtivo(e.target.value === 'true')}
              >
                <option value="true">Ativo</option>
                <option value="false">Bloqueado</option>
              </select>
            </div>
          </div>

          {perfil === 'admin' ? (
            <div className="card" style={{ background: 'var(--bg-2)' }}>
              <div className="status-pill">
                <span className="dot" style={{ background: 'var(--blue)' }}></span>
                <span>
                  Usuários com perfil <strong>Administrador</strong> têm acesso total a todas as telas, funções e gestão de equipe.
                </span>
              </div>
            </div>
          ) : (
            <div style={{ maxHeight: '310px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px', paddingRight: '4px' }}>
              {/* Bloco 1: Telas liberadas */}
              <div className="card" style={{ background: 'var(--bg)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <div className="cap">1. Telas que este funcionário pode acessar</div>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <button type="button" className="btn ter" onClick={() => marcarTodas(true)}>Liberar tudo</button>
                    <button type="button" className="btn ter" onClick={() => marcarTodas(false)}>Bloquear tudo</button>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {LISTA_PERMISSOES_TELAS.map((item) => (
                    <label
                      key={item.chave}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '6px 8px',
                        borderRadius: 'var(--r-sm)',
                        background: 'var(--bg-2)',
                        cursor: 'pointer'
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 500 }}>{item.titulo}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-2)' }}>{item.descricao}</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={Boolean(permissoes[item.chave])}
                        onChange={() => alternarPermissao(item.chave)}
                      />
                    </label>
                  ))}
                </div>
              </div>

              {/* Bloco 2: Funções e operações críticas */}
              <div className="card" style={{ background: 'var(--bg)' }}>
                <div className="cap" style={{ marginBottom: '8px' }}>2. Funções e operações permitidas</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {LISTA_PERMISSOES_FUNCOES.map((item) => (
                    <label
                      key={item.chave}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '6px 8px',
                        borderRadius: 'var(--r-sm)',
                        background: 'var(--bg-2)',
                        cursor: 'pointer'
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 500 }}>{item.titulo}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-2)' }}>{item.descricao}</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={Boolean(permissoes[item.chave])}
                        onChange={() => alternarPermissao(item.chave)}
                      />
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Redefinição opcional de senha */}
          <div className="field-group">
            <label className="field-label" htmlFor="edit-func-senha">Redefinir senha (deixe em branco para manter a atual)</label>
            <input
              id="edit-func-senha"
              type="password"
              className="field"
              placeholder="Nova senha (mín. 4 caracteres)"
              value={novaSenha}
              onChange={(e) => setNovaSenha(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '12px', borderTop: '.5px solid var(--sep)' }}>
            <button type="button" className="btn lg" onClick={aoFechar}>
              Cancelar
            </button>
            <button type="submit" className="btn pri lg" disabled={salvando}>
              {salvando ? 'Salvando...' : 'Salvar acessos'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}