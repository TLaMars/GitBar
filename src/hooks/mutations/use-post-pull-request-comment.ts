import { useGuavaClient } from "@guava-analytics/react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useContext } from "react";

import { AccountsContext } from "contexts/accounts";
import { useToast } from "contexts/toasts";
import { getPullRequestCommentsQueryKey } from "hooks/queries/use-pull-request-comments-query";
import useTranslation from "hooks/use-translation";
import { CommentsRef, ReplyRef } from "models/pull-request-comment";

export type PostTarget =
  | { kind: "reply"; replyRef: ReplyRef }
  | { kind: "new"; commentsRef: CommentsRef };

/**
 * Reply to a thread or post a new top-level comment on one pull request
 * (C14). Azure PR ids are only unique per organization, so identity always
 * includes the account.
 */
const usePostPullRequestComment = ({
  accountId,
  pullRequestId,
}: {
  accountId: string;
  pullRequestId: string;
}) => {
  const providers = useContext(AccountsContext);
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const { t } = useTranslation();
  const client = useGuavaClient();

  const provider = providers.find((p) => p.id === accountId);

  const mutation = useMutation({
    mutationFn: async ({
      target,
      body,
    }: {
      target: PostTarget;
      body: string;
    }) => {
      if (!provider) {
        throw new Error(t("PullRequestCard/Merge/AccountMissing"));
      }

      const trimmed = body.trim();
      if (!trimmed) {
        throw new Error(t("PullRequestComments/Error/Empty"));
      }

      if (target.kind === "reply") {
        await provider.replyToCommentThread(target.replyRef, trimmed);
      } else {
        await provider.addPullRequestComment(target.commentsRef, trimmed);
      }
    },
    onSuccess: async (_data, { target }) => {
      client.trackEvent("pull_request_comment_posted", {
        id: pullRequestId,
        kind: target.kind,
      });
      addToast({
        message: t("PullRequestComments/Post/Success"),
        icon: "Comment",
        iconColor: "accentGreen",
      });
      // Not awaited: the mutation stays pending until onSuccess settles, and
      // a full PR-list refetch (3N requests on Azure) would keep "Sending…"
      // up long after the comment was posted. It refreshes the card's count.
      void queryClient.invalidateQueries({
        queryKey: ["pull-requests", accountId],
      });
      await queryClient.invalidateQueries({
        queryKey: getPullRequestCommentsQueryKey(accountId, pullRequestId),
      });
    },
    onError: (error, { target }) => {
      client.trackEvent("pull_request_comment_failed", {
        id: pullRequestId,
        kind: target.kind,
      });
      addToast({ message: error.message, type: "error" });
    },
  });

  return {
    isPosting: mutation.isPending,
    // onPosted lets the caller close/clear its composer only on success (C14).
    post: (target: PostTarget, body: string, onPosted: () => void) => {
      // Double-click guard on top of the Send button's disabled state.
      if (!mutation.isPending) {
        mutation.mutate({ target, body }, { onSuccess: onPosted });
      }
    },
  };
};

export default usePostPullRequestComment;
