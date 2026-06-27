# 📚 Curso de Idiomas — App com Login

App completo de inglês e espanhol (A1→B2) com sistema de login, painel admin e progresso salvo na nuvem.

---

## 🚀 Como hospedar no Railway (gratuito)

### 1. Crie uma conta
Acesse **railway.app** e crie uma conta gratuita (pode usar o GitHub).

### 2. Novo projeto
- Clique em **"New Project"**
- Escolha **"Deploy from GitHub repo"** (faça upload dos arquivos primeiro)
- Ou use **"Deploy from local"** com o Railway CLI

### 3. Upload via GitHub (mais fácil)
1. Crie um repositório no GitHub (pode ser privado)
2. Faça upload de todos estes arquivos
3. No Railway, conecte ao repositório
4. O deploy acontece automaticamente

### 4. Variáveis de ambiente (IMPORTANTE)
No painel do Railway, vá em **Variables** e adicione:

```
JWT_SECRET=coloque-uma-frase-longa-e-aleatoria-aqui-2026
ADMIN_KEY=sua-chave-secreta-de-admin
PORT=3000
```

> ⚠️ **MUDE O JWT_SECRET e ADMIN_KEY** — use strings longas e aleatórias!

---

## 🔐 Primeiro acesso

Ao iniciar pela primeira vez, o sistema cria automaticamente:
- **Usuário:** `admin`
- **Senha:** `admin123`

**Troque a senha imediatamente** pelo painel admin!

---

## 📋 Painel Administrativo

Acesse `/admin.html` na sua URL.

Para entrar no painel você precisa de:
1. Usuário admin
2. Senha do admin
3. **Chave de administrador** (o valor do ADMIN_KEY nas variáveis de ambiente)

### O que você pode fazer no painel:
- ✅ Ver todos os usuários e seus progressos
- 🔑 Resetar a senha de qualquer usuário
- 🚫 Ativar ou desativar contas
- ➕ Criar novos usuários manualmente
- 🗑️ Excluir usuários
- 📊 Ver progresso detalhado de cada pessoa (lições concluídas, dias estudados)

---

## 🌐 Alternativas de hospedagem gratuita

| Plataforma | Link | Observação |
|------------|------|------------|
| **Railway** | railway.app | Recomendado — 500h/mês grátis |
| **Render** | render.com | Grátis com sleep após inatividade |
| **Fly.io** | fly.io | Grátis para apps pequenos |

---

## 📁 Estrutura dos arquivos

```
curso-idiomas/
├── server.js          ← Backend (Node.js + Express)
├── package.json       ← Dependências
├── .gitignore
├── README.md
├── data/              ← Criado automaticamente (banco de dados JSON)
│   └── db.json
└── public/
    ├── index.html     ← Tela de login/cadastro
    ├── app.html       ← O curso (inglês e espanhol)
    └── admin.html     ← Painel administrativo
```

---

## 🔧 Rodar localmente

```bash
# Instalar dependências
npm install

# Rodar o servidor
npm start

# Acesse em:
# App:   http://localhost:3000
# Admin: http://localhost:3000/admin.html
```

---

## 👥 Como adicionar alunos

**Opção 1 — O aluno se cadastra:**
Compartilhe o link do app. Na tela inicial há a aba "Criar conta".

**Opção 2 — Admin cria a conta:**
No painel admin, clique em **"+ Criar usuário"**, preencha nome, usuário e senha inicial, e avise o aluno.

---

## ❓ Perguntas frequentes

**Posso mudar a senha de um usuário?**
Sim — no painel admin, clique em "Resetar senha" ao lado do usuário.

**O progresso de cada usuário é separado?**
Sim — cada pessoa tem seu próprio progresso salvo no servidor.

**Se o servidor reiniciar, perco os dados?**
No Railway: os dados ficam em `data/db.json`. Se o volume for persistente (padrão), os dados sobrevivem. Para garantir, faça backups periódicos do `db.json`.

**Posso ter quantos usuários?**
Sem limite no código. O Railway gratuito suporta bem até ~50 usuários ativos.
