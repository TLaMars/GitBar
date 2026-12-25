import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  SectionList,
  SectionListData,
  SectionListRenderItemInfo,
  View,
} from "react-native";
import { useStyles } from "react-native-unistyles";

import Body from "components/body/body";
import Button from "components/button/button";
import CommentComposer from "components/comment-composer/comment-composer";
import CommentThread from "components/comment-thread/comment-thread";
import ErrorContainer from "components/error-container/error-container";
import Link from "components/link/link";
import PageHeader from "components/page-header/page-header";
import { TranslationKey } from "contexts/intl";
import usePostPullRequestComment from "hooks/mutations/use-post-pull-request-comment";
import useResolveCommentThread from "hooks/mutations/use-resolve-comment-thread";
import usePullRequestCommentsQuery from "hooks/queries/use-pull-request-comments-query";
import useTranslation from "hooks/use-translation";
import DefaultLayout from "layouts/default-layout/default-layout";
import {
  CommentThread as CommentThreadType,
  CommentThreadStatus,
} from "models/pull-request-comment";
import { RootStackParamList } from "models/root-stack-param-list";
import { Section } from "models/section";
import groupCommentThreads from "utils/group-comment-threads";

import styles from "./pull-request-comments.styles";

const NEW_COMMENT = "new";

const resolveLabelKey = (
  isResolved: boolean,
  isPending: boolean,
): TranslationKey => {
  if (isResolved) {
    return isPending
      ? "PullRequestComments/Action/Unresolving"
      : "PullRequestComments/Action/Unresolve";
  }
  return isPending
    ? "PullRequestComments/Action/Resolving"
    : "PullRequestComments/Action/Resolve";
};

const PullRequestComments: React.FC = () => {
  const { styles: $ } = useStyles(styles);
  const { t } = useTranslation();
  const { goBack } = useNavigation();
  const { params } =
    useRoute<RouteProp<RootStackParamList, "PullRequestComments">>();
  const [showResolved, setShowResolved] = useState(false);
  // A thread id, NEW_COMMENT, or null — only one composer is open (C11).
  const [composerTarget, setComposerTarget] = useState<string | null>(null);

  const { data, error, isLoading, dataUpdatedAt, refetch } =
    usePullRequestCommentsQuery({
      accountId: params.accountId,
      pullRequestId: params.pullRequestId,
      commentsRef: params.commentsRef,
    });

  const { isPosting, post } = usePostPullRequestComment({
    accountId: params.accountId,
    pullRequestId: params.pullRequestId,
  });

  const { pendingThreadId, setResolved } = useResolveCommentThread({
    accountId: params.accountId,
    pullRequestId: params.pullRequestId,
  });

  const closeComposer = useCallback(() => setComposerTarget(null), []);

  const sections = useMemo(
    () =>
      groupCommentThreads(data?.threads ?? [], showResolved, {
        unresolved: t("PullRequestComments/Section/Unresolved"),
        general: t("PullRequestComments/Section/General"),
        resolved: t("PullRequestComments/Section/Resolved"),
      }),
    [data, showResolved, t],
  );

  const hasResolvedThreads = useMemo(
    () =>
      data?.threads.some(
        (thread) => thread.status === CommentThreadStatus.Resolved,
      ) ?? false,
    [data],
  );

  const openPullRequest = useCallback(() => {
    void Linking.openURL(params.url);
  }, [params.url]);

  const renderSectionHeader = useCallback(
    (info: {
      section: SectionListData<CommentThreadType, Section<CommentThreadType>>;
    }) => (
      <Body bold size="xs">
        {info.section.title}
      </Body>
    ),
    [],
  );

  const renderItem = useCallback(
    ({
      item,
    }: SectionListRenderItemInfo<
      CommentThreadType,
      Section<CommentThreadType>
    >) => {
      const { replyRef, resolveRef } = item;
      const isResolved = item.status === CommentThreadStatus.Resolved;
      const isToggling = pendingThreadId === item.id;
      let footer: React.ReactNode;

      if (replyRef && composerTarget === item.id) {
        footer = (
          <CommentComposer
            placeholder={t("PullRequestComments/Placeholder/Reply")}
            isPosting={isPosting}
            onSubmit={(body) =>
              post({ kind: "reply", replyRef }, body, closeComposer)
            }
            onCancel={closeComposer}
          />
        );
      } else if (replyRef || resolveRef) {
        footer = (
          <View style={$.threadActions}>
            {resolveRef && (
              <Button
                analyticsLabel={
                  isResolved
                    ? "PullRequestComments/Action/Unresolve"
                    : "PullRequestComments/Action/Resolve"
                }
                type="secondary"
                size="xs"
                boldText={false}
                label={t(resolveLabelKey(isResolved, isToggling))}
                disabled={pendingThreadId !== undefined}
                onPress={() =>
                  setResolved({
                    threadId: item.id,
                    resolveRef,
                    resolved: !isResolved,
                  })
                }
              />
            )}
            {replyRef && (
              <Button
                analyticsLabel="PullRequestComments/Action/Reply"
                type="secondary"
                size="xs"
                boldText={false}
                label={t("PullRequestComments/Action/Reply")}
                onPress={() => setComposerTarget(item.id)}
              />
            )}
          </View>
        );
      }

      return (
        <CommentThread thread={item} fallbackUrl={params.url} footer={footer} />
      );
    },
    [
      $,
      params.url,
      composerTarget,
      isPosting,
      post,
      closeComposer,
      pendingThreadId,
      setResolved,
      t,
    ],
  );

  return (
    <DefaultLayout>
      <View style={$.container}>
        <View style={$.topRow}>
          <Button
            analyticsLabel="General/Button/Back"
            boldText={false}
            size="xs"
            type="neutral"
            label={t("General/Button/Back")}
            onPress={goBack}
          />
          <Link
            analyticsLabel="PullRequestComments/Action/OpenInBrowser"
            label={t("PullRequestComments/Action/OpenInBrowser")}
            onPress={openPullRequest}
          />
        </View>
        <PageHeader
          title={params.title}
          titleNumberOfLines={1}
          updatedAt={dataUpdatedAt || Date.now()}
          selectedButtonIndex={showResolved ? 1 : 0}
          buttonToggleOptions={[
            {
              label: t("PullRequestComments/Filter/Active"),
              onPress: () => setShowResolved(false),
            },
            {
              label: t("PullRequestComments/Filter/All"),
              onPress: () => setShowResolved(true),
            },
          ]}
        />
        {isLoading && <ActivityIndicator />}
        {!isLoading && error && (
          <ErrorContainer
            errors={[error]}
            onErrorRetry={() => {
              void refetch();
            }}
          />
        )}
        {!isLoading && !error && (
          <SectionList
            contentContainerStyle={$.list}
            showsVerticalScrollIndicator={false}
            showsHorizontalScrollIndicator={false}
            sections={sections}
            keyExtractor={(thread) => thread.id}
            renderItem={renderItem}
            renderSectionHeader={renderSectionHeader}
            ListHeaderComponent={
              data?.isTruncated ? (
                <View style={$.notice}>
                  <View style={$.noticeText}>
                    <Body size="xs" color="textSecondary">
                      {t("PullRequestComments/Truncated")}
                    </Body>
                  </View>
                  <Link
                    analyticsLabel="PullRequestComments/Truncated/OpenInBrowser"
                    label={t("PullRequestComments/Action/OpenInBrowser")}
                    onPress={openPullRequest}
                  />
                </View>
              ) : undefined
            }
            ListEmptyComponent={
              <View style={$.empty}>
                <Body size="s">{t("PullRequestComments/Empty/Heading")}</Body>
                {!showResolved && hasResolvedThreads && (
                  <Body size="xs" color="textSecondary">
                    {t("PullRequestComments/Empty/ResolvedHint")}
                  </Body>
                )}
              </View>
            }
          />
        )}
        {!error && (
          <View style={$.footer}>
            {composerTarget === NEW_COMMENT ? (
              <CommentComposer
                placeholder={t("PullRequestComments/Placeholder/New")}
                isPosting={isPosting}
                onSubmit={(body) =>
                  post(
                    { kind: "new", commentsRef: params.commentsRef },
                    body,
                    closeComposer,
                  )
                }
                onCancel={closeComposer}
              />
            ) : (
              <Button
                analyticsLabel="PullRequestComments/Action/NewComment"
                size="xs"
                label={t("PullRequestComments/Action/NewComment")}
                onPress={() => setComposerTarget(NEW_COMMENT)}
              />
            )}
          </View>
        )}
      </View>
    </DefaultLayout>
  );
};

export default PullRequestComments;
