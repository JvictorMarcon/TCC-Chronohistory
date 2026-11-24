/* Gera ../../css/tailwind.css com SÓ as classes do Tailwind que o site usa.

   Rode sempre que adicionar/trocar classes do Tailwind em algum .html ou .js:
       cd tools/tailwind
       npm install      (só na primeira vez)
       npm run build

   Lê os arquivos como texto (em vez de globs) para funcionar também em
   pastas com espaço no nome, como "SENAI DS 2025". */
const fs = require("fs");
const path = require("path");
const postcss = require("postcss");
const tailwind = require("tailwindcss");
const cssnano = require("cssnano");

const raiz = path.join(__dirname, "..", "..");
const arquivos = [
  ...fs.readdirSync(raiz).filter((f) => f.endsWith(".html")).map((f) => path.join(raiz, f)),
  ...fs.readdirSync(path.join(raiz, "js")).filter((f) => f.endsWith(".js")).map((f) => path.join(raiz, "js", f)),
];
const content = arquivos.map((f) => ({
  raw: fs.readFileSync(f, "utf8"),
  extension: f.endsWith(".js") ? "js" : "html",
}));

const entrada = "@tailwind base;\n@tailwind components;\n@tailwind utilities;\n";
postcss([tailwind({ content }), cssnano({ preset: "default" })])
  .process(entrada, { from: undefined })
  .then((r) => {
    const saida = path.join(raiz, "css", "tailwind.css");
    fs.writeFileSync(saida, r.css);
    console.log(`css/tailwind.css gerado (${(r.css.length / 1024).toFixed(1)} KB, ${arquivos.length} arquivos lidos)`);
  });
