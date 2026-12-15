# DevGenius Site Creator

Ferramenta independente para configurar uma landing page em cinco etapas e gerar um prompt completo para o ChatGPT.
HTML, CSS e JavaScript puros, sem backend, sem login e sem APIs de IA. As escolhas ficam salvas no navegador (localStorage, chave `devgenius-site-creator-v1`).

## Etapas
1. **Segmento**: Tecnologia, Academia, Clínica, Restaurante, Imobiliária, Barbearia ou Personalizado.
2. **Estilo e frases**: 4 modelos visuais por segmento (28 no total, em `data.js`) e frases sugeridas. Ao escolher um modelo, a paleta dele é aplicada, a menos que você já tenha mudado as cores à mão.
3. **Editor**: abas Hero, Sobre e Rodapé, com prévia ao vivo.
4. **Botões**: texto, cor de fundo, cor do texto, aparência, arredondamento e bordas. **Clique com o botão direito** em um botão (ou toque em "Ação…" no celular) para escolher a ação: ir para outra seção, abrir o WhatsApp, abrir link externo ou fazer ligação.
5. **Prompt**: texto final com todas as escolhas, verificações, botão de copiar e download `.txt`.

## Arquivos
- `index.html`, `creator.css`, `creator.js`: a ferramenta.
- `data.js`: segmentos, modelos visuais, paletas e frases. Para editar ou acrescentar opções, mexa só aqui.
- `assets/images/<segmento>/imagem-1.svg` e `imagem-2.svg`: 14 ilustrações vetoriais originais, sem texto nem marca d'água (geradas por `tools/gen-creator-images.py`).

## Como incorporar no site
A pasta funciona sozinha. Para colocar dentro de uma página:

```html
<iframe src="site-creator/" title="DevGenius Site Creator" style="width:100%;height:900px;border:0;border-radius:16px" loading="lazy"></iframe>
```

Ou basta linkar para `site-creator/`.
