import { createStyleSheet } from "react-native-unistyles";

const styles = createStyleSheet(({ spacing }) => ({
  container: {
    paddingTop: spacing(2.5),
    gap: spacing(2),
    flex: 1,
    flexDirection: "column",
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  list: {
    gap: spacing(2),
    paddingBottom: spacing(0.5),
  },
  notice: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing(2),
  },
  noticeText: {
    flex: 1,
  },
  empty: {
    gap: spacing(1),
    paddingTop: spacing(2),
  },
  threadActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing(2),
  },
  footer: {
    paddingBottom: spacing(2.5),
  },
}));
export default styles;
