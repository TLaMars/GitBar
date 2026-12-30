import { CommentsRef } from "./pull-request-comment";

export type RootStackParamList = {
  Dashboard: undefined;
  AddAccount?: {
    showBackButton: boolean;
  };
  Issues: undefined;
  Notifications: undefined;
  PullRequestComments: {
    accountId: string;
    pullRequestId: string;
    title: string;
    url: string;
    commentsRef: CommentsRef;
  };
  RegisterGitHub: {
    code: string;
  };
  RegisterGitLab: { renewAccountId?: string; domain?: string } | undefined;
  RegisterAzure: { renewAccountId?: string; organization?: string } | undefined;
  Settings: undefined;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    // eslint-disable-next-line @typescript-eslint/no-empty-interface
    interface RootParamList extends RootStackParamList {}
  }
}
