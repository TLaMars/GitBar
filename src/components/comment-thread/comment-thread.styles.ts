import { createStyleSheet } from "react-native-unistyles";

const styles = createStyleSheet(({ spacing, colors, borderRadiuses }) => ({
  thread: {
    backgroundColor: colors.backgroundSurface,
    padding: spacing(3),
    borderRadius: borderRadiuses.card,
    borderCurve: "continuous",
    gap: spacing(2.5),
  },
  threadResolved: {
    opacity: 0.6,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing(1.5),
  },
  location: {
    flexShrink: 1,
    minWidth: 0,
  },
  headerSpacer: {
    flex: 1,
  },
  comment: {
    gap: spacing(1),
  },
  commentMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing(1.5),
  },
  commentBody: {
    // Lines the body up with the author name, past the 20px avatar.
    paddingLeft: 20 + spacing(1.5),
  },
}));

export default styles;
