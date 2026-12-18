import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./App.css";
import {LanguageProvider} from "./i18n/LanguageContext.tsx";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
      <LanguageProvider>
          <App />
      </LanguageProvider>
  </React.StrictMode>,
);
