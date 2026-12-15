import type { BookingStatus } from "./types";
export const STATUS: Record<BookingStatus, string> = {
  aguardando_valor: "Aguardando valor final",
  aguardando_aceite: "Novo valor para aceitar",
  aguardando_pagamento: "Aguardando Pix",
  pagamento_informado: "Pix enviado, aguardando confirmação",
  confirmada: "Confirmado",
  concluida: "Realizado",
  cancelada_cliente: "Cancelado por você",
  cancelada_profissional: "Cancelado pela profissional",
  recusada: "Recusado pela profissional",
  nao_compareceu: "Não compareceu",
  em_analise: "Reclamação em análise",
  reembolsada: "Reembolsado",
};
