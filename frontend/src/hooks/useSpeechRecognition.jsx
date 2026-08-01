import { useCallback, useEffect, useRef, useState } from "react";

// Chrome/Edge expose the vendor-prefixed version, other browsers may not
// support it at all — guard for SSR (`typeof window`) too.
const SpeechRecognitionAPI =
    typeof window !== "undefined" &&
    (window.SpeechRecognition || window.webkitSpeechRecognition);

/**
 * Thin wrapper around the browser-native SpeechRecognition API.
 *
 * - `continuous: false` -> the browser auto-stops after a pause in speech,
 *   which is exactly the "press mic, talk, get a message" UX we want here.
 * - `interimResults: true` -> lets the UI show live text while the user talks.
 *
 * Usage:
 *   const {
 *     isSupported, isListening, transcript, interimTranscript, error,
 *     startListening, stopListening, resetTranscript,
 *   } = useSpeechRecognition();
 */
export const useSpeechRecognition = ({ lang = "en-US" } = {}) => {
    const [isListening, setIsListening] = useState(false);
    const [transcript, setTranscript] = useState("");
    const [interimTranscript, setInterimTranscript] = useState("");
    const [error, setError] = useState(null);

    const recognitionRef = useRef(null);
    const isSupported = !!SpeechRecognitionAPI;

    useEffect(() => {
        if (!isSupported) return;

        const recognition = new SpeechRecognitionAPI();
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = lang;

        recognition.onresult = (event) => {
            let interim = "";
            let final = "";

            for (let i = event.resultIndex; i < event.results.length; i++) {
                const text = event.results[i][0].transcript;
                if (event.results[i].isFinal) {
                    final += text;
                } else {
                    interim += text;
                }
            }

            if (final) {
                setTranscript((prev) => (prev ? `${prev} ${final}` : final).trim());
            }
            setInterimTranscript(interim);
        };

        recognition.onerror = (event) => {
            // "no-speech" / "aborted" fire routinely (e.g. user releases the
            // button quickly) — don't treat them as hard errors in the UI.
            if (event.error !== "no-speech" && event.error !== "aborted") {
                setError(event.error);
            }
            setIsListening(false);
        };

        recognition.onend = () => {
            setIsListening(false);
            setInterimTranscript("");
        };

        recognitionRef.current = recognition;

        return () => {
            recognition.onresult = null;
            recognition.onerror = null;
            recognition.onend = null;
            recognition.stop();
            recognitionRef.current = null;
        };
    }, [isSupported, lang]);

    const startListening = useCallback(() => {
        if (!recognitionRef.current || isListening) return;
        setError(null);
        setTranscript("");
        setInterimTranscript("");
        try {
            recognitionRef.current.start();
            setIsListening(true);
        } catch (err) {
            // start() throws if called while already running/starting
            console.warn("Speech recognition failed to start:", err);
        }
    }, [isListening]);

    const stopListening = useCallback(() => {
        recognitionRef.current?.stop();
    }, []);

    const resetTranscript = useCallback(() => {
        setTranscript("");
        setInterimTranscript("");
    }, []);

    return {
        isSupported,
        isListening,
        transcript,
        interimTranscript,
        error,
        startListening,
        stopListening,
        resetTranscript,
    };
};