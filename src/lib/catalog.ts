import type { Neighborhood } from "./types";

export { CATS, COLORACAO } from "./layout-data";
import { CATS } from "./layout-data";
export const cat = (id: string) => CATS.find((c) => c.id === id) ?? CATS[0];

/** Bairros atendidos no piloto, com o centro aproximado de cada um (para calcular a distância). */
export const BAIRROS: Neighborhood[] = [
  { name: "Centro", lat: -25.4296, lng: -49.2713 },
  { name: "Batel", lat: -25.4417, lng: -49.29 },
  { name: "Água Verde", lat: -25.454, lng: -49.283 },
  { name: "Bigorrilho", lat: -25.433, lng: -49.299 },
  { name: "Cabral", lat: -25.406, lng: -49.258 },
  { name: "Portão", lat: -25.475, lng: -49.295 },
  { name: "Mercês", lat: -25.423, lng: -49.292 },
  { name: "Rebouças", lat: -25.444, lng: -49.264 },
  { name: "São Francisco", lat: -25.423, lng: -49.276 },
  { name: "Alto da XV", lat: -25.427, lng: -49.252 },
];

export const CORES: { n: string; h: string }[] = [
  { n: "Nude rosado", h: "#E8B4A6" }, { n: "Nude bege", h: "#D6B394" }, { n: "Branco", h: "#F6F3EF" },
  { n: "Vermelho clássico", h: "#B3121F" }, { n: "Vinho", h: "#5E1224" }, { n: "Rosa chiclete", h: "#F06A9B" },
  { n: "Lilás", h: "#B79AD6" }, { n: "Azul-marinho", h: "#1E2A4A" }, { n: "Verde-oliva", h: "#6B7044" },
  { n: "Preto", h: "#141414" }, { n: "Glitter dourado", h: "linear-gradient(135deg,#B8892F,#F6E2A0,#C9A34A)" },
];
export const ADICIONAIS: [string, number][] = [["Nail art em 2 unhas", 10], ["Nail art em todas", 35], ["Pedrarias", 15]];
export const ESTILOS = [
  { n: "Natural", d: "Fios curtos, curvatura leve", l: [5, 6, 7, 7, 8, 8, 8, 7, 6] },
  { n: "Boneca", d: "Mais longos no centro, olhar aberto", l: [5, 7, 9, 11, 12, 11, 9, 7, 6] },
  { n: "Gatinho", d: "Mais longos no canto, efeito delineado", l: [4, 5, 6, 7, 8, 9, 11, 13, 14] },
  { n: "Esquilo", d: "Pico entre o centro e o canto", l: [5, 6, 8, 10, 12, 12, 10, 8, 7] },
];
export const COMP = [
  { k: "curto", n: "Curto", d: "até o queixo", m: 1 },
  { k: "medio", n: "Médio", d: "até os ombros", m: 1.3 },
  { k: "longo", n: "Longo", d: "abaixo dos ombros", m: 1.6 },
] as const;
export const POP = ["Francesinha", "Escova", "Depilação", "Design com henna", "Bronze a jato", "Retoque de raiz", "Aula funcional"];

export const FAQ: [string, string][] = [
  ["Como cancelo um horário?", "Em Serviços, na aba Próximos, toque em Cancelar horário. Com 24 horas ou mais de antecedência não tem custo. Com menos, a profissional fica com 30% do serviço e o deslocamento volta para você."],
  ["E se eu não puder ir e esquecer de cancelar?", "A tolerância é de 15 minutos. Depois disso, conta como não comparecimento: a profissional fica com 50% do serviço e com o deslocamento."],
  ['Por que a coloração tem preço "a partir de"?', "O valor depende do seu cabelo. A profissional confirma o valor final até 12 horas antes. Se ficar igual ou menor, o horário segue. Se ficar maior, você aceita ou recusa, e recusar cancela sem custo nenhum."],
  ["E se a profissional cancelar?", "Você recebe tudo de volta, inclusive o deslocamento, e ajudamos a remarcar com outra profissional."],
  ["Como funciona o pagamento?", "Você paga por Pix direto para a chave da profissional, que aparece depois da reserva. Quando ela confirma que recebeu, o horário fica confirmado."],
  ["O atendimento em casa tem taxa?", "Quando a profissional cobra deslocamento, o valor é calculado pela distância entre o bairro dela e o seu endereço, e aparece antes de você confirmar a reserva."],
  ["As profissionais são verificadas?", "Todas têm documento conferido e referências checadas pela equipe do The Guy."],
];

export const SUPORTE_WHATSAPP = ""; // ex.: "5541999990000" (preencher quando houver número do suporte)
