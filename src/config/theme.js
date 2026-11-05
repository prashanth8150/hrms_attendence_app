// Matches the web app's brand palette (styles/theme.css) so the mobile app
// looks like the same product.
export const colors = {
  navy: "#062454",
  navyLight: "#0a3a86",
  blue: "#0b4fae",
  blueLight: "#2f7cf6",
  blueBg: "#f0f6ff",
  orange: "#e05e00",
  orangeDark: "#c24f00",
  orangeBg: "#fff3ea",
  orangeBg100: "#ffe6d5",
  green: "#128a4e",
  greenBg: "#d9f5e6",
  warning: "#f2a50c",
  warningBg: "#fff2d6",
  danger: "#e03b2f",
  dangerBg: "#fde3e1",
  bg: "#f5f6fb",
  border: "#e4e7ec",
  text: "#101828",
  textMuted: "#667085",
  white: "#ffffff",
};

export const statusColors = {
  present: { bg: colors.greenBg, fg: colors.green },
  half_day: { bg: colors.warningBg, fg: colors.warningDark || "#8a5a00" },
  absent: { bg: colors.dangerBg, fg: colors.danger },
  on_leave: { bg: colors.blueBg, fg: colors.blue },
  not_clocked_in: { bg: colors.warningBg, fg: "#8a5a00" },
  holiday: { bg: "#efe6ff", fg: "#6a3fc9" },
  regularized: { bg: colors.orangeBg100, fg: colors.orangeDark },
  pending: { bg: colors.warningBg, fg: "#8a5a00" },
  approved: { bg: colors.greenBg, fg: colors.green },
  rejected: { bg: colors.dangerBg, fg: colors.danger },
};
