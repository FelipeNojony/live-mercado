/* ============================================================================
   COMPROVANTE NÃO-FISCAL (BOBINA 80MM)
   Visível apenas durante o disparo de window.print()
   ============================================================================ */

import { formatarMoeda } from '../../utils/balancaParser.js';

export function CupomNaoFiscal({ empresa, venda }) {
  if (!venda) return null;

  return (
    <div className="area-impressao-cupom">
      <div style={{ textAlign: 'center', borderBottom: '1px dashed #000', paddingBottom: '6px' }}>
        <strong>{empresa?.nome_fantasia}</strong>
        {empresa?.cnpj && <div>CNPJ: {empresa.cnpj}</div>}
        {empresa?.endereco && <div>{empresa.endereco}</div>}
      </div>

      <div style={{ textAlign: 'center', margin: '6px 0', fontWeight: 'bold' }}>
        COMPROVANTE NÃO-FISCAL
        <div>Venda #{venda.numero_venda} · {new Date().toLocaleString('pt-BR')}</div>
      </div>

      <table style={{ width: '100%', borderCollapse: 'collapse', borderTop: '1px dashed #000', borderBottom: '1px dashed #000' }}>
        <thead>
          <tr style={{ textAlign: 'left', borderBottom: '1px dashed #000' }}>
            <th>ITEM</th>
            <th>QTD</th>
            <th style={{ textAlign: 'right' }}>TOTAL</th>
          </tr>
        </thead>
        <tbody>
          {venda.itens.map((item, idx) => (
            <tr key={idx}>
              <td style={{ paddingTop: '3px' }}>{item.nome}</td>
              <td>{item.quantidade} {item.unidade_medida}</td>
              <td style={{ textAlign: 'right' }}>{formatarMoeda(item.subtotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div style={{ marginTop: '6px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>Subtotal:</span>
          <span>{formatarMoeda(venda.subtotal)}</span>
        </div>
        {venda.desconto > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Desconto:</span>
            <span>-{formatarMoeda(venda.desconto)}</span>
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', marginTop: '4px' }}>
          <span>TOTAL:</span>
          <span>{formatarMoeda(venda.total)}</span>
        </div>
      </div>

      <div style={{ marginTop: '6px', borderTop: '1px dashed #000', paddingTop: '4px' }}>
        {venda.pagamentos.map((pag, idx) => (
          <div key={idx} style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>{pag.forma_pagamento.replace('_', ' ')}:</span>
            <span>{formatarMoeda(pag.valor)}</span>
          </div>
        ))}
        {venda.troco > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
            <span>Troco:</span>
            <span>{formatarMoeda(venda.troco)}</span>
          </div>
        )}
      </div>

      {venda.clienteNome && (
        <div style={{ marginTop: '8px', borderTop: '1px dashed #000', paddingTop: '6px' }}>
          <div>Cliente (fiado): {venda.clienteNome}</div>
          <div style={{ marginTop: '18px', borderTop: '1px solid #000', textAlign: 'center' }}>
            Assinatura do cliente
          </div>
        </div>
      )}

      <div style={{ textAlign: 'center', marginTop: '10px', borderTop: '1px dashed #000', paddingTop: '6px' }}>
        {empresa?.mensagem_recibo || 'Obrigado pela preferência!'}
      </div>
    </div>
  );
}