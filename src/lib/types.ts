export type CategoryId = "cabelos" | "unhas" | "cilios" | "sobrancelha" | "maquiagem" | "personal";

export type Service = {
  id: string;
  category: CategoryId;
  name: string;
  price: number; // R$
  priceFrom: boolean; // "a partir de": preço ajustado pelo comprimento do cabelo (coloração)
  duration: number; // minutos
  atHome: boolean;
  description: string;
  /** endereços das fotos do trabalho (3 a 5; a primeira é a capa) */
  photos: string[];
  /** false = pausado pela profissional */
  active?: boolean;
};

export type HomeService = { base: number; perKm: number; radius: number };

export type Pro = {
  id: string;
  name: string;
  neighborhood: string;
  rating: number;
  ratingCount: number;
  /** Quantas das avaliações vieram do Google (ficha conferida pela equipe). */
  googleCount?: number;
  /** Ficha do Google Maps (para o link "Ver no Google"), só quando conferida. */
  googlePlaceId?: string | null;
  verified: boolean;
  home: HomeService | null;
  /** índice = dia da semana (0 = domingo); null = folga. Valores em minutos desde 0h. */
  hours: ([number, number] | null)[];
  /** Blocos de 30 min em que não atende (início em minutos desde 0h), mesmo índice de `hours`. */
  blocked?: number[][];
  colors: string[]; // nomes de cores de esmalte (ver CORES)
  whatsapp: string | null;
  pixKey: string | null;
  pixName: string | null;
  photo: string | null;
  bio: string;
  instagram: string;
  services: Service[];
};

export type Neighborhood = { name: string; lat: number; lng: number };

export type Address = {
  id: string;
  label: string;
  cep: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
};

export type Profile = { name: string; email: string; phone: string; cpf: string; role: "cliente" | "profissional" | "admin" };

export type BookingStatus =
  | "aguardando_valor"
  | "aguardando_aceite"
  | "aguardando_pagamento"
  | "pagamento_informado"
  | "confirmada"
  | "concluida"
  | "cancelada_cliente"
  | "cancelada_profissional"
  | "recusada"
  | "nao_compareceu"
  | "em_analise"
  | "reembolsada";

export type Booking = {
  id: string;
  proId: string;
  proName: string;
  proNeighborhood: string;
  pixKey: string | null;
  pixName: string | null;
  clientName: string;
  serviceName: string;
  category: CategoryId;
  startsAt: string; // ISO
  /** Novo horário sugerido pela profissional, esperando a cliente aceitar ou recusar. */
  suggestedStartsAt?: string | null;
  /** O horário veio de sugestão da profissional aceita pela cliente: cancelamento grátis até 4h antes. */
  fromSuggestion?: boolean;
  location: "estudio" | "casa";
  /** Endereço completo da casa (atendimento em casa). A profissional só recebe depois do Pix confirmado, pelo chat. */
  addressText: string | null;
  /** Bairro da casa da cliente (atendimento em casa): aparece antes do Pix, com a distância. */
  neighborhood: string | null;
  servicePrice: number;
  travelFee: number;
  total: number;
  status: BookingStatus;
  details: string;
  notes: string;
  cancelFee: number;
  /** Nota de 0 a 5 que a cliente deu ao confirmar o serviço. */
  rating: number | null;
  reviewComment?: string | null;
  /** A cliente disse que o serviço não foi feito do jeito certo. */
  reclamacao?: boolean;
  /** Reservas feitas juntas (vários serviços de uma vez com a mesma profissional) têm o mesmo grupo. */
  grupo?: string | null;
};

export type NewBooking = {
  serviceId: string;
  proId: string;
  startsAt: string;
  location: "estudio" | "casa";
  addressId: string | null;
  options: Record<string, unknown>;
  details: string;
  notes: string;
};

/** Mensagem do chat de uma reserva (abre quando o Pix é confirmado). */
export type ChatMsg = { id: string; sender: "cliente" | "profissional" | "sistema"; kind: "texto" | "endereco" | "aviso"; body: string; at: string; bookingId?: string };

/** Avaliação que aparece no perfil público (só elogios com comentário). */
export type Review = { nota: number; comentario: string; cliente: string; quando: string; servico: string };

/** Ficha do Google Maps da profissional. */
export type GoogleFicha = { placeId: string; nome: string; endereco: string; nota: number | null; total: number };
export type MeuGoogle = (GoogleFicha & { status: "pendente" | "conferido" | "recusado"; atualizado: string | null }) | null;
