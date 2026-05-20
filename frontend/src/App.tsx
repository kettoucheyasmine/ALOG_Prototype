import { BrowserRouter, Routes, Route } from "react-router-dom";
import PatientIntakePage from "./pages/PatientIntakePage";
import TriageResultPage from "./pages/TriageResultPage";
import RouteResultPage from "./pages/RouteResultPage";
import AmbulanceDashboard from "./pages/AmbulanceDashboard";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<PatientIntakePage />} />
        <Route path="/triage-result" element={<TriageResultPage />} />
        <Route path="/route-result"  element={<RouteResultPage />} />
        <Route path="/ambulance-dashboard" element={<AmbulanceDashboard />} />
      </Routes>
    </BrowserRouter>
  );
}