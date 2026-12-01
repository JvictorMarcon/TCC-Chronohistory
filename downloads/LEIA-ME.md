# Downloads do Chronohistory

Coloque aqui o instalador do Android com o nome **`chronohistory.apk`**.
Enquanto este arquivo não existir, o botão "Baixar para Android" da página
do jogo (`jogo.html`) aparece como "Em breve". Assim que o APK for publicado,
o botão é liberado sozinho e mostra o tamanho do arquivo.

## Como gerar o APK no GameMaker (LTS 2026)

1. Instale o **Android Studio** (https://developer.android.com/studio) e, nele,
   em *SDK Manager*, instale: Android SDK Platform (API 35), SDK Build-Tools,
   NDK (Side by side) e o Command-line Tools.
2. No GameMaker: *Arquivo > Preferências > Plataformas > Android*, aponte as
   pastas do SDK, do NDK e do JDK (o Android Studio já traz um JDK em
   `C:\Program Files\Android\Android Studio\jbr`).
3. Em *Game Options > Android*, confira o nome do pacote
   (ex.: `com.chronohistory.jogo`), a versão e os ícones.
4. Escolha o alvo **Android** no canto de cima do GameMaker e use
   *Build > Create Executable* (APK).
5. Renomeie o arquivo gerado para `chronohistory.apk`, coloque nesta pasta
   e faça o commit.

Obs.: no Android o jogo não fica dentro do site, então o progresso fica salvo
só no celular (a campanha trancada e as conquistas funcionam normalmente).
