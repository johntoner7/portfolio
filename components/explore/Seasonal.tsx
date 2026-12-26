/*
 * Seasonal easter eggs for the room. All of it is scenery: nothing here is
 * registered as tappable, so it never takes a click from the exhibits.
 */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { isChristmas, season } from "@/lib/season";
import { DESK, RECORD_CABINET, ROOM_X, ROOM_Z, SHELF, SHELF_UNIT_X, WINDOW } from "./roomLayout";

type Vec = [number, number, number];

/** the empty corner right of the window, past the end of the sofa */
export const CORNER = { x: ROOM_X - 0.4, z: -ROOM_Z + 0.4 };

/** colours for the string of fairy lights, or null to leave them warm white */
export const FAIRY_PALETTE: string[] | null = isChristmas
  ? ["#ff4a3d", "#3fd16b", "#ffc23d", "#4aa8ff"]
  : season === "halloween"
    ? ["#ff7a1a", "#a45cff"]
    : null;

/* ------------------------------------------------------------ christmas ---- */

/** three stacked cones: [base radius, height, height of its foot] */
const TIERS: Vec[] = [
  [0.34, 0.46, 0.18],
  [0.27, 0.42, 0.44],
  [0.19, 0.36, 0.7],
];
const BAUBLES = ["#c8352c", "#d9a93a", "#3b6fc4", "#e8e2d4"];

function Tree() {
  // hung in a spiral round each tier, a hair proud of its surface
  const baubles = useMemo(
    () =>
      TIERS.flatMap(([radius, height, foot], tier) =>
        Array.from({ length: 9 - tier * 2 }, (_, i) => {
          const up = 0.12 + 0.5 * ((i % 3) / 3);
          const angle = (i / (9 - tier * 2)) * Math.PI * 2 + tier;
          const r = radius * (1 - up) + 0.008;
          return [Math.cos(angle) * r, foot + height * up, Math.sin(angle) * r] as Vec;
        }),
      ),
    [],
  );

  return (
    <group position={[CORNER.x, 0, CORNER.z]}>
      <mesh position={[0, 0.1, 0]}>
        <cylinderGeometry args={[0.13, 0.1, 0.2, 16]} />
        <meshStandardMaterial color="#8a4632" roughness={0.8} />
      </mesh>
      {TIERS.map(([radius, height, foot]) => (
        <mesh key={foot} position={[0, foot + height / 2, 0]}>
          <coneGeometry args={[radius, height, 18]} />
          <meshStandardMaterial color="#2f5d3a" roughness={0.9} flatShading />
        </mesh>
      ))}
      {baubles.map((at, i) => (
        <mesh key={i} position={at}>
          <sphereGeometry args={[0.022, 10, 8]} />
          <meshBasicMaterial color={BAUBLES[i % BAUBLES.length]} toneMapped={false} />
        </mesh>
      ))}
      <mesh position={[0, 1.1, 0]}>
        <octahedronGeometry args={[0.05]} />
        <meshBasicMaterial color="#ffd45c" toneMapped={false} />
      </mesh>
      <pointLight position={[-0.2, 0.7, 0.3]} distance={2} decay={1.6} intensity={0.6} color="#ffc864" />
      <Present position={[-0.38, 0, 0.1]} size={[0.2, 0.14, 0.2]} paper="#a8382f" ribbon="#e8e2d4" />
      <Present position={[-0.12, 0, 0.37]} size={[0.24, 0.1, 0.16]} paper="#3b5f8a" ribbon="#d9a93a" />
    </group>
  );
}

function Present({ position, size, paper, ribbon }: { position: Vec; size: Vec; paper: string; ribbon: string }) {
  const [w, h, d] = size;
  return (
    <group position={position} rotation={[0, 0.4, 0]}>
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={size} />
        <meshStandardMaterial color={paper} roughness={0.7} />
      </mesh>
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={[w * 0.16, h + 0.004, d + 0.004]} />
        <meshStandardMaterial color={ribbon} roughness={0.5} />
      </mesh>
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={[w + 0.004, h + 0.004, d * 0.16]} />
        <meshStandardMaterial color={ribbon} roughness={0.5} />
      </mesh>
    </group>
  );
}

/** A Santa hat dropped over the top of the desk lamp. */
function SantaHat() {
  return (
    <group position={[DESK.x + 0.8, DESK.top + 0.42, DESK.z - 0.17]} rotation={[0, 0, -0.3]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.055, 0.018, 8, 20]} />
        <meshStandardMaterial color="#f4f1ea" roughness={1} />
      </mesh>
      <group position={[0, 0.07, 0]}>
        <mesh>
          <coneGeometry args={[0.055, 0.14, 18]} />
          <meshStandardMaterial color="#b8302a" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.075, 0]}>
          <sphereGeometry args={[0.022, 10, 8]} />
          <meshStandardMaterial color="#f4f1ea" roughness={1} />
        </mesh>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------ fireworks ---- */

const SPARKS = 60;
const BURSTS = [
  { x: -3, y: 5.5, colour: "#ff6b5c", offset: 0 },
  { x: 2.5, y: 6.5, colour: "#ffd45c", offset: 0.9 },
  { x: 0, y: 4.5, colour: "#7ab8ff", offset: 1.7 },
];
const BURST_SECONDS = 2.6;

/** New Year: fireworks over the terrace across the road. */
function Fireworks() {
  const points = useRef<(THREE.Points | null)[]>([]);
  // spread evenly over a sphere
  const directions = useMemo(() => {
    const out = new Float32Array(SPARKS * 3);
    for (let i = 0; i < SPARKS; i++) {
      const y = 1 - (2 * (i + 0.5)) / SPARKS;
      const r = Math.sqrt(1 - y * y);
      const a = i * 2.39996;
      out.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3);
    }
    return out;
  }, []);

  useFrame(({ clock }) => {
    BURSTS.forEach((burst, i) => {
      const node = points.current[i];
      if (!node) return;
      const age = ((clock.elapsedTime + burst.offset) % BURST_SECONDS) / BURST_SECONDS;
      node.scale.setScalar(0.1 + 2.2 * (1 - (1 - age) ** 3));
      // sags as it fades
      node.position.y = burst.y - age * age * 0.8;
      (node.material as THREE.PointsMaterial).opacity = 1 - age;
    });
  });

  return (
    <group position={[WINDOW.x, 0, -ROOM_Z - 18]}>
      {BURSTS.map((burst, i) => (
        <points
          key={burst.colour}
          ref={(node) => {
            points.current[i] = node;
          }}
          position={[burst.x, burst.y, 0]}
        >
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[directions, 3]} />
          </bufferGeometry>
          <pointsMaterial color={burst.colour} size={0.14} transparent fog={false} depthWrite={false} />
        </points>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------ halloween ---- */

/** A carved pumpkin, lit from inside, facing +z. */
function Pumpkin({ position, size, rotation = 0 }: { position: Vec; size: number; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]} scale={size}>
      <mesh position={[0, 0.8, 0]} scale={[1, 0.8, 1]}>
        <sphereGeometry args={[1, 12, 10]} />
        <meshStandardMaterial color="#d8681c" roughness={0.6} flatShading />
      </mesh>
      <mesh position={[0, 1.68, 0]} rotation={[0, 0, 0.25]}>
        <cylinderGeometry args={[0.09, 0.14, 0.35, 8]} />
        <meshStandardMaterial color="#4d5a2a" roughness={0.9} />
      </mesh>
      {/* two triangle eyes and a grin, just proud of the skin */}
      {[-0.34, 0.34].map((x) => (
        <mesh key={x} position={[x, 1.02, 0.95]} rotation={[-0.25, x * 0.8, 0]}>
          <circleGeometry args={[0.18, 3, Math.PI / 2]} />
          <meshBasicMaterial color="#ffd45c" toneMapped={false} />
        </mesh>
      ))}
      <mesh position={[0, 0.68, 1.02]} rotation={[0, 0, Math.PI]}>
        <circleGeometry args={[0.46, 16, 0, Math.PI]} />
        <meshBasicMaterial color="#ffd45c" toneMapped={false} />
      </mesh>
    </group>
  );
}

function Pumpkins() {
  return (
    <>
      <Pumpkin position={[CORNER.x, 0, CORNER.z]} size={0.2} rotation={-0.7} />
      <Pumpkin position={[CORNER.x - 0.34, 0, CORNER.z - 0.08]} size={0.11} rotation={-0.3} />
      <Pumpkin position={[WINDOW.x - 0.42, WINDOW.y - WINDOW.h / 2 - 0.02, -ROOM_Z + 0.15]} size={0.065} />
      <pointLight position={[CORNER.x - 0.2, 0.3, CORNER.z + 0.4]} distance={2} decay={1.6} intensity={0.8} color="#ff8a2a" />
    </>
  );
}

/* --------------------------------------------------------------- easter ---- */

/** hidden about the room: [position of the egg's foot, shell, band] */
const EGGS: [Vec, string, string][] = [
  [[DESK.x - 0.7, 0, DESK.z], "#e58fb0", "#f4efe4"],
  [[WINDOW.x + 0.45, WINDOW.y - WINDOW.h / 2 - 0.02, -ROOM_Z + 0.15], "#7fc3d8", "#e8c46a"],
  [[RECORD_CABINET.x - 0.1, RECORD_CABINET.h, ROOM_Z - 0.18], "#e8c46a", "#a78bfa"],
  [[-ROOM_X + 0.72, 0, -ROOM_Z + 0.3], "#a78bfa", "#f4efe4"],
  // on top of the bookcases
  [[SHELF.x, 1.6, SHELF.z - SHELF_UNIT_X], "#9fcf7a", "#e58fb0"],
  [[CORNER.x, 0, CORNER.z], "#f29a5c", "#7fc3d8"],
];

function Eggs() {
  return (
    <>
      {EGGS.map(([position, shell, band]) => (
        <group key={shell} position={position}>
          <mesh position={[0, 0.048, 0]} scale={[1, 1.32, 1]}>
            <sphereGeometry args={[0.036, 16, 12]} />
            <meshStandardMaterial color={shell} roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.048, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.0355, 0.005, 8, 24]} />
            <meshStandardMaterial color={band} roughness={0.45} />
          </mesh>
        </group>
      ))}
    </>
  );
}

export function SeasonalDecor() {
  return (
    <>
      {isChristmas && (
        <>
          <Tree />
          <SantaHat />
        </>
      )}
      {season === "newyear" && <Fireworks />}
      {season === "halloween" && <Pumpkins />}
      {season === "easter" && <Eggs />}
    </>
  );
}
