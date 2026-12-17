# Paper Knights — landing page

Landing page estática do jogo, com **pt-BR, en-US e es-ES**, bandeiras na navbar,
assets reais, vídeo de gameplay, exploração dos 36 reinos e personagens por
classe. A identidade acompanha o jogo: papercraft, roxo, dourado e fonte Bree Serif.

## Executar

Requer Node.js 22 ou superior. Não há dependências para instalar.

```sh
npm run dev
```

Abra **http://127.0.0.1:4173/**. O servidor também aceita
`http://127.0.0.1:4173/paper-knights-lp/`, para conferir os caminhos do Pages.

```sh
npm test
npm run build
```

O resultado de publicação fica em `_site/`. Essa pasta contém apenas os
arquivos públicos; scripts, testes e fontes do projeto não entram no artefato.

## Publicar no GitHub Pages

Com Git e GitHub CLI autenticado (`gh auth login`), dê dois cliques em
**`publicar.cmd`**. Ele valida, cria o repositório público
`BrunoSilvestre00/paper-knights-lp` se necessário e envia o código. O script
confere que está no repositório desta landing page e não usa force push.

1. Envie este projeto para o repositório **paper-knights-lp** na sua conta.
2. No repositório, abra **Settings → Pages → Build and deployment → Source**
   e selecione **GitHub Actions**.
3. Em **Actions → Deploy GitHub Pages**, clique em **Run workflow**.
4. O workflow valida e publica a página. A URL esperada é
   `https://brunosilvestre00.github.io/paper-knights-lp/`.

A publicação é manual para você decidir quando colocar a página no ar.
O workflow `Validate site` roda em pushes para `main` e em pull requests.
Se quiser deploy automático, adicione `push: { branches: [main] }` ao `on` de
`.github/workflows/pages.yml` depois da configuração inicial.

Referência: [workflows do GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

## Links das lojas

As lojas aparecem como **Steam — em breve**, **itch.io — em breve** e
**Google Play — em breve**. Edite apenas `site.config.js` para ativá-las:

```js
stores: {
  steam: 'https://store.steampowered.com/app/SEU_APP_ID/',
  itch: 'https://SEU_USUARIO.itch.io/paper-knights',
  play: 'https://play.google.com/store/apps/details?id=SEU_PACOTE',
}
```

Campos vazios mantêm a indicação de lançamento futuro. Não há links de loja
fictícios na página. O vídeo não toca automaticamente nem carrega até o visitante
solicitar. Fontes e imagens são locais; não há rastreamento ou formulários.

## Idiomas e conteúdo

- `i18n.js`: traduções de toda a interface e metadados.
- `game-data.js`: nomes localizados de reinos e personagens.
- `site.config.js`: marca, autor, idioma padrão e lojas.
- `styles.css`: layout responsivo e animações com respeito a movimento reduzido.

A escolha de idioma segue URL (`?lang=pt-BR`, `en-US` ou `es-ES`), preferência
salva e idioma do navegador. A escolha é persistida no navegador. Classes e
mundos têm navegação por teclado com setas, Home e End; o menu móvel fecha com Esc.

## Assets

As imagens vêm do projeto do jogo e foram redimensionadas para WebP. Não é
preciso ter o checkout do jogo para rodar ou publicar esta página. Para atualizar
as imagens a partir de outro checkout, use Python com Pillow:

```sh
python scripts/prepare_assets.py --game /caminho/para/paper-knights
```

`assets/gameplay.mp4` contém uma montagem curta de gameplay real, otimizada
para a web. Para substituí-la, preserve esse nome e atualize `assets/gameplay.webp`
com a nova imagem de capa.

Arte, marca e personagens © Bruno Ap. Silvestre. A fonte Bree Serif é distribuída
sob SIL Open Font License, incluída em `assets/BreeSerif-OFL.txt`. As marcas das
plataformas pertencem a seus respectivos titulares. A inspiração da navegação
por bandeiras foi a [DIO](https://www.dio.me/), sem copiar seu conteúdo ou design.
