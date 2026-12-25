import { useGuavaClient } from "@guava-analytics/react-native";
import { TouchableOpacity, View } from "react-native";
import { Linking } from "react-native-macos";
import { useStyles } from "react-native-unistyles";

import Body from "components/body/body";
import Heading from "components/heading/heading";
import Icon from "components/icon/icon";
import Spacer from "components/spacer/spacer";
import useTimeAgo from "hooks/use-time-ago";
import useTranslation from "hooks/use-translation";

import styles from "./issue-card.styles";

type Props = {
  title: string;
  projectPath: string;
  updatedAt: string;
  url: string;
};

const IssueCard: React.FC<Props> = ({ title, projectPath, updatedAt, url }) => {
  const { styles: $ } = useStyles(styles);
  const { t } = useTranslation();
  const client = useGuavaClient();

  const timeAgo = useTimeAgo(updatedAt);

  return (
    <TouchableOpacity
      accessibilityRole="button"
      style={$.card}
      onPress={async () => {
        await Linking.openURL(url);
        client.trackEvent("issue_card_clicked", {
          updated_at: updatedAt,
        });
      }}
    >
      <View style={$.header}>
        <Icon name="IssueCircle" size={20} color="icon" />
        <Spacer mb={0.5}>
          <Heading size="x2s">{title}</Heading>
        </Spacer>
      </View>
      <View style={$.footer}>
        <Body size="xs">{projectPath}</Body>
        <View style={$.right}>
          <Body size="xs">
            {t("General/Time/Updated", {
              timeAgo,
            })}
          </Body>
          <Icon name="Clock" size={14} />
        </View>
      </View>
    </TouchableOpacity>
  );
};

export default IssueCard;
