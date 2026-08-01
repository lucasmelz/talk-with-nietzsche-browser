import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { AIServicesProvider } from "./hooks/useAIServices";
import { ChatProvider } from "./hooks/useChat";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AIServicesProvider>
      <ChatProvider>
        <App />
      </ChatProvider>
    </AIServicesProvider>
  </React.StrictMode>
);
