import { createStyleSheet } from "react-native-unistyles";

const styles = createStyleSheet(({ spacing }) => ({
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "flex-end",
  },
  // Lets the (flex: 1) truncated Heading shrink instead of overflowing.
  headerLeftTruncated: {
    flex: 1,
    minWidth: 0,
    marginRight: spacing(2),
  },
  poller: {
    marginLeft: spacing(2),
    flexDirection: "row",
    alignItems: "center",
    gap: spacing(1),
  },
}));
export default styles;
