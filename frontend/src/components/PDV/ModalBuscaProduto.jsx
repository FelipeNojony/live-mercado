/* ============================================================================
   SHEET DE BUSCA POR NOME (ATALHO F2)
   Camada funcional em Liquid Glass (.sheet-box.glass)
   ============================================================================ */
import { useState, useEffect, useRef } from 'react';
import { supabase } from '../../services/supabaseClient.js';
import { formatarMoeda } from '../../utils/balancaParser.js';

export function ModalBuscaProduto({ empresaId, aberto, aoFechar, aoSelecionar }) {
  const [termo, setTermo] = useState('');
  const [resultados, setResultados] = useState([]);
  const inputRef = useRef(null);

  useEffect(() => {
    if (aberto) {
      setTermo('');
      setResultados([]);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [aberto]);

  useEffect(() => {
    if (!aberto || termo.trim().length < 2) {
      setResultados([]);
      return;
    }

    const timer = setTimeout(async () => {
      const { data, error } = await supabase
        .from('produtos')
        .select('*')
        .eq('empresa_id', empresaId)
        .eq('ativo', true)
        .ilike('nome', `%${termo.trim()}%`)
        .limit(12);

      if (!error && data) setResultados(data);
    }, 220);

    return () => clearTimeout(timer);
  }, [termo, aberto, empresaId]);

  if (!aberto) return null;

  return (
    <div className="sheet-backdrop" onKeyDown={(e) => e.key === 'Escape' && aoFechar()}>
      <div className="sheet-box glass" role="dialog" aria-label="Buscar produto">
        <div className="sheet-header">
          <h2 className="sheet-title">Buscar produto</h2>
          <button type="button" className="btn" onClick={aoFechar} aria-label="Fechar busca">
            Esc
          </button>
        </div>

        <div className="field-group" style={{ marginBottom: '12px' }}>
          <label className="field-label" htmlFor="busca-prod-input">Nome do item</label>
          <input
            id="busca-prod-input"
            ref={inputRef}
            type="text"
            className="field"
            placeholder="Digite pelo menos 2 letras (ex: Arroz)..."
            value={termo}
            onChange={(e) => setTermo(e.target.value)}
          />
        </div>

        <div style={{ maxHeight: '280px', overflowY: 'auto', background: 'var(--bg)', borderRadius: 'var(--r-md)', border: '.5px solid var(--sep-2)' }}>
          <table className="tabela-finder">
            <thead>
              <tr>
                <th>Produto</th>
                <th>Código</th>
                <th className="col-num">Estoque</th>
                <th className="col-num">Preço</th>
              </tr>
            </thead>
            <tbody>
              {resultados.map((prod) => (
                <tr
                  key={prod.id}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    aoSelecionar(prod, 1);
                    aoFechar();
                  }}
                >
                  <td style={{ fontWeight: 500 }}>{prod.nome}</td>
                  <td className="mono">{prod.codigo_barras || '—'}</td>
                  <td className="col-num">{prod.estoque_atual} {prod.unidade_medida}</td>
                  <td className="col-num" style={{ fontWeight: 600 }}>{formatarMoeda(prod.preco_venda)}</td>
                </tr>
              ))}
              {termo.trim().length >= 2 && resultados.length === 0 && (
                <tr>
                  <td colSpan="4" style={{ textAlign: 'center', color: 'var(--text-2)', padding: '16px' }}>
                    Nenhum produto encontrado para “{termo}”.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}