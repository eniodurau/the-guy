// Gerado por scripts/sincronizar-layout.mjs: categorias e profissionais de exemplo do layout.
import type { CategoryId } from "./types";
export const CATS: { id: CategoryId; nome: string; subs: string[] }[] = [
 {
  "id": "cabelos",
  "nome": "Cabelos",
  "subs": [
   "Corte feminino",
   "Escova",
   "Hidratação",
   "Penteado",
   "Retoque de raiz",
   "Coloração completa",
   "Tonalização",
   "Luzes",
   "Mechas e balayage"
  ]
 },
 {
  "id": "unhas",
  "nome": "Manicure e pedicure",
  "subs": [
   "Mão tradicional",
   "Pé tradicional",
   "Francesinha",
   "Esmaltação em gel",
   "Alongamento em gel",
   "Fibra de vidro",
   "Spa dos pés"
  ]
 },
 {
  "id": "cilios",
  "nome": "Extensão de cílios",
  "subs": [
   "Fio a fio",
   "Volume brasileiro",
   "Volume russo",
   "Manutenção",
   "Lash lifting"
  ]
 },
 {
  "id": "sobrancelha",
  "nome": "Sobrancelha",
  "subs": [
   "Design",
   "Design com henna",
   "Brow lamination",
   "Micropigmentação"
  ]
 },
 {
  "id": "depilacao",
  "nome": "Depilação",
  "subs": [
   "Perna inteira",
   "Meia perna",
   "Axila",
   "Virilha completa",
   "Buço"
  ]
 },
 {
  "id": "bronzeamento",
  "nome": "Bronzeamento",
  "subs": [
   "Bronze a jato",
   "Bronze na fita",
   "Manutenção do bronze"
  ]
 },
 {
  "id": "personal",
  "nome": "Personal trainer",
  "subs": [
   "Aula funcional",
   "Musculação",
   "Avaliação física",
   "Alongamento e mobilidade"
  ]
 }
];
/** Serviços de coloração: preço "a partir de", ajustado pelo comprimento do cabelo. */
export const COLORACAO: string[] = ["Retoque de raiz","Coloração completa","Tonalização","Luzes","Mechas e balayage"];
export type RawPro = { id: number; nome: string; bairro: string; nota: number; av: number; d: { base: number; km: number; raio: number } | null; h: [number, number]; folga: number[]; cores?: number[]; s: [CategoryId, string, number, number, number][] };
export const RAW_PROS: RawPro[] = [{"id":1,"cores":[0,1,3,4,5,6,7,9,10],"nome":"Camila R.","bairro":"Batel","nota":4.9,"av":87,"d":{"base":10,"km":2,"raio":8},"h":[9,19],"folga":[0],"s":[["unhas","Mão tradicional",35,40,1],["unhas","Pé tradicional",40,45,1],["unhas","Francesinha",45,50,1],["unhas","Esmaltação em gel",70,60,1],["unhas","Alongamento em gel",160,120,0],["unhas","Spa dos pés",60,50,1]]},{"id":2,"cores":[0,1,2,3,4,9],"nome":"Studio Nara","bairro":"Centro","nota":4.7,"av":142,"d":null,"h":[8,20],"folga":[0],"s":[["unhas","Mão tradicional",30,40,0],["unhas","Pé tradicional",35,45,0],["unhas","Francesinha",40,50,0],["unhas","Alongamento em gel",150,120,0],["unhas","Fibra de vidro",180,120,0],["sobrancelha","Design",40,30,0],["sobrancelha","Design com henna",55,45,0]]},{"id":3,"cores":[0,2,3,5,6,8],"nome":"Patrícia L.","bairro":"Água Verde","nota":4.8,"av":56,"d":{"base":8,"km":2.5,"raio":7},"h":[10,19],"folga":[0,1],"s":[["unhas","Mão tradicional",32,40,1],["unhas","Pé tradicional",38,45,1],["unhas","Esmaltação em gel",65,60,1],["unhas","Fibra de vidro",170,120,0]]},{"id":4,"nome":"Juliana M.","bairro":"Batel","nota":4.9,"av":64,"d":null,"h":[9,18],"folga":[0],"s":[["cilios","Fio a fio",180,120,0],["cilios","Volume brasileiro",220,150,0],["cilios","Volume russo",260,180,0],["cilios","Manutenção",110,90,0],["cilios","Lash lifting",140,60,0]]},{"id":5,"nome":"Bia S.","bairro":"Centro","nota":4.6,"av":31,"d":{"base":10,"km":2,"raio":8},"h":[10,20],"folga":[0],"s":[["cilios","Fio a fio",150,120,1],["cilios","Volume brasileiro",190,150,1],["cilios","Manutenção",90,90,1],["cilios","Lash lifting",120,60,1]]},{"id":6,"nome":"Ateliê Luma","bairro":"Bigorrilho","nota":5,"av":28,"d":null,"h":[9,18],"folga":[0,1],"s":[["cilios","Fio a fio",200,120,0],["cilios","Volume russo",280,180,0],["sobrancelha","Design",50,30,0],["sobrancelha","Brow lamination",130,60,0],["sobrancelha","Micropigmentação",650,150,0]]},{"id":7,"nome":"Renata C.","bairro":"Batel","nota":4.8,"av":203,"d":null,"h":[9,19],"folga":[0,1],"s":[["cabelos","Corte feminino",120,60,0],["cabelos","Escova",70,45,0],["cabelos","Hidratação",90,60,0],["cabelos","Penteado",180,90,0],["cabelos","Retoque de raiz",140,90,0],["cabelos","Coloração completa",220,120,0],["cabelos","Tonalização",150,90,0],["cabelos","Luzes",380,180,0],["cabelos","Mechas e balayage",520,240,0]]},{"id":8,"nome":"Fernanda O.","bairro":"Centro","nota":4.7,"av":48,"d":{"base":15,"km":2.5,"raio":10},"h":[8,20],"folga":[1],"s":[["cabelos","Corte feminino",90,60,1],["cabelos","Escova",60,45,1],["cabelos","Hidratação",80,60,1],["cabelos","Penteado",160,90,1]]},{"id":9,"nome":"Espaço Aurora","bairro":"Água Verde","nota":4.5,"av":119,"d":null,"h":[9,20],"folga":[0],"s":[["cabelos","Corte feminino",85,60,0],["cabelos","Escova",55,45,0],["cabelos","Retoque de raiz",110,90,0],["cabelos","Coloração completa",180,120,0],["cabelos","Tonalização",120,90,0],["cabelos","Luzes",300,180,0]]},{"id":10,"nome":"Thaís V.","bairro":"Cabral","nota":4.9,"av":39,"d":{"base":15,"km":3,"raio":9},"h":[9,18],"folga":[0],"s":[["cabelos","Retoque de raiz",120,90,1],["cabelos","Tonalização",130,90,1],["cabelos","Luzes",360,180,0],["cabelos","Mechas e balayage",480,240,0]]},{"id":11,"nome":"Larissa P.","bairro":"Batel","nota":4.8,"av":77,"d":{"base":8,"km":2,"raio":6},"h":[9,19],"folga":[0],"s":[["sobrancelha","Design",45,30,1],["sobrancelha","Design com henna",60,45,1],["sobrancelha","Brow lamination",140,60,1]]},{"id":12,"cores":[0,1,3,5,7],"nome":"Mari K.","bairro":"Portão","nota":4.6,"av":22,"d":{"base":10,"km":2,"raio":7},"h":[9,20],"folga":[0],"s":[["unhas","Mão tradicional",28,40,1],["unhas","Pé tradicional",32,45,1],["unhas","Francesinha",38,50,1],["unhas","Esmaltação em gel",60,60,1],["cilios","Lash lifting",110,60,1],["cilios","Fio a fio",140,120,0]]},{"id":13,"nome":"Carol D.","bairro":"Bigorrilho","nota":5,"av":19,"d":{"base":20,"km":3,"raio":6},"h":[10,19],"folga":[0,1],"s":[["cabelos","Corte feminino",140,60,0],["cabelos","Escova",80,45,0],["cabelos","Hidratação",100,60,0],["cabelos","Penteado",220,90,1]]},{"id":15,"nome":"Gabi T.","bairro":"Batel","nota":4.8,"av":58,"d":{"base":10,"km":2,"raio":8},"h":[9,19],"folga":[0],"s":[["depilacao","Perna inteira",70,50,1],["depilacao","Meia perna",45,30,1],["depilacao","Axila",25,15,1],["depilacao","Virilha completa",60,30,1],["depilacao","Buço",20,10,1]]},{"id":16,"nome":"Espaço Lisa","bairro":"Centro","nota":4.6,"av":132,"d":null,"h":[8,20],"folga":[0],"s":[["depilacao","Perna inteira",60,50,0],["depilacao","Meia perna",40,30,0],["depilacao","Axila",20,15,0],["depilacao","Virilha completa",55,30,0],["depilacao","Buço",18,10,0]]},{"id":17,"nome":"Sol de Verão","bairro":"Portão","nota":4.7,"av":91,"d":null,"h":[9,19],"folga":[0],"s":[["bronzeamento","Bronze na fita",150,120,0],["bronzeamento","Bronze a jato",110,40,0],["bronzeamento","Manutenção do bronze",80,40,0]]},{"id":18,"nome":"Lu Bronze","bairro":"Água Verde","nota":4.9,"av":44,"d":{"base":15,"km":2.5,"raio":9},"h":[9,18],"folga":[0,1],"s":[["bronzeamento","Bronze a jato",130,40,1],["bronzeamento","Manutenção do bronze",90,40,1]]},{"id":19,"nome":"Bruna F.","bairro":"Batel","nota":4.9,"av":36,"d":{"base":10,"km":2,"raio":7},"h":[6,21],"folga":[0],"s":[["personal","Aula funcional",110,60,1],["personal","Musculação",130,60,0],["personal","Avaliação física",150,60,1],["personal","Alongamento e mobilidade",100,60,1]]},{"id":20,"nome":"Rafa M.","bairro":"Centro","nota":4.7,"av":27,"d":{"base":12,"km":2,"raio":8},"h":[6,21],"folga":[0],"s":[["personal","Aula funcional",95,60,1],["personal","Avaliação física",130,60,1],["personal","Alongamento e mobilidade",90,60,1]]},{"id":14,"nome":"Duda A.","bairro":"Centro","nota":4.4,"av":61,"d":null,"h":[8,19],"folga":[0],"s":[["sobrancelha","Design",35,30,0],["sobrancelha","Design com henna",50,45,0],["sobrancelha","Micropigmentação",550,150,0]]}];
