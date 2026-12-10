# The Guy Beleza

App de agendamento de beleza em Curitiba: a cliente vê a agenda aberta da profissional e marca sozinha, no estúdio ou em casa. Funciona no navegador e pode ser instalado na tela inicial do celular (PWA).

- **Next.js** (React) para as telas, hospedado de graça na **Vercel**.
- **Supabase** (plano grátis) para o banco de dados, login com Google ou e-mail e as regras de segurança.
- **Pix direto** da cliente para a chave da profissional (QR Code e "copia e cola" gerados pelo app).
- **Distância** por bairro (tabela com o centro de cada bairro) e **ViaCEP** para preencher o endereço pelo CEP.
- **Avisos** por link de WhatsApp com a mensagem pronta (sem API paga).

## Rodar no seu computador

Precisa do [Node.js](https://nodejs.org) 20 ou mais novo.

```bash
npm install
npm run dev
```

Abra http://localhost:3000. Sem as chaves do Supabase, o app roda em **modo demonstração**: profissionais de exemplo e reservas guardadas só no seu navegador.

## Ligar o Supabase

1. No Supabase, abra o projeto e vá em **Project Settings > API**. Copie a **Project URL** e a chave **anon public**.
2. Copie `.env.example` para `.env.local` e cole os dois valores.
3. O banco é criado pelas migrations em `supabase/migrations`. Com a integração do GitHub ligada (pasta `.`), elas rodam sozinhas quando entram na branch `main`. Sem a integração, rode cada arquivo, em ordem, no **SQL Editor**.
4. Para ter profissionais de exemplo no banco, rode `supabase/seed.sql` no SQL Editor (dá para apagar depois, veja o topo do arquivo).
5. Login (código de 6 dígitos no e-mail, sem senha e sem SMS):
   - **Authentication > Emails > Templates**: em **Magic Link** e em **Confirm signup**, troque o assunto para `Seu código The Guy` e cole o HTML de `supabase/templates/codigo.html`. O código aparece no lugar de `{{ .Token }}`.
   - **Authentication > Sign In / Providers > Email**: deixe **Email OTP Length** em 6. Telefone fica desligado.
   - **Authentication > Emails > SMTP Settings**: para o e-mail sair com o nome "The Guy" (e sem o limite de poucos e-mails por hora do Supabase), ligue o SMTP próprio. No piloto dá para usar um Gmail da marca com "senha de app" (`smtp.gmail.com`, porta 465); depois, um domínio próprio com Resend.
   - **Authentication > URL Configuration**: coloque o endereço do site da Vercel em **Site URL** e em **Redirect URLs**.
   - Google (opcional): crie um "OAuth client" do tipo Web no Google Cloud com a URL de retorno `https://SEU-PROJETO.supabase.co/auth/v1/callback`, cole o Client ID e o Secret em **Sign In / Providers > Google** e, na Vercel, crie a variável `NEXT_PUBLIC_GOOGLE_LOGIN=1`. Sem essa variável o botão do Google fica escondido.

## Publicar na Vercel

1. Em vercel.com, **Add New > Project** e importe o repositório `the-guy`.
2. Em **Environment Variables**, adicione `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. **Deploy**. Cada pull request ganha um link de teste, e o que entra na `main` vai para o ar.

## Transformar uma conta em profissional

No Supabase, em **Table Editor > professionals**, crie a linha da profissional (ou edite uma de exemplo), preencha `user_id` com o id da conta dela (em **Authentication > Users**), a chave Pix, o WhatsApp e marque `active`. Ela passa a ver **Painel da profissional** no Perfil.

## Onde fica cada coisa

| Caminho | O que é |
| --- | --- |
| `src/app/` | As telas (uma pasta por endereço: `categoria`, `agendar`, `reserva`, `painel`…) |
| `src/app/layout.css` | O visual, copiado do layout. Gerado por `scripts/sincronizar-layout.mjs` |
| `src/app/app.css` | Ajustes de visual que só o app precisa |
| `src/lib/rules.ts` | Regras de negócio: deslocamento, multas, horários, Pix |
| `src/lib/api.ts` | Leitura e gravação de dados (Supabase ou modo demonstração) |
| `supabase/migrations/` | Tabelas, segurança (RLS) e as funções que criam e mudam reservas |
| `supabase/seed.sql` | Profissionais de exemplo. Gerado por `scripts/gerar-seed.mjs` |

Quando o layout em HTML mudar, rode `node scripts/sincronizar-layout.mjs caminho/do/layout.html` e depois `node scripts/gerar-seed.mjs`.

## Regras que o banco garante

- Preço e deslocamento são calculados no servidor (a cliente não consegue mudar o valor).
- Duas reservas no mesmo horário da mesma profissional são bloqueadas.
- Cancelamento com 24h ou mais é grátis; com menos, a profissional fica com 30% do serviço. Falta (15 min) = 50% do serviço + deslocamento.
- Coloração chega como "aguardando valor"; valor igual ou menor segue direto, maior precisa do aceite da cliente.
- Comissão de 15% sobre o serviço (sem o deslocamento) é registrada em cada reserva, para cobrar da profissional depois.
