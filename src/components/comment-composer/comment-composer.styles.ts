import { createStyleSheet } from "react-native-unistyles";

const styles = createStyleSheet(
  ({
    borderRadiuses,
    colors,
    spacing,
    fontSizes,
    fontFamilies,
    fontWeights,
  }) => ({
    composer: {
      gap: spacing(2),
    },
    input: {
      padding: spacing(2),
      paddingHorizontal: spacing(2.5),
      borderWidth: 2,
      borderColor: colors.border,
      backgroundColor: colors.backgroundSurface,
      borderRadius: borderRadiuses.round,
      borderCurve: "continuous",
      fontSize: fontSizes.input,
      fontFamily: fontFamilies.primary,
      fontWeight: fontWeights.normal,
      color: colors.text,
      minHeight: 64,
      maxHeight: 160,
    },
    buttons: {
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: spacing(2),
    },
  }),
);
export default styles;
