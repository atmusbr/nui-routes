import fetchNui from "./fetchNui";
import colors from "./colors";
import { useSettingsStore } from "@stores/settings";

/**
 * Busca o tema ("Theme" no vrp) e preenche o estado reativo `theme` do store.
 * Deriva os tons --from/--to a partir do matiz da cor principal e os hovers
 * (escurecidos 20%) das cores de aceite/recusa. As variáveis são aplicadas
 * direto no elemento raiz via getter `styles`, não no :root.
 */
export default async function registerTheme() {
  const theme = await fetchNui("Theme");
  if (!theme) return;

  const settings = useSettingsStore();
  settings.shadow = theme.shadow;
  settings.currency = theme.currency;

  const baseFrom = colors.rgbToHsl(18, 4, 2);
  const baseTo = colors.rgbToHsl(31, 6, 3);

  let main = colors.hexToRgb(theme.main);
  const resource =
    typeof GetParentResourceName === "function"
      ? GetParentResourceName()
      : "nui-fallback";
  if (theme.scripts?.[resource]?.main) {
    const scripted = colors.hexToRgb(theme.scripts[resource].main);
    if (scripted) main = scripted;
  }

  if (main) {
    const hsl = colors.rgbToHsl(main.r, main.g, main.b);
    const from = colors.hslToRgb(
      hsl.h,
      0 == hsl.s ? hsl.s : baseFrom.s,
      baseFrom.l,
    );
    const to = colors.hslToRgb(hsl.h, 0 == hsl.s ? hsl.s : baseTo.s, baseTo.l);
    if (0 == hsl.s) settings.grayscale = true;
    settings.theme.main = `${main.r} ${main.g} ${main.b}`;
    settings.theme.from = `${from.r} ${from.g} ${from.b}`;
    settings.theme.to = `${to.r} ${to.g} ${to.b}`;
  }

  const acceptLetter = colors.hexToRgb(theme.accept?.letter);
  const acceptBackground = colors.hexToRgb(theme.accept?.background);
  const rejectLetter = colors.hexToRgb(theme.reject?.letter);
  const rejectBackground = colors.hexToRgb(theme.reject?.background);

  if (acceptLetter)
    settings.theme.accept.letter = `${acceptLetter.r} ${acceptLetter.g} ${acceptLetter.b}`;
  if (acceptBackground) {
    settings.theme.accept.background = `${acceptBackground.r} ${acceptBackground.g} ${acceptBackground.b}`;
    const d = colors.darken(
      acceptBackground.r,
      acceptBackground.g,
      acceptBackground.b,
      20,
    );
    settings.theme.accept["background-hover"] = `${d.r} ${d.g} ${d.b}`;
  }
  if (rejectLetter)
    settings.theme.reject.letter = `${rejectLetter.r} ${rejectLetter.g} ${rejectLetter.b}`;
  if (rejectBackground) {
    settings.theme.reject.background = `${rejectBackground.r} ${rejectBackground.g} ${rejectBackground.b}`;
    const d = colors.darken(
      rejectBackground.r,
      rejectBackground.g,
      rejectBackground.b,
      20,
    );
    settings.theme.reject["background-hover"] = `${d.r} ${d.g} ${d.b}`;
  }
}
