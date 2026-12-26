import math
import random
from app.config import settings
from app.simulation.state import (
    BuildingData,
    CityInfrastructureState,
    NodeData,
    RoadData,
    ZoneData,
)


def _rect_poly(cx: float, cz: float, w: float, d: float) -> list[list[float]]:
    hw, hd = w / 2.0, d / 2.0
    return [
        [cx - hw, cz - hd],
        [cx + hw, cz - hd],
        [cx + hw, cz + hd],
        [cx - hw, cz + hd],
    ]


def _nearest_zone_id(x: float, z: float, zones: dict[str, ZoneData]) -> str:
    best_id = "Z-CBD"
    best_dist = float("inf")
    for zid, zone in zones.items():
        d = math.hypot(x - zone.x, z - zone.z)
        if d < best_dist:
            best_dist = d
            best_id = zid
    return best_id


def generate_demo_city(seed: int = settings.default_seed) -> CityInfrastructureState:
    """Generate deterministic procedural Aurelia Metro simulated city."""
    rng = random.Random(seed)

    zones_list = [
        ZoneData(
            id="Z-CBD",
            name="Central Financial & Civic Core",
            zone_type="commercial",
            x=0.0,
            z=0.0,
            width=110.0,
            depth=110.0,
            polygon=_rect_poly(0.0, 0.0, 110.0, 110.0),
            population_density=9200.0,
            base_power_mw=48.0,
            base_water_lpm=11500.0,
            trip_weight=1.6,
            priority=2,
            description="High-rise financial towers, civic plaza, and primary commercial transit hub.",
        ),
        ZoneData(
            id="Z-RES-N",
            name="Northgate Residential District",
            zone_type="residential",
            x=-40.0,
            z=-95.0,
            width=155.0,
            depth=75.0,
            polygon=_rect_poly(-40.0, -95.0, 155.0, 75.0),
            population_density=11400.0,
            base_power_mw=32.0,
            base_water_lpm=14200.0,
            trip_weight=1.35,
            priority=2,
            description="Dense mid-rise apartment blocks and neighborhood transit corridors.",
        ),
        ZoneData(
            id="Z-RES-W",
            name="Westbrook Garden Suburbs",
            zone_type="residential",
            x=-130.0,
            z=10.0,
            width=80.0,
            depth=135.0,
            polygon=_rect_poly(-130.0, 10.0, 80.0, 135.0),
            population_density=7800.0,
            base_power_mw=24.0,
            base_water_lpm=10800.0,
            trip_weight=1.1,
            priority=2,
            description="Medium-density residential neighborhoods linked via west collector avenues.",
        ),
        ZoneData(
            id="Z-TECH-E",
            name="Eastside Innovation Campus",
            zone_type="commercial",
            x=120.0,
            z=-45.0,
            width=95.0,
            depth=125.0,
            polygon=_rect_poly(120.0, -45.0, 95.0, 125.0),
            population_density=6500.0,
            base_power_mw=38.0,
            base_water_lpm=8400.0,
            trip_weight=1.25,
            priority=3,
            description="R&D campuses, data centers, and commercial laboratories.",
        ),
        ZoneData(
            id="Z-IND-SE",
            name="Harbor & Logistics Industrial Zone",
            zone_type="industrial",
            x=135.0,
            z=95.0,
            width=125.0,
            depth=85.0,
            polygon=_rect_poly(135.0, 95.0, 125.0, 85.0),
            population_density=2400.0,
            base_power_mw=44.0,
            base_water_lpm=12600.0,
            trip_weight=1.05,
            priority=4,
            description="Freight logistics yards, manufacturing plants, and Harbor Pier Terminal.",
        ),
        ZoneData(
            id="Z-PUB-SW",
            name="Metro Medical & Civic Hub",
            zone_type="public_infrastructure",
            x=-45.0,
            z=95.0,
            width=130.0,
            depth=80.0,
            polygon=_rect_poly(-45.0, 95.0, 130.0, 80.0),
            population_density=4100.0,
            base_power_mw=22.0,
            base_water_lpm=7600.0,
            trip_weight=0.9,
            priority=1,
            description="Priority-1 regional hospital, emergency dispatch, and municipal transit depot.",
        ),
        ZoneData(
            id="Z-UTIL-NW",
            name="Highland Reservoir & Grid Park",
            zone_type="public_infrastructure",
            x=-130.0,
            z=-95.0,
            width=80.0,
            depth=75.0,
            polygon=_rect_poly(-130.0, -95.0, 80.0, 75.0),
            population_density=800.0,
            base_power_mw=8.0,
            base_water_lpm=2200.0,
            trip_weight=0.45,
            priority=1,
            description="Primary water treatment reservoir, solar array, and high-voltage substation.",
        ),
        ZoneData(
            id="Z-PARK-C",
            name="Emerald Riverfront Commons",
            zone_type="green_space",
            x=45.0,
            z=55.0,
            width=65.0,
            depth=60.0,
            polygon=_rect_poly(45.0, 55.0, 65.0, 60.0),
            population_density=600.0,
            base_power_mw=3.5,
            base_water_lpm=2800.0,
            trip_weight=0.5,
            priority=3,
            description="Urban greenbelt, ecological retention basin, and pedestrian commons.",
        ),
    ]
    zones = {z.id: z for z in zones_list}

    # 21 Intersection Nodes: 5x4 grid (x in [-160,-80,0,80,160], z in [-120,-40,40,120]) + N21 Pier Spur
    xs = [-160.0, -80.0, 0.0, 80.0, 160.0]
    zs = [-120.0, -40.0, 40.0, 120.0]
    node_names = [
        "Highland Reservoir Gate", "Northgate West Jct", "Northgate Central Jct", "North Tech Gate", "Northeast Loop Jct",
        "Westbrook North Jct", "Civic North West", "Central Square North", "East Campus North", "Eastside Terminal",
        "Westbrook South Jct", "Metro Plaza West", "Central Square South", "Riverfront East Jct", "Industrial North Gate",
        "Southwest Depot", "Medical Center Gate", "South Boulevard Jct", "Harbor Freight Jct", "Southeast Wharf Gate",
    ]
    nodes: dict[str, NodeData] = {}
    idx = 1
    for r_i, z_val in enumerate(zs):
        for c_i, x_val in enumerate(xs):
            nid = f"N{idx:02d}"
            nodes[nid] = NodeData(
                id=nid,
                name=node_names[idx - 1],
                x=x_val,
                z=z_val,
                zone_id=_nearest_zone_id(x_val, z_val, zones),
                signal_capacity=2200 if x_val == 0.0 or z_val in (-40.0, 40.0) else 1600,
            )
            idx += 1

    # Cut-edge terminal node N21 connected ONLY via R34 from N20
    nodes["N21"] = NodeData(
        id="N21",
        name="Harbor Pier Terminal",
        x=225.0,
        z=120.0,
        zone_id="Z-IND-SE",
        signal_capacity=1100,
    )

    roads: dict[str, RoadData] = {}
    road_num = 1

    def _add_road(u: str, v: str, name: str, road_type: str, lanes: int, speed: float, capacity: int):
        nonlocal road_num
        rid = f"R{road_num:02d}"
        road_num += 1
        nu, nv = nodes[u], nodes[v]
        length = math.hypot(nv.x - nu.x, nv.z - nu.z)
        mid_x, mid_z = (nu.x + nv.x) / 2.0, (nu.z + nv.z) / 2.0
        roads[rid] = RoadData(
            id=rid,
            name=name,
            source_node=u,
            destination_node=v,
            length=length,
            capacity=capacity,
            status="open",
            road_type=road_type,
            lanes=lanes,
            free_flow_speed=speed,
            zone_id=_nearest_zone_id(mid_x, mid_z, zones),
            coordinates=[[nu.x, nu.z], [nv.x, nv.z]],
        )

    # 16 East-West roads (rows 0..3, cols 0..3)
    ew_names = [
        ["Highland Perimeter Rd", "Northgate West Ave", "Northgate East Ave", "North Innovation Blvd"],
        ["Westbrook Crossing", "Central Grand Ave West", "Central Grand Ave East", "East Campus Way"],
        ["Southbrook Ave", "Midtown Plaza Blvd", "Riverfront Parkway", "Logistics Connector"],
        ["Southwest Perimeter", "Medical Hub Blvd", "South Boulevard", "Harbor Freight Ave"],
    ]
    for r_i in range(4):
        for c_i in range(4):
            u = f"N{r_i * 5 + c_i + 1:02d}"
            v = f"N{r_i * 5 + c_i + 2:02d}"
            is_central = r_i in (1, 2) and c_i in (1, 2)
            _add_road(
                u,
                v,
                ew_names[r_i][c_i],
                "arterial" if is_central else "avenue",
                3 if is_central else 2,
                15.0 if is_central else 12.5,
                2600 if is_central else 1700,
            )

    # 15 North-South roads (rows 0..2, cols 0..4) -> R17 .. R31
    ns_names = [
        ["Highland West Rd", "Westbrook North St", "Midtown North Spine", "East Campus West", "East Loop North"],
        ["Westbrook Arterial", "Civic Center West", "Midtown Spine Arterial", "Riverfront West", "Tech Freight Spine"],
        ["Southwest Connector", "Medical West St", "Midtown South Spine", "Harbor North St", "Wharf Perimeter Rd"],
    ]
    for r_i in range(3):
        for c_i in range(5):
            u = f"N{r_i * 5 + c_i + 1:02d}"
            v = f"N{(r_i + 1) * 5 + c_i + 1:02d}"
            is_spine = c_i == 2
            _add_road(
                u,
                v,
                ns_names[r_i][c_i],
                "arterial" if is_spine else "avenue",
                3 if is_spine else 2,
                15.5 if is_spine else 12.5,
                2800 if is_spine else 1750,
            )
    # Note: R23 is N08 <-> N13 ("Midtown Spine Arterial") right through Z-CBD!

    # R32 & R33 strategic diagonal bypasses
    _add_road("N01", "N07", "Highland Express Diagonal", "arterial", 2, 16.5, 2100)
    _add_road("N09", "N15", "Eastside Tech Bypass", "arterial", 2, 16.5, 2100)

    # R34 cut-edge spur (N20 <-> N21) for honest no-alternate-route testing
    _add_road("N20", "N21", "Harbor Pier Access Spur", "spur", 1, 11.0, 900)

    # Procedural Buildings inside 12 city blocks (strictly inside road setbacks)
    buildings: list[BuildingData] = []
    b_idx = 1
    landmarks = {
        (1, 1): ("Central Civic Tower", "commercial", 46.0, 13),
        (2, 1): ("Metro General Hospital", "public_infrastructure", 26.0, 7),
        (0, 0): ("Highland Grid & Water Control", "public_infrastructure", 18.0, 4),
        (1, 3): ("Eastside AI Foundry", "commercial", 32.0, 9),
        (2, 3): ("Harbor Logistics Terminal", "industrial", 19.0, 4),
    }

    for row in range(3):
        for col in range(4):
            x_min = xs[col] + 13.0
            x_max = xs[col + 1] - 13.0
            z_min = zs[row] + 13.0
            z_max = zs[row + 1] - 13.0
            cell_cx = (x_min + x_max) / 2.0
            cell_cz = (z_min + z_max) / 2.0
            zone_id = _nearest_zone_id(cell_cx, cell_cz, zones)
            zone = zones[zone_id]

            # Leave diagonal corridor clearance in cells (0,0) and (1,3)
            sub_positions = [
                (-16.0, -15.0),
                (16.0, -15.0),
                (-16.0, 15.0),
                (16.0, 15.0),
            ]
            if (row, col) in ((0, 0), (1, 3)):
                sub_positions = [(-17.0, 16.0), (17.0, -16.0)]

            for s_i, (ox, oz) in enumerate(sub_positions):
                bx = cell_cx + ox
                bz = cell_cz + oz
                if zone.zone_type == "green_space" and s_i in (0, 2):
                    continue

                is_lm = (row, col) in landmarks and s_i == 0
                if is_lm:
                    bname, btype, height, floors = landmarks[(row, col)]
                    w, d = 22.0, 20.0
                else:
                    btype = zone.zone_type
                    w = rng.uniform(13.0, 21.0)
                    d = rng.uniform(13.0, 20.0)
                    if btype == "commercial":
                        floors = rng.randint(6, 12)
                    elif btype == "residential":
                        floors = rng.randint(4, 8)
                    elif btype == "industrial":
                        floors = rng.randint(2, 4)
                        w = rng.uniform(18.0, 24.0)
                    elif btype == "public_infrastructure":
                        floors = rng.randint(3, 6)
                    else:
                        floors = rng.randint(1, 2)
                    height = floors * 3.4 + rng.uniform(1.0, 3.0)
                    bname = f"{zone.name.split()[0]} Block {b_idx:02d}"

                occ = int((w * d * floors) / (18.0 if btype == "residential" else 22.0))
                buildings.append(
                    BuildingData(
                        id=f"BLD-{b_idx:03d}",
                        name=bname,
                        zone_id=zone_id,
                        building_type=btype,
                        x=bx,
                        z=bz,
                        width=w,
                        depth=d,
                        height=height,
                        floors=floors,
                        occupancy=occ,
                        power_rating_kw=round(occ * (1.8 if btype == "commercial" else 1.2), 1),
                        water_rating_lpm=round(occ * 0.45, 1),
                        is_landmark=is_lm,
                    )
                )
                b_idx += 1

    markers = [
        {"id": "M-PWR-MAIN", "kind": "power_plant", "name": "Aurelia Baseload Station", "x": -160.0, "z": -135.0, "zone_id": "Z-UTIL-NW"},
        {"id": "M-PWR-SOLAR", "kind": "solar_farm", "name": "Highland Solar & Storage", "x": -115.0, "z": -135.0, "zone_id": "Z-UTIL-NW"},
        {"id": "M-WTR-RES1", "kind": "water_reservoir", "name": "Highland Reservoir", "x": -145.0, "z": -95.0, "zone_id": "Z-UTIL-NW"},
        {"id": "M-WTR-RES2", "kind": "water_reservoir", "name": "Civic Balance Tank", "x": -40.0, "z": 100.0, "zone_id": "Z-PUB-SW"},
        {"id": "M-HOSP", "kind": "hospital", "name": "Metro General Hospital", "x": -56.0, "z": 65.0, "zone_id": "Z-PUB-SW"},
    ]

    return CityInfrastructureState(
        city_name="Aurelia Metro (Simulated Urban Twin)",
        disclaimer="SIMULATED DATA: Aurelia Metro is a deterministic synthetic digital twin and does not represent live Bengaluru or real-world utility telemetry.",
        zones=zones,
        nodes=nodes,
        roads=roads,
        buildings=buildings,
        infrastructure_markers=markers,
    )
