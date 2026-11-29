/* ============================================================================
   SHEET DE CADASTRO DE NOVO FUNCIONÁRIO
   Camada funcional em Liquid Glass (.sheet-box.glass)
   ============================================================================ */
import { useState, useEffect } from 'react';
import { supabase } from '../../services/supabaseClient.js';
import { PERMISSOES_PADRAO_OPERADOR } from '../../utils/permissoes.js';

export function ModalNovoFuncionario({ empresaId, aberto, aoFechar, aoSalvar }) {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [perfil, setPerfil] = useState('operador');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (aberto) {
      setNome('');
      setEmail('');
      setSenha('');
      setPerfil('operador');
    }
  }, [aberto]);

  if (!aberto) return null;

  async function handleCadastrar(e) {
    e.preventDefault();

    if (!nome.trim() || !email.trim() || senha.length < 4) {
      alert('Preencha nome, e-mail e uma senha com pelo menos 4 caracteres.');
      return;
    }

    setSalvando(true);

    const { data, error } = await supabase.rpc('criar_funcionario', {
      p_empresa_id: empresaId,
      p_nome: nome.trim(),
      p_email: email.trim(),
      p_senha: senha,
      p_perfil: perfil,
      p_permissoes: perfil === 'admin' ? {} : PERMISSOES_PADRAO_OPERADOR
    });

    setSalvando(false);

    if (error) {
      alert('Erro ao cadastrar funcionário: ' + error.message);
      return;
    }

    if (!data?.sucesso) {
      alert(data?.erro || 'Não foi possível cadastrar o funcionário.');
      return;
    }

    aoSalvar('Funcionário cadastrado! Clique no card para ajustar permissões.');
    aoFechar();
  }

  return (
    <div className="sheet-backdrop" onKeyDown={(e) => e.key === 'Escape' && aoFechar()}>
      <div className="sheet-box glass" style={{ maxWidth: '460px' }} role="dialog" aria-label="Novo funcionário">
        <div className="sheet-header">
          <h2 className="sheet-title">Novo funcionário</h2>
          <button type="button" className="btn" onClick={aoFechar} aria-label="Fechar janela">
            Esc
          </button>
        </div>

        <form onSubmit={handleCadastrar} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="field-group">
            <label className="field-label" htmlFor="func-nome">Nome do colaborador *</label>
            <input
              id="func-nome"
              type="text"
              className="field"
              placeholder="Ex: Carla Mendes (Caixa 02)"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="func-email">E-mail de login *</label>
            <input
              id="func-email"
              type="email"
              className="field"
              placeholder="carla@mercadopiloto.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <div className="field-group">
              <label className="field-label" htmlFor="func-senha">Senha inicial *</label>
              <input
                id="func-senha"
                type="password"
                className="field"
                placeholder="Mín. 4 dígitos"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="func-perfil">Cargo / Perfil</label>
              <select
                id="func-perfil"
                className="field"
                value={perfil}
                onChange={(e) => setPerfil(e.target.value)}
              >
                <option value="operador">Operador (Personalizado)</option>
                <option value="admin">Administrador (Total)</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '12px', borderTop: '.5px solid var(--sep)' }}>
            <button type="button" className="btn lg" onClick={aoFechar}>
              Cancelar
            </button>
            <button type="submit" className="btn pri lg" disabled={salvando}>
              {salvando ? 'Cadastrando...' : 'Cadastrar funcionário'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}