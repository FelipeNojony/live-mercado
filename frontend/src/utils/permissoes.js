/* ============================================================================
   CATÁLOGO DE PERMISSÕES E CONTROLE DE ACESSO (RBAC)
   Centraliza as chaves de telas e funções liberadas pelo administrador
   ============================================================================ */

export const LISTA_PERMISSOES_TELAS = [
  {
    chave: 'tela_dashboard',
    titulo: 'Dashboard gerencial',
    descricao: 'Visualizar faturamento, lucro bruto e auditoria de caixas'
  },
  {
    chave: 'tela_pdv',
    titulo: 'Frente de caixa (PDV)',
    descricao: 'Realizar vendas no balcão e imprimir recibos'
  },
  {
    chave: 'tela_caixa',
    titulo: 'Controle de caixa',
    descricao: 'Visualizar movimentações do turno e histórico de fechamentos'
  },
  {
    chave: 'tela_produtos',
    titulo: 'Produtos e estoque',
    descricao: 'Consultar catálogo, saldos e alertas de validade'
  },
  {
    chave: 'tela_fiado',
    titulo: 'Clientes (caderneta / fiado)',
    descricao: 'Consultar clientes devedores e extratos'
  }
];

export const LISTA_PERMISSOES_FUNCOES = [
  {
    chave: 'acao_dar_desconto',
    titulo: 'Aplicar desconto no PDV',
    descricao: 'Conceder abatimento em reais no fechamento da venda'
  },
  {
    chave: 'acao_cancelar_item',
    titulo: 'Cancelar item no PDV (F4)',
    descricao: 'Remover itens já bipados do carrinho antes de fechar'
  },
  {
    chave: 'acao_vender_fiado',
    titulo: 'Vender no fiado',
    descricao: 'Finalizar compras pendurando saldo na caderneta do cliente'
  },
  {
    chave: 'acao_sangria_caixa',
    titulo: 'Registrar sangria e suprimento',
    descricao: 'Retirar ou inserir dinheiro na gaveta durante o turno'
  },
  {
    chave: 'acao_fechar_caixa',
    titulo: 'Fechar turno de caixa',
    descricao: 'Realizar contagem cega e encerrar o turno'
  },
  {
    chave: 'acao_editar_estoque',
    titulo: 'Cadastrar, editar produtos e importar XML',
    descricao: 'Alterar preços, dar entrada manual ou importar NF-e'
  },
  {
    chave: 'acao_receber_fiado',
    titulo: 'Receber pagamentos de fiado',
    descricao: 'Dar baixa parcial ou total nas dívidas dos clientes'
  }
];

/**
 * Permissões padrão sugeridas ao cadastrar um novo operador de caixa
 */
export const PERMISSOES_PADRAO_OPERADOR = {
  tela_dashboard: false,
  tela_pdv: true,
  tela_caixa: true,
  tela_produtos: false,
  tela_fiado: true,
  acao_dar_desconto: false,
  acao_cancelar_item: true,
  acao_vender_fiado: true,
  acao_sangria_caixa: false,
  acao_fechar_caixa: true,
  acao_editar_estoque: false,
  acao_receber_fiado: true
};

/**
 * Verifica se o usuário possui acesso à tela ou função informada.
 * Administradores possuem acesso irrestrito a tudo.
 */
export function temPermissao(usuario, chave) {
  if (!usuario) return false;
  if (usuario.perfil === 'admin') return true;
  return Boolean(usuario.permissoes?.[chave]);
}