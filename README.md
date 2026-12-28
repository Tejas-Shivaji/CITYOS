# CITYOS — Smart City Digital Twin & Infrastructure Simulation Platform

[Explore Bengaluru and the interactive simulation replay](https://tejas-shivaji.github.io/CITYOS/) · The Bengaluru street map uses Leaflet and © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Select 3D simulation for the separate fictional Aurelia Metro replay. Inspect the city, switch layers and scrub through 12 simulated snapshots. Run the full stack locally for live controls and AI analysis.

> **"Understand. Simulate. Transform the City."**

CITYOS is an interactive smart city digital twin and infrastructure simulation platform built around **Aurelia Metro**, a deterministic procedural urban twin. Operators can inspect live simulated infrastructure in 3D, adjust demand multipliers, close roads, inject power or water disruptions, persist counterfactual scenarios, and interrogate results with an AI City Analyst.

> **Important Simulation Notice:** CITYOS is a deterministic simulated digital twin. It does **not** monitor actual Bengaluru infrastructure or live municipal sensors. All metrics, vehicle movements, grid loads, and reservoir levels are clearly labeled as simulated.

---

## 1. Architecture & Technology Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS v4, Zustand, Recharts, Lucide Icons |
| **3D Engine** | Three.js, React Three Fiber, Drei (with automatic SVG 2.5D tactical fallback when WebGL is unavailable) |
| **Backend API** | Python 3.12, FastAPI, Pydantic v2, Uvicorn, WebSockets (`/api/ws/simulation`) |
| **Simulation** | NetworkX directed road graph, BPR traffic flow, discrete vehicle routing, priority grid dispatch, min-cost max-flow hydraulic water allocation |
| **Persistence** | SQLAlchemy ORM + SQLite WAL (`cityos.db`) |
| **AI Analyst** | Google Gemini API (server-side via `GEMINI_API_KEY` + `GEMINI_MODEL`) with deterministic rule-based fallback |
| **Testing** | Pytest, Vitest + React Testing Library, Playwright |

---

## 2. Simulation Methodology & Mathematical Assumptions

### 2.1 Traffic Simulation (`traffic_simulator.py` & `route_optimizer.py`)
- **Road Network**: 21 intersections and 34 bidirectional road segments (`68` directed edges) modeled in a `networkx.DiGraph`, including central arterials (`R23 Midtown Spine Arterial`), diagonal bypasses (`R32`, `R33`), and an intentional single-connection cut-edge spur (`R34 Harbor Pier Access Spur`) to verify honest no-alternate-route disruption reporting.
- **Congestion & Travel Time (BPR Curve)**:
  - Effective road vehicle capacity: $C_e = \max(2, \text{lanes} \times \frac{\text{length}}{14\text{m}} \times \text{capacity\_factor})$
  - Utilization ratio: $\rho_e = n_e / C_e$
  - Bureau of Public Roads (BPR) travel time: $t_e = t_{0,e} \cdot (1 + 0.45 \cdot \rho_e^4) / \sqrt{\max(0.35, \text{capacity\_factor})}$
  - Effective vehicle speed: $v_e = \text{clamp}(\text{length} / t_e,\ 1.8,\ v_{\text{free}})$
- **Queue Accumulation & Road Closures**:
  - Each 5-second step caps intersection exit discharge per road (`round(lanes * 1.8 * capacity_factor)`). Excess vehicles at `progress >= 0.92` queue at the downstream node.
  - Closing a road removes its directed edges from `active_graph()` and invokes `RouteOptimizer.reroute_affected_vehicles()`. Vehicles with valid detours switch paths and increment `rerouted_vehicles`; vehicles facing topological cut-edges (such as `R34`) are marked `stranded` and reported honestly.

### 2.2 Electricity Simulation (`electricity_simulator.py`)
- Simplified DC nodal balance across 3 generators (`GEN-MAIN` 150 MW, `GEN-SOLAR` 45 MW PV + 12 MW storage, `GEN-RESERVE` 45 MW) and 8 zone feeders.
- Diurnal curves modulate commercial (14:00 peak), residential (08:00 / 20:00 peaks), and industrial loads.
- Priority-1 public infrastructure (`Z-PUB-SW` Metro Medical Hub, `Z-UTIL-NW` Reservoir & Grid Park) is allocated power before lower-priority zones during supply deficits.
- *Disclaimer*: Does not perform certified AC power-flow, reactive power, or transient stability engineering.

### 2.3 Water Distribution Simulation (`water_simulator.py`)
- Models 2 sources (`WS-RIVER`, `WS-AQUIFER`), 2 storage reservoirs (`RES-HIGHLAND` 12 ML, `RES-CIVIC` 5 ML), and 12 pipelines (`P01`–`P12`) including cross-tie backups (`P09`, `P10`, `P11`, `P12`).
- Solved via `networkx.max_flow_min_cost` maximizing priority-weighted zone delivery within intact pipeline capacity bounds.
- *Disclaimer*: Transient water-hammer waves and Darcy-Weisbach friction headloss are abstracted to pipe capacity constraints.

---

## 3. Setup & Startup Instructions

### Prerequisites
- Python 3.12+
- Node.js 20+ & npm

### Backend Setup & Run
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r ..\requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8088
```

### Frontend Setup & Run
```powershell
cd frontend
npm install
npm run dev
```
Open `http://127.0.0.1:5195` in your browser (Vite proxies `/api` and WebSockets to `http://127.0.0.1:8088`).

### Optional Gemini AI Setup
1. Copy `.env.example` to `.env` in the repository root.
2. Set `GEMINI_API_KEY=<your-key>` and `GEMINI_MODEL=gemini-2.5-flash`.
3. Never expose or commit `.env`. When `GEMINI_API_KEY` is omitted, CITYOS automatically uses its grounded deterministic urban analyst fallback.

---

## 4. Automated Testing & Build

```powershell
# Backend Pytest (15 comprehensive tests)
cd backend
.\.venv\Scripts\python.exe -m pytest tests -v

# Frontend Vitest (9 UI & integration tests)
cd frontend
npm test

# Frontend TypeScript + Vite Production Build
npm run build

# End-to-End Playwright Verification (starts backend + frontend + tests restart persistence)
powershell -ExecutionPolicy Bypass -File scripts\verify_e2e.ps1
```

---

## 5. Docker Deployment
```bash
docker compose up --build
```
- Frontend served on `http://localhost:5195`
- Backend API served on `http://localhost:8088`

---

## 6. Known Limitations
- **Deterministic Synthetic Scope**: Vehicle agents (~150–420) and simplified utility graphs are calibrated for interactive digital twin exploration rather than city-scale microscopic car-following or certified utility engineering.
- **No External Real-World Feeds**: By design, no live traffic APIs or external utility SCADA feeds are connected.
- **WebGL Dependency for 3D**: Full 3D rendering requires WebGL; environments without WebGL automatically render CITYOS's interactive 2.5D SVG tactical map with identical selection and layer controls.



### Bengaluru roads
Search the Roads tab or choose a Bengaluru entry in the 3D Inspect Road menu to view mapped segments. The Aurelia Metro group remains a fictional simulation. Coverage includes named roads in central Bengaluru and selected major corridors beyond it. Names can group disconnected segments. This extract does not provide live traffic or navigation.

Road data in [bengaluru-roads.json](frontend/src/bengaluru-roads.json) © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), extracted via Overpass on 2026-12-28, distributed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Coordinates are grouped by road name in latitude, longitude order.
