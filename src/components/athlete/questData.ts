// Hybrid Athlete Quest: the season plan, exercise library, sessions and
// the day-by-day mission logic. Ported from Yash's "Hybrid Athlete Quest"
// artifact (https://claude.ai/artifact/28mXaG5ZZtU1YcfvsTQssn). Keep the
// content in sync with that artifact; the logic below mirrors its script.
// Dates are local (client) dates, like the rest of the Life side.

export type Tag = "skill" | "iso" | "plyo" | "lift" | "run" | "warm" | "rec";
export type Exercise = { n: string; t: Tag; rx: string; feel: string; cue: string; why: string };
export type Step = Exercise & { id: string };
export type Week = {
  n: number; from: string; to: string; tue: number; thu: number; sun: number; plyo: "A" | "B" | "C" | "none";
  title: string; focus: string; expect: string; deload?: boolean; strides?: boolean; peak?: boolean; taper?: boolean; race?: boolean;
};
export type Block = { id: string; name: string; from: Date; to: Date | null; range: string; focus: string; expect: string; fuel: string };
export type Mod = { tone: "ok" | "amber" | "red"; bold: string; text: string };
export type Ctx = { sid: string; label: string; date: Date; mods: Mod[]; run: number | string | null; plyo: string | null; week?: Week; block?: Block };

/* ---------- calendar ---------- */
export const START = new Date(2026, 10, 30);
export const RACE = new Date(2027, 0, 24);
export const POST = new Date(2027, 1, 1);
export const DAY = 864e5;
export const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const key = (d: Date) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
export const strip = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addD = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const fmt = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
// Whole days between two local midnights (DST-safe).
export const daysBetween = (a: Date, b: Date) => Math.round((strip(b).getTime() - strip(a).getTime()) / DAY);

/* ---------- race block weeks ---------- */
export const WEEKS: Week[] = [
  { n: 1, from: "30 Nov", to: "6 Dec", tue: 3, thu: 4, sun: 6.5, plyo: "A", title: "Tryouts", focus: "Learn every session, run the week-1 tests, leave 3 reps in the tank.", expect: "You'll be sore from training upper body 3 times a week. Pull-ups at 5 × 3 feel easy; that's on purpose. Three runs a week will make your legs feel heavy at first." },
  { n: 2, from: "7", to: "13 Dec", tue: 3.5, thu: 4.5, sun: 8, plyo: "A", title: "Pre-season", focus: "Normal effort targets. Start adding reps.", expect: "Soreness drops off. The weights start going up. After Tuesday and Wednesday your shin may feel a little more tender, so log it." },
  { n: 3, from: "14", to: "20 Dec", tue: 4, thu: 5, sun: 9.5, plyo: "B", strides: true, title: "First whistle", focus: "Add load and reps. Strides start on Thursday.", expect: "Your first real strength jump, mostly from your nervous system getting more efficient. 9.5 km will be the longest run you've done." },
  { n: 4, from: "21", to: "27 Dec", tue: 3, thu: 4, sun: 8, plyo: "C", deload: true, title: "Deload", focus: "60% of your usual sets, same weights. Retest pull-ups and calves.", expect: "You'll feel fresh and want to do more. Don't. This is the week your body actually adapts." },
  { n: 5, from: "28 Dec", to: "3 Jan", tue: 4.5, thu: 5.5, sun: 11.5, plyo: "B", strides: true, title: "Build", focus: "Long run passes 11 km. Practise your race fuel.", expect: "Pull-ups should be around 5 × 4 or 5 × 5. Eat more carbs the day before the long run." },
  { n: 6, from: "4", to: "10 Jan", tue: 5, thu: 6, sun: 14, plyo: "B", strides: true, peak: true, title: "Peak week", focus: "The hardest week of the plan. Long run is 14 km, or 16 km if your shin is green.", expect: "Expect tired legs on Monday and Tuesday. Sleep is the priority this week." },
  { n: 7, from: "11", to: "17 Jan", tue: 4, thu: 5, sun: 10, plyo: "C", taper: true, title: "Taper", focus: "Upper body sets cut by 30%. Lower A is isometrics and calves only.", expect: "By the weekend your legs feel springy. Feeling restless is normal." },
  { n: 8, from: "18", to: "24 Jan", tue: 3, thu: 3, sun: 21.1, plyo: "none", race: true, title: "Race week", focus: "Light gym Monday and Wednesday only. Skip the gym and badminton on Friday.", expect: "Sleep, eat carbs and keep your routine. On Sunday you finish the race." }
];

export const PLYO: Record<string, string> = {
  A: "Pogo hops 2 × 10 · snap-down to stick 3 × 3 · countermovement jump to stick 2 × 3 · lateral line hops 2 × 6 each side (≈60 contacts)",
  B: "Pogo hops 2 × 15 · snap-down 3 × 3 · countermovement jump 3 × 3 + broad jump 2 × 2 · lateral line hops 2 × 8 each side (≈85 contacts)",
  C: "Pogo hops 2 × 10 · snap-down 2 × 3 · countermovement jump 2 × 3 (≈30 contacts)",
  POST: "Weeks 1–4: 80–100 moderate contacts (CMJ, broad jumps, lateral bounds, skater hops). Then add about 10–15% a week, up to 120–150. High-intensity work only from the power block."
};

export const POSTBLOCKS: Block[] = [
  { id: "rec", name: "Recovery week", from: new Date(2027, 0, 25), to: new Date(2027, 0, 31), range: "25 – 31 Jan", focus: "Walks, mobility and light upper sessions. No running for 5–7 days.", expect: "Stiff calves and quads for 2–4 days. You'll feel ready before your tendons are. Badminton can come back on Friday if your legs feel fine.", fuel: "Maintenance" },
  { id: "found", name: "Athletic foundation", from: POST, to: new Date(2027, 2, 14), range: "1 Feb – 14 Mar · deload 22–28 Feb", focus: "Two lower-body days. Moderate plyos twice a week. Upper body volume goes up. Deceleration drills start.", expect: "Jump numbers climb quickly in the first 3 weeks. Bulgarian split squat loads jump too, now that running isn't eating your recovery. A small calorie deficit means the scale moves down slowly.", fuel: "Small cut, about −300 kcal, to reach ~15–16% body fat" },
  { id: "power", name: "Power conversion", from: new Date(2027, 2, 15), to: new Date(2027, 4, 9), range: "15 Mar – 9 May · deloads 5–11 Apr, 3–9 May", focus: "Contrast pairs (a heavy lift then a jump), depth jumps, bounds, short sprints. Weighted pull-ups and dips. Freestanding handstand work. Half-court basketball once a week.", expect: "This is when you'll notice you're quicker on court. Your first freestanding handstand holds and dragon flag negatives usually come here.", fuel: "Lean gain, about +250 kcal, aiming for +0.25 kg a week" },
  { id: "mass", name: "Lean mass", from: new Date(2027, 4, 10), to: null, range: "From 10 May", focus: "Peak upper body volume. Power kept up with 1 plyo day and 1 strength day. Pick your next half marathon, this time with a time goal.", expect: "Steady size gains, about 0.25–0.5 kg of lean mass a month. Take waist and arm measurements monthly, not daily.", fuel: "Continue the lean gain while keeping your waist in check" }
];

/* ---------- exercise library ---------- */
export const X: Record<string, Exercise> = {
  wu_up: { n: "Upper warm-up", t: "warm", rx: "8 min · desk reset + wrists + scapular work", feel: "Wrists warm, shoulders loose, a light sweat at most.", cue: "Hip flexor stretch 45 s/side → 90/90 × 8 → open books × 6 → ankle rocks × 10 → wrist circles, palm lifts, finger and back-of-hand rocks × 10 → band pull-aparts × 15 → scapular pull-ups × 8 → scapular push-ups × 10.", why: "Sitting at a desk all day stiffens the hips and upper back. Handstands put a lot of load on the wrists, so they need warming up every time." },
  wu_lo: { n: "Lower warm-up", t: "warm", rx: "10 min · desk reset + calves + skips + pogo check", feel: "Ankles springy, glutes switched on, shins quiet.", cue: "Loosen your laces over the top of the foot → front-shin massage 60 s (thumb, ball or rolling pin on the strip outside the shin bone) → desk reset (4 min) → toe raises × 20 + heel walk 30 s → calf raises × 15 straight-knee and × 15 bent-knee → glute bridge × 10 with a 2 s hold → lunge with twist × 6/side → A-skips and ankle dribbles 2 × 15 m → pogo hops 2 × 10.", why: "The pogo hops double as a daily tendon check. If they hurt, go to Guardrails before you continue." },
  hs_main: { n: "Handstand block", t: "skill", rx: "12 min · your current Handstand phase (now: chest-to-wall 5 × 30–40 s + heel pulls 5 × 3)", feel: "Hard but calm. Shoulders pushing tall, ribs down, body in one line. End each hold while your line still looks clean.", cue: "Push the floor away · squeeze glutes · point the toes · eyes between the hands.", why: "A handstand is a yielding isometric. You get better at holding it by holding it, so it goes first while your nervous system is fresh." },
  hs_light: { n: "Handstand block (light)", t: "skill", rx: "8 min · kick-ups or tuck entries + 3 line holds", feel: "Playful and low effort. Badminton is tonight, so save your shoulders.", cue: "Same line cues. Quality kick-ups only; stop at the first sloppy one.", why: "Lots of short, easy practice builds balance faster than a few long, tired sessions." },
  pu_str: { n: "Pull-up, strict", t: "lift", rx: "5 × 3, +1 rep per set each week up to 5 × 5 · RIR 2 · rest 2.5 min", feel: "Every rep looks the same. The last rep slows a little but your chin clears easily.", cue: "Start from a dead hang · drive your elbows to your back pockets · chest to the bar · lower in 2 s.", why: "Pull-ups are your biggest weak point. Your lats build the V-taper and give the line tension that handstands and dragon flags need. At 5 × 5, add 2.5–5 kg (a dumbbell between your feet) and go back to 5 × 3." },
  pu_iso: { n: "Overcoming isometric: pull into the bar", t: "iso", rx: "3 × 5 s · maximum effort · rest 2 min", feel: "Shaking and all-out, but nothing moves. Five seconds feels long.", cue: "Feet on the step, elbows at 90°, pull as if you're trying to bend the bar. Keep breathing.", why: "Pulling against something that won't move recruits more muscle fibres than normal reps, with very little fatigue. It strengthens the 90° sticking point where your pull-ups fail." },
  pu_ecc: { n: "Pull-up eccentric", t: "lift", rx: "3 × 2 reps · 5 s lowering · rest 2 min", feel: "Your lats burn by second 3. Fight for every centimetre.", cue: "Jump or step to the top, then lower slowly to a dead hang. Stop doing these once you hit 10 strict reps.", why: "You can control more weight lowering than lifting, so eccentrics build strength quickly." },
  inc_db: { n: "Incline dumbbell press (30°)", t: "lift", rx: "3 × 6–8 · RIR 1–2 · rest 2.5 min", feel: "A deep stretch across your upper chest at the bottom. The last rep is a grind, but your form holds.", cue: "Elbows at about 45° · dumbbells come down to the top of your chest · pause for 1 s once the 25 kg dumbbells feel light.", why: "Builds the upper chest you asked for. Loading the muscle while it's stretched drives growth." },
  ohp_db: { n: "Seated dumbbell shoulder press", t: "lift", rx: "3 × 8–10 · RIR 1–2 · rest 2 min", feel: "Shoulders burning by rep 7, with no pinching at the top.", cue: "Forearms vertical · press slightly back so you finish over your ears · ribs down.", why: "Bent-arm pressing strength for the handstand, plus front and side delt size." },
  row_db: { n: "Single-arm dumbbell row", t: "lift", rx: "3 × 8–10 each arm · RIR 1 · rest 90 s", feel: "A long stretch at the bottom and a hard squeeze behind your ribs at the top.", cue: "Pull toward your hip, not your armpit · don't twist your torso.", why: "Back thickness and lat volume without loading your lower back." },
  dips: { n: "Dips, controlled", t: "lift", rx: "3 × 8–12 · RIR 2 · rest 2 min", feel: "A deep chest stretch at the bottom. No sharp pain at the front of the shoulder.", cue: "Lean slightly forward · shoulders down, away from your ears · 2 s down. At 3 × 12, hold a dumbbell between your feet.", why: "Chest and triceps size, plus support strength for parallette and ring skills later." },
  df_a: { n: "Dragon Flag session A", t: "skill", rx: "10 min · your current Dragon Flag phase (set by the week-1 test)", feel: "Lats and abs fully braced, lower back pressed into the bench. Shaking is fine; your hips piking is not.", cue: "Grip behind your head · squeeze the bench with your lats · ribs to hips · lower in slow motion.", why: "This is how you build the body tension that carries over to the handstand line. Sessions are at least 72 hours apart." },
  lat_pd: { n: "Lat pulldown", t: "lift", rx: "3 × 8–12 · RIR 1 · rest 2 min", feel: "A full stretch at the top (let your shoulders rise) and lats cramping at the bottom.", cue: "Wide or neutral grip · lean back slightly · pull to your upper chest.", why: "Lat volume close to failure, which you can't yet get from pull-ups." },
  bench: { n: "Flat barbell bench press", t: "lift", rx: "3 × 6–8 · RIR 1–2 · rest 2.5 min", feel: "Solid and controlled. The bar path is the same every rep.", cue: "Shoulder blades pulled back and down · feet planted · touch your lower chest. There are no safety pins, so use a spotter or stop at RIR 2.", why: "Replaces the decline bench. It's your heavy horizontal press for overall chest size." },
  row_c: { n: "Seated cable row", t: "lift", rx: "3 × 10–12 · RIR 1 · rest 90 s", feel: "Shoulder blades wrap forward, then pinch hard. Mid-back burning.", cue: "Chest up · let your shoulders reach forward at the stretch · pull your elbows past your ribs.", why: "Mid-back thickness, which helps posture after hours at a desk." },
  fly: { n: "Low-to-high cable fly", t: "lift", rx: "3 × 12–15 · RIR 1 · rest 90 s", feel: "A stretch across your chest at the start, and your upper chest squeezing as your hands meet at eye level.", cue: "Soft elbows locked in place · hug a barrel upward.", why: "Targets the upper chest, where growth is easiest to see." },
  sapd: { n: "Cable straight-arm pulldown", t: "lift", rx: "2 × 12–15 · RIR 1 · rest 60 s", feel: "All lat, no biceps. A burn under your armpits.", cue: "Arms long · hinge slightly forward · sweep the bar to your thighs.", why: "Straight-arm lat strength carries straight over to handstand balance and dragon flags." },
  lat_r: { n: "Lateral raise", t: "lift", rx: "3 × 12–20 · RIR 0–1 · rest 60 s", feel: "A deep burn in your side delts that forces you to stop.", cue: "Lead with your elbows · stop at shoulder height · slow on the way down.", why: "Side delts make your shoulders look wider. They recover fast, so you can take them close to failure." },
  arms_b: { n: "Overhead cable triceps extension + incline dumbbell curl", t: "lift", rx: "Superset 3 × 10–12 each · RIR 1 · rest 60 s", feel: "A deep triceps stretch behind your head, then a long biceps stretch on the incline. Arms pumped.", cue: "Elbows still · full range on both.", why: "Both work the arm muscles in their stretched position, which grows more muscle than heavy, short-range reps." },
  pike: { n: "Pike push-up (feet on the step)", t: "lift", rx: "3 × 6–10 · RIR 2 · rest 2 min", feel: "Your head travels forward of your hands, like an upside-down shoulder press.", cue: "Hips high · elbows at about 45° · your head and hands form a triangle at the bottom.", why: "Bent-arm pressing for the handstand, and the route to handstand push-ups." },
  pu_vol: { n: "Pull-up volume", t: "lift", rx: "4 × (your max − 2) · RIR 2 · rest 2 min", feel: "Crisp reps that stop well before they get ugly.", cue: "Same as Monday. Never go to failure.", why: "Practising often without hitting failure is the fastest way to raise your max reps." },
  fe_pu: { n: "Feet-elevated push-up", t: "lift", rx: "3 × 12–20 · RIR 1–2 · rest 90 s", feel: "Your upper chest and the front of your shoulders burning.", cue: "Body in one straight line · chest to the floor · full lockout.", why: "Your third chest session of the week without needing more weight, and it builds plank tension for handstands." },
  sa_pd: { n: "Kneeling single-arm cable pulldown", t: "lift", rx: "3 × 10–12 each arm · RIR 1 · rest 60 s", feel: "A big stretch overhead and a hard squeeze down by your hip.", cue: "Pull your elbow down to your pocket · lean slightly away from the cable.", why: "Builds lat width for the V-taper, one side at a time to fix imbalances." },
  lat_r4: { n: "Lateral raise", t: "lift", rx: "4 × 12–20 · RIR 0–1 · rest 60 s (drop set on the last)", feel: "Your side delts on fire by the last set.", cue: "Lead with your elbows · control the way down.", why: "Your second side-delt session of the week." },
  rdf: { n: "Rear-delt cable fly", t: "lift", rx: "3 × 15–20 · RIR 1 · rest 60 s", feel: "The back of your shoulders burning, and no upper-trap shrugging.", cue: "Arms wide · pull the handles apart · think 'hands to the walls'.", why: "Rear delts round out the shoulder from the side and balance all the pressing." },
  arms_c: { n: "EZ curl + dumbbell skull crusher", t: "lift", rx: "Superset 3 × 8–10 curl / 10–12 skull crusher · RIR 1–2 · rest 60 s", feel: "A heavy pump, with no elbow pain.", cue: "Curl without swinging · lower the dumbbells behind your head.", why: "Heavy enough to build size, but these rep ranges are easier on your elbows than your old 4–5 rep sets." },
  fp: { n: "Face pull + cable external rotation", t: "rec", rx: "2 × 15 each · RIR 2 · rest 45 s", feel: "Easy, controlled work deep in the back of the shoulder.", cue: "Pull to your forehead with thumbs pointing back · elbow pinned for the rotations.", why: "Protects your rotator cuff from badminton smashes and all the pressing." },
  plyo: { n: "Plyo block (gym floor)", t: "plyo", rx: "", feel: "Quiet, quick, springy contacts. Stop a set as soon as your landings get loud or slow.", cue: "Stiff ankles · land on the balls of your feet · stick every landing for 2 s.", why: "Trains the stretch-shortening cycle, so your tendons work like springs. Badminton already does a lot of this, so the dose stays small. Never on the cemented track." },
  mtp: { n: "Strap mid-thigh pull (overcoming isometric)", t: "iso", rx: "3 × 5 s · 90% effort · rest 2 min", feel: "Your whole body locks up. Legs and back shake, and nothing moves.", cue: "Stand on a strap or belt, hands at mid-thigh, back flat · push the floor away rather than yanking.", why: "Lets you train maximum leg force with no rack and very little fatigue, which suits a block where running comes first." },
  bss: { n: "Bulgarian split squat", t: "lift", rx: "3 × 6–8 each leg · RIR 2 · rest 2 min", feel: "Your front glute and quad working hard, with a stretch in the back hip flexor.", cue: "Rear foot on the bench · front shin slightly forward · drop straight down · drive through your whole foot.", why: "Your main lower-body strength lift without a rack. Single-leg strength carries over to cutting and running." },
  rdl: { n: "Barbell Romanian deadlift", t: "lift", rx: "3 × 6–8 · RIR 2 · rest 2 min", feel: "A strong hamstring stretch. Your lower back holds firm and never rounds.", cue: "Hips back · bar slides down your thighs · stop just below the knees · squeeze your glutes to stand.", why: "Strong hamstrings protect you when sprinting and decelerating. It's done from the floor, so no rack is needed." },
  sol: { n: "Soleus isometric hold", t: "iso", rx: "4 × 30–45 s · heavy · rest 90 s", feel: "A deep, heavy burn low in the calf, but never in the shin bone.", cue: "Seated with your knee bent, heel just off the step, a dumbbell or barbell on your knee · hold your heel slightly raised.", why: "The soleus takes several times your bodyweight on every running stride. A stronger soleus takes load off your shin, which matters for your right shin." },
  slcr: { n: "Single-leg calf raise (straight knee)", t: "lift", rx: "3 × 10–12 each leg · 3 s up / 3 s down · RIR 1 · rest 60 s", feel: "A burn along the whole calf and Achilles, the same on both legs.", cue: "Full range: heel below the step, then up onto your big toe · hold a dumbbell in the same-side hand.", why: "Slow, heavy reps make the Achilles stiffer and more resilient. Target 25 or more reps each leg." },
  tib: { n: "Tibialis raise + heel walk", t: "rec", rx: "3 × 20 slow reps + heel walk 30 s · rest 45 s", feel: "A burn down the front of your shin.", cue: "Heels about 30 cm from the wall · lift your toes as high as you can.", why: "Your burning is in the front-outer shin muscle that lifts the foot. Making it stronger is the main long-term fix, so it now gets 3 sets and appears on your daily must-dos too." },
  cop: { n: "Copenhagen plank (short lever)", t: "iso", rx: "2 × 20 s each side · rest 45 s", feel: "Your inner thigh working hard on the top leg.", cue: "Knee on the bench · hips in line with your body.", why: "Protects the groin during wide badminton lunges and lateral cuts." },
  run_e: { n: "Easy run", t: "run", rx: "", feel: "Conversational, about 4–5/10 effort. Shin stiffness stays at 3/10 or below.", cue: "Run-walk from the first minute, before any burning · relaxed toes, quiet flat landings under your hips · steps about 5% quicker · soft ground over cement where you can · burning above 3/10: walk 2 min, then run again · if it returns within 1 min, walk the rest.", why: "Builds your aerobic engine and tissue tolerance without blunting your strength gains. Do it right after lifting, not before." },
  airplane: { n: "Hip airplanes", t: "rec", rx: "2 × 5 each side", feel: "Wobbly balance, with your standing glute firing.", cue: "Stand on one leg · rotate your pelvis open and closed slowly.", why: "Hip control for landing and cutting. A desk job weakens this." },
  df_b: { n: "Dragon Flag session B", t: "skill", rx: "10 min · your current Dragon Flag phase", feel: "The same tension as session A. Stop at the first rep where your hips pike.", cue: "Hollow body first, then lengthen the lever.", why: "At least 72 hours after session A, so the lats and core arrive fresh." },
  couch: { n: "Couch stretch", t: "rec", rx: "60 s each side", feel: "A strong stretch at the front of your hip, with no pain.", cue: "Back knee against the wall · squeeze your glute · stay upright.", why: "Opens the hip flexors that sitting shortens, so you stop overstriding." },
  long: { n: "Long run (run-walk)", t: "run", rx: "", feel: "Easy the whole way, about 7:15–7:45 per km. The distance counts walking too: time on feet is the goal.", cue: "Run-walk from the very first minute · relaxed toes, quiet landings · burning above 3/10: walk 2 min, then go again · if it returns within 1 min, walk the rest · water every 20–25 min · eat something every 35–40 min after 45 min.", why: "Walk breaks taken before the shin muscle tires let it recover, so you can cover the full distance. Move up a ratio only when the burning starts later than the week before." },
  cool: { n: "Cool-down + shin check", t: "rec", rx: "5 min walk · front-shin massage 90 s · kneeling shin stretch 30 s · note the minute burning started", feel: "Legs heavy but no single sore spot.", cue: "Log your shin colour above. Write down the minute the burning started today.", why: "If the burning starts later each week, the muscle is adapting. If it starts at the same minute for 2–3 weeks despite the fixes, or you get numbness on top of the foot or foot slap, see a sports physio." },
  rest: { n: "Recovery buff", t: "rec", rx: "8,000+ steps · 10 min mobility · 130–150 g protein · 7.5–8 h sleep", feel: "Bored, fresh and a little restless. That's the point.", cue: "Couch stretch, wrist circles, thoracic opener. No bonus workouts.", why: "Training only stresses the body. You actually get stronger during recovery." },
  bad: { n: "Badminton (evening)", t: "plyo", rx: "Competitive singles", feel: "Count this as a high-intensity plyometric session.", cue: "Warm up properly with split-steps and lunges. If you play more than 2 hours, halve tomorrow's leg work.", why: "Lunges, jumps and split-steps load your shins and Achilles heavily. That's why the gym plyo dose stays small." },
  rplyo: { n: "Reactive plyo", t: "plyo", rx: "60–100 contacts · lateral bounds to stick, skater hops, single-leg pogos, drop and stick from the step (depth drops from week 5)", feel: "Explosive, but with a soft, quiet catch on every landing.", cue: "Stick every landing for 2 s · knees track over your toes.", why: "Fast, single-leg ground contacts are what court sports demand." },
  decel: { n: "Deceleration and cutting drills", t: "plyo", rx: "4 × 3 each side · rest 60 s", feel: "Short, hard stops with your hips low and chest up.", cue: "Sprint 5 m, stop in 3 steps, then add 45° and 90° cuts.", why: "Most court injuries happen when stopping, not accelerating. This prepares you for basketball." },
  ssiso: { n: "Split-squat isometric hold", t: "iso", rx: "3 × 30 s each leg · heavy dumbbells · rest 60 s", feel: "Your quad shaking with your front knee at 90°.", cue: "Torso tall · front knee over your toes.", why: "Builds tendon stiffness around the knee. Use it for 2 weeks if your knee ever gets cranky on Bulgarian split squats." },
  stepup: { n: "Dumbbell step-up", t: "lift", rx: "3 × 8 each leg · RIR 2 · rest 90 s", feel: "Your front leg does all the work, with a powerful drive up.", cue: "Don't push off the bottom foot.", why: "Single-leg power that carries over to jumping and sprinting." },
  ham: { n: "Sliding hamstring curl or Nordic", t: "lift", rx: "3 × 6–8 sliding (or Nordic 3 × 4) · RIR 2 · rest 90 s", feel: "Your hamstrings cramping as you lower slowly.", cue: "Nordic: anchor your feet under a loaded barbell on a pad · lower as slowly as you can.", why: "Nordics cut hamstring strain risk by about half in sprint sports." },
  pallof: { n: "Pallof press", t: "iso", rx: "2 × 10 each side · rest 45 s", feel: "Your core resisting being twisted.", cue: "Press the cable straight out and hold for 2 s.", why: "Teaches your core to resist rotation when cutting." },
  intv: { n: "Intervals or tempo", t: "run", rx: "Warm up 10 min → 6 × 400 m at 5K effort with 90 s jog recovery → cool down 5 min (or half-court basketball)", feel: "Hard but repeatable. The last rep should be as fast as the first.", cue: "Relaxed shoulders · quick feet.", why: "Keeps your running fitness up after the race without needing much volume." },
  race: { n: "RACE: Half marathon 21.1 km", t: "run", rx: "Run-walk at the ratio you've reached (aim for 4:1) from km 1 at 7:15–7:45 per km · expected finish 2:35–2:50", feel: "The first 10 km should feel too easy. The middle feels steady. The last 5 km is where you finish strong.", cue: "Nothing new today · fuel every 35–40 min after 45 min · water at every station · check the cut-off time.", why: "Goal: finish in one piece. You've done the work." },
  pre: { n: "Pre-season checks", t: "rec", rx: "Do these today", feel: "Quick admin. Each one prevents a problem later.", cue: "1) 10 single-leg hops on your right leg: does one spot on the bone hurt? 2) Press along your shin and score it 0–10 3) Check your Jogflow shoes: more than ~500 km means replace them 4) Confirm the race date and cut-off 5) Read 'Why it works'.", why: "A bone stress injury needs to be ruled out before you triple your running." }
};

export const SESS: Record<string, { name: string; sub: string; steps: string[] }> = {
  UA: { name: "Upper A", sub: "Strength and skill", steps: ["wu_up", "hs_main", "pu_str", "pu_iso", "pu_ecc", "inc_db", "ohp_db", "row_db", "dips", "df_a"] },
  UB: { name: "Upper B", sub: "Hypertrophy · badminton tonight", steps: ["wu_up", "hs_light", "lat_pd", "bench", "row_c", "fly", "sapd", "lat_r", "arms_b", "bad"] },
  UC: { name: "Upper C", sub: "Shoulders, V-taper and arms · badminton tonight", steps: ["wu_up", "pike", "pu_vol", "fe_pu", "sa_pd", "lat_r4", "rdf", "arms_c", "fp", "bad"] },
  LA: { name: "Lower A", sub: "One session: lifts → easy run → calf and shin work", steps: ["wu_lo", "plyo", "mtp", "bss", "rdl", "cop", "run_e", "sol", "slcr", "tib"] },
  LB: { name: "Lower B", sub: "Reactive work, single-leg strength and an easy run", steps: ["wu_lo", "rplyo", "decel", "ssiso", "stepup", "ham", "sol", "tib", "pallof", "run_e"] },
  TH: { name: "Easy run + durability", sub: "A low day to keep the shins happy", steps: ["wu_lo", "run_e", "sol", "tib", "airplane", "df_b", "couch"] },
  LR: { name: "Long run", sub: "The key session of the race block", steps: ["wu_lo", "long", "cool"] },
  RQ: { name: "Run quality", sub: "Intervals or basketball", steps: ["wu_lo", "intv", "cool"] },
  RS: { name: "Rest day", sub: "Recovery buff: logging it keeps your streak", steps: ["rest"] },
  RACE: { name: "Race day", sub: "The final boss", steps: ["race", "cool"] },
  PRE: { name: "Pre-season", sub: "Day 0: tomorrow the season starts", steps: ["pre", "rest"] },
  LAT: { name: "Lower A (taper)", sub: "Isometrics and calves only", steps: ["wu_lo", "plyo", "mtp", "run_e", "sol", "slcr", "tib"] },
  L8: { name: "Shake-out run", sub: "Race week: keep it short and sharp", steps: ["wu_lo", "run_e", "sol", "tib"] },
  REC: { name: "Recovery", sub: "Walks and mobility. No running.", steps: ["rest", "couch"] }
};

// Run-walk ratio for a date: 2:1 to start, 3:1 from 27 Dec, 4:1 from 10 Jan,
// each step only if the shin burning started later than the week before.
export function RW(d?: Date) {
  const x = d ? strip(d) : strip(new Date());
  return x < new Date(2026, 11, 27) ? "2:1 (2 min run, 1 min walk)"
    : x < new Date(2027, 0, 10) ? "3:1 if the burning started later last week, else stay 2:1"
    : "4:1 if the burning started later last week, else stay at your ratio";
}

// Daily must-dos: small habits ticked every day, rest days too (+5 XP each,
// +25 XP for the full list). Stored per day as DayLog.must (ids below).
export const MUST: [string, string, string][] = [
  ["tib", "Shin armour", "Tibialis raises 3 × 20 + heel walk 30 s"],
  ["release", "Front-shin release", "Massage 60–90 s + kneeling shin stretch 30 s"],
  ["soleus", "Soleus wall hold", "2 × 30 s, bent knee"],
  ["couch", "Couch stretch", "60 s each side"],
  ["desk", "Desk breaks", "Stand every 45–60 min: 10 calf raises + 30 s hip flexor stretch"],
  ["steps", "8,000+ steps", "Easy walking counts"],
  ["protein", "Protein 130–150 g", "4 meals of 30–40 g"],
  ["creatine", "Creatine 3–5 g", "Any time of day"],
  ["sleep", "Sleep 7.5–8 h", "Lights out on time tonight"]
];

export const RACEWEEK = ["UA", "LA", "UB", "TH", "UC", "RS", "LR"];
export const POSTWEEK = ["LA", "UA", "UB", "LB", "UC", "RQ", "RS"];
export const RECWEEK = ["REC", "UA", "UB", "REC", "UC", "REC", "RS"];

const ok = (bold: string, text: string): Mod => ({ tone: "ok", bold, text });

// The day's mission: which session, the week/block label, and any modifiers
// (deload, boss test day, taper, race week, strides, peak, post-race deloads).
export function mission(input: Date): Ctx {
  const d = strip(input);
  const ctx: Ctx = { sid: "PRE", label: "Pre-season", date: d, mods: [], run: null, plyo: null };
  if (d < START) return ctx;
  const wi = Math.floor(daysBetween(START, d) / 7);
  const dow = (d.getDay() + 6) % 7;
  if (wi < 8) {
    const W = WEEKS[wi];
    ctx.week = W;
    ctx.label = "Week " + W.n + " · " + W.title;
    ctx.sid = RACEWEEK[dow];
    if (ctx.sid === "LA") { ctx.run = W.tue; ctx.plyo = W.plyo; }
    if (ctx.sid === "TH") ctx.run = W.thu;
    if (ctx.sid === "LR") ctx.run = W.sun;
    if (W.deload) ctx.mods.push(ok("Deload week.", "Do 60% of your usual sets at the same weights. Retest pull-ups and single-leg calf raises this week."));
    if (W.n === 1 && ["UA", "LA", "TH"].includes(ctx.sid)) ctx.mods.push(ok("Boss test day.", "Your week-1 tests for today are on the Boss tests tab. Leave 3 reps in the tank on everything else."));
    if (W.taper) {
      if (ctx.sid === "LA") ctx.sid = "LAT";
      if (["UA", "UB", "UC"].includes(ctx.sid)) ctx.mods.push(ok("Taper.", "Cut 1 set from every lift (about −30%). Keep the weights the same."));
    }
    if (W.race) {
      if (ctx.sid === "LA") { ctx.sid = "L8"; ctx.run = 3; ctx.mods.push(ok("Race week.", "3 km easy plus 4 relaxed strides. No lower-body lifting.")); }
      if (ctx.sid === "TH") { ctx.sid = "L8"; ctx.run = 3; }
      if (["UA", "UB"].includes(ctx.sid)) ctx.mods.push(ok("Race week.", "Do half your usual sets. Wednesday badminton is casual and 45 min at most."));
      if (ctx.sid === "UC") { ctx.sid = "RS"; ctx.mods.push(ok("No gym and no badminton today.", "Lay out your race kit and eat carbs.")); }
      if (ctx.sid === "LR") ctx.sid = "RACE";
    }
    if (W.strides && ctx.sid === "TH") ctx.mods.push(ok("Strides:", "after the run, do 4 × 20 s relaxed and fast on a flat surface, walking back between each."));
    if (W.peak && ctx.sid === "LR") ctx.mods.push(ok("Peak long run.", "14 km. If your shin has been green all week, go to 16 km. Practise your race fuel."));
  } else if (d < POST) {
    ctx.sid = RECWEEK[dow];
    ctx.label = "Recovery week";
    if (["UA", "UB", "UC"].includes(ctx.sid)) ctx.mods.push(ok("Recovery week.", "Do 60% of your usual sets. Badminton only on Friday, and only if your legs feel fine."));
  } else {
    ctx.sid = POSTWEEK[dow];
    const b = POSTBLOCKS.find((b) => d >= b.from && (!b.to || d <= b.to));
    ctx.block = b;
    const bw = Math.floor(daysBetween(POST, d) / 7) + 1;
    ctx.label = (b ? b.name : "Post-race") + " · week " + bw;
    if (ctx.sid === "LA") ctx.plyo = "POST";
    if (ctx.sid === "LB") ctx.run = 4.5;
    const dl: [Date, Date][] = [
      [new Date(2027, 1, 22), new Date(2027, 1, 28)],
      [new Date(2027, 3, 5), new Date(2027, 3, 11)],
      [new Date(2027, 4, 3), new Date(2027, 4, 9)]
    ];
    if (dl.some(([a, z]) => d >= a && d <= z)) ctx.mods.push(ok("Deload week.", "Do 60% of your usual sets at the same weights. Boss tests are due this week."));
  }
  return ctx;
}

// Days with a run get the "Run rule" reminder on Today.
export const runRule = (ctx: { sid: string; run: number | string | null }) => ctx.run != null || ["LR", "RQ", "L8", "TH", "LB"].includes(ctx.sid);

// The session's steps with the day's run distance and plyo dose filled in,
// adjusted by your latest boss-test results (pull-up volume, weighted dips,
// extra calf sets, Dragon Flag phase, next Handstand phase).
export function stepsFor(ctx: { sid: string; run: number | string | null; plyo: string | null; date?: Date }, tests: QuestState["tests"] = {}): Step[] {
  const LAST = (k: string) => {
    const a = tests[k] || [];
    return a.length ? a[a.length - 1].v : null;
  };
  let ids = SESS[ctx.sid].steps.slice();
  if (ctx.sid === "LA" && ctx.run == null) ids = ids.filter((i) => i !== "run_e");
  if (ctx.plyo === "none") ids = ids.filter((i) => i !== "plyo");
  const pu = LAST("pullups");
  if (pu != null && pu >= 10) ids = ids.filter((i) => i !== "pu_ecc");
  return ids.map((id) => {
    const e: Step = { id, ...X[id] };
    if (id === "plyo") e.rx = PLYO[ctx.plyo || "A"];
    if (id === "run_e") e.rx = (ctx.run ? ctx.run + " km" : "4–5 km") + " · run-walk " + RW(ctx.date) + " · easy, about 7:15–7:45 per km";
    if (id === "long") e.rx = (ctx.run || "—") + " km including walking · run-walk " + RW(ctx.date) + " · about 7:15–7:45 per km";
    if (id === "run_e" && (ctx.sid === "LA" || ctx.sid === "LAT" || ctx.sid === "LB")) e.rx += " · straight after the lifts, before the calf work";
    if (id === "pu_vol" && pu != null) e.rx = "4 × " + Math.max(1, pu - 2) + " (your tested max " + pu + " − 2) · RIR 2 · rest 2 min";
    if (id === "dips") {
      const dp = LAST("dips");
      if (dp != null && dp >= 20) e.rx = "3 × 8–12 holding a 5 kg dumbbell between your feet · RIR 2 · rest 2 min (you tested " + dp + " bodyweight reps)";
    }
    if (id === "slcr") {
      const r = LAST("calf_r"), l = LAST("calf_l");
      if (r != null && l != null) {
        const lo = Math.min(r, l), gap = Math.abs(r - l) / Math.max(r, l, 1);
        if (lo < 20 || gap > 0.1) e.rx = "4 sets: weaker leg first, plus 1 extra set on it · 10–12 reps, 3 s up / 3 s down · RIR 1 (test: R " + r + ", L " + l + ")";
        else if (lo >= 25) e.rx = "3 × 10–12 each leg, holding a heavier dumbbell · 3 s up / 3 s down · RIR 1 (test passed: R " + r + ", L " + l + ")";
      }
    }
    if (id === "df_a" || id === "df_b") {
      const h = LAST("df_hollow");
      if (h != null) e.rx = "10 min · Dragon Flag Phase " + (h < 45 ? "1 (hollow body and pelvic control)" : "2 (tuck flag), or Phase 3 if you managed 5 controlled tuck negatives") + " · hollow test " + h + " s";
    }
    if (id === "hs_main") {
      const c = LAST("hs_ctw");
      if (c != null && c >= 60) e.rx = "12 min · you passed 60 s chest-to-wall: move to Handstand Phase 3 (tuck and scissor entries) + 2 × 45 s line holds";
    }
    return e;
  });
}

/* ---------- state, XP, levels, badges ---------- */
export type DayLog = { sid: string; done: number[]; total?: number; shin?: "" | "g" | "a" | "r"; must?: string[] };
// food: servings eaten per day ({ "2026-12-13": { egg: 2, whey: 1 } }); custom: foods Yash added.
export type QuestState = { log: Record<string, DayLog>; tests: Record<string, { d: string; v: number }[]>; food?: Record<string, Record<string, number>>; custom?: Food[] };
export const EMPTY: QuestState = { log: {}, tests: {}, food: {}, custom: [] };

export const LEVELS: [number, string][] = [
  [0, "Rookie"], [300, "Bench warmer"], [800, "Starter"], [1500, "Varsity"], [2500, "Pro"],
  [4000, "All-Star"], [6000, "MVP"], [8500, "Hall of Fame"], [12000, "Hybrid Legend"]
];

export function dayComplete(S: QuestState, k: string) {
  const L = S.log[k];
  if (!L || !L.sid || !SESS[L.sid]) return false;
  return (L.done || []).length >= (L.total || SESS[L.sid].steps.length);
}
export function xpOf(S: QuestState) {
  let x = 0;
  for (const k in S.log) {
    const L = S.log[k];
    x += (L.done || []).length * 10;
    if (dayComplete(S, k)) x += 50;
    if (L.shin) x += 5;
    const mu = (L.must || []).length;
    x += mu * 5;
    if (mu >= MUST.length) x += 25;
  }
  for (const k in S.food || {}) if (Object.keys(S.food![k]).length) x += 15;
  for (const t in S.tests) x += (S.tests[t] || []).length * 100;
  return x;
}
export function levelOf(x: number) {
  let i = 0;
  while (i + 1 < LEVELS.length && x >= LEVELS[i + 1][0]) i++;
  return i;
}
export const bestOf = (S: QuestState, k: string) => {
  const a = S.tests[k] || [];
  return a.length ? Math.max(...a.map((e) => e.v)) : null;
};
export function badgesOf(S: QuestState) {
  const ks = Object.keys(S.log);
  const done = ks.filter((k) => dayComplete(S, k));
  const rest = done.filter((k) => S.log[k].sid === "RS").length;
  const green = ks.filter((k) => S.log[k].shin === "g").length;
  let fullWeek = false;
  for (let w = 0; w < 30; w++) {
    const ds = Array.from({ length: 7 }, (_, i) => key(addD(START, w * 7 + i)));
    if (ds.every((k) => dayComplete(S, k))) { fullWeek = true; break; }
  }
  return [
    { m: "1", n: "First rep", d: "Complete your first full session.", on: done.length >= 1 },
    { m: "7", n: "Perfect week", d: "Complete every day of one week, rest day included.", on: fullWeek },
    { m: "R", n: "Recovery buff", d: "Log 4 rest days properly.", on: rest >= 4 },
    { m: "S", n: "Iron shins", d: "Log 14 green shin days.", on: green >= 14 },
    { m: "10", n: "Double digits", d: "10 strict pull-ups.", on: (bestOf(S, "pullups") || 0) >= 10 },
    { m: "60", n: "Wall master", d: "60 s chest-to-wall handstand.", on: (bestOf(S, "hs_ctw") || 0) >= 60 },
    { m: "21", n: "Finisher", d: "Complete the race day mission.", on: done.some((k) => S.log[k].sid === "RACE") },
    { m: "HS", n: "Free balance", d: "15 s freestanding handstand.", on: (bestOf(S, "hs_free") || 0) >= 15 }
  ];
}

/* ---------- boss tests ---------- */
export const TESTS: { k: string; n: string; u: string; base: number | null; t1: number | null; t2: number | string; how: string }[] = [
  { k: "pullups", n: "Strict pull-ups", u: "reps", base: 5, t1: 10, t2: 15, how: "1 set, dead hang to chest, no kipping. Test on Monday after the warm-up." },
  { k: "dips", n: "Bodyweight dips", u: "reps", base: 16, t1: 20, t2: 25, how: "Shoulders below your elbows on every rep. Rest 3 min after the pull-up test." },
  { k: "hs_ctw", n: "Chest-to-wall handstand", u: "s", base: 35, t1: 60, t2: 60, how: "One hold, timed until your line breaks." },
  { k: "hs_free", n: "Freestanding handstand", u: "s", base: 0, t1: 3, t2: 20, how: "Best of 5 kick-ups." },
  { k: "df_hollow", n: "Hollow body hold", u: "s", base: null, t1: 60, t2: 60, how: "Under 45 s: Dragon Flag Phase 1. 45 s or more: Phase 2." },
  { k: "calf_r", n: "Single-leg calf raises (right)", u: "reps", base: null, t1: 25, t2: 30, how: "On the step, straight knee, 1 s up / 1 s down, until failure." },
  { k: "calf_l", n: "Single-leg calf raises (left)", u: "reps", base: null, t1: 25, t2: 30, how: "Keep it within 10% of the right leg." },
  { k: "broad", n: "Broad jump", u: "cm", base: null, t1: null, t2: "+8%", how: "Best of 3, stick the landing. Retest on 9 May." },
  { k: "longrun", n: "Longest run", u: "km", base: 6, t1: 21.1, t2: 21.1, how: "Add it here after each long run." },
  { k: "bw", n: "Body weight", u: "kg", base: 73, t1: 73, t2: 76, how: "Morning, after the toilet, average of 3 days. Holding steady until the race." }
];

/* ---------- fuel ---------- */
// One food per serving: [id, name, serving, kcal, protein g, carbs g, fat g].
export type Food = [string, string, string, number, number, number, number];
export const FOODS: [string, Food[]][] = [
  ["Carbs", [
    ["potato", "Boiled potato", "1 medium, 150 g", 130, 3, 30, 0],
    ["sweetpot", "Boiled sweet potato", "1 medium, 150 g", 130, 2, 30, 0],
    ["oats", "Oats (dry)", "50 g", 190, 7, 33, 3.5],
    ["poha", "Poha (cooked)", "100 g", 150, 3, 25, 4],
    ["roti", "Roti / chapati", "1 medium", 110, 3, 22, 1],
    ["rice", "Rice (cooked)", "1 cup, 150 g", 195, 4, 43, 0.5],
    ["bread", "Bread / toast", "1 slice", 75, 3, 13, 1],
    ["honey", "Honey", "1 tbsp", 60, 0, 17, 0]
  ]],
  ["Protein", [
    ["whey", "Whey protein", "1 scoop", 120, 24, 3, 1.5],
    ["egg", "Egg, whole", "1 large", 72, 6, 0.5, 5],
    ["chicken", "Grilled chicken", "100 g cooked", 175, 29, 2, 5],
    ["dal", "Dal (cooked, with tadka)", "1 katori, 150 g", 150, 8, 20, 4],
    ["paneer", "Paneer", "100 g", 265, 18, 3, 20],
    ["curd", "Curd / dahi", "200 g", 120, 7, 9, 6],
    ["milk", "Milk (toned)", "250 ml", 150, 8, 12, 7.5],
    ["fish", "Fish", "100 g cooked", 140, 22, 0, 5],
    ["soya", "Soya chunks (dry)", "30 g", 105, 16, 10, 0.2]
  ]],
  ["Fruit", [
    ["banana", "Banana", "1 medium", 105, 1, 27, 0.4],
    ["apple", "Apple", "1 medium", 95, 0.5, 25, 0.3],
    ["orange", "Orange", "1 medium", 62, 1, 15, 0.2],
    ["guava", "Guava", "1 medium, 100 g", 68, 2.5, 14, 1],
    ["pomegranate", "Pomegranate", "1 cup arils", 145, 3, 33, 2],
    ["dates", "Dates", "3 small", 70, 0.5, 18, 0]
  ]],
  ["Fats and extras", [
    ["almonds", "Almonds", "10 pieces", 80, 3, 3, 7],
    ["walnuts", "Walnuts", "15 g, ~4 halves", 98, 2, 2, 10],
    ["nuts", "Mixed nuts", "30 g handful", 180, 5, 6, 15],
    ["pb", "Peanut butter", "1 tbsp", 95, 4, 3, 8],
    ["chia", "Chia seeds", "1 tbsp", 58, 2, 5, 3.7],
    ["ghee", "Ghee / oil", "1 tsp", 45, 0, 0, 5]
  ]],
  ["Veg", [
    ["sabzi", "Sabzi (cooked veg)", "1 katori, 150 g", 100, 3, 12, 5],
    ["broccoli", "Broccoli (raw weight)", "100 g", 34, 2.8, 6.6, 0.4],
    ["salad", "Salad", "1 plate", 30, 1.5, 6, 0]
  ]],
  ["Drinks and fuel", [
    ["osmo", "Electrolyte drink (approx.)", "1 sachet", 30, 0, 8, 0],
    ["gel", "Energy gel", "1 gel", 100, 0, 25, 0],
    ["juice", "Fruit juice", "250 ml", 115, 1, 27, 0],
    ["tea", "Chai with sugar", "1 cup", 90, 2, 13, 3]
  ]]
];

// Quick-add meals: servings of each food id.
export const MEALS: [string, Record<string, number>][] = [
  ["Breakfast · potato + eggs", { potato: 2, egg: 2, whey: 2 }],
  ["Breakfast · oats smoothie", { oats: 2, banana: 1, whey: 2, milk: 1 }],
  ["Breakfast · overnight oats", { oats: 2, chia: 2, whey: 2, milk: 1 }],
  ["Breakfast · poha + eggs", { poha: 2, egg: 2, whey: 2 }],
  ["Lunch · chicken + potato", { chicken: 2, potato: 2 }],
  ["Dinner · dal + eggs + whey", { dal: 2, egg: 4, whey: 1 }],
  ["Dinner (suggested) · dal + rotis + curd", { dal: 2, roti: 2, egg: 2, curd: 1, sabzi: 1 }]
];

export function foodIndex(custom: Food[] = []) {
  const m: Record<string, Food> = {};
  FOODS.forEach((g) => g[1].forEach((f) => (m[f[0]] = f)));
  custom.forEach((f) => (m[f[0]] = f));
  return m;
}
export type Macros = { kcal: number; p: number; c: number; f: number };
export function fTotals(S: QuestState, k: string): Macros {
  const idx = foodIndex(S.custom);
  const day = (S.food || {})[k] || {};
  const t = { kcal: 0, p: 0, c: 0, f: 0 };
  for (const id in day) {
    const f = idx[id];
    if (!f) continue;
    const q = day[id];
    t.kcal += f[3] * q; t.p += f[4] * q; t.c += f[5] * q; t.f += f[6] * q;
  }
  return t;
}
// Daily targets: rest days (Rest day, Recovery) are lighter than training days.
export function fTarget(d: Date): Macros & { rest: boolean } {
  const sid = mission(d).sid;
  const rest = sid === "RS" || sid === "REC";
  return rest ? { kcal: 2400, p: 140, c: 290, f: 75, rest: true } : { kcal: 2700, p: 150, c: 350, f: 75, rest: false };
}
export function verdict(t: Macros, T: Macros) {
  if (t.kcal < 1) return "Nothing logged yet. Tap a meal below or use + on each food.";
  const gap = Math.round(T.kcal - t.kcal), out: string[] = [];
  if (gap > 300) out.push(gap + " kcal under target. Easy fixes: 2 rotis (+220), 1 cup rice (+195) or a handful of nuts (+180).");
  else if (gap < -300) out.push(-gap + " kcal over target. That's fine on hard days. On a rest day, go lighter tomorrow.");
  else out.push("Calories on target.");
  if (t.p < T.p - 20) out.push("Protein low: add curd, eggs or 1 scoop of whey.");
  if (t.p > T.p + 40) out.push("Protein well above what you need: swap a scoop of whey for carbs.");
  if (t.c < T.c - 60) out.push("Carbs low for your training load: add rice, roti or fruit.");
  if (t.f < 45) out.push("Fat low: add nuts, peanut butter or ghee.");
  return out.join(" ");
}
// Adds (or removes, with a negative d) servings of a food on day k; returns a new state.
export function addFood(S: QuestState, k: string, id: string, d: number): QuestState {
  const food = { ...(S.food || {}) };
  const day = { ...(food[k] || {}) };
  const q = Math.max(0, Math.round(((day[id] || 0) + d) * 100) / 100);
  if (q) day[id] = q; else delete day[id];
  if (Object.keys(day).length) food[k] = day; else delete food[k];
  return { ...S, food };
}

// Weight of one serving, so any amount can be logged in grams (or ml). Taken from the
// serving text when it states one ("1 cup, 150 g"); otherwise a standard weight for
// count-based foods. Foods without either (a sachet, a plate) are logged in servings,
// fractions allowed.
const STD_G: Record<string, number> = {
  roti: 40, bread: 30, honey: 21, whey: 30, egg: 50, banana: 120, apple: 180, orange: 130,
  pomegranate: 175, dates: 24, almonds: 12, pb: 16, chia: 12, ghee: 5, tea: 150
};
export function servingWeight(f: Food): { g: number; unit: "g" | "ml"; std: boolean } | null {
  const m = /(\d+(?:\.\d+)?)\s*(g|ml)\b/.exec(f[2]);
  if (m) return { g: parseFloat(m[1]), unit: m[2] as "g" | "ml", std: false };
  if (STD_G[f[0]]) return { g: STD_G[f[0]], unit: f[0] === "tea" ? "ml" : "g", std: true };
  return null;
}
// Sets the servings of a food on day k to an exact amount (0 removes it).
export function setFood(S: QuestState, k: string, id: string, q: number): QuestState {
  const cur = (S.food || {})[k]?.[id] || 0;
  return addFood(S, k, id, q - cur);
}
export const fmtQ = (q: number) => String(Math.round(q * 100) / 100);
