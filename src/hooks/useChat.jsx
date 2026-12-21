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

/**
 * Remove markdown formatting (*emphasis*, _emphasis_, # headings, `code`,
 * ~strike~) so the TTS model doesn't read the symbols out loud.
 */
function stripMarkdown(text) {
  return String(text ?? "")
    .replace(/[*_#`~]+/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
   * Convert a Float32Array of audio samples to a WAV Blob.
   */
function float32ToWavBlob(float32Array, sampleRate) {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const dataLength = float32Array.length * (bitsPerSample / 8);
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);

  // WAV header
  const writeString = (offset, str) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + dataLength, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true); // subchunk1 size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeString(36, "data");
  view.setUint32(40, dataLength, true);

  // Convert float32 samples to int16
  let offset = 44;
  for (let i = 0; i < float32Array.length; i++) {
    const sample = Math.max(-1, Math.min(1, float32Array[i]));
    const int16 = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
    view.setInt16(offset, int16, true);
    offset += 2;
  }

  return new Blob([buffer], { type: "audio/wav" });
}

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
      const nietzscheMessage = stripMarkdown(nietzscheResponse.message);

      console.log("Action:", nietzscheAction);
      console.log("Message:", nietzscheMessage);

      // 2. Generate speech via Kokoro
      const ttsOutput = await ttsPipelineRef.current.generate(nietzscheMessage, {
        voice: "am_michael",
      });
      const wavBlob = float32ToWavBlob(ttsOutput.audio, ttsOutput.sampling_rate);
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
