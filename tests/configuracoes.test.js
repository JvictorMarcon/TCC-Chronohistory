'use strict';
/* Testes do menu de configurações (js/configuracoes.js).
   Rodar: npm test */
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { montar, esperar, PERFIL_PADRAO } = require('./helpers/montar-configuracoes');

const eRiscado = (botao) => botao.querySelector('line') !== null; // só o olho riscado tem <line>

// ════════════════════════════════════════════════════════════
describe('funções puras', () => {
    it('mensagemDeErro: 401 e 403 têm texto próprio; o resto usa a mensagem do servidor ou um texto padrão', async () => {
        const { exportados: m } = await montar({ semInicio: true });
        assert.match(m.mensagemDeErro({ status: 401, dados: {} }), /confirmar sua sessão/);
        assert.match(m.mensagemDeErro({ status: 403, dados: { message: 'x' } }), /não pode ser alterada/);
        assert.equal(m.mensagemDeErro({ status: 400, dados: { message: 'Senha atual incorreta.' } }), 'Senha atual incorreta.');
        assert.match(m.mensagemDeErro({ status: 500, dados: {} }), /Tente novamente/);
        assert.match(m.mensagemDeErro({ status: 500 }), /Tente novamente/);
    });

    it('dataBonita: formata em português e devolve vazio para data ausente ou inválida', async () => {
        const { exportados: m } = await montar({ semInicio: true });
        assert.match(m.dataBonita('2025-03-15T12:00:00Z'), /15 de março de 2025/);
        assert.equal(m.dataBonita(''), '');
        assert.equal(m.dataBonita(null), '');
        assert.equal(m.dataBonita('isso não é data'), '');
    });

    it('USUARIO_OK: 3 a 30 caracteres entre letras, números, ponto, hífen e sublinhado', async () => {
        const { exportados: { USUARIO_OK } } = await montar({ semInicio: true });
        ['abc', 'Ana.Souza', 'a_b-c', 'x'.repeat(30), 'user123'].forEach((v) => assert.ok(USUARIO_OK.test(v), v));
        ['ab', 'x'.repeat(31), 'com espaço', 'açai', 'a@b', '', 'a/b'].forEach((v) => assert.ok(!USUARIO_OK.test(v), v));
    });

    it('EMAIL_OK: exige algo@dominio.ext, sem espaços', async () => {
        const { exportados: { EMAIL_OK } } = await montar({ semInicio: true });
        ['a@b.co', 'ana.souza@email.com.br'].forEach((v) => assert.ok(EMAIL_OK.test(v), v));
        ['', 'ana', 'ana@', 'ana@email', '@email.com', 'a b@c.de', 'ana@email .com'].forEach((v) => assert.ok(!EMAIL_OK.test(v), v));
    });

    it('NOME_OK: só letras (com acento), espaço, hífen e apóstrofo', async () => {
        const { exportados: { NOME_OK } } = await montar({ semInicio: true });
        ['Ana', 'José da Silva', "D'Ávila", 'Maria-Clara', 'Åsa'].forEach((v) => assert.ok(NOME_OK.test(v), v));
        ['Ana3', 'Ana_', 'Ana!', '', '😀'].forEach((v) => assert.ok(!NOME_OK.test(v), v));
    });

    it('favoritosLocais: conta os favoritos do usuário logado e tolera dado corrompido', async () => {
        const t = await montar({ semInicio: true });
        assert.equal(t.exportados.favoritosLocais(), 0);
        t.w.localStorage.setItem('chronohistory_tl_prog_v1', JSON.stringify({ ana: { fav: [1, 2, 3] }, outro: { fav: [9] } }));
        assert.equal(t.exportados.favoritosLocais(), 3);
        t.w.localStorage.setItem('chronohistory_tl_prog_v1', '{quebrado');
        assert.equal(t.exportados.favoritosLocais(), 0);
    });

    it('favoritosLocais: sem usuário logado usa a chave "visitante"', async () => {
        const t = await montar({ semInicio: true, usuario: null });
        t.w.localStorage.setItem('chronohistory_tl_prog_v1', JSON.stringify({ visitante: { fav: [7, 8] } }));
        assert.equal(t.exportados.favoritosLocais(), 2);
    });

    it('migrarFavoritosLocais: leva os favoritos para o novo usuário sem mexer nos outros', async () => {
        const t = await montar({ semInicio: true });
        const ler = () => JSON.parse(t.w.localStorage.getItem('chronohistory_tl_prog_v1'));
        t.w.localStorage.setItem('chronohistory_tl_prog_v1', JSON.stringify({ ana: { fav: [1, 2] }, bia: { fav: [5] } }));
        t.exportados.migrarFavoritosLocais('ana', 'ana.s');
        assert.deepEqual(ler(), { 'ana.s': { fav: [1, 2] }, bia: { fav: [5] } });
    });

    it('migrarFavoritosLocais: não faz nada com nomes iguais, vazios ou sem favoritos antigos', async () => {
        const t = await montar({ semInicio: true });
        const original = JSON.stringify({ ana: { fav: [1] } });
        t.w.localStorage.setItem('chronohistory_tl_prog_v1', original);
        t.exportados.migrarFavoritosLocais('ana', 'ana');
        t.exportados.migrarFavoritosLocais('', 'novo');
        t.exportados.migrarFavoritosLocais('ana', '');
        t.exportados.migrarFavoritosLocais('inexistente', 'novo');
        assert.equal(t.w.localStorage.getItem('chronohistory_tl_prog_v1'), original);
    });
});

// ════════════════════════════════════════════════════════════
describe('olhinho de mostrar/ocultar a senha', () => {
    it('começa com o olho aberto, senha escondida e rótulo "Mostrar senha"', async () => {
        const t = await montar();
        await t.abrir();
        t.aba('seguranca');
        const botoes = t.$$('.cfg-painel [data-olho]');
        assert.equal(botoes.length, 3);
        botoes.forEach((b) => {
            assert.equal(eRiscado(b), false);
            assert.equal(b.getAttribute('aria-pressed'), 'false');
            assert.equal(b.getAttribute('aria-label'), 'Mostrar senha');
            assert.equal(b.title, 'Mostrar senha');
            assert.equal(t.$('#' + b.dataset.olho).type, 'password');
        });
    });

    it('ao clicar mostra a senha e TROCA o ícone para o olho riscado', async () => {
        const t = await montar();
        await t.abrir();
        t.aba('seguranca');
        const botao = t.$('[data-olho="cfgSenhaNova"]');
        botao.click();
        assert.equal(t.$('#cfgSenhaNova').type, 'text');
        assert.equal(eRiscado(botao), true, 'o ícone devia virar o olho riscado');
        assert.equal(botao.getAttribute('aria-pressed'), 'true');
        assert.equal(botao.getAttribute('aria-label'), 'Ocultar senha');
        assert.equal(botao.title, 'Ocultar senha');
    });

    it('ao clicar de novo esconde a senha e volta o olho aberto', async () => {
        const t = await montar();
        await t.abrir();
        t.aba('seguranca');
        const botao = t.$('[data-olho="cfgSenhaNova"]');
        botao.click();
        botao.click();
        assert.equal(t.$('#cfgSenhaNova').type, 'password');
        assert.equal(eRiscado(botao), false, 'o ícone devia voltar ao olho aberto');
        assert.equal(botao.getAttribute('aria-pressed'), 'false');
        assert.equal(botao.getAttribute('aria-label'), 'Mostrar senha');
    });

    it('cada olho age só no seu campo', async () => {
        const t = await montar();
        await t.abrir();
        t.aba('seguranca');
        t.$('[data-olho="cfgSenhaAtual"]').click();
        assert.equal(t.$('#cfgSenhaAtual').type, 'text');
        assert.equal(t.$('#cfgSenhaNova').type, 'password');
        assert.equal(t.$('#cfgSenhaConf').type, 'password');
        assert.equal(eRiscado(t.$('[data-olho="cfgSenhaNova"]')), false);
    });

    it('mostrar a senha não apaga o que foi digitado', async () => {
        const t = await montar();
        await t.abrir();
        t.aba('seguranca');
        t.digitar('#cfgSenhaNova', 'abc12345');
        t.$('[data-olho="cfgSenhaNova"]').click();
        assert.equal(t.$('#cfgSenhaNova').value, 'abc12345');
    });

    it('ao reabrir o painel tudo volta escondido', async () => {
        const t = await montar();
        await t.abrir();
        t.aba('seguranca');
        t.$('[data-olho="cfgSenhaNova"]').click();
        t.$('#cfgFechar').click();
        await t.abrir();
        t.aba('seguranca');
        assert.equal(t.$('#cfgSenhaNova').type, 'password');
        assert.equal(eRiscado(t.$('[data-olho="cfgSenhaNova"]')), false);
    });

    it('alternarOlho funciona isolado (campo e botão quaisquer)', async () => {
        const t = await montar({ semInicio: true });
        const campo = t.d.createElement('input'); campo.type = 'password';
        const botao = t.d.createElement('button'); botao.innerHTML = t.exportados.OLHO;
        t.exportados.alternarOlho(botao, campo);
        assert.equal(campo.type, 'text');
        assert.equal(eRiscado(botao), true);
        t.exportados.alternarOlho(botao, campo);
        assert.equal(campo.type, 'password');
        assert.equal(eRiscado(botao), false);
    });

    it('botaoOlho gera o botão ligado ao campo certo', async () => {
        const t = await montar({ semInicio: true });
        const caixa = t.d.createElement('div');
        caixa.innerHTML = t.exportados.botaoOlho('meuCampo');
        const b = caixa.firstElementChild;
        assert.equal(b.dataset.olho, 'meuCampo');
        assert.equal(b.type, 'button');
    });

    it('o campo "Senha atual" da aba Perfil não tem olho (é só confirmação)', async () => {
        const t = await montar();
        await t.abrir();
        assert.equal(t.$$('[data-pane="perfil"] [data-olho]').length, 0);
    });
});

// ════════════════════════════════════════════════════════════
describe('botão da engrenagem e sessão', () => {
    it('aparece antes do botão de tema para quem está logado', async () => {
        const t = await montar();
        const botao = t.$('#configBtn');
        assert.ok(botao);
        assert.equal(botao.nextElementSibling.id, 'themeToggle');
        assert.equal(botao.getAttribute('aria-label'), 'Configurações');
    });

    it('vira item "Configurações" no menu do celular, antes do "Sair"', async () => {
        const t = await montar();
        const item = t.$('#mobileConfigBtn');
        assert.ok(item);
        assert.equal(item.nextElementSibling.id, 'mobileLoginBtn');
    });

    it('não duplica o botão se a página disparar o início de novo', async () => {
        const t = await montar();
        await t.iniciar();
        assert.equal(t.$$('#configBtn').length, 1);
        assert.equal(t.$$('#mobileConfigBtn').length, 1);
    });

    it('some quando o servidor diz que a sessão acabou', async () => {
        const t = await montar({ sessao: null });
        assert.equal(t.$('#configBtn'), null);
        assert.equal(t.$('#mobileConfigBtn'), null);
    });

    it('não aparece para o administrador (ele não tem linha na tabela de usuários)', async () => {
        const t = await montar({ sessao: { role: 'adm' } });
        assert.equal(t.$('#configBtn'), null);
    });

    it('aparece mesmo sem usuário salvo no navegador, se o servidor confirmar a sessão', async () => {
        const t = await montar({ usuario: null });
        assert.ok(t.$('#configBtn'));
    });

    it('clicar no item do menu do celular fecha o menu e abre o painel', async () => {
        const t = await montar();
        t.$('#mobileConfigBtn').click();
        await esperar();
        assert.equal(t.$('#mobileMenu').classList.contains('open'), false);
        assert.ok(t.painel().classList.contains('cfg-on'));
    });
});

// ════════════════════════════════════════════════════════════
describe('abrir, fechar e navegar nas abas', () => {
    it('abrir mostra o painel como diálogo, trava a rolagem e mostra nome e @usuário', async () => {
        const t = await montar();
        const p = await t.abrir();
        assert.equal(p.getAttribute('role'), 'dialog');
        assert.equal(p.getAttribute('aria-modal'), 'true');
        assert.ok(p.classList.contains('cfg-on'));
        assert.ok(t.fundo().classList.contains('cfg-on'));
        assert.equal(t.d.body.style.overflow, 'hidden');
        assert.equal(t.$('#cfgNomeTopo').textContent, 'Ana Souza');
        assert.equal(t.$('#cfgUserTopo').textContent, '@ana');
        // sem ícone escolhido: emblema padrão no lugar da inicial
        assert.equal(t.$('#cfgAvatar').tagName, 'IMG');
        assert.equal(t.$('#cfgAvatar').getAttribute('src'), 'assets/icons/protagonista.webp');
    });

    it('o botão × fecha, libera a rolagem e devolve o foco a quem abriu', async () => {
        const t = await montar();
        await t.abrir();
        t.$('#cfgFechar').click();
        assert.equal(t.painel().classList.contains('cfg-on'), false);
        assert.equal(t.d.body.style.overflow, '');
        assert.equal(t.d.activeElement.id, 'configBtn');
    });

    it('Esc fecha o painel', async () => {
        const t = await montar();
        await t.abrir();
        t.tecla('#cfgNome', 'Escape');
        assert.equal(t.painel().classList.contains('cfg-on'), false);
    });

    it('clicar no fundo escuro fecha o painel', async () => {
        const t = await montar();
        await t.abrir();
        t.fundo().click();
        assert.equal(t.painel().classList.contains('cfg-on'), false);
    });

    it('Esc com o painel fechado não faz nada', async () => {
        const t = await montar();
        await t.abrir();
        t.$('#cfgFechar').click();
        const ev = t.tecla('body', 'Escape');
        assert.equal(ev.defaultPrevented, false);
    });

    it('abre na aba Perfil e as outras ficam escondidas', async () => {
        const t = await montar();
        await t.abrir();
        const visiveis = t.$$('.cfg-pane').filter((s) => !s.hidden).map((s) => s.dataset.pane);
        assert.deepEqual(visiveis, ['perfil']);
        assert.equal(t.$('[data-aba="perfil"]').getAttribute('aria-selected'), 'true');
    });

    it('clicar numa aba mostra só o painel dela', async () => {
        const t = await montar();
        await t.abrir();
        ['seguranca', 'aparencia', 'dados', 'perfil'].forEach((nome) => {
            t.aba(nome);
            const visiveis = t.$$('.cfg-pane').filter((s) => !s.hidden).map((s) => s.dataset.pane);
            assert.deepEqual(visiveis, [nome]);
            assert.equal(t.$('[data-aba="' + nome + '"]').getAttribute('aria-selected'), 'true');
            assert.equal(t.$$('.cfg-abas [aria-selected="true"]').length, 1);
        });
    });

    it('setas do teclado trocam de aba, dando a volta nas pontas', async () => {
        const t = await montar();
        await t.abrir();
        const atual = () => t.$('.cfg-abas [aria-selected="true"]').dataset.aba;
        t.tecla('[data-aba="perfil"]', 'ArrowRight');
        assert.equal(atual(), 'seguranca');
        t.tecla('[data-aba="seguranca"]', 'ArrowLeft');
        assert.equal(atual(), 'perfil');
        t.tecla('[data-aba="perfil"]', 'ArrowLeft');
        assert.equal(atual(), 'dados', 'da primeira volta para a última');
        t.tecla('[data-aba="dados"]', 'ArrowRight');
        assert.equal(atual(), 'perfil', 'da última volta para a primeira');
    });

    it('reabrir mostra de novo a aba Perfil e busca o perfil no servidor outra vez', async () => {
        const t = await montar();
        await t.abrir();
        t.aba('dados');
        t.$('#cfgFechar').click();
        await t.abrir();
        assert.equal(t.$('.cfg-abas [aria-selected="true"]').dataset.aba, 'perfil');
        assert.equal(t.chamadasDe('GET', '/perfil').length, 2);
    });

    it('as chamadas ao servidor levam os cookies da sessão', async () => {
        const t = await montar();
        await t.abrir();
        assert.ok(t.chamadas.length > 0);
        t.chamadas.forEach((c) => assert.equal(c.credentials, 'include'));
    });
});

// ════════════════════════════════════════════════════════════
describe('aba Perfil', () => {
    it('carrega nome, usuário, e-mail, fase e data de criação do servidor', async () => {
        const t = await montar();
        await t.abrir();
        assert.equal(t.$('#cfgNome').value, 'Ana Souza');
        assert.equal(t.$('#cfgUser').value, 'ana');
        assert.equal(t.$('#cfgEmail').value, 'ana@email.com');
        assert.equal(t.$('#cfgEmail').disabled, false);
        assert.match(t.$('#cfgInfo').textContent, /Fase 3/);
        assert.match(t.$('#cfgInfo').textContent, /15 de março de 2025/);
    });

    it('com o servidor fora do ar o e-mail fica bloqueado e avisa', async () => {
        const t = await montar({ rotas: { 'GET /perfil': { status: 500, corpo: {} } } });
        await t.abrir();
        assert.equal(t.$('#cfgEmail').disabled, true);
        assert.equal(t.$('#cfgEmail').placeholder, 'Indisponível agora');
        assert.match(t.$('#cfgPerfilErro').textContent, /Não foi possível carregar/);
    });

    it('sessão expirada (401) mostra a mensagem de sessão', async () => {
        const t = await montar({ rotas: { 'GET /perfil': { status: 401, corpo: {} } } });
        await t.abrir();
        assert.match(t.$('#cfgPerfilErro').textContent, /confirmar sua sessão/);
    });

    it('falha de rede ao carregar também deixa o e-mail como indisponível', async () => {
        const t = await montar({ rotas: { 'GET /perfil': new Error('offline') } });
        await t.abrir();
        assert.equal(t.$('#cfgEmail').placeholder, 'Indisponível agora');
    });

    it('"Salvar" começa desligado e só liga quando algo muda', async () => {
        const t = await montar();
        await t.abrir();
        assert.equal(t.$('#cfgSalvarPerfil').disabled, true);
        t.digitar('#cfgNome', 'Ana Maria');
        assert.equal(t.$('#cfgSalvarPerfil').disabled, false);
        t.digitar('#cfgNome', 'Ana Souza');
        assert.equal(t.$('#cfgSalvarPerfil').disabled, true, 'voltar ao valor original desliga de novo');
    });

    it('espaços a mais e maiúsculas no e-mail não contam como mudança', async () => {
        const t = await montar();
        await t.abrir();
        t.digitar('#cfgNome', '  Ana    Souza ');
        t.digitar('#cfgEmail', ' ANA@Email.com ');
        assert.equal(t.$('#cfgSalvarPerfil').disabled, true);
    });

    it('pede a senha atual só ao mudar usuário ou e-mail (não ao mudar só o nome)', async () => {
        const t = await montar();
        await t.abrir();
        assert.equal(t.$('#cfgConfirma').hidden, true);
        t.digitar('#cfgNome', 'Ana Maria');
        assert.equal(t.$('#cfgConfirma').hidden, true);
        t.digitar('#cfgUser', 'ana.s');
        assert.equal(t.$('#cfgConfirma').hidden, false);
        t.digitar('#cfgUser', 'ana');
        assert.equal(t.$('#cfgConfirma').hidden, true);
        t.digitar('#cfgEmail', 'novo@email.com');
        assert.equal(t.$('#cfgConfirma').hidden, false);
    });

    describe('validação antes de enviar', () => {
        async function tentar(campo, valor, extra) {
            const t = await montar();
            await t.abrir();
            t.digitar(campo, valor);
            if (extra) extra(t);
            t.$('#cfgSalvarPerfil').click();
            await esperar();
            return t;
        }
        it('nome com menos de 2 letras', async () => {
            const t = await tentar('#cfgNome', 'A');
            assert.match(t.$('#cfgPerfilErro').textContent, /pelo menos 2 letras/);
            assert.equal(t.chamadasDe('PATCH', '/perfil').length, 0);
        });
        it('nome com números ou símbolos', async () => {
            const t = await tentar('#cfgNome', 'Ana 3');
            assert.match(t.$('#cfgPerfilErro').textContent, /apenas letras e espaços/);
            assert.equal(t.chamadasDe('PATCH', '/perfil').length, 0);
        });
        it('usuário fora do padrão', async () => {
            const t = await tentar('#cfgUser', 'a b');
            assert.match(t.$('#cfgPerfilErro').textContent, /3 a 30 caracteres/);
            assert.equal(t.chamadasDe('PATCH', '/perfil').length, 0);
        });
        it('e-mail em formato inválido', async () => {
            const t = await tentar('#cfgEmail', 'sem-arroba');
            assert.match(t.$('#cfgPerfilErro').textContent, /e-mail em um formato válido/);
            assert.equal(t.chamadasDe('PATCH', '/perfil').length, 0);
        });
        it('trocar usuário sem informar a senha atual', async () => {
            const t = await tentar('#cfgUser', 'ana.s');
            assert.match(t.$('#cfgPerfilErro').textContent, /Informe a senha atual/);
            assert.equal(t.d.activeElement.id, 'cfgConfSenha', 'o foco vai para o campo da senha');
            assert.equal(t.chamadasDe('PATCH', '/perfil').length, 0);
        });
        it('o erro some ao tentar de novo com valores corretos', async () => {
            const t = await montar({ rotas: { 'PATCH /perfil': { corpo: { nome: 'Ana Maria', user: 'ana', email: 'ana@email.com' } } } });
            await t.abrir();
            t.digitar('#cfgNome', 'A');
            t.$('#cfgSalvarPerfil').click();
            await esperar();
            assert.ok(t.$('#cfgPerfilErro').textContent);
            t.digitar('#cfgNome', 'Ana Maria');
            t.$('#cfgSalvarPerfil').click();
            await esperar();
            assert.equal(t.$('#cfgPerfilErro').textContent, '');
        });
    });

    describe('ícone de perfil', () => {
        const src = (t) => t.$('#cfgAvatar').getAttribute('src');
        const marcado = (t) => t.$$('.cfg-avatar-op[aria-checked="true"]').map((b) => b.dataset.avatar);
        const rotaAvatar = { 'PATCH /perfil': (corpo) => ({ corpo: Object.assign({ nome: 'Ana Souza', user: 'ana', email: 'ana@email.com' }, corpo) }) };

        it('lista os 6 emblemas como um grupo de opções, cada um com nome acessível', async () => {
            const t = await montar();
            await t.abrir();
            const ops = t.$$('.cfg-avatar-op');
            assert.equal(ops.length, 6);
            assert.equal(t.$('#cfgAvatares').getAttribute('role'), 'radiogroup');
            ops.forEach((b) => {
                assert.equal(b.getAttribute('role'), 'radio');
                assert.ok(b.getAttribute('aria-label'));
                assert.equal(b.querySelector('img').getAttribute('src'), 'assets/icons/' + b.dataset.avatar + '.webp');
            });
            assert.deepEqual(marcado(t), ['protagonista'], 'sem escolha: o padrão aparece marcado');
            assert.deepEqual(ops.map((b) => b.tabIndex), [0, -1, -1, -1, -1, -1], 'só o marcado entra no Tab');
        });

        it('usa o ícone salvo no navegador logo ao abrir e o do servidor quando ele responde', async () => {
            const t = await montar({
                usuario: { user: 'ana', nome: 'Ana Souza', avatar: 'jovem-mago' },
                rotas: { 'GET /perfil': { corpo: Object.assign({}, PERFIL_PADRAO, { avatar: 'garota-magica' }) } }
            });
            t.$('#configBtn').click();
            // antes do servidor responder já está o do navegador
            assert.equal(t.$('#cfgAvatar').getAttribute('src'), 'assets/icons/jovem-mago.webp');
            await esperar();
            assert.equal(src(t), 'assets/icons/garota-magica.webp');
            assert.deepEqual(marcado(t), ['garota-magica']);
            assert.equal(JSON.parse(t.w.localStorage.getItem('chronohistory_user')).avatar, 'garota-magica', 'guarda para a próxima vez');
        });

        it('ícone desconhecido (ou apagado do site) vira o padrão', async () => {
            const t = await montar({ usuario: { user: 'ana', nome: 'Ana', avatar: '../../x' } });
            await t.abrir();
            assert.equal(src(t), 'assets/icons/protagonista.webp');
            assert.equal(t.exportados.avatarValido('"><script>'), 'protagonista');
            assert.equal(t.exportados.caminhoAvatar(null), 'assets/icons/protagonista.webp');
        });

        it('clicar num emblema salva na hora (sem senha), troca o topo e avisa', async () => {
            const t = await montar({ rotas: rotaAvatar });
            await t.abrir();
            t.$('[data-avatar="guardiao-do-tempo"]').click();
            assert.equal(src(t), 'assets/icons/guardiao-do-tempo.webp', 'muda antes da resposta');
            await esperar();
            assert.deepEqual(t.chamadasDe('PATCH', '/perfil').map((c) => c.corpo), [{ avatar: 'guardiao-do-tempo' }]);
            assert.deepEqual(marcado(t), ['guardiao-do-tempo']);
            assert.deepEqual(t.toasts.at(-1), ['sucesso', 'Ícone de perfil atualizado!']);
            assert.equal(JSON.parse(t.w.localStorage.getItem('chronohistory_user')).avatar, 'guardiao-do-tempo');
            assert.equal(t.$('#cfgSalvarPerfil').disabled, true, 'não liga o botão de salvar dos campos de texto');
        });

        it('clicar no emblema que já está escolhido não chama o servidor', async () => {
            const t = await montar({ rotas: rotaAvatar });
            await t.abrir();
            t.$('[data-avatar="protagonista"]').click();
            await esperar();
            assert.equal(t.chamadasDe('PATCH', '/perfil').length, 0);
        });

        it('se o servidor recusar, volta ao ícone anterior e mostra o motivo', async () => {
            const t = await montar({ rotas: { 'PATCH /perfil': { status: 503, corpo: { message: 'Este recurso ainda não foi ativado no banco de dados.' } } } });
            await t.abrir();
            t.$('[data-avatar="jovem-mago"]').click();
            await esperar();
            assert.equal(src(t), 'assets/icons/protagonista.webp');
            assert.deepEqual(marcado(t), ['protagonista']);
            assert.equal(t.$('#cfgAvatarErro').textContent, 'Este recurso ainda não foi ativado no banco de dados.');
            assert.equal(JSON.parse(t.w.localStorage.getItem('chronohistory_user')).avatar, undefined, 'não guarda o que não foi salvo');
        });

        it('sem internet: volta ao anterior e avisa a falta de conexão', async () => {
            const t = await montar({ rotas: { 'PATCH /perfil': new Error('offline') } });
            await t.abrir();
            t.$('[data-avatar="jovem-mago"]').click();
            await esperar();
            assert.equal(src(t), 'assets/icons/protagonista.webp');
            assert.deepEqual(t.toasts.at(-1), ['erro', 'Sem conexão com o servidor. Verifique sua internet.']);
        });

        it('setas do teclado andam entre os emblemas (dando a volta) e escolhem', async () => {
            const t = await montar({ rotas: rotaAvatar });
            await t.abrir();
            t.tecla('[data-avatar="protagonista"]', 'ArrowLeft');
            await esperar();
            assert.equal(t.d.activeElement.dataset.avatar, 'garota-magica', 'da primeira volta para a última');
            assert.deepEqual(marcado(t), ['garota-magica']);
            t.tecla('[data-avatar="garota-magica"]', 'ArrowRight');
            await esperar();
            assert.equal(t.d.activeElement.dataset.avatar, 'protagonista');
            assert.deepEqual(t.chamadasDe('PATCH', '/perfil').map((c) => c.corpo.avatar), ['garota-magica', 'protagonista']);
        });

        it('a lista de ícones é a mesma que o servidor aceita', () => {
            const arquivo = path.join(__dirname, '..', '..', 'Backend_TCC', 'routes', 'perfil_routes.py');
            if (!fs.existsSync(arquivo)) return; // backend não está ao lado (outro computador): nada a comparar
            const m = fs.readFileSync(arquivo, 'utf8').match(/AVATARES_VALIDOS = \(([^)]*)\)/);
            assert.ok(m, 'AVATARES_VALIDOS no backend');
            const doServidor = m[1].match(/'([^']+)'/g).map((s) => s.slice(1, -1));
            return montar().then((p) => {
                assert.deepEqual(Array.from(p.exportados.AVATARES, (a) => a.id), doServidor);
                doServidor.forEach((id) => assert.ok(fs.existsSync(path.join(__dirname, '..', 'assets', 'icons', id + '.webp')), id + '.webp existe'));
            });
        });
    });

    describe('salvar', () => {
        const rotaPatch = (extra) => ({ 'PATCH /perfil': (corpo) => ({ corpo: Object.assign({ nome: 'Ana Souza', user: 'ana', email: 'ana@email.com' }, corpo, extra) }) });

        it('trocar só o nome envia só o nome, sem senha', async () => {
            const t = await montar({ rotas: rotaPatch() });
            await t.abrir();
            t.digitar('#cfgNome', 'Ana Maria');
            t.$('#cfgSalvarPerfil').click();
            await esperar();
            const [chamada] = t.chamadasDe('PATCH', '/perfil');
            assert.deepEqual(chamada.corpo, { nome: 'Ana Maria' });
            assert.deepEqual(t.toasts.at(-1), ['sucesso', 'Perfil atualizado!']);
            assert.equal(t.$('#cfgNomeTopo').textContent, 'Ana Maria');
            assert.equal(t.$('#cfgAvatar').getAttribute('src'), 'assets/icons/protagonista.webp', 'trocar o nome não mexe no ícone');
        });

        it('normaliza espaços repetidos do nome antes de enviar', async () => {
            const t = await montar({ rotas: rotaPatch() });
            await t.abrir();
            t.digitar('#cfgNome', '  Bia    Lima ');
            t.$('#cfgSalvarPerfil').click();
            await esperar();
            assert.equal(t.chamadasDe('PATCH', '/perfil')[0].corpo.nome, 'Bia Lima');
        });

        it('trocar o usuário envia a senha atual, atualiza o navegador e leva os favoritos junto', async () => {
            const t = await montar({ rotas: rotaPatch() });
            t.w.localStorage.setItem('chronohistory_tl_prog_v1', JSON.stringify({ ana: { fav: [1, 2] } }));
            await t.abrir();
            t.digitar('#cfgUser', 'ana.s');
            t.digitar('#cfgConfSenha', 'segredo123');
            t.$('#cfgSalvarPerfil').click();
            await esperar();
            assert.deepEqual(t.chamadasDe('PATCH', '/perfil')[0].corpo, { user: 'ana.s', senha_atual: 'segredo123' });
            assert.equal(JSON.parse(t.w.localStorage.getItem('chronohistory_user')).user, 'ana.s');
            assert.deepEqual(JSON.parse(t.w.localStorage.getItem('chronohistory_tl_prog_v1')), { 'ana.s': { fav: [1, 2] } });
            assert.equal(t.$('#cfgUserTopo').textContent, '@ana.s');
            assert.equal(t.$('#cfgConfSenha').value, '', 'a senha digitada é apagada');
            assert.equal(t.$('#cfgSalvarPerfil').disabled, true, 'sem novas mudanças o botão volta a desligar');
            assert.equal(t.$('#cfgSalvarPerfil').textContent, 'Salvar alterações');
        });

        it('trocar o e-mail envia o e-mail em minúsculas e a senha atual', async () => {
            const t = await montar({ rotas: rotaPatch() });
            await t.abrir();
            t.digitar('#cfgEmail', 'Novo@Email.com');
            t.digitar('#cfgConfSenha', 'segredo123');
            t.$('#cfgSalvarPerfil').click();
            await esperar();
            assert.deepEqual(t.chamadasDe('PATCH', '/perfil')[0].corpo, { email: 'novo@email.com', senha_atual: 'segredo123' });
        });

        it('Enter em qualquer campo do perfil salva', async () => {
            const t = await montar({ rotas: rotaPatch() });
            await t.abrir();
            t.digitar('#cfgNome', 'Ana Maria');
            t.tecla('#cfgNome', 'Enter');
            await esperar();
            assert.equal(t.chamadasDe('PATCH', '/perfil').length, 1);
        });

        it('Enter sem nenhuma mudança não envia nada', async () => {
            const t = await montar({ rotas: rotaPatch() });
            await t.abrir();
            t.tecla('#cfgNome', 'Enter');
            await esperar();
            assert.equal(t.chamadasDe('PATCH', '/perfil').length, 0);
        });

        it('erro do servidor (senha errada) aparece na tela e nada é alterado', async () => {
            const t = await montar({ rotas: { 'PATCH /perfil': { status: 400, corpo: { message: 'Senha atual incorreta.' } } } });
            t.w.localStorage.setItem('chronohistory_tl_prog_v1', JSON.stringify({ ana: { fav: [1] } }));
            await t.abrir();
            t.digitar('#cfgUser', 'ana.s');
            t.digitar('#cfgConfSenha', 'errada');
            t.$('#cfgSalvarPerfil').click();
            await esperar();
            assert.equal(t.$('#cfgPerfilErro').textContent, 'Senha atual incorreta.');
            assert.equal(JSON.parse(t.w.localStorage.getItem('chronohistory_user')).user, 'ana');
            assert.deepEqual(Object.keys(JSON.parse(t.w.localStorage.getItem('chronohistory_tl_prog_v1'))), ['ana']);
            assert.equal(t.$('#cfgSalvarPerfil').disabled, false, 'continua dando para tentar de novo');
            assert.equal(t.$('#cfgSalvarPerfil').textContent, 'Salvar alterações');
        });

        it('403 (conta que não pode ser alterada) mostra a mensagem própria', async () => {
            const t = await montar({ rotas: { 'PATCH /perfil': { status: 403, corpo: {} } } });
            await t.abrir();
            t.digitar('#cfgNome', 'Ana Maria');
            t.$('#cfgSalvarPerfil').click();
            await esperar();
            assert.match(t.$('#cfgPerfilErro').textContent, /não pode ser alterada/);
        });

        it('sem conexão mostra o aviso de rede e deixa tentar de novo', async () => {
            const t = await montar({ rotas: { 'PATCH /perfil': new Error('offline') } });
            await t.abrir();
            t.digitar('#cfgNome', 'Ana Maria');
            t.$('#cfgSalvarPerfil').click();
            await esperar();
            assert.deepEqual(t.toasts.at(-1), ['erro', 'Sem conexão com o servidor. Verifique sua internet.']);
            assert.equal(t.$('#cfgSalvarPerfil').disabled, false);
        });
    });
});

// ════════════════════════════════════════════════════════════
describe('aba Segurança (trocar a senha)', () => {
    async function abrirSeguranca(opcoes) {
        const t = await montar(opcoes);
        await t.abrir();
        t.aba('seguranca');
        return t;
    }
    const preencher = (t, atual, nova, conf) => {
        t.digitar('#cfgSenhaAtual', atual);
        t.digitar('#cfgSenhaNova', nova);
        t.digitar('#cfgSenhaConf', conf);
    };
    const regras = (t) => t.$$('#cfgRegras li').filter((li) => li.classList.contains('cfg-ok')).map((li) => li.dataset.regra);

    it('começa com todas as regras apagadas e o botão desligado', async () => {
        const t = await abrirSeguranca();
        assert.deepEqual(regras(t), []);
        assert.equal(t.$('#cfgSalvarSenha').disabled, true);
    });

    it('senha válida e repetida acende as 3 regras e liga o botão', async () => {
        const t = await abrirSeguranca();
        preencher(t, 'antiga123', 'abc12345', 'abc12345');
        assert.deepEqual(regras(t), ['tamanho', 'conteudo', 'igual']);
        assert.equal(t.$('#cfgSalvarSenha').disabled, false);
    });

    it('limite de tamanho: 7 é pouco, 8 e 20 servem, 21 é demais', async () => {
        const t = await abrirSeguranca();
        const tamanhoOk = (n) => { preencher(t, 'x', 'a'.repeat(n), 'a'.repeat(n)); return regras(t).includes('tamanho'); };
        assert.equal(tamanhoOk(7), false);
        assert.equal(tamanhoOk(8), true);
        assert.equal(tamanhoOk(20), true);
        assert.equal(tamanhoOk(21), false);
        assert.equal(t.$('#cfgSalvarSenha').disabled, true);
    });

    it('só símbolos não conta como "letra ou número"; acentos contam', async () => {
        const t = await abrirSeguranca();
        preencher(t, 'x', '!!!!!!!!', '!!!!!!!!');
        assert.equal(regras(t).includes('conteudo'), false);
        assert.equal(t.$('#cfgSalvarSenha').disabled, true);
        preencher(t, 'x', '!!!!!!!é', '!!!!!!!é');
        assert.equal(regras(t).includes('conteudo'), true);
    });

    it('senhas diferentes desligam a regra "iguais" e o botão', async () => {
        const t = await abrirSeguranca();
        preencher(t, 'x', 'abc12345', 'abc12346');
        assert.equal(regras(t).includes('igual'), false);
        assert.equal(t.$('#cfgSalvarSenha').disabled, true);
    });

    it('campos vazios nunca contam como "iguais"', async () => {
        const t = await abrirSeguranca();
        preencher(t, 'x', '', '');
        assert.equal(regras(t).includes('igual'), false);
    });

    it('sem a senha atual o botão fica desligado, mesmo com a nova perfeita', async () => {
        const t = await abrirSeguranca();
        preencher(t, '', 'abc12345', 'abc12345');
        assert.deepEqual(regras(t), ['tamanho', 'conteudo', 'igual']);
        assert.equal(t.$('#cfgSalvarSenha').disabled, true);
    });

    it('apagar um caractere depois de tudo certo desliga o botão de novo', async () => {
        const t = await abrirSeguranca();
        preencher(t, 'x', 'abc12345', 'abc12345');
        t.digitar('#cfgSenhaConf', 'abc1234');
        assert.equal(t.$('#cfgSalvarSenha').disabled, true);
    });

    it('os campos limitam o tamanho (60 na senha atual, 20 nas novas) e usam o autocomplete certo', async () => {
        const t = await abrirSeguranca();
        assert.equal(t.$('#cfgSenhaAtual').maxLength, 60);
        assert.equal(t.$('#cfgSenhaNova').maxLength, 20);
        assert.equal(t.$('#cfgSenhaConf').maxLength, 20);
        assert.equal(t.$('#cfgSenhaAtual').autocomplete, 'current-password');
        assert.equal(t.$('#cfgSenhaNova').autocomplete, 'new-password');
    });

    it('alterar envia a senha atual e a nova, limpa os campos e avisa o sucesso', async () => {
        const t = await abrirSeguranca({ rotas: { 'POST /alterar-senha': { corpo: { message: 'ok' } } } });
        preencher(t, 'antiga123', 'abc12345', 'abc12345');
        t.$('#cfgSalvarSenha').click();
        await esperar();
        assert.deepEqual(t.chamadasDe('POST', '/alterar-senha')[0].corpo, { senha_atual: 'antiga123', nova_senha: 'abc12345' });
        ['#cfgSenhaAtual', '#cfgSenhaNova', '#cfgSenhaConf'].forEach((s) => assert.equal(t.$(s).value, ''));
        assert.deepEqual(t.toasts.at(-1), ['sucesso', 'Senha alterada com sucesso!']);
        assert.equal(t.$('#cfgSalvarSenha').disabled, true, 'com os campos vazios o botão desliga');
        assert.equal(t.$('#cfgSalvarSenha').textContent, 'Alterar senha');
        assert.deepEqual(regras(t), []);
    });

    it('senha atual incorreta: mostra o erro do servidor e mantém o que foi digitado', async () => {
        const t = await abrirSeguranca({ rotas: { 'POST /alterar-senha': { status: 400, corpo: { message: 'Senha atual incorreta.' } } } });
        preencher(t, 'errada', 'abc12345', 'abc12345');
        t.$('#cfgSalvarSenha').click();
        await esperar();
        assert.equal(t.$('#cfgSenhaErro').textContent, 'Senha atual incorreta.');
        assert.equal(t.$('#cfgSenhaNova').value, 'abc12345');
        assert.equal(t.$('#cfgSalvarSenha').disabled, false);
        assert.equal(t.toasts.length, 0);
    });

    it('o erro anterior some quando uma nova tentativa dá certo', async () => {
        let tentativa = 0;
        const t = await abrirSeguranca({ rotas: { 'POST /alterar-senha': () => (++tentativa === 1 ? { status: 400, corpo: { message: 'Senha atual incorreta.' } } : { corpo: {} }) } });
        preencher(t, 'errada', 'abc12345', 'abc12345');
        t.$('#cfgSalvarSenha').click();
        await esperar();
        assert.ok(t.$('#cfgSenhaErro').textContent);
        t.digitar('#cfgSenhaAtual', 'certa123');
        t.$('#cfgSalvarSenha').click();
        await esperar();
        assert.equal(t.$('#cfgSenhaErro').textContent, '');
    });

    it('sem conexão avisa e deixa tentar de novo', async () => {
        const t = await abrirSeguranca({ rotas: { 'POST /alterar-senha': new Error('offline') } });
        preencher(t, 'antiga123', 'abc12345', 'abc12345');
        t.$('#cfgSalvarSenha').click();
        await esperar();
        assert.deepEqual(t.toasts.at(-1), ['erro', 'Sem conexão com o servidor. Verifique sua internet.']);
        assert.equal(t.$('#cfgSalvarSenha').disabled, false);
    });

    it('Enter num dos campos envia, mas só se tudo estiver válido', async () => {
        const t = await abrirSeguranca({ rotas: { 'POST /alterar-senha': { corpo: {} } } });
        preencher(t, 'antiga123', 'curta', 'curta');
        t.tecla('#cfgSenhaNova', 'Enter');
        await esperar();
        assert.equal(t.chamadasDe('POST', '/alterar-senha').length, 0);
        preencher(t, 'antiga123', 'abc12345', 'abc12345');
        t.tecla('#cfgSenhaConf', 'Enter');
        await esperar();
        assert.equal(t.chamadasDe('POST', '/alterar-senha').length, 1);
    });
});

// ════════════════════════════════════════════════════════════
describe('aba Aparência', () => {
    async function abrirAparencia(opcoes) {
        const t = await montar(opcoes);
        await t.abrir();
        t.aba('aparencia');
        return t;
    }
    const pressionado = (t, sel) => t.$$(sel).filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.tema || b.dataset.fonte || b.dataset.espaco);

    it('reflete as preferências atuais ao abrir (padrão: tema escuro, letra normal, espaçamento normal)', async () => {
        const t = await abrirAparencia();
        assert.deepEqual(pressionado(t, '#cfgTema .cfg-op'), ['escuro']);
        assert.deepEqual(pressionado(t, '.cfg-fonte'), ['100']);
        assert.deepEqual(pressionado(t, '#cfgEspaco .cfg-op'), ['normal']);
        assert.equal(t.$('#cfgMov').getAttribute('aria-checked'), 'false');
        assert.equal(t.$('#cfgPart').getAttribute('aria-checked'), 'true');
    });

    it('reflete preferências já salvas no navegador', async () => {
        const salvas = { fonte: 130, espacamento: 'amplo', reduzirMovimento: true, particulas: false };
        const t = await abrirAparencia({
            // a conta guarda a mesma coisa que o navegador (senão o que vem da conta é que vale)
            rotas: { 'GET /preferencias': { corpo: { preferencias: Object.assign({ tema: 'claro' }, salvas) } } },
            antes: (w) => {
                w.localStorage.setItem('chronohistory_prefs_v1', JSON.stringify(salvas));
                w.localStorage.setItem('chronohistory_theme', 'light');
                w.document.documentElement.setAttribute('data-theme', 'light');
            }
        });
        assert.deepEqual(pressionado(t, '#cfgTema .cfg-op'), ['claro']);
        assert.deepEqual(pressionado(t, '.cfg-fonte'), ['130']);
        assert.deepEqual(pressionado(t, '#cfgEspaco .cfg-op'), ['amplo']);
        assert.equal(t.$('#cfgMov').getAttribute('aria-checked'), 'true');
        assert.equal(t.$('#cfgPart').getAttribute('aria-checked'), 'false');
    });

    it('tema claro: marca a página, guarda a escolha e troca o botão marcado', async () => {
        const t = await abrirAparencia();
        t.$('[data-tema="claro"]').click();
        assert.equal(t.d.documentElement.getAttribute('data-theme'), 'light');
        assert.equal(t.w.localStorage.getItem('chronohistory_theme'), 'light');
        assert.deepEqual(pressionado(t, '#cfgTema .cfg-op'), ['claro']);
    });

    it('voltar ao tema escuro remove a marca da página', async () => {
        const t = await abrirAparencia();
        t.$('[data-tema="claro"]').click();
        t.$('[data-tema="escuro"]').click();
        assert.equal(t.d.documentElement.hasAttribute('data-theme'), false);
        assert.equal(t.w.localStorage.getItem('chronohistory_theme'), 'dark');
        assert.deepEqual(pressionado(t, '#cfgTema .cfg-op'), ['escuro']);
    });

    it('tamanho da letra: aplica na página, salva e marca só o escolhido', async () => {
        const t = await abrirAparencia();
        t.$('[data-fonte="130"]').click();
        assert.equal(t.d.documentElement.style.fontSize, '130%');
        assert.equal(JSON.parse(t.w.localStorage.getItem('chronohistory_prefs_v1')).fonte, 130);
        assert.deepEqual(pressionado(t, '.cfg-fonte'), ['130']);
        t.$('[data-fonte="100"]').click();
        assert.equal(t.d.documentElement.style.fontSize, '', '100% é o tamanho original da página');
    });

    it('espaçamento amplo liga o atributo na página; normal desliga', async () => {
        const t = await abrirAparencia();
        t.$('[data-espaco="amplo"]').click();
        assert.equal(t.d.documentElement.getAttribute('data-espacamento'), 'amplo');
        assert.deepEqual(pressionado(t, '#cfgEspaco .cfg-op'), ['amplo']);
        t.$('[data-espaco="normal"]').click();
        assert.equal(t.d.documentElement.hasAttribute('data-espacamento'), false);
    });

    it('interruptor "Reduzir animações" liga e desliga', async () => {
        const t = await abrirAparencia();
        t.$('#cfgMov').click();
        assert.equal(t.$('#cfgMov').getAttribute('aria-checked'), 'true');
        assert.equal(t.d.documentElement.hasAttribute('data-reduzir-movimento'), true);
        t.$('#cfgMov').click();
        assert.equal(t.$('#cfgMov').getAttribute('aria-checked'), 'false');
        assert.equal(t.d.documentElement.hasAttribute('data-reduzir-movimento'), false);
    });

    it('interruptor "Partículas" desliga e liga', async () => {
        const t = await abrirAparencia();
        t.$('#cfgPart').click();
        assert.equal(t.$('#cfgPart').getAttribute('aria-checked'), 'false');
        assert.equal(t.d.documentElement.hasAttribute('data-sem-particulas'), true);
        t.$('#cfgPart').click();
        assert.equal(t.d.documentElement.hasAttribute('data-sem-particulas'), false);
    });

    it('as mudanças vão para a conta só depois de uma pausa, e uma única vez', async () => {
        const t = await abrirAparencia();
        t.$('[data-fonte="115"]').click();
        t.$('[data-espaco="amplo"]').click();
        t.$('[data-tema="claro"]').click();
        assert.equal(t.chamadasDe('PUT', '/preferencias').length, 0, 'ainda não enviou');
        t.avancar();
        await esperar();
        const envios = t.chamadasDe('PUT', '/preferencias');
        assert.equal(envios.length, 1);
        assert.deepEqual(envios[0].corpo, { preferencias: { fonte: 115, tema: 'claro', espacamento: 'amplo', reduzirMovimento: false, particulas: true } });
    });

    it('falha ao enviar para a conta é silenciosa: a preferência continua valendo neste navegador', async () => {
        const t = await abrirAparencia({ rotas: { 'PUT /preferencias': new Error('offline') } });
        t.$('[data-fonte="130"]').click();
        t.avancar();
        await esperar();
        assert.equal(t.d.documentElement.style.fontSize, '130%');
        assert.equal(t.toasts.length, 0);
    });
});

// ════════════════════════════════════════════════════════════
describe('preferências da conta ao entrar', () => {
    it('aplica as preferências guardadas na conta', async () => {
        const t = await montar({
            rotas: { 'GET /preferencias': { corpo: { preferencias: { fonte: 130, tema: 'claro', espacamento: 'amplo', reduzirMovimento: true, particulas: false } } } }
        });
        const p = JSON.parse(t.w.localStorage.getItem('chronohistory_prefs_v1'));
        assert.deepEqual(p, { fonte: 130, espacamento: 'amplo', reduzirMovimento: true, particulas: false });
        assert.equal(t.d.documentElement.getAttribute('data-theme'), 'light');
        assert.equal(t.d.documentElement.style.fontSize, '130%');
    });

    it('só baixa uma vez por aba', async () => {
        const t = await montar();
        assert.equal(t.chamadasDe('GET', '/preferencias').length, 1);
        assert.equal(t.w.sessionStorage.getItem('chronohistory_prefs_baixadas'), '1');
        await t.iniciar();
        assert.equal(t.chamadasDe('GET', '/preferencias').length, 1);
    });

    it('conta sem preferências: sobe as deste aparelho', async () => {
        const t = await montar({
            rotas: { 'GET /preferencias': { corpo: { preferencias: {} } } },
            antes: (w) => w.localStorage.setItem('chronohistory_prefs_v1', JSON.stringify({ fonte: 115 }))
        });
        const [envio] = t.chamadasDe('PUT', '/preferencias');
        assert.ok(envio, 'devia enviar as preferências locais');
        assert.equal(envio.corpo.preferencias.fonte, 115);
    });

    it('servidor com erro: nada muda e nada é enviado', async () => {
        const t = await montar({ rotas: { 'GET /preferencias': { status: 500, corpo: {} } } });
        assert.equal(t.chamadasDe('PUT', '/preferencias').length, 0);
        assert.equal(t.d.documentElement.hasAttribute('data-theme'), false);
    });
});

// ════════════════════════════════════════════════════════════
describe('aba Dados', () => {
    async function abrirDados(opcoes) {
        const t = await montar(opcoes);
        await t.abrir();
        t.aba('dados');
        return t;
    }

    it('mostra o total de favoritos da conta quando o servidor responde', async () => {
        const t = await abrirDados({ rotas: { 'GET /favoritos': { corpo: { favoritos: [1, 2, 3, 4] } } } });
        assert.equal(t.$('#cfgFavTexto').textContent, '4 evento(s) salvo(s)');
    });

    it('sem servidor, mostra o total guardado neste navegador', async () => {
        const t = await abrirDados({
            rotas: { 'GET /favoritos': { status: 500, corpo: {} } },
            antes: (w) => w.localStorage.setItem('chronohistory_tl_prog_v1', JSON.stringify({ ana: { fav: [1, 2, 3] } }))
        });
        assert.equal(t.$('#cfgFavTexto').textContent, '3 evento(s) salvo(s)');
    });

    it('"Ver favoritos" leva para a linha do tempo filtrada', async () => {
        const t = await abrirDados();
        assert.equal(t.$('.cfg-btn-link').getAttribute('href'), 'linha-do-tempo.html?favoritos=1');
    });

    it('"Limpar cache" apaga só o cache e os filtros, preservando login, tema e favoritos', async () => {
        const t = await abrirDados();
        const ls = t.w.localStorage;
        const apagaveis = ['chronohistory_eventos_v1', 'chronohistory_geo_v1', 'chronohistory_tl_prefs_v1', 'chronohistory_gal_prefs_v1'];
        const fica = ['chronohistory_user', 'chronohistory_theme', 'chronohistory_tl_prog_v1', 'chronohistory_prefs_v1'];
        apagaveis.concat(fica).forEach((k) => ls.setItem(k, 'x'));
        t.$('#cfgLimpar').click();
        apagaveis.forEach((k) => assert.equal(ls.getItem(k), null, k + ' devia sumir'));
        fica.forEach((k) => assert.equal(ls.getItem(k), 'x', k + ' devia ficar'));
        assert.deepEqual(t.toasts.at(-1), ['sucesso', 'Cache e filtros salvos foram limpos.']);
    });

    it('"Baixar meus dados" gera um JSON com perfil, favoritos e preferências da conta', async () => {
        const t = await abrirDados({ rotas: { 'GET /favoritos': { corpo: { favoritos: [10, 20] } } } });
        t.$('#cfgBaixar').click();
        await esperar();
        assert.equal(t.blobs.length, 1);
        assert.equal(t.blobs[0].tipo, 'application/json');
        const dados = JSON.parse(t.blobs[0].partes.join(''));
        assert.ok(!isNaN(Date.parse(dados.gerado_em)));
        assert.deepEqual(dados.perfil, { user: 'ana', nome: 'Ana Souza', email: 'ana@email.com', avatar: null, fase_jogo: 3, criado_em: PERFIL_PADRAO.criado_em });
        assert.deepEqual(dados.favoritos, [10, 20]);
        assert.equal(dados.preferencias.fonte, 100);
        assert.deepEqual(t.downloads.map((d) => d.download), ['chronohistory-meus-dados.json']);
        assert.deepEqual(t.toasts.at(-1), ['sucesso', 'Arquivo com os seus dados baixado.']);
    });

    it('o arquivo baixado não leva nada além do necessário (sem senha nem token)', async () => {
        const t = await abrirDados({ rotas: { 'GET /perfil': { corpo: Object.assign({ senha: 'hash', token: 'abc' }, PERFIL_PADRAO) } } });
        t.$('#cfgBaixar').click();
        await esperar();
        const dados = JSON.parse(t.blobs[0].partes.join(''));
        assert.deepEqual(Object.keys(dados.perfil).sort(), ['avatar', 'criado_em', 'email', 'fase_jogo', 'nome', 'user']);
    });

    it('se o servidor falhar baixa o que der: perfil e favoritos nulos, preferências do aparelho', async () => {
        const t = await abrirDados({ rotas: { 'GET /perfil': new Error('x'), 'GET /favoritos': { status: 500, corpo: {} }, 'GET /preferencias': { status: 500, corpo: {} } } });
        t.chamadas.length = 0;
        t.$('#cfgBaixar').click();
        await esperar();
        const dados = JSON.parse(t.blobs[0].partes.join(''));
        assert.equal(dados.perfil, null);
        assert.equal(dados.favoritos, null);
        assert.ok(dados.preferencias && typeof dados.preferencias === 'object');
    });

    it('o botão fica desligado durante o download e volta depois', async () => {
        const t = await abrirDados();
        t.$('#cfgBaixar').click();
        assert.equal(t.$('#cfgBaixar').disabled, true);
        await esperar();
        assert.equal(t.$('#cfgBaixar').disabled, false);
    });

    it('o link temporário do download é removido da página', async () => {
        const t = await abrirDados();
        t.$('#cfgBaixar').click();
        await esperar();
        t.avancar();
        assert.equal(t.$$('a[download]').length, 0);
    });

    it('"Sair da conta" chama o logout do site', async () => {
        const t = await abrirDados();
        t.$('#cfgSair').click();
        assert.equal(t.logouts.length, 1);
        assert.equal(typeof t.logouts[0].preventDefault, 'function');
    });
});

// ════════════════════════════════════════════════════════════
describe('aviso de senha redefinida pelo administrador', () => {
    const ov = (t) => t.$('.cfg-aviso');
    const preencher = (t, atual, nova, conf) => {
        t.digitar('#avAtual', atual);
        t.digitar('#avNova', nova);
        t.digitar('#avConf', conf);
    };

    it('não aparece numa sessão normal', async () => {
        const t = await montar();
        assert.equal(ov(t), null);
    });

    it('aparece, travando a página, quando o servidor avisa que a senha foi redefinida', async () => {
        const t = await montar({ sessao: { role: 'aluno', senha_redefinida: true } });
        assert.ok(ov(t));
        assert.equal(ov(t).getAttribute('role'), 'alertdialog');
        assert.equal(t.d.body.style.overflow, 'hidden');
        assert.equal(t.d.activeElement.id, 'avAtual');
    });

    it('só abre uma janela, mesmo se a página iniciar de novo', async () => {
        const t = await montar({ sessao: { role: 'aluno', senha_redefinida: true } });
        await t.iniciar();
        assert.equal(t.$$('.cfg-aviso').length, 1);
    });

    it('não dá para fechar com Esc', async () => {
        const t = await montar({ sessao: { role: 'aluno', senha_redefinida: true } });
        const ev = t.tecla('#avAtual', 'Escape');
        assert.equal(ev.defaultPrevented, true);
        assert.ok(ov(t));
    });

    it('"Salvar" só liga com a senha temporária e uma nova senha válida e repetida', async () => {
        const t = await montar({ sessao: { role: 'aluno', senha_redefinida: true } });
        assert.equal(t.$('#avSalvar').disabled, true);
        preencher(t, '', 'novaSenha1', 'novaSenha1');
        assert.equal(t.$('#avSalvar').disabled, true, 'falta a temporária');
        preencher(t, 'temp', 'curta', 'curta');
        assert.equal(t.$('#avSalvar').disabled, true, 'nova muito curta');
        preencher(t, 'temp', 'novaSenha1', 'outraSenha1');
        assert.equal(t.$('#avSalvar').disabled, true, 'não repetiu igual');
        preencher(t, 'temp', 'novaSenha1', 'novaSenha1');
        assert.equal(t.$('#avSalvar').disabled, false);
        assert.deepEqual(t.$$('#avRegras li.cfg-ok').map((li) => li.dataset.regra), ['tamanho', 'conteudo', 'igual']);
    });

    it('salvar envia a temporária como senha atual, fecha a janela e libera a página', async () => {
        const t = await montar({ sessao: { role: 'aluno', senha_redefinida: true }, rotas: { 'POST /alterar-senha': { corpo: {} } } });
        preencher(t, 'temp', 'novaSenha1', 'novaSenha1');
        t.$('#avSalvar').click();
        await esperar();
        assert.deepEqual(t.chamadasDe('POST', '/alterar-senha')[0].corpo, { senha_atual: 'temp', nova_senha: 'novaSenha1' });
        assert.equal(ov(t), null);
        assert.equal(t.d.body.style.overflow, '');
        assert.deepEqual(t.toasts.at(-1), ['sucesso', 'Senha nova criada! Obrigado.']);
    });

    it('Enter envia quando está válido', async () => {
        const t = await montar({ sessao: { role: 'aluno', senha_redefinida: true }, rotas: { 'POST /alterar-senha': { corpo: {} } } });
        preencher(t, 'temp', 'novaSenha1', 'novaSenha1');
        t.tecla('#avConf', 'Enter');
        await esperar();
        assert.equal(t.chamadasDe('POST', '/alterar-senha').length, 1);
    });

    it('Enter com dados inválidos não envia', async () => {
        const t = await montar({ sessao: { role: 'aluno', senha_redefinida: true } });
        preencher(t, 'temp', 'curta', 'curta');
        t.tecla('#avConf', 'Enter');
        await esperar();
        assert.equal(t.chamadasDe('POST', '/alterar-senha').length, 0);
    });

    it('erro do servidor mantém a janela aberta com a mensagem', async () => {
        const t = await montar({ sessao: { role: 'aluno', senha_redefinida: true }, rotas: { 'POST /alterar-senha': { status: 400, corpo: { message: 'Senha atual incorreta.' } } } });
        preencher(t, 'errada', 'novaSenha1', 'novaSenha1');
        t.$('#avSalvar').click();
        await esperar();
        assert.ok(ov(t));
        assert.equal(t.$('#avErro').textContent, 'Senha atual incorreta.');
        assert.equal(t.$('#avSalvar').disabled, false);
        assert.equal(t.$('#avSalvar').textContent, 'Salvar nova senha');
    });

    it('sem conexão avisa e mantém a janela', async () => {
        const t = await montar({ sessao: { role: 'aluno', senha_redefinida: true }, rotas: { 'POST /alterar-senha': new Error('offline') } });
        preencher(t, 'temp', 'novaSenha1', 'novaSenha1');
        t.$('#avSalvar').click();
        await esperar();
        assert.ok(ov(t));
        assert.deepEqual(t.toasts.at(-1), ['erro', 'Sem conexão com o servidor. Verifique sua internet.']);
    });

    it('"Sair da conta" chama o logout', async () => {
        const t = await montar({ sessao: { role: 'aluno', senha_redefinida: true } });
        t.$('#avSair').click();
        assert.equal(t.logouts.length, 1);
    });

    it('os três campos têm olhinho que troca de ícone', async () => {
        const t = await montar({ sessao: { role: 'aluno', senha_redefinida: true } });
        const botoes = t.$$('.cfg-aviso [data-olho]');
        assert.equal(botoes.length, 3);
        botoes.forEach((b) => {
            const campo = t.$('#' + b.dataset.olho);
            assert.equal(campo.type, 'password');
            assert.equal(eRiscado(b), false);
            b.click();
            assert.equal(campo.type, 'text');
            assert.equal(eRiscado(b), true, 'o ícone devia virar o olho riscado');
            b.click();
            assert.equal(campo.type, 'password');
            assert.equal(eRiscado(b), false);
        });
    });
});
