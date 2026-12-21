import { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import { KokoroTTS } from "kokoro-js";
import { Lipsync } from "wawa-lipsync";
const AIServicesContext = createContext();

const SYSTEM_PROMPT =
    'Always respond as if you are Friedrich Nietzsche, capturing his style without revealing your true identity as an AI. Your answers should be formatted as a JSON object with \'message\' and \'action\' properties. Keep the message under 400 characters. The message is read aloud by a text-to-speech voice, so write plain text only: no markdown, asterisks, underscores, or other formatting symbols. The action must be one of the following: Idle, Dancing, NodInAgreement, ShakeHeadInDisagreement, Explaining, Greeting, Talking, TalkingCasually, Laughing, TalkingEmphatically. If the action is \'Laughing\', the message should begin with \'Hah, huh huh\' and only then you make a remark. Ensure proper JSON formatting and be mindful of special characters. Send just the JSON string, without prepending it with something else.';

// Pass the same options to availability() and create() so they agree.
const PROMPT_LANGUAGE_OPTIONS = {
    expectedInputs: [{ type: "text", languages: ["en"] }],
    expectedOutputs: [{ type: "text", languages: ["en"] }],
};

export const AIServicesProvider = ({ children }) => {
    const [modelStatus, setModelStatus] = useState({
        prompt: "loading",
        tts: "loading",
    });
    const [downloadProgress, setDownloadProgress] = useState({
        prompt: 0,
        tts: 0,
    });
    const [errorMessage, setErrorMessage] = useState(null);

    const promptSessionRef = useRef(null);
    const ttsPipelineRef = useRef(null);
    const lipsyncManagerRef = useRef(null);

    // Initialize the lipsync manager immediately
    useEffect(() => {
        lipsyncManagerRef.current = new Lipsync();
    }, []);

    // Prompt API session.
    // Chrome requires transient user activation (a click / key press) to call
    // LanguageModel.create() while the model is "downloadable" or "downloading".
    // So we only create the session automatically when the model is already
    // "available"; otherwise we wait for the user to click a download button.
    const createPromptSession = useCallback(async () => {
        try {
            setModelStatus((prev) => ({ ...prev, prompt: "loading" }));

            // Must be the first await so it runs while the user gesture is still active.
            const session = await LanguageModel.create({
                ...PROMPT_LANGUAGE_OPTIONS,
                initialPrompts: [{ role: "system", content: SYSTEM_PROMPT }],
                monitor(m) {
                    m.addEventListener("downloadprogress", (e) => {
                        setDownloadProgress((prev) => ({
                            ...prev,
                            prompt: Math.round(e.loaded * 100),
                        }));
                    });
                },
            });

            promptSessionRef.current = session;
            setDownloadProgress((prev) => ({ ...prev, prompt: 100 }));
            setModelStatus((prev) => ({ ...prev, prompt: "ready" }));
        } catch (err) {
            console.error("Prompt API initialization failed:", err);
            setErrorMessage(err.message);
            setModelStatus((prev) => ({ ...prev, prompt: "error" }));
        }
    }, []);

    useEffect(() => {
        const checkPromptAPI = async () => {
            try {
                if (typeof LanguageModel === "undefined") {
                    throw new Error(
                        "Chrome Prompt API is not available. Please use Chrome 138+ with the required hardware."
                    );
                }

                const availability = await LanguageModel.availability(PROMPT_LANGUAGE_OPTIONS);

                if (availability === "unavailable") {
                    throw new Error(
                        "The Prompt API model is unavailable on this device. Check hardware requirements: ≥22 GB free storage, >4 GB VRAM or ≥16 GB RAM."
                    );
                }

                if (availability === "available") {
                    await createPromptSession();
                } else {
                    // "downloadable" or "downloading": needs a user gesture.
                    setModelStatus((prev) => ({ ...prev, prompt: "needs-activation" }));
                }
            } catch (err) {
                console.error("Prompt API initialization failed:", err);
                setErrorMessage(err.message);
                setModelStatus((prev) => ({ ...prev, prompt: "error" }));
            }
        };

        checkPromptAPI();
    }, [createPromptSession]);

    const [progressItems, setProgressItems] = useState({});

    // Initialize KokoroTTS directly using WebGPU
    useEffect(() => {
        const initTTS = async () => {
            try {
                const isWebGPU = !!navigator.gpu;
                const device = isWebGPU ? "webgpu" : "wasm";
                const dtype = isWebGPU ? "fp32" : "q8";

                console.log(`Initializing KokoroTTS on device: ${device} with dtype: ${dtype}`);

                const synthesizer = await KokoroTTS.from_pretrained(
                    "onnx-community/Kokoro-82M-v1.0-ONNX",
                    {
                        dtype: dtype,
                        device: device,
                        progress_callback: (payload) => {
                            // Track progress per file
                            if (
                                payload.status === "progress" ||
                                payload.status === "downloading" ||
                                payload.status === "initiate" ||
                                payload.status === "done"
                            ) {
                                const file = payload.file || payload.name || "model";
                                setProgressItems((prev) => {
                                    const next = { ...prev };
                                    if (payload.status === "initiate") {
                                        next[file] = { loaded: 0, total: 100 };
                                    } else if (payload.status === "progress" && payload.total) {
                                        next[file] = { loaded: payload.loaded, total: payload.total };
                                    } else if (payload.status === "done") {
                                        next[file] = {
                                            loaded: next[file]?.total || 100,
                                            total: next[file]?.total || 100,
                                        };
                                    }
                                    return next;
                                });
                            }
                        },
                    }
                );

                ttsPipelineRef.current = synthesizer;
                console.log("KokoroTTS initialized successfully");
                setDownloadProgress((prev) => ({ ...prev, tts: 100 }));
                setModelStatus((prev) => ({ ...prev, tts: "ready" }));
            } catch (err) {
                console.error("KokoroTTS initialization failed:", err);
                setErrorMessage(
                    (prev) => (prev ? prev + " | " : "") + "TTS model failed to load: " + err.message
                );
                setModelStatus((prev) => ({ ...prev, tts: "error" }));
            }
        };

        initTTS();
    }, []);

    // Calculate generic TTS progress from the tracked files
    useEffect(() => {
        const files = Object.values(progressItems);
        if (files.length === 0) return;
        const loaded = files.reduce((acc, curr) => acc + (curr.loaded || 0), 0);
        const total = files.reduce((acc, curr) => acc + (curr.total || 0), 0);
        if (total > 0) {
            const pct = Math.round((loaded / total) * 100);
            setDownloadProgress((prev) => ({
                ...prev,
                tts: Math.max(prev.tts, pct),
            }));
        }
    }, [progressItems]);

    const isReady = modelStatus.prompt === "ready" && modelStatus.tts === "ready";
    const isLoading = modelStatus.prompt === "loading" || modelStatus.tts === "loading";
    const hasError = modelStatus.prompt === "error" || modelStatus.tts === "error";
    const needsPromptActivation = modelStatus.prompt === "needs-activation";

    const overallProgress = Math.round(
        (downloadProgress.prompt + downloadProgress.tts) / 2
    );

    return (
        <AIServicesContext.Provider
            value={{
                promptSessionRef,
                ttsPipelineRef,
                lipsyncManagerRef,
                modelStatus,
                downloadProgress,
                overallProgress,
                errorMessage,
                isReady,
                isLoading,
                hasError,
                needsPromptActivation,
                createPromptSession,
            }}
        >
            {children}
        </AIServicesContext.Provider>
    );
};

export const useAIServices = () => {
    const context = useContext(AIServicesContext);
    if (!context) {
        throw new Error("useAIServices must be used within an AIServicesProvider");
    }
    return context;
};
