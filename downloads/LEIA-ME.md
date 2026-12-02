# Download do Chronohistory para Android

O APK tem cerca de 300 MB e o GitHub não aceita arquivos acima de 100 MB
dentro do repositório. Por isso ele **não fica nesta pasta**: fica anexado
na última **Release** do repositório
(https://github.com/JvictorMarcon/TCC-Chronohistory/releases).

O botão "Baixar APK" da página do jogo (`jogo.html`) consulta a última Release
pela API do GitHub. Se ela tiver um arquivo `.apk`, o botão é liberado e mostra
o tamanho. Se não tiver, aparece "Em breve".

## Publicar uma versão nova

1. Gere o APK (veja abaixo).
2. No GitHub: *Releases > Draft a new release*. Crie uma tag nova
   (ex.: `android-v1.1`), arraste o arquivo `Chronohistory.apk` e publique.
3. Pronto: o site passa a baixar a versão nova sozinho.

## Como gerar o APK (GameMaker LTS 2026)

Já está tudo instalado no PC onde o APK foi gerado (Android Studio, SDK 36,
Build-Tools 37, NDK 30 e o JDK 17 do GameMaker), e as preferências do
GameMaker apontam para essas pastas.

1. Escolha o alvo **Android** no canto de cima do GameMaker.
2. Use *Build > Create Executable* e escolha **APK**.
3. O app é assinado com o keystore `chronohistory.keystore`. Ele, o alias e a
   senha ficam **fora do repositório** (no PC de quem gerou o APK). Guarde uma
   cópia: sem o mesmo keystore, o Android não aceita atualizar o app já instalado.

Opções do app (em *Game Options > Android*): nome "Chronohistory", pacote
`com.chronohistory.jogo`, Android 7 (API 24) ou mais novo, só na horizontal.

Obs.: no Android não existe login do site, então o progresso fica salvo só
no celular (a campanha trancada e as conquistas funcionam normalmente).
No celular aparecem botões de toque na tela (setas, pular, correr, falar).
