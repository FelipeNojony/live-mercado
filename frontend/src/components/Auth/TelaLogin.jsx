/* ============================================================================
   TELA DE LOGIN DO SISTEMA (ADMINISTRADOR E OPERADORES)
   Autentica via RPC no Supabase e salva a sessão ativa no navegador
   ============================================================================ */
import { useState } from 'react';
import { supabase } from '../../services/supabaseClient.js';
import './TelaLogin.css';

export function TelaLogin({ temaEscuro, aoAlternarTema, aoAutenticar }) {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [entrando, setEntrando] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setErro('');

    if (!email.trim() || !senha) {
      setErro('Preencha seu e-mail e senha.');
      return;
    }

    setEntrando(true);

    const { data, error } = await supabase.rpc('autenticar_usuario', {
      p_email: email.trim(),
      p_senha: senha
    });

    setEntrando(false);

    if (error) {
      setErro('Erro de conexão com o banco: ' + error.message);
      return;
    }

    if (!data?.sucesso) {
      setErro(data?.erro || 'Credenciais inválidas.');
      return;
    }

    aoAutenticar(data.usuario);
  }

  function preencherAcessoPiloto() {
    setEmail('operador@mercadopiloto.com');
    setSenha('123456');
    setErro('');
  }

  return (
    <div className="login-pagina">
      <button
        type="button"
        className="btn login-tema-btn"
        onClick={aoAlternarTema}
        aria-label="Alternar tema claro ou escuro"
        title="Alternar tema claro/escuro"
      >
        {temaEscuro ? '☀ Claro' : '☾ Escuro'}
      </button>

      <div className="login-caixa glass">
        <div className="login-cabecalho">
          <div className="marca-quadrado">M</div>
          <div>
            <div className="login-titulo">Live Stock</div>
            <div className="login-sub">Acesso ao sistema · by Live Tech</div>
          </div>
        </div>

        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="field-group">
            <label className="field-label" htmlFor="login-email">E-mail de acesso</label>
            <input
              id="login-email"
              type="email"
              className="field"
              placeholder="seu@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="login-senha">Senha</label>
            <input
              id="login-senha"
              type="password"
              className="field"
              placeholder="••••••"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              required
            />
          </div>

          {erro && (
            <div className="login-erro">
              <span className="status-pill">
                <span className="dot" style={{ background: 'var(--red)' }}></span>
                <span>{erro}</span>
              </span>
            </div>
          )}

          <button type="submit" className="btn pri lg" style={{ width: '100%', justifyContent: 'center', marginTop: '4px' }} disabled={entrando}>
            {entrando ? 'Verificando...' : 'Entrar no sistema'}
          </button>
        </form>

        <div className="login-dica-piloto">
          <span>Acesso piloto (Admin)</span>
          <button type="button" className="btn ter" onClick={preencherAcessoPiloto}>
            Preencher teste
          </button>
        </div>
      </div>
    </div>
  );
}