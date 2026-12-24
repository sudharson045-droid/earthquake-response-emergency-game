/**
 * levels.js
 * Definitions for all 4 progressive levels of EARTHQUAKE RESPONSE.
 * World coordinates use 960x600 for Levels 1-3 and 1520x980 for Level 4.
 */

window.LEVELS = [
  {
    id: 1,
    number: 1,
    title: "Earthquake Awareness",
    difficulty: "Easy",
    badgeClass: "badge-easy",
    worldWidth: 960,
    worldHeight: 600,
    theme: "house",
    timeLimit: 0, // Count-up timer (no failure timeout, time bonus for efficiency)
    targetParTime: 90,
    shakeIntensity: 1.5,
    playerStart: { x: 140, y: 470 },
    brief: "You are inside a house as early tremors begin. Inspect household objects to spot hazards, answer safety checks, and take cover at the safest spot.",
    takeaway: "Stay away from glass windows, tall unsecured cupboards, and elevators. Take Drop, Cover, and Hold On under a sturdy table.",
    objectives: [
      { id: "inspect_hazards", label: "Identify household hazards & safe spots (0/5)", target: 5, count: 0, done: false },
      { id: "quiz_checks", label: "Pass emergency response checks (0/2)", target: 2, count: 0, done: false },
      { id: "take_cover", label: "Take cover under the Sturdy Dining Table (press C or E)", target: 1, count: 0, done: false }
    ],
    walls: [
      // Outer walls
      { x: 0, y: 0, w: 960, h: 24, label: "" },
      { x: 0, y: 576, w: 960, h: 24, label: "" },
      { x: 0, y: 0, w: 24, h: 600, label: "" },
      { x: 936, y: 0, w: 24, h: 600, label: "" },
      // Interior dividing walls with doorways
      { x: 350, y: 24, w: 18, h: 170, label: "" },
      { x: 350, y: 290, w: 18, h: 140, label: "" },
      { x: 640, y: 24, w: 18, h: 200, label: "" },
      { x: 640, y: 330, w: 18, h: 246, label: "" }
    ],
    rooms: [
      { x: 24, y: 24, w: 326, h: 552, name: "LIVING ROOM", color: "#15233e" },
      { x: 368, y: 24, w: 272, h: 552, name: "HALLWAY & DINING", color: "#192948" },
      { x: 658, y: 24, w: 278, h: 552, name: "KITCHEN & STUDY", color: "#13223b" }
    ],
    furniture: [
      { x: 75, y: 120, w: 130, h: 60, color: "#3b4d70", label: "Sofa" },
      { x: 110, y: 215, w: 70, h: 40, color: "#5c4033", label: "Coffee Table" },
      { x: 720, y: 450, w: 170, h: 56, color: "#334155", label: "Kitchen Counter" }
    ],
    interactives: [
      {
        id: "l1_window",
        x: 34, y: 260, w: 22, h: 130,
        type: "hazard",
        shape: "window",
        title: "Large Glass Window",
        hint: "Inspect Window",
        objectiveKey: "inspect_hazards",
        decision: {
          category: "HAZARD IDENTIFICATION",
          title: "Large Glass Window",
          prompt: "Strong shaking starts while you are near this large glass window. Is this a safe place to stay?",
          options: [
            { text: "Safe — I can watch outside for what is happening.", correct: false, feedback: "Unsafe! Windows can shatter violently during earthquakes, causing severe cuts from flying glass." },
            { text: "Unsafe — Glass can shatter; I must move away immediately.", correct: true, feedback: "Correct! Always stay clear of windows, mirrors, and glass doors during an earthquake." }
          ]
        }
      },
      {
        id: "l1_mirror",
        x: 374, y: 120, w: 24, h: 90,
        type: "hazard",
        shape: "mirror",
        title: "Heavy Wall Mirror & Shelf",
        hint: "Inspect Wall Mirror",
        objectiveKey: "inspect_hazards",
        decision: {
          category: "HAZARD IDENTIFICATION",
          title: "Heavy Hanging Mirror",
          prompt: "A heavy framed mirror and decorative shelf hang above this hallway. How do you classify this area?",
          options: [
            { text: "Hazard — Heavy wall items can fall off their mounts.", correct: true, feedback: "Correct! Unsecured wall hangings and high shelves are prime falling-object hazards." },
            { text: "Safe — Wall fixtures rarely move in tremors.", correct: false, feedback: "Unsafe! Lateral seismic waves frequently knock frames, mirrors, and shelf items onto people below." }
          ]
        }
      },
      {
        id: "l1_cupboard",
        x: 840, y: 60, w: 80, h: 58,
        type: "hazard",
        shape: "cupboard",
        title: "Tall Unsecured Cupboard",
        hint: "Inspect Cupboard",
        objectiveKey: "inspect_hazards",
        decision: {
          category: "HAZARD IDENTIFICATION",
          title: "Tall Unsecured Cupboard",
          prompt: "This tall wooden cupboard is not bolted to the wall and is loaded with dishes. Is standing beside it safe?",
          options: [
            { text: "Safe — I can hold the cupboard upright with my hands.", correct: false, feedback: "Dangerous! Heavy furniture can easily overpower a person and topple or spill heavy objects." },
            { text: "Hazard — It can tip over; keep clear of tall furniture.", correct: true, feedback: "Correct! Stay away from tall bookcases, cupboards, and appliances that are not anchored." }
          ]
        }
      },
      {
        id: "l1_stove",
        x: 750, y: 446, w: 82, h: 60,
        type: "quiz",
        shape: "stove",
        title: "Kitchen Gas Stove",
        hint: "Check Stove Safety",
        objectiveKey: "quiz_checks",
        decision: {
          category: "EMERGENCY RESPONSE",
          title: "Kitchen Fire & Gas Hazard",
          prompt: "You are near the kitchen stove when shaking begins. What is the safest immediate action?",
          options: [
            { text: "Quickly turn off the burner if already right next to it, then immediately move away to take cover.", correct: true, feedback: "Correct! Extinguishing an active flame right beside you helps prevent fires—never linger; move directly to Drop, Cover, and Hold On." },
            { text: "Stay in the kitchen to rescue all pots and pans first.", correct: false, feedback: "Unsafe! Property can be replaced; lingering near hot stoves and cupboards puts you in severe danger." },
            { text: "Light a match to check if gas is leaking.", correct: false, feedback: "Extremely dangerous! Never use open flames or switches if a gas leak is possible." }
          ]
        }
      },
      {
        id: "l1_elevator",
        x: 560, y: 36, w: 68, h: 42,
        type: "quiz",
        shape: "elevator",
        title: "Apartment Elevator Door",
        hint: "Check Elevator Rule",
        objectiveKey: "quiz_checks",
        decision: {
          category: "EMERGENCY RESPONSE",
          title: "Elevator Warning",
          prompt: "The hallway leads to an elevator lobby. Should you use the elevator during or right after an earthquake?",
          options: [
            { text: "Yes, it is the fastest way down to the street.", correct: false, feedback: "Incorrect! Elevators can lose power, jam, or suffer cable/shaft damage during shaking." },
            { text: "No, never use elevators during an earthquake.", correct: true, feedback: "Correct! Never use elevators during an earthquake. Wait for shaking to stop, then check stairs carefully." }
          ]
        }
      },
      {
        id: "l1_tv",
        x: 245, y: 36, w: 88, h: 44,
        type: "hazard",
        shape: "tv",
        title: "Heavy TV & Glass Stand",
        hint: "Inspect TV Stand",
        objectiveKey: "inspect_hazards",
        decision: {
          category: "HAZARD IDENTIFICATION",
          title: "Heavy Electronics Stand",
          prompt: "A large television sits unsecured on a glass stand. Is crouching beside it safe?",
          options: [
            { text: "Hazard — Heavy electronics can slide and glass can break.", correct: true, feedback: "Correct! Unsecured TVs and glass stands pose serious impact and laceration hazards." },
            { text: "Safe — It is low to the ground.", correct: false, feedback: "Unsafe! Heavy TVs can pitch forward violently during shaking, and glass shelves can shatter." }
          ]
        }
      },
      {
        id: "l1_table",
        x: 445, y: 240, w: 120, h: 84,
        type: "safe_spot",
        shape: "table",
        title: "Sturdy Hardwood Dining Table",
        hint: "Inspect / Take Cover Here",
        objectiveKey: "inspect_hazards",
        isFinalCover: true,
        decision: {
          category: "SAFE SHELTER",
          title: "Sturdy Hardwood Table",
          prompt: "This heavy, solid wood table stands away from windows and tall cupboards. Is this a safe spot to Drop, Cover, and Hold On?",
          options: [
            { text: "Yes — Drop, Cover, and Hold On underneath this sturdy table!", correct: true, feedback: "Correct! A sturdy table away from glass and heavy shelving is the ideal indoor shelter. Now press C or E while at the table to take cover!" },
            { text: "No — Running outside through the yard is always safer.", correct: false, feedback: "Unsafe! Running during strong shaking exposes you to falling bricks, glass, and power lines." }
          ]
        }
      }
    ]
  },

  {
    id: 2,
    number: 2,
    title: "Immediate Survival",
    difficulty: "Medium",
    badgeClass: "badge-medium",
    worldWidth: 960,
    worldHeight: 600,
    theme: "classroom",
    timeLimit: 40, // Survive 40 seconds of intense earthquake
    targetParTime: 40,
    shakeIntensity: 5.5,
    playerStart: { x: 480, y: 470 },
    brief: "A strong earthquake strikes your classroom! Move away from windows and tall cabinets, take Drop, Cover & Hold On under a sturdy desk, and survive the shaking.",
    takeaway: "Drop to hands and knees, Cover head and neck under a sturdy desk away from glass/cabinets, and Hold On until shaking completely stops.",
    objectives: [
      { id: "cover_active", label: "Perform Drop, Cover & Hold On under a sturdy desk (Press C)", target: 1, count: 0, done: false },
      { id: "survival_checks", label: "Complete mid-quake safety decisions (0/2)", target: 2, count: 0, done: false },
      { id: "survive_timer", label: "Survive the 40-second earthquake safely", target: 40, count: 0, done: false }
    ],
    walls: [
      { x: 0, y: 0, w: 960, h: 24 },
      { x: 0, y: 576, w: 960, h: 24 },
      { x: 0, y: 0, w: 24, h: 600 },
      { x: 936, y: 0, w: 24, h: 600 }
    ],
    rooms: [
      { x: 24, y: 24, w: 912, h: 552, name: "CLASSROOM B-204", color: "#162442" }
    ],
    // Right wall = glass windows hazard zone; left/top = tall filing cabinets hazard zone
    dangerZones: [
      { x: 825, y: 40, w: 108, h: 520, type: "glass", label: "GLASS WINDOWS — STAY CLEAR" },
      { x: 26, y: 36, w: 120, h: 250, type: "cabinet", label: "TALL CABINETS — TIP HAZARD" }
    ],
    coverSpots: [
      { id: "desk_1", x: 260, y: 210, w: 110, h: 70, label: "Sturdy Desk A" },
      { id: "desk_2", x: 520, y: 210, w: 110, h: 70, label: "Sturdy Desk B" },
      { id: "desk_3", x: 390, y: 355, w: 130, h: 74, label: "Reinforced Desk C" }
    ],
    furniture: [
      { x: 34, y: 48, w: 72, h: 100, color: "#475569", label: "Filing Cabinet" },
      { x: 34, y: 170, w: 72, h: 100, color: "#475569", label: "Bookcase" },
      { x: 330, y: 30, w: 300, h: 22, color: "#14532d", label: "Whiteboard" },
      { x: 690, y: 24, w: 95, h: 22, color: "#78350f", label: "Exit Door" }
    ],
    timedChallenges: [
      {
        triggerElapsed: 11,
        title: "Classmate Panic",
        category: "IMMEDIATE SURVIVAL",
        prompt: "A classmate panics during strong shaking and tries to sprint toward the stairwell and elevator. What do you shout?",
        options: [
          { text: "Drop, Cover, and Hold On right here under a sturdy desk!", correct: true, feedback: "Correct! Running during violent shaking leads to falls and falling-debris injuries. Stay under cover until shaking stops." },
          { text: "Run faster—take the elevator down immediately!", correct: false, feedback: "Dangerous! Never run outside or use elevators during an active earthquake." }
        ]
      },
      {
        triggerElapsed: 24,
        title: "Ceiling Tiles Falling",
        category: "PROTECT HEAD & NECK",
        prompt: "Ceiling tiles and light fixtures start breaking loose above the classroom. What is your top priority under the desk?",
        options: [
          { text: "Stand up to look around and record a video.", correct: false, feedback: "Unsafe! Standing exposes your head and neck to falling debris." },
          { text: "Keep crouched low, cover head and neck with one arm, and hold onto the desk leg with the other.", correct: true, feedback: "Correct! Protecting your head and neck while holding onto your sturdy cover keeps you shielded if the desk shifts." }
        ]
      }
    ]
  },

  {
    id: 3,
    number: 3,
    title: "Emergency Rescue",
    difficulty: "Medium",
    badgeClass: "badge-medium",
    worldWidth: 960,
    worldHeight: 600,
    theme: "urban_rescue",
    timeLimit: 0,
    targetParTime: 135,
    shakeIntensity: 0.8,
    playerStart: { x: 110, y: 500 },
    brief: "After the quake, assist injured citizens in safe open areas, NEVER enter unstable buildings, contact emergency services, and mark a safe rescue route.",
    takeaway: "Never enter collapsed or unstable buildings—aftershocks can kill rescuers. Assess safe victims, call trained emergency services, and keep rescue access clear.",
    objectives: [
      { id: "assist_victims", label: "Assess & assist citizens safely (0/3)", target: 3, count: 0, done: false },
      { id: "call_services", label: "Contact Emergency Services via Comms Station", target: 1, count: 0, done: false },
      { id: "mark_route", label: "Flag safe ambulance rescue route markers (0/2)", target: 2, count: 0, done: false }
    ],
    walls: [
      { x: 0, y: 0, w: 960, h: 18 },
      { x: 0, y: 582, w: 960, h: 18 },
      { x: 0, y: 0, w: 18, h: 600 },
      { x: 942, y: 0, w: 18, h: 600 }
    ],
    rooms: [
      { x: 18, y: 18, w: 924, h: 564, name: "DAMAGED CITY SECTOR 4", color: "#141d2e" }
    ],
    roads: [
      { x: 18, y: 245, w: 924, h: 105 },
      { x: 420, y: 18, w: 110, h: 564 }
    ],
    // Entering red unstable building zones penalizes safety/health and warns player!
    unstableBuildings: [
      { x: 50, y: 40, w: 220, h: 165, dangerPad: 26, label: "UNSTABLE BUILDING — DO NOT ENTER" },
      { x: 640, y: 390, w: 250, h: 160, dangerPad: 26, label: "COLLAPSED ANNEX — DO NOT ENTER" }
    ],
    debrisObstacles: [
      { x: 410, y: 150, w: 130, h: 42, label: "Blocked Road Debris" },
      { x: 290, y: 260, w: 68, h: 75, label: "Fallen Concrete" }
    ],
    responders: [
      { x: 70, y: 485, w: 88, h: 44, type: "ambulance", label: "RESCUE UNIT" },
      { x: 790, y: 65, w: 105, h: 46, type: "firetruck", label: "FIRE & RESCUE" }
    ],
    interactives: [
      {
        id: "l3_victim_bleeding",
        x: 205, y: 430, w: 46, h: 46,
        type: "victim",
        shape: "victim_injured",
        title: "Injured Citizen (Open Plaza)",
        hint: "Assist Injured Citizen",
        objectiveKey: "assist_victims",
        decision: {
          category: "FIRST AID & TRIAGE",
          title: "Citizen with Bleeding Forearm",
          prompt: "A citizen seated in the safe open plaza has a bleeding forearm wound and looks dizzy. What is the correct action?",
          options: [
            { text: "Apply gentle direct pressure with a clean cloth, help them stay calm/seated, and notify paramedics.", correct: true, feedback: "Correct! Direct pressure controls bleeding safely while waiting for paramedics in a clear open area." },
            { text: "Move them inside the cracked building nearby for shade.", correct: false, feedback: "Unsafe! Never move injured people into damaged structures where aftershocks could cause collapse." }
          ]
        }
      },
      {
        id: "l3_victim_elderly",
        x: 615, y: 95, w: 46, h: 46,
        type: "victim",
        shape: "victim_stranded",
        title: "Disoriented Senior Citizen",
        hint: "Check on Senior Citizen",
        objectiveKey: "assist_victims",
        decision: {
          category: "CITIZEN ASSISTANCE",
          title: "Disoriented Citizen Near Curb",
          prompt: "An elderly citizen is shaken and unsure where to go after the quake. How should you help?",
          options: [
            { text: "Tell them to walk alone across the rubble pile.", correct: false, feedback: "Unsafe! Unstable rubble can shift and cause serious falls or injuries." },
            { text: "Reassure them, check for injuries, keep them in the open safe zone away from damaged facades, and alert responders.", correct: true, feedback: "Correct! Keeping people calm in clear open zones away from damaged buildings prevents secondary injuries." }
          ]
        }
      },
      {
        id: "l3_victim_trapped",
        x: 295, y: 120, w: 50, h: 50,
        type: "victim",
        shape: "victim_call",
        title: "Voice Inside Unstable Building",
        hint: "Assess Safely from Perimeter",
        objectiveKey: "assist_victims",
        decision: {
          category: "CRITICAL RESCUE RULE",
          title: "Person Trapped Inside Cracked Structure",
          prompt: "You hear someone calling for help from inside the cracked, leaning building! What MUST you do?",
          options: [
            { text: "Run inside the cracked building immediately to pull them out yourself.", correct: false, feedback: "DANGER! Entering unstable buildings puts your life at extreme risk and creates more victims. Always let trained Urban Search & Rescue enter!" },
            { text: "Stay outside the danger perimeter, call out to reassure them, mark the spot, and report immediately to trained rescue services.", correct: true, feedback: "Correct! Never enter collapsed or unstable structures. Trained responders have structural stabilization gear and medical support." }
          ]
        }
      },
      {
        id: "l3_comms",
        x: 135, y: 390, w: 58, h: 54,
        type: "comms",
        shape: "radio",
        title: "Emergency Comms Station",
        hint: "Contact Emergency Services",
        objectiveKey: "call_services",
        decision: {
          category: "EMERGENCY DISPATCH",
          title: "Contact Local Emergency Services",
          prompt: "You reach the emergency radio/phone link. What key details must you report to dispatchers?",
          options: [
            { text: "Exact street sector, number & condition of injured citizens, the person trapped in the unstable building, and blocked road debris.", correct: true, feedback: "Correct! Clear, accurate location and hazard reports allow Fire, Medical, and Search & Rescue teams to deploy safely and fast." },
            { text: "Just say 'Send help quickly' and hang up immediately.", correct: false, feedback: "Incomplete! Dispatchers need exact location, hazards, and victim details so responders arrive prepared." }
          ]
        }
      },
      {
        id: "l3_route_1",
        x: 545, y: 278, w: 46, h: 46,
        type: "route",
        shape: "beacon",
        title: "East Intersection Marker",
        hint: "Place Rescue Route Beacon",
        objectiveKey: "mark_route",
        decision: {
          category: "RESCUE CORRIDOR",
          title: "Clear East Access Lane",
          prompt: "This east lane is free of downed wires and collapsed walls. Mark it as the safe ambulance route?",
          options: [
            { text: "Yes — Place high-visibility beacon to guide responders around blocked roads.", correct: true, feedback: "Beacon placed! Responders can use this clear east corridor safely." },
            { text: "No — Direct ambulances over the fallen concrete pile instead.", correct: false, feedback: "Unsafe! Heavy debris blocks ambulances and risks damaging tires or suspension." }
          ]
        }
      },
      {
        id: "l3_route_2",
        x: 720, y: 278, w: 46, h: 46,
        type: "route",
        shape: "beacon",
        title: "Plaza Access Marker",
        hint: "Confirm Safe Staging Point",
        objectiveKey: "mark_route",
        decision: {
          category: "RESCUE CORRIDOR",
          title: "Safe Staging Corridor",
          prompt: "Confirm this wide intersection away from the collapsed annex for responder staging?",
          options: [
            { text: "Confirm — Wide open road away from unstable buildings.", correct: true, feedback: "Rescue corridor confirmed! Emergency vehicles now have a clear, safe path to all victims." },
            { text: "Park emergency vehicles right under the leaning annex wall.", correct: false, feedback: "Unsafe! Never stage rescue vehicles inside a building collapse radius." }
          ]
        }
      }
    ]
  },

  {
    id: 4,
    number: 4,
    title: "Safe Evacuation & Response",
    difficulty: "Hard",
    badgeClass: "badge-hard",
    worldWidth: 1520,
    worldHeight: 980,
    theme: "evacuation",
    timeLimit: 75, // 75 seconds to navigate safely to assembly point
    targetParTime: 75,
    shakeIntensity: 1.2,
    playerStart: { x: 95, y: 845 },
    brief: "The main quake has stopped, but aftershocks and electrical hazards remain. Follow green evacuation signs, avoid damaged buildings and downed power lines, and reach the Safe Assembly Point.",
    takeaway: "Follow official evacuation routes, stay far away from fallen electrical wires and cracked structures, watch for aftershocks, and gather at designated assembly zones.",
    objectives: [
      { id: "evac_decisions", label: "Pass evacuation & hazard decisions (0/3)", target: 3, count: 0, done: false },
      { id: "reach_assembly", label: "Reach the Designated Safe Assembly Point", target: 1, count: 0, done: false }
    ],
    walls: [
      { x: 0, y: 0, w: 1520, h: 20 },
      { x: 0, y: 960, w: 1520, h: 20 },
      { x: 0, y: 0, w: 20, h: 980 },
      { x: 1500, y: 0, w: 20, h: 980 }
    ],
    rooms: [
      { x: 20, y: 20, w: 1480, h: 940, name: "CITY EVACUATION DISTRICT", color: "#0f192b" }
    ],
    roads: [
      { x: 40, y: 770, w: 1120, h: 120 },
      { x: 40, y: 420, w: 1120, h: 115 },
      { x: 40, y: 95, w: 1420, h: 115 },
      { x: 350, y: 95, w: 115, h: 795 },
      { x: 850, y: 95, w: 115, h: 795 },
      { x: 1140, y: 95, w: 115, h: 440 }
    ],
    unstableBuildings: [
      { x: 70, y: 555, w: 240, h: 180, dangerPad: 22, label: "CRACKED APARTMENT" },
      { x: 510, y: 555, w: 290, h: 180, dangerPad: 22, label: "DAMAGED TOWER" },
      { x: 510, y: 235, w: 290, h: 155, dangerPad: 22, label: "UNSTABLE MALL" }
    ],
    debrisObstacles: [
      { x: 615, y: 772, w: 95, h: 116, label: "Collapsed Overpass" },
      { x: 350, y: 280, w: 115, h: 55, label: "Road Blockade" },
      { x: 1005, y: 422, w: 80, h: 112, label: "Brick Slide" }
    ],
    powerLines: [
      { x: 260, y: 475, r: 54, label: "DOWNED POWER LINE" },
      { x: 905, y: 635, r: 54, label: "LIVE WIRE HAZARD" },
      { x: 1045, y: 200, r: 46, label: "SPARKING CABLE" }
    ],
    evacSigns: [
      { x: 395, y: 825, dir: "up", label: "EVAC ROUTE ↑" },
      { x: 405, y: 475, dir: "right", label: "EVAC ROUTE →" },
      { x: 905, y: 475, dir: "up", label: "SAFE ZONE ↑" },
      { x: 1200, y: 150, dir: "right", label: "ASSEMBLY →" }
    ],
    assemblyZone: {
      x: 1280, y: 560, w: 190, h: 240,
      label: "SAFE ASSEMBLY POINT"
    },
    interactives: [
      {
        id: "l4_route_choice",
        x: 382, y: 790, w: 50, h: 50,
        type: "quiz",
        shape: "signpost",
        title: "Evacuation Route Sign",
        hint: "Check Route Instructions",
        objectiveKey: "evac_decisions",
        decision: {
          category: "EVACUATION ROUTE",
          title: "Road Ahead Blocked & Cracked Tower",
          prompt: "Eastbound road is blocked by a collapsed overpass near the cracked tower. Which route should you take?",
          options: [
            { text: "Follow the green EVAC ROUTE arrows north onto Central Ave, keeping clear of damaged buildings.", correct: true, feedback: "Correct! Always follow marked evacuation routes instead of climbing unstable rubble shortcuts." },
            { text: "Climb across the collapsed overpass right next to the cracked tower.", correct: false, feedback: "Unsafe! Loose debris and leaning walls can collapse during aftershocks." }
          ]
        }
      },
      {
        id: "l4_gas_hazard",
        x: 882, y: 455, w: 50, h: 50,
        type: "quiz",
        shape: "gas",
        title: "Gas Smell & Utility Check",
        hint: "Inspect Utility Warning",
        objectiveKey: "evac_decisions",
        decision: {
          category: "UTILITY HAZARD",
          title: "Suspected Gas Leak & Downed Wires",
          prompt: "You smell gas near a broken street valve while evacuating past downed power lines. What is the safest response?",
          options: [
            { text: "Keep wide distance from downed wires, use no sparks/flames, evacuate upwind via North Blvd, and alert authorities.", correct: true, feedback: "Correct! Downed wires can ignite gas or electrocute anyone nearby. Keep wide clearance and report utility damage." },
            { text: "Step over the sparking wire carefully to take a shortcut south.", correct: false, feedback: "Lethal risk! Ground around live downed wires can carry dangerous step-potential voltage. Never approach fallen cables." }
          ]
        }
      },
      {
        id: "l4_warden_gate",
        x: 1255, y: 515, w: 54, h: 54,
        type: "quiz",
        shape: "warden",
        title: "Emergency Warden Checkpoint",
        hint: "Check In with Warden",
        objectiveKey: "evac_decisions",
        decision: {
          category: "OFFICIAL INSTRUCTIONS",
          title: "Assembly Point Protocol",
          prompt: "You arrive at the Safe Assembly Point gate. When is it safe to return inside nearby buildings?",
          options: [
            { text: "Immediately once the ground feels calm for 10 seconds.", correct: false, feedback: "Unsafe! Damaging aftershocks often follow the main quake. Returning early puts lives at risk." },
            { text: "Only after official emergency authorities inspect structures and issue an 'All Clear'.", correct: true, feedback: "Correct! Follow official instructions and remain at the open-air assembly point until authorities declare buildings safe." }
          ]
        }
      }
    ]
  }
];
