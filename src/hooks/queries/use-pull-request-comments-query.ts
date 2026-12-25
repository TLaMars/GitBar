import { useQuery } from "@tanstack/react-query";
import { useContext } from "react";

import { AccountsContext } from "contexts/accounts";
import useMacState from "hooks/use-mac-state";
import useTranslation from "hooks/use-translation";
import { CommentsRef } from "models/pull-request-comment";
import { MacState } from "modules/app-module";

export const getPullRequestCommentsQueryKey = (
  accountId: string,
  pullRequestId: string,
) => ["pull-request-comments", accountId, pullRequestId] as const;

const usePullRequestCommentsQuery = ({
  accountId,
  pullRequestId,
  commentsRef,
}: {
  accountId: string;
  pullRequestId: string;
  commentsRef: CommentsRef;
}) => {
  const providers = useContext(AccountsContext);
  const macState = useMacState();
  const { t } = useTranslation();

  const provider = providers.find((p) => p.id === accountId);

  return useQuery({
    queryKey: getPullRequestCommentsQueryKey(accountId, pullRequestId),
    queryFn: async () => {
      if (!provider) {
        throw new Error(t("PullRequestCard/Merge/AccountMissing"));
      }
      return provider.getPullRequestComments(commentsRef);
    },
    refetchInterval: 60000, // 1 minute (C10)
    enabled: macState === MacState.UNLOCKED,
  });
};

export default usePullRequestCommentsQuery;
