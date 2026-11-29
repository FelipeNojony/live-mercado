/* ============================================================================
   TELA DE CONFIGURAÇÕES BÁSICAS DO SISTEMA E DO ESTABELECIMENTO
   ============================================================================ */
import { useState } from 'react';
import { supabase } from '../../services/supabaseClient.js';
import './TelaConfiguracoes.css';

export function TelaConfiguracoes({ empresa, temaEscuro, aoAlternarTema, aoAtualizarEmpresa }) {
  const [nomeFantasia, setNomeFantasia] = useState(empresa?.nome_fantasia || '');
  const [razaoSocial, setRazaoSocial] = useState(empresa?.razao_social || '');
  const [cnpj, setCnpj] = useState(empresa?.cnpj || '');
  const [telefone, setTelefone] = useState(empresa?.telefone || '');
  const [endereco, setEndereco] = useState(empresa?.endereco || '');
  const [mensagemRecibo, setMensagemRecibo] = useState(
    empresa?.mensagem_recibo || 'Obrigado pela preferência! Volte sempre.'
  );
  const [diasAlertaValidade, setDiasAlertaValidade] = useState(
    String(empresa?.dias_alerta_validade ?? 30)
  );
  const [limiteFiadoPadrao, setLimiteFiadoPadrao] = useState(
    String(empresa?.limite_fiado_padrao ?? 300)
  );

  const [salvando, setSalvando] = useState(false);
  const [toastTexto, setToastTexto] = useState(null);

  function exibirToast(msg) {
    setToastTexto(msg);
    setTimeout(() => setToastTexto(null), 3200);
  }

  async function handleSalvarConfiguracoes(e) {
    e.preventDefault();
    if (!nomeFantasia.trim()) {
      alert('O nome fantasia do mercado é obrigatório.');
      return;
    }

    setSalvando(true);

    const payload = {
      nome_fantasia: nomeFantasia.trim(),
      razao_social: razaoSocial.trim() || null,
      cnpj: cnpj.trim() || null,
      telefone: telefone.trim() || null,
      endereco: endereco.trim() || null,
      mensagem_recibo: mensagemRecibo.trim() || null,
      dias_alerta_validade: parseInt(diasAlertaValidade, 10) || 30,
      limite_fiado_padrao: parseFloat(String(limiteFiadoPadrao).replace(',', '.')) || 0,
      updated_at: new Date().toISOString()
    };

    const { data, error } = await supabase
      .from('empresas')
      .update(payload)
      .eq('id', empresa.id)
      .select()
      .single();

    setSalvando(false);

    if (error) {
      alert('Erro ao salvar configurações: ' + error.message);
      return;
    }

    if (data) aoAtualizarEmpresa(data);
    exibirToast('Configurações salvas com sucesso');
  }

  return (
    <form className="config-container" onSubmit={handleSalvarConfiguracoes}>
      {/* Bloco 1: Identificação da Loja */}
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div className="cap">1. Dados do estabelecimento (Cabeçalho do recibo)</div>

        <div className="config-grade-dupla">
          <div className="field-group">
            <label className="field-label" htmlFor="cfg-fantasia">Nome fantasia *</label>
            <input
              id="cfg-fantasia"
              type="text"
              className="field"
              value={nomeFantasia}
              onChange={(e) => setNomeFantasia(e.target.value)}
              required
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="cfg-razao">Razão social</label>
            <input
              id="cfg-razao"
              type="text"
              className="field"
              value={razaoSocial}
              onChange={(e) => setRazaoSocial(e.target.value)}
            />
          </div>
        </div>

        <div className="config-grade-tripla">
          <div className="field-group">
            <label className="field-label" htmlFor="cfg-cnpj">CNPJ</label>
            <input
              id="cfg-cnpj"
              type="text"
              className="field mono"
              value={cnpj}
              onChange={(e) => setCnpj(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="cfg-tel">Telefone / WhatsApp</label>
            <input
              id="cfg-tel"
              type="text"
              className="field"
              value={telefone}
              onChange={(e) => setTelefone(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="cfg-end">Endereço completo</label>
            <input
              id="cfg-end"
              type="text"
              className="field"
              value={endereco}
              onChange={(e) => setEndereco(e.target.value)}
            />
          </div>
        </div>
      </section>

      {/* Bloco 2: Parâmetros Operacionais */}
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div className="cap">2. Regras operacionais e recibo</div>

        <div className="field-group">
          <label className="field-label" htmlFor="cfg-msg-recibo">Mensagem de rodapé no comprovante não-fiscal</label>
          <input
            id="cfg-msg-recibo"
            type="text"
            className="field"
            placeholder="Ex: Obrigado pela preferência! Volte sempre."
            value={mensagemRecibo}
            onChange={(e) => setMensagemRecibo(e.target.value)}
          />
        </div>

        <div className="config-grade-dupla">
          <div className="field-group">
            <label className="field-label" htmlFor="cfg-dias-val">Aviso antecipado de vencimento (dias)</label>
            <input
              id="cfg-dias-val"
              type="number"
              min="1"
              max="180"
              className="field num"
              value={diasAlertaValidade}
              onChange={(e) => setDiasAlertaValidade(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="cfg-limite-fiado">Limite de crédito padrão para novos clientes (R$)</label>
            <input
              id="cfg-limite-fiado"
              type="number"
              step="0.01"
              min="0"
              className="field num"
              value={limiteFiadoPadrao}
              onChange={(e) => setLimiteFiadoPadrao(e.target.value)}
            />
          </div>
        </div>
      </section>

      {/* Bloco 3: Aparência do Terminal */}
      <section className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div className="cap">3. Aparência deste computador</div>
          <div style={{ fontSize: '12.5px', color: 'var(--text-2)', marginTop: '2px' }}>
            Tema atual: <strong>{temaEscuro ? 'Modo escuro' : 'Modo claro'}</strong>
          </div>
        </div>

        <button type="button" className="btn" onClick={aoAlternarTema}>
          {temaEscuro ? '☀ Mudar para claro' : '☾ Mudar para escuro'}
        </button>
      </section>

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button type="submit" className="btn pri lg" disabled={salvando}>
          {salvando ? 'Salvando...' : 'Salvar configurações'}
        </button>
      </div>

      {toastTexto && (
        <div className="toast-container glass">
          <span className="dot" style={{ background: 'var(--green)' }}></span>
          <span>{toastTexto}</span>
        </div>
      )}
    </form>
  );
}