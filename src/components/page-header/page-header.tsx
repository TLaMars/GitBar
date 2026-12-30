import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { useStyles } from "react-native-unistyles";

import Body from "components/body/body";
import ButtonToggle, {
  ButtonToggleOption,
} from "components/button-toggle/button-toggle";
import Heading from "components/heading/heading";
import Icon from "components/icon/icon";
import useTranslation from "hooks/use-translation";
import calculateMinutesAgo from "utils/calculate-minutes-ago";

import styles from "./page-header.styles";

type Props = {
  title: string;
  // Long titles (e.g. a PR title) would push the toggle off screen.
  titleNumberOfLines?: number;
  updatedAt: number;
  selectedButtonIndex?: number;
  buttonToggleOptions?: ButtonToggleOption[];
};

const PageHeader: React.FC<Props> = ({
  title,
  titleNumberOfLines,
  updatedAt,
  selectedButtonIndex,
  buttonToggleOptions,
}) => {
  const { styles: $ } = useStyles(styles);
  const { t } = useTranslation();
  const [minutesAgo, setMinutesAgo] = useState(Date.now());

  useEffect(() => {
    setMinutesAgo(calculateMinutesAgo(updatedAt));
    const minutesAgeInterval = setInterval(() => {
      setMinutesAgo(calculateMinutesAgo(updatedAt));
    }, 20000);

    return () => clearInterval(minutesAgeInterval);
  }, [updatedAt]);

  return (
    <View style={$.header}>
      <View
        style={[
          $.headerLeft,
          titleNumberOfLines !== undefined && $.headerLeftTruncated,
        ]}
      >
        <Heading size="s" numberOfLines={titleNumberOfLines}>
          {title}
        </Heading>
        <View style={$.poller}>
          <Icon name="Refresh" size={14} />
          <Body size="xs" color="textSecondary">
            {t("Dashboard/Body/LastUpdated", { minutesAgo })}
          </Body>
        </View>
      </View>
      {buttonToggleOptions && (
        <ButtonToggle
          selectedIndex={selectedButtonIndex}
          buttons={buttonToggleOptions}
        />
      )}
    </View>
  );
};

export default PageHeader;
