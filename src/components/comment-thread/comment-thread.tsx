import React, { memo, ReactNode } from "react";
import { Linking } from "react-native";
import { View } from "react-native-macos";
import { useStyles } from "react-native-unistyles";

import Attendee from "components/attendee/attendee";
import Body from "components/body/body";
import Link from "components/link/link";
import Pill from "components/pill/pill";
import useTimeAgo from "hooks/use-time-ago";
import useTranslation from "hooks/use-translation";
import {
  CommentThread as CommentThreadType,
  CommentThreadStatus,
  PullRequestComment,
} from "models/pull-request-comment";

import styles from "./comment-thread.styles";

type Props = {
  thread: CommentThreadType;
  // PR url, used when the provider has no per-thread url (Azure).
  fallbackUrl: string;
  // Reply button / composer.
  footer?: ReactNode;
};

// Its own component because useTimeAgo is a hook and runs once per comment.
const CommentRow: React.FC<{ comment: PullRequestComment }> = ({ comment }) => {
  const { styles: $ } = useStyles(styles);
  const { t } = useTranslation();
  const timeAgo = useTimeAgo(comment.createdAt);

  return (
    <View style={$.comment}>
      <View style={$.commentMeta}>
        <Attendee
          name={comment.author.name}
          avatarUrl={comment.author.avatarUrl}
          size={20}
        />
        <Body size="xs" bold>
          {comment.isMine
            ? t("PullRequestComments/Label/You")
            : comment.author.name}
        </Body>
        <Body size="xs" color="textSecondary">
          {timeAgo}
        </Body>
      </View>
      <View style={$.commentBody}>
        <Body size="s" selectable>
          {comment.body}
        </Body>
      </View>
    </View>
  );
};

const CommentThread: React.FC<Props> = ({ thread, fallbackUrl, footer }) => {
  const { styles: $ } = useStyles(styles);
  const { t } = useTranslation();

  const { location } = thread;
  const isResolved = thread.status === CommentThreadStatus.Resolved;

  return (
    <View style={[$.thread, isResolved && $.threadResolved]}>
      <View style={$.header}>
        {location && (
          <View style={$.location}>
            <Body size="xs" color="textSecondary" numberOfLines={1}>
              {`${location.path}${location.line ? `:${location.line}` : ""}`}
            </Body>
          </View>
        )}
        {location?.isOutdated && (
          <Pill
            tone="textSecondary"
            backgroundTone="backgroundStatusNeutral"
            label={t("PullRequestComments/Label/Outdated")}
          />
        )}
        {isResolved && (
          <Pill
            tone="accentGreen"
            backgroundTone="backgroundStatusSuccess"
            iconName="Check"
            label={t("PullRequestComments/Label/Resolved")}
          />
        )}
        <View style={$.headerSpacer} />
        <Link
          analyticsLabel="PullRequestComments/Action/Open"
          label={t("PullRequestComments/Action/Open")}
          arrow={false}
          onPress={() => {
            void Linking.openURL(thread.url ?? fallbackUrl);
          }}
        />
      </View>
      {thread.comments.map((comment) => (
        <CommentRow key={comment.id} comment={comment} />
      ))}
      {footer}
    </View>
  );
};

export default memo(CommentThread);
