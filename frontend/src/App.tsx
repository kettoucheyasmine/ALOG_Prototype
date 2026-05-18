import { BrowserRouter, Routes, Route } from "react-router-dom";
import PatientIntakePage from "./pages/PatientIntakePage";
import TriageResultPage from "./pages/TriageResultPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<PatientIntakePage />} />
        <Route path="/triage-result" element={<TriageResultPage />} />
        {/* Ajoute ici tes autres routes : /dashboard, /missions, etc. */}
      </Routes>
    </BrowserRouter>
  );
}