import {Bengaluru} from "./Bengaluru";
import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell";
import { LandingPage } from "./pages/LandingPage";
import { CommandCentrePage } from "./pages/CommandCentrePage";
import { InteractiveMapPage } from "./pages/InteractiveMapPage";
import { TrafficOperationsPage } from "./pages/TrafficOperationsPage";
import { ElectricityMonitoringPage } from "./pages/ElectricityMonitoringPage";
import { WaterMonitoringPage } from "./pages/WaterMonitoringPage";
import { IncidentCentrePage } from "./pages/IncidentCentrePage";
import { ScenarioStudioPage } from "./pages/ScenarioStudioPage";
import { ScenarioComparisonPage } from "./pages/ScenarioComparisonPage";
import { AiCityAnalystPage } from "./pages/AiCityAnalystPage";
import { AnalyticsPage } from "./pages/AnalyticsPage";
import { SettingsPage } from "./pages/SettingsPage";

export const AppRoutes: React.FC = () => (
  <Routes>
    <Route path="/bengaluru" element={<Bengaluru onExit={()=>window.location.assign("/app/map")}/>}/>
    <Route path="/" element={<LandingPage />} />
    <Route path="/app" element={<AppShell />}>
      <Route index element={<Navigate to="/app/command" replace />} />
      <Route path="command" element={<CommandCentrePage />} />
      <Route path="map" element={<InteractiveMapPage />} />
      <Route path="traffic" element={<TrafficOperationsPage />} />
      <Route path="electricity" element={<ElectricityMonitoringPage />} />
      <Route path="water" element={<WaterMonitoringPage />} />
      <Route path="incidents" element={<IncidentCentrePage />} />
      <Route path="scenarios" element={<ScenarioStudioPage />} />
      <Route path="compare" element={<ScenarioComparisonPage />} />
      <Route path="analyst" element={<AiCityAnalystPage />} />
      <Route path="analytics" element={<AnalyticsPage />} />
      <Route path="settings" element={<SettingsPage />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
);

export function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;

