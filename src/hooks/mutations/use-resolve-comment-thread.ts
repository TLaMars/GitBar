import { useGuavaClient } from "@guava-analytics/react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useContext } from "react";

import { AccountsContext } from "contexts/accounts";
import { useToast } from "contexts/toasts";
import { getPullRequestCommentsQueryKey } from "hooks/queries/use-pull-request-comments-query";
import useTranslation from "hooks/use-translation";
import { ResolveRef } from "models/pull-request-comment";

type Variables = {
  // Thread id in the domain model, to scope the pending state to one thread.
  threadId: string;
  resolveRef: ResolveRef;
  resolved: boolean;
};

/** Resolve or un-resolve a comment thread of one pull request (C12). */
const useResolveCommentThread = ({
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
    mutationFn: async ({ resolveRef, resolved }: Variables) => {
      if (!provider) {
        throw new Error(t("PullRequestCard/Merge/AccountMissing"));
      }
      await provider.setCommentThreadResolved(resolveRef, resolved);
    },
    onSuccess: async (_data, { resolved }) => {
      client.trackEvent("pull_request_thread_resolved", {
        id: pullRequestId,
        resolved: resolved.toString(),
      });
      addToast({
        message: t(
          resolved
            ? "PullRequestComments/Resolve/Success"
            : "PullRequestComments/Unresolve/Success",
        ),
        icon: "Check",
        iconColor: "accentGreen",
      });
      // Not awaited, same as posting: the open-thread count on the card can
      // refresh in the background.
      void queryClient.invalidateQueries({
        queryKey: ["pull-requests", accountId],
      });
      await queryClient.invalidateQueries({
        queryKey: getPullRequestCommentsQueryKey(accountId, pullRequestId),
      });
    },
    onError: (error, { resolved }) => {
      client.trackEvent("pull_request_thread_resolve_failed", {
        id: pullRequestId,
        resolved: resolved.toString(),
      });
      addToast({ message: error.message, type: "error" });
    },
  });

  return {
    // Only one toggle runs at a time, so this is the thread showing "…".
    pendingThreadId: mutation.isPending
      ? mutation.variables.threadId
      : undefined,
    setResolved: (variables: Variables) => {
      if (!mutation.isPending) {
        mutation.mutate(variables);
      }
    },
  };
};

export default useResolveCommentThread;
