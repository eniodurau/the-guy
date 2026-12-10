"use client";
import { addAddress, saveProfile } from "./api";

/** Dados do "Criar conta", guardados até a pessoa confirmar o código do e-mail. */
export type Cadastro = {
  name: string; phone: string; cpf: string;
  address: { label: string; cep: string; street: string; number: string; complement: string; neighborhood: string };
};
const KEY = "theguy-cadastro";

export function guardarCadastro(c: Cadastro) { localStorage.setItem(KEY, JSON.stringify(c)); }

/** Depois do login: grava nome, celular, CPF e endereço da conta nova. */
export async function concluirCadastro(): Promise<boolean> {
  const raw = localStorage.getItem(KEY);
  if (!raw) return false;
  const c = JSON.parse(raw) as Cadastro;
  localStorage.removeItem(KEY);
  await saveProfile({ name: c.name, phone: c.phone, cpf: c.cpf });
  await addAddress(c.address);
  return true;
}

export function cpfValido(v: string) {
  const d = v.replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dig = (n: number) => { let s = 0; for (let i = 0; i < n; i++) s += +d[i] * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return dig(9) === +d[9] && dig(10) === +d[10];
}
export const maskCpf = (v: string) => { const d = v.replace(/\D/g, "").slice(0, 11); return d.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2"); };
export const maskCel = (v: string) => { const d = v.replace(/\D/g, "").slice(0, 11); if (d.length <= 2) return d; if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`; return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`; };
