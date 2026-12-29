"use client";

import { COLORS } from "@/theme/style-constants";
import { Button, Form, FormInstance } from "antd";
import { BiSend } from "react-icons/bi";

// Submits the search form; disabled while its "question" is empty. Its own
// component because watching the text re-renders whatever watches it on every
// keystroke - in BrickChatCore that meant the whole conversation and the map,
// which made typing lag in long threads.
export default function SendButton({
  form,
  disabled,
}: {
  form: FormInstance;
  /** can't send whatever the text is, e.g. an answer is loading */
  disabled?: boolean;
}) {
  const question: string | undefined = Form.useWatch("question", form);

  return (
    <Button
      type="text"
      htmlType="submit"
      aria-label="Send"
      icon={<BiSend size={20} />}
      disabled={disabled || !question?.trim().length}
      style={{
        position: "absolute",
        right: 0,
        top: "50%",
        transform: "translateY(-50%)",
        color: COLORS.primaryColor,
      }}
    />
  );
}
