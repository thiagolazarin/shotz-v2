# SHOTZ · Site v2

Nova versão do site SHOTZ, com layout no estilo de loja de shot de proteína (cards escuros por sabor, faixas de quantidade com preço por shot, comparativo em tabela) e os mesmos textos do site atual.
O carrinho funciona no próprio site; **Finalizar compra** leva ao checkout oficial da loja Shopify (meushotz.com.br).

Páginas:
- `/` → home: vídeo, números, cards dos sabores, frete grátis, rotina, Nós contra eles, A ciência, Proteína em dois goles, perguntas frequentes
- `/produto/frutas-tropicais` e `/produto/cranberry` → galeria, quantidade (1, 2 ou 3 caixas com preço por shot), sabor, assinatura ou compra única
- `/ciencia` → A ciência por trás da SHOTZ: fórmula, aminoácidos, rótulo e tabela por sabor

Não há dependências para instalar: só Node.js 18 ou mais novo.

## Rodar no computador

```powershell
npm run dev
```

Abra http://localhost:3000. Ao salvar um arquivo em `src/`, o site é gerado de novo; é só recarregar a página.

## Onde mexer

| Arquivo | O que tem |
|---|---|
| `src/data/store.json` | **Preços, IDs das variantes, assinatura, frete grátis, avisos do topo, cores de cada sabor, WhatsApp e Instagram.** Precisa estar igual à Shopify. |
| `src/index.html` | Home |
| `src/produto.html` | Modelo das páginas de produto (gera uma por sabor) |
| `src/ciencia.html` | Página A ciência |
| `src/partials/` | Cabeçalho, rodapé, carrinho, comparativo, rotina, "Proteína em dois goles", perguntas frequentes e ícones |
| `src/css/style.css` | Visual |
| `src/js/main.js` | Carrinho, faixas de quantidade, galeria, menu |
| `src/img/` | Garrafas recortadas (fundo transparente) usadas nos cards e no comparativo |

## Visual e movimento

- **Tipografia:** títulos em Bricolage Grotesque (condensada, caixa alta), destaques em Instrument Serif itálica (use `<em>` dentro do título), texto em Geist e rótulos pequenos em Geist Mono. As fontes são carregadas em `src/partials/head.html`.
- **Cores e curvas:** ficam no topo de `src/css/style.css` (`:root`). As três curvas de animação são `--ease-out`, `--ease-in-out` e `--ease-drawer`.
- **Entradas ao rolar:** basta marcar o HTML. `data-reveal` (sobe e aparece), `data-reveal="fade"`, `data-reveal="clip"` (foto ou vídeo abre de cima para baixo), `data-stagger` (os filhos entram em sequência) e `data-fill` (o texto acende conforme a rolagem). Títulos com a classe `h2` sobem palavra por palavra sozinhos.
- **Regras seguidas:** só `transform`, `opacity` e `clip-path` são animados; efeitos de hover valem apenas para mouse; quem pede "reduzir movimento" no sistema recebe só transições de opacidade.

As fotos e o vídeo vêm do servidor de imagens da loja (`meushotz.com.br/cdn/...`).
O vídeo do topo usa a versão 1080p, a maior que a Shopify gera para esse arquivo. Ele aparece num card do tamanho do arquivo (não é ampliado nem escurecido), pausa quando sai da tela e tem botão de pausar.
Para trocar uma foto, troque o nome do arquivo em `src/data/store.json` ou no HTML.

Links úteis: `/produto/frutas-tropicais?caixas=2&plano=assinatura` abre a página já com 2 caixas e assinatura marcadas.

## Publicar

1. Crie um repositório vazio no GitHub e envie esta pasta:
   ```powershell
   git init
   git add .
   git commit -m "Site SHOTZ v2"
   git branch -M main
   git remote add origin https://github.com/SEU-USUARIO/shotz-v2.git
   git push -u origin main
   ```
2. Na Vercel: **Add New → Project**, importe o repositório e clique em **Deploy**.
   O `vercel.json` já define o build (`npm run build`) e a pasta de saída (`public`). Cada `git push` publica de novo.

## Atenção

- O checkout é real: um pedido feito pelo site é um pedido de verdade na loja.
- Se mudar preço na Shopify, atualize `src/data/store.json`. Preço por shot, economia e "Melhor preço" são calculados a partir desses valores.
- Assinatura: o link usa o formato "limpar carrinho + adicionar com selling_plan", que não é documentado oficialmente pela Shopify. Faça uma compra-teste com assinatura antes de divulgar.
- Pendências vindas da loja: Cranberry está R$ 50,00 em 1, 2 e 3 caixas (nas faixas isso aparece como R$ 2,78/shot em 3 caixas); WhatsApp e Instagram ficam ocultos até serem preenchidos em `store.json`; o cadastro de newsletter não está ligado a nenhuma lista de e-mails.
- Não há depoimentos, selos de laboratório ou endossos de especialistas: entram só se a SHOTZ tiver material real e autorizado.
