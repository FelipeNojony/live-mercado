/* ============================================================================
   SHEET DE CADASTRO E EDIÇÃO DE CLIENTE (CADERNETA)
   Camada funcional em Liquid Glass (.sheet-box.glass)
   ============================================================================ */
import { useState, useEffect } from 'react';
import { supabase } from '../../services/supabaseClient.js';

export function ModalCliente({ empresaId, limitePadrao, aberto, clienteEdicao, aoFechar, aoSalvar }) {
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [limiteCredito, setLimiteCredito] = useState('300.00');
  const [observacao, setObservacao] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!aberto) return;

    if (clienteEdicao) {
      setNome(clienteEdicao.nome || '');
      setTelefone(clienteEdicao.telefone || '');
      setLimiteCredito(String(clienteEdicao.limite_credito || 0));
      setObservacao(clienteEdicao.observacao || '');
    } else {
      setNome('');
      setTelefone('');
      setLimiteCredito(Number(limitePadrao ?? 300).toFixed(2));
      setObservacao('');
    }
  }, [aberto, clienteEdicao, limitePadrao]);

  if (!aberto) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!nome.trim()) {
      alert('Informe o nome do cliente.');
      return;
    }

    setSalvando(true);

    const payload = {
      empresa_id: empresaId,
      nome: nome.trim(),
      telefone: telefone.trim() || null,
      limite_credito: parseFloat(String(limiteCredito).replace(',', '.')) || 0,
      observacao: observacao.trim() || null,
      updated_at: new Date().toISOString()
    };

    if (clienteEdicao) {
      const { error } = await supabase
        .from('clientes')
        .update(payload)
        .eq('id', clienteEdicao.id);

      setSalvando(false);
      if (error) {
        alert('Erro ao atualizar cliente: ' + error.message);
        return;
      }
      aoSalvar('Cadastro do cliente atualizado');
    } else {
      const { error } = await supabase
        .from('clientes')
        .insert([{ ...payload, saldo_devedor: 0, ativo: true }]);

      setSalvando(false);
      if (error) {
        alert('Erro ao cadastrar cliente: ' + error.message);
        return;
      }
      aoSalvar('Cliente cadastrado na caderneta');
    }

    aoFechar();
  }

  return (
    <div className="sheet-backdrop" onKeyDown={(e) => e.key === 'Escape' && aoFechar()}>
      <div className="sheet-box glass" style={{ maxWidth: '480px' }} role="dialog" aria-label={clienteEdicao ? 'Editar cliente' : 'Novo cliente'}>
        <div className="sheet-header">
          <h2 className="sheet-title">{clienteEdicao ? 'Editar cliente' : 'Novo cliente'}</h2>
          <button type="button" className="btn" onClick={aoFechar} aria-label="Fechar janela">
            Esc
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="field-group">
            <label className="field-label" htmlFor="cli-nome">Nome completo ou apelido *</label>
            <input
              id="cli-nome"
              type="text"
              className="field"
              placeholder="Ex: Dona Maria (Rua 4)"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <div className="field-group">
              <label className="field-label" htmlFor="cli-tel">Telefone / WhatsApp</label>
              <input
                id="cli-tel"
                type="text"
                className="field"
                placeholder="(11) 99999-9999"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="cli-limite">Limite de crédito (R$)</label>
              <input
                id="cli-limite"
                type="number"
                step="0.01"
                min="0"
                className="field num"
                value={limiteCredito}
                onChange={(e) => setLimiteCredito(e.target.value)}
              />
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="cli-obs">Endereço ou observação</label>
            <input
              id="cli-obs"
              type="text"
              className="field"
              placeholder="Ex: Paga todo dia 05 · Casa azul"
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '12px', borderTop: '.5px solid var(--sep)' }}>
            <button type="button" className="btn lg" onClick={aoFechar}>
              Cancelar
            </button>
            <button type="submit" className="btn pri lg" disabled={salvando}>
              {salvando ? 'Salvando...' : 'Salvar cliente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}