<div align="center">

<img src="assets/logo.webp" alt="Logo do Chronohistory" width="120" />

# Chronohistory

**Viaje pela história aprendendo na prática.**
Uma linha do tempo interativa, uma galeria de obras históricas e um jogo educativo, tudo em um só lugar.

[**Acessar o site**](https://tcc-chronohistory.vercel.app) · [Repositório do backend](https://github.com/JvictorMarcon/Backend_TCC_Cronohistory) · [Documentação da API](https://backend-tcc-cronohistory.onrender.com/apidocs/)

![Frontend](https://img.shields.io/badge/frontend-HTML%20%7C%20CSS%20%7C%20JS-C9A227?style=flat-square)
![Backend](https://img.shields.io/badge/backend-Flask-1f1b2e?style=flat-square)
![Banco](https://img.shields.io/badge/banco-Supabase-3ECF8E?style=flat-square)
![Deploy](https://img.shields.io/badge/deploy-Vercel%20%2B%20Render-000000?style=flat-square)

<img src="docs/screenshots/landing-hero.webp" alt="Página inicial do Chronohistory" width="860" />

</div>

---

## Sobre o projeto

O **Chronohistory** é um projeto de TCC que transforma o estudo de história em uma jornada interativa. Em vez de apenas ler, o aluno **explora** uma linha do tempo com mais de 100 eventos, **contempla** obras de arte de cada época e **joga** um jogo educativo de aventura que atravessa quatro séculos de história.

A plataforma foi pensada para funcionar bem em qualquer computador ou celular, com tema claro e escuro.

## Funcionalidades

| | Recurso | O que faz |
|---|---|---|
| 🕰️ | **Linha do tempo interativa** | Mais de 100 eventos, da Pré-História à Idade Contemporânea, com filtro por local, ano e período. Cada evento tem "Saber mais" (o que aconteceu, o que mudou e legado) e mapa com a localização. |
| 🖼️ | **Galeria histórica** | Cerca de 100 obras (pinturas, mosaicos, fotografias) com busca, filtros por período e por tema, modo mosaico, modo apresentação em tela cheia e a explicação do contexto histórico de cada uma. |
| 🎮 | **Jogo interativo** | Jogo educativo de aventura em HTML5, com 20 fases jogáveis em quatro séculos. Cada fase tem quiz, e a cada época há um provão. |
| 🔐 | **Contas de usuário** | Cadastro, login e recuperação de senha por código enviado ao e-mail. Senhas guardadas com hash (scrypt). |
| 🛠️ | **Painel administrativo** | Cadastro, edição e exclusão de eventos e imagens, além de estatísticas de uso. |
| 🤖 | **Flashcards com IA** | O backend usa o Gemini para gerar informações e flashcards sobre um evento ou período. |
| 🌗 | **Tema claro e escuro** | O visitante escolhe, e a preferência fica salva no navegador. |

## Conheça o sistema

### Página inicial

Uma landing page com animações guiadas pela rolagem (GSAP + ScrollTrigger), rolagem suave e uma **ampulheta 3D** (three.js) que gira conforme você desce a página.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/landing-recursos.webp" alt="Os três recursos da plataforma" /><br /><sub><b>Os três recursos:</b> linha do tempo, galeria e jogo.</sub></td>
    <td width="50%"><img src="docs/screenshots/landing-galeria-3d.webp" alt="Galeria com ampulheta 3D" /><br /><sub><b>Galeria com ampulheta 3D:</b> a areia escoa e a época muda ao rolar.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/landing-jogo.webp" alt="Apresentação do jogo" /><br /><sub><b>O jogo:</b> quatro séculos, 20 fases.</sub></td>
    <td><img src="docs/screenshots/landing-como-funciona.webp" alt="Como funciona" /><br /><sub><b>Como funciona:</b> três passos simples.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/landing-planos.webp" alt="Planos" /><br /><sub><b>Planos:</b> Grátis hoje; Pro e Max em breve.</sub></td>
    <td><img src="docs/screenshots/landing-cta.webp" alt="Chamada para começar" /><br /><sub><b>Chamada final</b> para criar a conta.</sub></td>
  </tr>
</table>

### Linha do tempo

Os eventos aparecem em ordem cronológica, com filtros por local, ano e período.

<img src="docs/screenshots/linha-do-tempo.webp" alt="Linha do tempo: filtros" width="860" />

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/linha-do-tempo-eventos.webp" alt="Eventos da linha do tempo" /><br /><sub><b>Eventos</b> com período, local e personagens.</sub></td>
    <td width="50%"><img src="docs/screenshots/linha-do-tempo-detalhe.webp" alt="Detalhes de um evento" /><br /><sub><b>Saber mais:</b> o que aconteceu, o que mudou e o legado.</sub></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="docs/screenshots/linha-do-tempo-mapa.webp" alt="Mapa do evento" width="430" /><br /><sub><b>Ver mapa:</b> localização do evento.</sub></td>
  </tr>
</table>

### Galeria histórica

> Requer login.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/galeria.webp" alt="Galeria histórica" /><br /><sub>Busca e filtro por período.</sub></td>
    <td width="50%"><img src="docs/screenshots/galeria-detalhe.webp" alt="Detalhe de uma obra" /><br /><sub>Detalhe da obra com o contexto histórico.</sub></td>
  </tr>
</table>

### Jogo interativo

> Requer login. O jogo é um projeto do GameMaker exportado para HTML5. Use **WASD** ou as **setas** para andar, **ESPAÇO** para pular, **ENTER** para avançar e **BACKSPACE** para pular a abertura.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/jogo-inicio.webp" alt="Tela inicial do jogo" /><br /><sub><b>Tela inicial</b> do jogo na página.</sub></td>
    <td width="50%"><img src="docs/screenshots/jogo-carregando.webp" alt="Carregamento do jogo" /><br /><sub><b>Carregamento</b> com barra de progresso e dicas.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/jogo-abertura.webp" alt="Abertura do jogo" /><br /><sub><b>Abertura:</b> "Um dia normal de prova..."</sub></td>
    <td><img src="docs/screenshots/jogo-menu.webp" alt="Menu do jogo" /><br /><sub><b>Menu</b> principal.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/jogo-epoca.webp" alt="Escolha da época" /><br /><sub><b>Escolha a época:</b> 1600, 1700, 1800 e 1900.</sub></td>
    <td><img src="docs/screenshots/jogo-mapa.webp" alt="Mapa do Século 17" /><br /><sub><b>Mapa do século</b> com as fases.</sub></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="docs/screenshots/jogo-fase.webp" alt="Dentro de uma fase" width="430" /><br /><sub><b>Dentro de uma fase.</b></sub></td>
  </tr>
</table>

### Contas de usuário

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/login.webp" alt="Login" /><br /><sub><b>Login</b></sub></td>
    <td width="33%"><img src="docs/screenshots/cadastro.webp" alt="Cadastro" /><br /><sub><b>Cadastro</b></sub></td>
    <td width="33%"><img src="docs/screenshots/esqueci-senha.webp" alt="Recuperar senha" /><br /><sub><b>Recuperar senha</b> por código no e-mail</sub></td>
  </tr>
</table>

### Celular, tema claro e página 404

Todas as páginas se adaptam ao celular, e o visitante pode trocar entre tema escuro e claro.

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/mobile-landing.webp" alt="Landing no celular" width="190" /><br /><sub>Landing</sub></td>
    <td align="center"><img src="docs/screenshots/mobile-galeria.webp" alt="Galeria 3D no celular" width="190" /><br /><sub>Galeria</sub></td>
    <td align="center"><img src="docs/screenshots/mobile-linha-do-tempo.webp" alt="Linha do tempo no celular" width="190" /><br /><sub>Linha do tempo</sub></td>
    <td align="center"><img src="docs/screenshots/mobile-login.webp" alt="Login no celular" width="190" /><br /><sub>Login</sub></td>
  </tr>
</table>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/tema-claro-landing.webp" alt="Tema claro" /><br /><sub><b>Tema claro</b></sub></td>
    <td width="50%"><img src="docs/screenshots/404.webp" alt="Página 404" /><br /><sub><b>Página 404:</b> "Página perdida no tempo".</sub></td>
  </tr>
</table>

> O painel administrativo exige uma conta de administrador e não aparece nas imagens.

---

## Tecnologias

**Frontend** (este repositório)
- HTML, CSS e JavaScript puros, sem framework
- [Tailwind CSS](https://tailwindcss.com) compilado (`css/tailwind.css`, só com as classes usadas)
- [GSAP](https://gsap.com) com ScrollTrigger e SplitText, e [Lenis](https://lenis.darkroom.engineering) para a rolagem suave
- [three.js](https://threejs.org) na ampulheta 3D (carregado só quando a seção se aproxima da tela)
- [Leaflet](https://leafletjs.com) nos mapas (carregado só quando um mapa é aberto)
- Jogo exportado do GameMaker para HTML5 (`html5game/`)
- Hospedagem na **Vercel**

**Backend** ([repositório separado](https://github.com/JvictorMarcon/Backend_TCC_Cronohistory))
- Python com **Flask**, servido por **Gunicorn**
- **Supabase** (PostgreSQL) como banco de dados
- **Google Gemini** para gerar flashcards
- **Resend** para enviar o código de recuperação de senha
- Documentação **Swagger** em `/apidocs/`
- Hospedagem no **Render**

## Como funciona

```
 Navegador ──► Vercel (HTML, CSS, JS, imagens, jogo)
     │
     └──────► Render (API Flask) ──► Supabase (usuários, eventos, imagens)
                    ├──► Gemini (flashcards)
                    └──► Resend (e-mail de recuperação)
```

A sessão do usuário é guardada em cookie pela API. O navegador também salva uma cópia local dos dados do usuário, usada só para ajustar a navegação.

## Estrutura do repositório

```
.
├── index.html              Landing page
├── linha-do-tempo.html     Linha do tempo interativa
├── galeria.html            Galeria histórica
├── jogo.html               Página que hospeda o jogo
├── login.html · cadastro.html · esqueci-senha.html
├── adm.html                Painel administrativo
├── 404.html                Página de erro
├── periodos.json           Dados dos eventos (cópia local usada como apoio)
├── css/                    Estilos de cada página + tailwind.css gerado
├── js/                     Lógica de cada página (auth, toast, animações, 3D...)
├── assets/                 Logo, imagens, vídeo e a galeria (acervo local)
├── html5game/              Build do jogo exportado do GameMaker
├── tools/tailwind/         Script que gera css/tailwind.css
├── docs/screenshots/       Imagens deste README
└── vercel.json             Regras de cache da Vercel
```

## Rodando localmente

Não há etapa de build para rodar o site: basta servir a pasta por HTTP.

```bash
git clone https://github.com/JvictorMarcon/TCC-Chronohistory.git
cd TCC-Chronohistory

python -m http.server 5502
# abra http://localhost:5502
```

O site usa a API publicada no Render. Quando o site é aberto em `localhost`, o arquivo `js/config.js` ajuda a testar:

- se o servidor de produção não responder (CORS, sem internet), as chamadas são repetidas automaticamente no **backend local** (`python app.py`, porta 5000) e aparece um selo "Servidor local" no canto da tela;
- para forçar um lado, abra a página com `?api=local` (ou `?api=local:5001`, se a 5000 estiver ocupada) ou `?api=prod`.

Em produção esse arquivo não faz nada.

> O servidor gratuito do Render dorme quando fica parado. A primeira requisição depois de um tempo sem uso pode demorar alguns segundos.

### Atualizando o CSS do Tailwind

Se você usar uma classe nova do Tailwind em algum `.html` ou `.js`, gere o CSS de novo:

```bash
cd tools/tailwind
npm install     # só na primeira vez
npm run build
```

### Rodando o backend

No repositório do backend:

```bash
pip install -r requirements.txt
python app.py        # desenvolvimento
# produção:
gunicorn app:app --workers 2 --threads 4 --worker-class gthread --timeout 60
```

Crie um arquivo `.env` com estas variáveis:

| Variável | Para que serve |
|---|---|
| `url`, `key` | Endereço e chave do projeto Supabase |
| `USERS_TABLE` | Nome da tabela de usuários (padrão `usuario`) |
| `SECRET_KEY` | Chave de assinatura da sessão e dos tokens |
| `ADM_USUARIO`, `ADM_SENHA` | Credenciais do administrador |
| `GEMINI_API_KEY` | Chave do Google Gemini |
| `RESEND_API_KEY`, `EMAIL_REMETENTE` | Envio do e-mail de recuperação de senha |
| `FRONTEND_ORIGINS` | Origens liberadas no CORS, separadas por vírgula (`localhost`, em qualquer porta, já é liberado) |

Favoritos e preferências ficam em duas tabelas próprias. Rode **uma vez** no SQL Editor do Supabase o arquivo `migracoes/001_favoritos_e_preferencias.sql`. Enquanto isso não for feito, o site funciona normalmente e guarda favoritos e preferências só no navegador.

Para o aviso "sua senha foi redefinida pelo administrador" aparecer na tela do usuário, rode também `migracoes/002_aviso_senha_redefinida.sql` (acrescenta uma coluna em `usuario`). Sem ele a redefinição continua funcionando, mas o painel avisa que a notificação não está ativa.

Para guardar o ícone de perfil que cada pessoa escolhe em Configurações › Perfil, rode `migracoes/003_avatar.sql` (acrescenta a coluna `avatar` em `usuario`). Os emblemas ficam em `assets/icons/<código>.webp`; sem o SQL, quem não escolheu vê o emblema padrão e a troca mostra um aviso.

As explicações do botão "Explicar de forma simples" são geradas **uma única vez** (`python gerar_explicacoes.py`, que usa a chave do Gemini) e ficam no arquivo `explicacoes.json` do site. Durante o uso ninguém chama a IA; ao cadastrar eventos novos, rode o script de novo para completar o que falta.

## API

A documentação interativa fica em [`/apidocs/`](https://backend-tcc-cronohistory.onrender.com/apidocs/). Principais rotas:

| Método | Rota | Descrição |
|---|---|---|
| `POST` | `/login` · `/logout` | Entrar e sair |
| `GET` | `/me` | Dados da sessão atual |
| `PATCH` | `/perfil` | Trocar o nome, o ícone de perfil (`avatar`), o usuário ou o e-mail (logado; usuário e e-mail pedem a senha atual) |
| `POST` | `/alterar-senha` | Trocar a senha informando a atual (logado) |
| `GET` `POST` `DELETE` | `/favoritos` | Listar, adicionar e remover favoritos (logado) |
| `GET` `PUT` | `/preferencias` | Tamanho da letra, tema e animações (logado) |
| `POST` | `/cadastro` | Criar conta |
| `POST` | `/esqueci-senha` · `/resetar-senha` | Pedir e usar o código de recuperação |
| `GET` | `/eventos` | Lista os eventos da linha do tempo |
| `POST` | `/eventos` | Gera flashcards de um evento com IA |
| `POST` `PATCH` `DELETE` | `/adicionar_evento` · `/editar_evento/<id>` · `/deletar_evento/<id>` | Gerenciar eventos (admin) |
| `GET` | `/imagens` | Lista as obras da galeria |
| `POST` `PATCH` `DELETE` | `/imagens` · `/imagens/<id>` | Gerenciar a galeria (admin) |
| `GET` | `/admin/stats` · `/admin/usuarios` | Estatísticas e lista de usuários (admin) |
| `GET` | `/admin/favoritos` | Ranking dos eventos mais favoritados, só com contagens (admin) |
| `GET` | `/admin/favoritos/usuarios?chave=` | Quem favoritou um evento: nome e usuário, nunca senha ou e-mail (admin) |
| `POST` | `/admin/usuarios/<id>/redefinir-senha` | Gera uma senha temporária aleatória e liga o aviso obrigatório de troca para a pessoa (admin) |
| `DELETE` | `/admin/usuarios/<id>` | Exclui um usuário, com confirmação pelo nome de usuário (admin) |

> As rotas `/admin/*` aceitam o cookie de sessão **ou** o token do administrador (`Authorization: Bearer`). O token garante que o painel funcione mesmo em navegadores que bloqueiam cookies de terceiros (site na Vercel, API no Render).
| `GET` | `/health` | Verificação rápida, sem banco de dados |

## Desempenho

O site foi otimizado para rodar bem em computadores simples e em conexões lentas:

- Tailwind compilado no lugar do compilador em tempo real
- Imagens em WebP, vídeo de fundo comprimido e carregado só depois da página, e só em conexões que aguentam
- Bibliotecas pesadas (three.js, Leaflet) carregadas só quando necessárias
- Cache nas imagens, nos áudios e nos eventos da linha do tempo
- Animações que usam só propriedades aceleradas pela placa de vídeo, com versão reduzida em máquinas modestas e respeito à opção "reduzir movimento"
- No backend: cache de leitura, respostas comprimidas e conexões reaproveitadas com o banco

> **Sobre o jogo:** o build do GameMaker pesa cerca de 400 MB (texturas em alta resolução). Em computadores com pouca memória de vídeo o carregamento pode demorar, e o site mostra uma mensagem explicando o que fazer se a placa de vídeo não conseguir abrir o jogo.

## Contato

Desenvolvido por [@JvictorMarcon](https://github.com/JvictorMarcon) como Trabalho de Conclusão de Curso.
