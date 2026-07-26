import { createContext, useContext, useRef, useState } from "react";
import { useAIServices } from "./useAIServices";

const ChatContext = createContext();

const animationOptions = [
  "Idle",
  "Dancing",
  "NodInAgreement",
  "ShakeHeadInDisagreement",
  "Explaining",
  "Greeting",
  "Talking",
  "TalkingCasually",
  "Laughing",
  "TalkingEmphatically",
];

export const ChatProvider = ({ children }) => {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [action, setAction] = useState("Idle");

  const audioRef = useRef(null);
  const { promptSessionRef, ttsPipelineRef, lipsyncManagerRef } =
    useAIServices();

  function parseJsonWithCleanup(jsonString) {
    try {
      return JSON.parse(jsonString);
    } catch (error) {
      const cleanedString = jsonString.match(/\{.*\}/s);
      if (cleanedString && cleanedString[0]) {
        try {
          return JSON.parse(cleanedString[0]);
        } catch (error) {
          return { action: "Idle", message: "Parsing error!" };
        }
      } else {
        return { action: "Idle", message: "Parsing error!" };
      }
    }
  }

  const chat = async (userMessage) => {
    if (!promptSessionRef.current || !ttsPipelineRef.current) {
      console.error("AI services not ready yet");
      return;
    }

    setLoading(true);

    try {
      // 1. Get LLM response via Prompt API
      const rawResponse = await promptSessionRef.current.prompt(userMessage);
      const nietzscheResponse = parseJsonWithCleanup(rawResponse);
      const nietzscheAction = nietzscheResponse.action;
      const nietzscheMessage = nietzscheResponse.message;

      console.log("Action:", nietzscheAction);
      console.log("Message:", nietzscheMessage);

      // 2. Generate speech via Kokoro
      const ttsOutput = await ttsPipelineRef.current.generate(nietzscheMessage, {
        voice: "am_michael",
      });
      const wavBlob = ttsOutput.toBlob();
      const audioUrl = URL.createObjectURL(wavBlob);

      // 3. Create audio element and connect to lipsync
      const audio = new Audio();
      audio.src = audioUrl;

      // Clean up previous audio object URL
      if (audioRef.current && audioRef.current._blobUrl) {
        URL.revokeObjectURL(audioRef.current._blobUrl);
      }

      audio._blobUrl = audioUrl;
      audioRef.current = audio;

      // Connect to lipsync manager
      lipsyncManagerRef.current.connectAudio(audio);

      // 4. Update state
      setAction(
        animationOptions.includes(nietzscheAction) ? nietzscheAction : "Idle"
      );
      setMessage(nietzscheMessage);
      setLoading(false);
    } catch (err) {
      console.error("Chat error:", err);
      setLoading(false);
    }
  };

  return (
    <ChatContext.Provider
      value={{
        chat,
        loading,
        action,
        setAction,
        message,
        audioRef,
        lipsyncManagerRef,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
};

export const useChat = () => {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error("useChat must be used within a ChatProvider");
  }
  return context;
};
