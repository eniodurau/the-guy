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
  | "nao_compareceu";

export type Booking = {
  id: string;
  proId: string;
  proName: string;
  proNeighborhood: string;
  proWhatsapp: string | null;
  pixKey: string | null;
  pixName: string | null;
  clientName: string;
  clientPhone: string;
  serviceName: string;
  category: CategoryId;
  startsAt: string; // ISO
  /** Novo horário sugerido pela profissional, esperando a cliente aceitar ou recusar. */
  suggestedStartsAt?: string | null;
  /** O horário veio de sugestão da profissional aceita pela cliente: cancelamento grátis até 4h antes. */
  fromSuggestion?: boolean;
  location: "estudio" | "casa";
  addressText: string | null;
  servicePrice: number;
  travelFee: number;
  total: number;
  status: BookingStatus;
  details: string;
  notes: string;
  cancelFee: number;
  rating: number | null;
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
