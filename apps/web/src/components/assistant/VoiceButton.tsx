// U8 (US9.2, BR36.4): the mic uses the browser's own speech recognition; no sound goes to the shop's server. Without
// support the button is disabled and says so. The recognised words go into the input box and are NOT sent.
import { Button } from "@app/ui";
import { useEffect, useRef, useState } from "react";
import {
  type Recognition,
  type RecognitionCtor,
  VOICE_ERROR_TEXT,
  VOICE_UNSUPPORTED_TEXT,
} from "../../lib/assistant.ts";

export type VoiceState = "unsupported" | "idle" | "listening";

/** Presentational part (testable without a browser). */
export function VoiceButtonView({
  state,
  error,
  disabled,
  onToggle,
}: {
  state: VoiceState;
  error: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <Button
        variant="outline"
        onClick={onToggle}
        disabled={disabled || state === "unsupported"}
        aria-pressed={state === "listening"}
        data-testid="assistant-mic"
      >
        {state === "listening" ? "Stop" : "Speak"}
      </Button>
      <span aria-live="polite" className="text-xs text-slate-700" data-testid="assistant-voice-status">
        {state === "unsupported" ? VOICE_UNSUPPORTED_TEXT : state === "listening" ? "Listening..." : ""}
        {error ? VOICE_ERROR_TEXT : ""}
      </span>
    </div>
  );
}

export function VoiceButton({
  support,
  disabled,
  onText,
}: {
  support: RecognitionCtor | null;
  disabled: boolean;
  onText: (text: string) => void;
}) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState(false);
  const recognition = useRef<Recognition | null>(null);

  useEffect(
    () => () => {
      recognition.current?.stop();
    },
    [],
  );

  function toggle() {
    if (!support) return;
    if (listening) {
      recognition.current?.stop();
      return;
    }
    setError(false);
    try {
      const r = new support();
      r.lang = (typeof navigator === "undefined" ? "" : navigator.language) || "en-US";
      r.interimResults = false;
      r.continuous = false;
      r.onresult = (event) => {
        const text = Array.from(event.results)
          .map((alt) => alt[0]?.transcript ?? "")
          .join(" ")
          .trim();
        if (text) onText(text);
      };
      r.onerror = () => {
        setError(true);
        setListening(false);
      };
      r.onend = () => setListening(false);
      recognition.current = r;
      r.start();
      setListening(true);
    } catch {
      setError(true);
      setListening(false);
    }
  }

  return (
    <VoiceButtonView
      state={support === null ? "unsupported" : listening ? "listening" : "idle"}
      error={error}
      disabled={disabled}
      onToggle={toggle}
    />
  );
}
