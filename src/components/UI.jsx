import { useRef, useState } from "react";
import { useChat } from "../hooks/useChat";
import { useAIServices } from "../hooks/useAIServices";
import { useSpeechRecognition } from "../hooks/useSpeechRecognition";
import { useEffect } from "react";

export const UI = ({ hidden, ...props }) => {
  const input = useRef();
  const [downloadRequested, setDownloadRequested] = useState(false);
  const { chat, loading: chatLoading } = useChat();
  const {
    isReady,
    isLoading,
    hasError,
    needsPromptActivation,
    createPromptSession,
    errorMessage,
    overallProgress,
    modelStatus,
    downloadProgress,
  } = useAIServices();

  const {
    isSupported: micSupported,
    isListening,
    transcript,
    interimTranscript,
    error: micError,
    startListening,
    stopListening,
    resetTranscript,
  } = useSpeechRecognition();

  const sendMessage = () => {
    const text = input.current.value;
    if (!chatLoading && isReady && text.trim()) {
      chat(text);
      input.current.value = "";
    }
  };


  // While the mic is on, mirror live speech into the input so the user
  // can see what's being picked up (interim = grey/uncommitted words).
  useEffect(() => {
    if (!isListening) return;
    if (input.current) {
      input.current.value = [transcript, interimTranscript]
        .filter(Boolean)
        .join(" ");
    }
  }, [isListening, transcript, interimTranscript]);

  // Recognition stops itself after a pause in speech (continuous: false).
  // Leave the transcribed text sitting in the input — the user reviews it
  // and sends it themselves (click Send or press Enter), same as typing.
  const wasListeningRef = useRef(false);
  useEffect(() => {
    if (wasListeningRef.current && !isListening) {
      if (input.current) {
        input.current.value = transcript.trim();
        input.current.focus();
      }
      resetTranscript();
    }
    wasListeningRef.current = isListening;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isListening]);

  const toggleMic = () => {
    if (!isReady || chatLoading) return;
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  if (hidden) {
    return null;
  }

  const getInputPlaceholder = () => {
    if (chatLoading) return "Nietzsche is thinking...";
    if (isReady) return "Type a message...";
    if (needsPromptActivation) return "Download the language model to start...";
    if (isLoading) return "Loading AI models...";
    return "AI unavailable";
  };

  return (
    <div className="fixed left-0 right-0 bottom-0 z-10 flex justify-between p-4 flex-col pointer-events-none">
      {/* Error state */}
      {hasError && (
        <div className="pointer-events-auto max-w-screen-sm w-full mx-auto mb-4">
          <div className="bg-red-500 bg-opacity-90 backdrop-blur-md text-white p-4 rounded-md">
            <p className="font-semibold">⚠️ AI Services Unavailable</p>
            <p className="text-sm mt-1">
              {errorMessage ||
                "Failed to initialize AI models. Please use Chrome 138+ with supported hardware."}
            </p>
          </div>
        </div>
      )}

      {/* Prompt API model must be downloaded from a user gesture */}
      {needsPromptActivation && !hasError && (
        <div className="pointer-events-auto max-w-screen-sm w-full mx-auto mb-4">
          <div className="bg-white bg-opacity-80 backdrop-blur-md p-4 rounded-md flex items-center justify-between gap-4">
            <p className="text-sm text-gray-800">
              Nietzsche needs Chrome's on-device language model (Gemini Nano).
              Chrome only downloads it after a click.
            </p>
            <button
              type="button"
              onClick={() => {
                setDownloadRequested(true);
                createPromptSession();
              }}
              className="bg-indigo-500 hover:bg-indigo-600 text-white py-2 px-4 font-semibold rounded-md shrink-0"
            >
              Download model
            </button>
          </div>
        </div>
      )}

      {/* Loading state */}
      {isLoading && !hasError && (
        <div className="pointer-events-auto max-w-screen-sm w-full mx-auto mb-4">
          <div className="bg-white bg-opacity-80 backdrop-blur-md p-4 rounded-md">
            <p className="font-semibold text-gray-800 mb-2">
              🧠 Loading AI Models...
            </p>
            <div className="space-y-2">
              <div>
                <div className="flex justify-between text-sm text-gray-600 mb-1">
                  <span>Language Model (Gemini Nano)</span>
                  <span>
                    {modelStatus.prompt === "ready"
                      ? "✓"
                      : needsPromptActivation
                        ? "waiting for download"
                        : `${downloadProgress.prompt}%`}
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-indigo-500 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${downloadProgress.prompt}%` }}
                  />
                </div>
                {downloadRequested &&
                  modelStatus.prompt === "loading" &&
                  downloadProgress.prompt === 0 && (
                    <p className="text-xs text-gray-600 mt-1">
                      Stuck at 0%? Chrome needs at least 22 GB of free disk
                      space to download the model, and deletes it if free space
                      drops below 10 GB. Open{" "}
                      <code>chrome://on-device-internals</code> → Model Status
                      to see what's blocking it.
                    </p>
                  )}
              </div>
              <div>
                <div className="flex justify-between text-sm text-gray-600 mb-1">
                  <span>Text-to-Speech</span>
                  <span>
                    {modelStatus.tts === "ready"
                      ? "✓"
                      : `${downloadProgress.tts}%`}
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-indigo-500 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${downloadProgress.tts}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Input area */}
      <div className="flex items-center gap-2 pointer-events-auto max-w-screen-sm w-full mx-auto">
        <input
          className="w-full placeholder:text-gray-800 placeholder:italic p-4 rounded-md bg-opacity-50 bg-white backdrop-blur-md disabled:opacity-50"
          placeholder={getInputPlaceholder()}
          ref={input}
          disabled={!isReady || chatLoading || isListening}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              sendMessage();
            }
          }}
        />

        {micSupported && (
          <button
            type="button"
            onClick={toggleMic}
            disabled={!isReady || chatLoading}
            title={isListening ? "Stop listening" : "Speak your message"}
            aria-pressed={isListening}
            className={`p-4 rounded-md font-semibold shrink-0 transition-colors ${isListening
              ? "bg-red-500 hover:bg-red-600 text-white animate-pulse"
              : "bg-white bg-opacity-50 backdrop-blur-md hover:bg-opacity-70 text-gray-800"
              } ${!isReady || chatLoading ? "cursor-not-allowed opacity-30" : ""}`}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="w-5 h-5"
            >
              <path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Z" />
              <path d="M19 11a1 1 0 1 0-2 0 5 5 0 0 1-10 0 1 1 0 1 0-2 0 7 7 0 0 0 6 6.92V20H9a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2h-2v-2.08A7 7 0 0 0 19 11Z" />
            </svg>
          </button>
        )}

        <button
          disabled={chatLoading || !isReady}
          onClick={() => sendMessage()}
          className={`bg-indigo-500 hover:bg-indigo-600 text-white p-4 px-10 font-semibold uppercase rounded-md ${chatLoading || !isReady ? "cursor-not-allowed opacity-30" : ""
            }`}
        >
          Send
        </button>
      </div>
    </div>
  );
};