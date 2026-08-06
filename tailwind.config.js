/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{vue,js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "Manrope",
          "ui-sans-serif",
          "system-ui",
          "sans-serif",
          '"Apple Color Emoji"',
          '"Segoe UI Emoji"',
          '"Segoe UI Symbol"',
          '"Noto Color Emoji"',
        ],
      },
      // Cores de tema como string `rgb(var(--x))` SEM <alpha-value> → a utility base
      // sai limpa (`rgb(var(--main))`), sem a maquinaria --tw-*-opacity. As variáveis
      // não vão no :root; são aplicadas inline via getter `styles` do store.
      colors: {
        main: "rgb(var(--main))",
        mainText: "rgb(var(--mainText))",
        mainHover: "rgb(var(--mainHover))",
        from: "rgb(var(--from))",
        to: "rgb(var(--to))",
        "accept-letter": "rgb(var(--accept-letter))",
        "accept-background": "rgb(var(--accept-background))",
        "accept-backgroundHover": "rgb(var(--accept-backgroundHover))",
        "reject-letter": "rgb(var(--reject-letter))",
        "reject-background": "rgb(var(--reject-background))",
        "reject-backgroundHover": "rgb(var(--reject-backgroundHover))",
      },
      backgroundImage: {
        // bg-default: gradiente horizontal que se dissolve em 60%. É feito para a
        // tela do jogador, que é uma coluna ancorada à esquerda — o lado direito
        // fica limpo de propósito, mostrando o jogo.
        default:
          "linear-gradient(to right, rgb(var(--from) / var(--tw-bg-opacity, 0.9)), rgb(var(--to) / 0) 60%)",
        // bg-full: diagonal, cheio nas duas pontas. É o que vai atrás de conteúdo
        // centralizado (o cartão do painel administrativo e o overlay dos dialogs),
        // onde o corte em 60% do `default` deixaria metade da tela sem
        // escurecimento e o jogo aparecendo por trás.
        full: "linear-gradient(to bottom right, rgb(var(--from) / var(--tw-bg-opacity, 0.9)), rgb(var(--to) / var(--tw-bg-opacity, 0.9)))",
        "shadow-circle":
          "radial-gradient(circle, rgb(var(--main)), rgb(var(--main) / 0) 75%)",
        "shadow-circle-grayscale":
          "radial-gradient(circle, #c8c8c8, hsla(0, 0%, 78%, 0) 75%)",
      },
    },
  },
  plugins: [],
};
