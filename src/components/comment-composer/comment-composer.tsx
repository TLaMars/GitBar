import React, { useState } from "react";
import { TextInput, TextInputMacOSProps, View } from "react-native-macos";
import { useStyles } from "react-native-unistyles";

import Button from "components/button/button";
import useTranslation from "hooks/use-translation";

import styles from "./comment-composer.styles";

// ⌘↩ submits; plain ↩ still inserts a newline in a multiline input (C13).
// Typed separately: react-native-macos' TextInputProps omits its own
// TextInputMacOSProps, although the native view supports them.
const submitOnCommandEnter: TextInputMacOSProps = {
  submitKeyEvents: [{ key: "Enter", metaKey: true }],
};

type Props = {
  placeholder: string;
  isPosting: boolean;
  onSubmit: (body: string) => void;
  onCancel: () => void;
};

// The draft lives here, so unmounting the composer discards it (C11).
const CommentComposer: React.FC<Props> = ({
  placeholder,
  isPosting,
  onSubmit,
  onCancel,
}) => {
  const {
    styles: $,
    theme: { colors },
  } = useStyles(styles);
  const { t } = useTranslation();
  const [text, setText] = useState("");

  const isEmpty = text.trim() === "";

  const submit = () => {
    if (!isPosting && !isEmpty) onSubmit(text);
  };

  return (
    <View style={$.composer}>
      <TextInput
        multiline
        autoFocus
        enableFocusRing={false}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        style={$.input}
        value={text}
        onChangeText={setText}
        // eslint-disable-next-line react/jsx-props-no-spreading
        {...submitOnCommandEnter}
        onSubmitEditing={submit}
      />
      <View style={$.buttons}>
        <Button
          analyticsLabel="PullRequestComments/Action/Cancel"
          type="secondary"
          size="xs"
          boldText={false}
          label={t("PullRequestComments/Action/Cancel")}
          onPress={onCancel}
        />
        <Button
          analyticsLabel="PullRequestComments/Action/Send"
          size="xs"
          label={t(
            isPosting
              ? "PullRequestComments/Action/Sending"
              : "PullRequestComments/Action/Send",
          )}
          disabled={isPosting || isEmpty}
          onPress={submit}
        />
      </View>
    </View>
  );
};

export default CommentComposer;
