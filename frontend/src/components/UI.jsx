import { useRef } from "react";
import { useChat } from "../hooks/useChat";
import { useAIServices } from "../hooks/useAIServices";

export const UI = ({ hidden, ...props }) => {
  const input = useRef();
  const { chat, loading } = useChat();
  const {
    isReady,
    isLoading,
    hasError,
    errorMessage,
    overallProgress,
    modelStatus,
    downloadProgress,
  } = useAIServices();

  const sendMessage = () => {
    const text = input.current.value;
    if (!loading && isReady && text.trim()) {
      chat(text);
      input.current.value = "";
    }
  };

  if (hidden) {
    return null;
  }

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
                      : `${downloadProgress.prompt}%`}
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-indigo-500 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${downloadProgress.prompt}%` }}
                  />
                </div>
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

      {/* Chat loading indicator */}
      {loading && (
        <div className="pointer-events-auto max-w-screen-sm w-full mx-auto mb-2">
          <div className="bg-white bg-opacity-60 backdrop-blur-md px-4 py-2 rounded-md text-gray-600 text-sm italic">
            Nietzsche is thinking...
          </div>
        </div>
      )}

      {/* Input area */}
      <div className="flex items-center gap-2 pointer-events-auto max-w-screen-sm w-full mx-auto">
        <input
          className="w-full placeholder:text-gray-800 placeholder:italic p-4 rounded-md bg-opacity-50 bg-white backdrop-blur-md disabled:opacity-50"
          placeholder={
            isReady
              ? "Type a message..."
              : isLoading
                ? "Loading AI models..."
                : "AI unavailable"
          }
          ref={input}
          disabled={!isReady}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              sendMessage();
            }
          }}
        />
        <button
          disabled={loading || !isReady}
          onClick={sendMessage}
          className={`bg-indigo-500 hover:bg-indigo-600 text-white p-4 px-10 font-semibold uppercase rounded-md ${loading || !isReady ? "cursor-not-allowed opacity-30" : ""
            }`}
        >
          Send
        </button>
      </div>
    </div>
  );
};
