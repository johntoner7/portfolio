import type * as CannonModule from "cannon-es";
import * as THREE from "three";
import { ROOM_X, ROOM_Z, WALL_HEIGHT } from "./roomLayout";

/*
 * The physics for kicking the football about the room, on cannon-es. This
 * file only takes the engine as an argument (its types are erased), so the
 * engine itself is fetched by a dynamic import when the game starts and costs
 * nothing for anyone who never takes the ball off the shelf.
 *
 * The furniture is not described here: each piece registers itself as a
 * "solid" (see useSolid in ExploreScene), and its collider is built from the
 * model's own bounding box, so moving a piece of furniture moves its collider.
 */

type Cannon = typeof CannonModule;

/** how each registered piece of furniture becomes colliders */
export type SolidKind =
  /** a plain box around the whole model */
  | "box"
  /** an open bookcase backed onto the -x wall: side panels, a back and its shelf boards */
  | "shelf"
  /** a sofa backed onto the +x wall: a seat, a back and two arms */
  | "sofa"
  /** a chair: just the seat, so the ball can fly over the back */
  | "chair"
  /** a potted plant: the pot, not the leaves */
  | "pot"
  /** a stack of books: a body of its own that can be knocked off */
  | "books";

export const BALL_RADIUS = 0.11;
const BALL_MASS = 0.43;

export type BallEvent =
  | { type: "kick" }
  | { type: "ceiling" }
  | { type: "switch" }
  | { type: "sofa" }
  | { type: "books"; knocked: number; total: number }
  /** keepy-uppies: a touch, a tap before the ball had dropped into reach, and the run ending */
  | { type: "keepy-touch"; count: number; perfect: boolean }
  | { type: "keepy-early" }
  | { type: "keepy-drop"; count: number };

export type Book = {
  body: CannonModule.Body;
  object: THREE.Object3D;
  /** from the body's centre to the model's origin, in the body's frame */
  offset: THREE.Vector3;
  /** the model's world rotation when the body's rotation was identity */
  baseQuat: THREE.Quaternion;
  homePos: THREE.Vector3;
  homeQuat: THREE.Quaternion;
  /** where the body started, to tell when it has been knocked about */
  start: THREE.Vector3;
  knocked: boolean;
};

export type Pitch = {
  world: CannonModule.World;
  ball: CannonModule.Body;
  floor: CannonModule.Body;
  ceiling: CannonModule.Body;
  switchPad: CannonModule.Body;
  lampShade: CannonModule.Body;
  /** follows the player around so walking into things pushes them */
  feet: CannonModule.Body;
  books: Book[];
  /** the top of the sofa's seat, for spotting the ball coming to rest on it */
  seat: { minX: number; maxX: number; minZ: number; maxZ: number; top: number } | null;
};

type Box = { min: THREE.Vector3; max: THREE.Vector3 };

const box = (min: [number, number, number], max: [number, number, number]): Box => ({
  min: new THREE.Vector3(...min),
  max: new THREE.Vector3(...max),
});

export function buildPitch(
  C: Cannon,
  solids: Map<THREE.Object3D, SolidKind>,
  options: {
    shelfTops: number[];
    ball: THREE.Vector3;
    switchAt: THREE.Vector3;
    lamp: Box;
  },
): Pitch {
  const world = new C.World({ gravity: new C.Vec3(0, -9.82, 0), allowSleep: true });
  world.broadphase = new C.SAPBroadphase(world);
  world.defaultContactMaterial.friction = 0.4;

  const ballMat = new C.Material("ball");
  const roomMat = new C.Material("room");
  const bookMat = new C.Material("book");
  const cushionMat = new C.Material("cushion");
  world.addContactMaterial(new C.ContactMaterial(ballMat, roomMat, { restitution: 0.62, friction: 0.35 }));
  world.addContactMaterial(new C.ContactMaterial(ballMat, bookMat, { restitution: 0.3, friction: 0.4 }));
  // the sofa is soft: the ball lands dead on it rather than bouncing off
  world.addContactMaterial(new C.ContactMaterial(ballMat, cushionMat, { restitution: 0.12, friction: 0.9 }));
  world.addContactMaterial(new C.ContactMaterial(bookMat, roomMat, { restitution: 0.05, friction: 0.45 }));
  world.addContactMaterial(new C.ContactMaterial(bookMat, bookMat, { restitution: 0.02, friction: 0.7 }));

  const solidBox = ({ min, max }: Box, trigger = false, material = roomMat) => {
    const half = max.clone().sub(min).multiplyScalar(0.5);
    const centre = min.clone().add(half);
    const body = new C.Body({
      mass: 0,
      material,
      shape: new C.Box(new C.Vec3(Math.max(half.x, 0.005), Math.max(half.y, 0.005), Math.max(half.z, 0.005))),
      position: new C.Vec3(centre.x, centre.y, centre.z),
      collisionResponse: !trigger,
    });
    world.addBody(body);
    return body;
  };

  /*
   * The room's shell, as slabs half a metre thick beyond each surface rather
   * than planes: a hard kick can then never step clean through a wall in one
   * frame and out of the room.
   */
  const T = 0.5;
  const floor = solidBox(box([-ROOM_X - T, -T, -ROOM_Z - T], [ROOM_X + T, 0, ROOM_Z + T]));
  const ceiling = solidBox(box([-ROOM_X - T, WALL_HEIGHT, -ROOM_Z - T], [ROOM_X + T, WALL_HEIGHT + T, ROOM_Z + T]));
  solidBox(box([-ROOM_X - T, 0, -ROOM_Z - T], [-ROOM_X, WALL_HEIGHT, ROOM_Z + T]));
  solidBox(box([ROOM_X, 0, -ROOM_Z - T], [ROOM_X + T, WALL_HEIGHT, ROOM_Z + T]));
  solidBox(box([-ROOM_X - T, 0, -ROOM_Z - T], [ROOM_X + T, WALL_HEIGHT, -ROOM_Z]));
  solidBox(box([-ROOM_X - T, 0, ROOM_Z], [ROOM_X + T, WALL_HEIGHT, ROOM_Z + T]));

  const lampShade = solidBox(options.lamp);
  // a pad in front of the light switch: the ball passes through it, and touching it flicks the lights
  const s = options.switchAt;
  const switchPad = solidBox(box([s.x - 0.1, s.y - 0.1, s.z - 0.16], [s.x + 0.1, s.y + 0.1, s.z]), true);

  let seat: Pitch["seat"] = null;
  const books: Book[] = [];
  const bounds = new THREE.Box3();

  solids.forEach((kind, object) => {
    object.updateWorldMatrix(true, true);
    bounds.setFromObject(object);
    if (bounds.isEmpty()) return;
    const { min, max } = bounds;
    const size = max.clone().sub(min);

    switch (kind) {
      case "box":
        solidBox({ min: min.clone(), max: max.clone() });
        break;
      case "chair":
        solidBox({ min: min.clone(), max: new THREE.Vector3(max.x, min.y + size.y * 0.55, max.z) });
        break;
      case "pot": {
        const mid = min.clone().add(max).multiplyScalar(0.5);
        const r = Math.min(size.x, size.z) * 0.28;
        solidBox(box([mid.x - r, min.y, mid.z - r], [mid.x + r, min.y + size.y * 0.4, mid.z + r]));
        break;
      }
      case "sofa": {
        // backed onto the +x wall, running along z
        const seatTop = min.y + size.y * 0.5;
        const backFront = max.x - size.x * 0.28;
        const arm = size.z * 0.09;
        const armTop = min.y + size.y * 0.68;
        solidBox(box([min.x, min.y, min.z], [max.x, seatTop, max.z]), false, cushionMat);
        solidBox(box([backFront, min.y, min.z], [max.x, max.y, max.z]), false, cushionMat);
        solidBox(box([min.x, min.y, min.z], [max.x, armTop, min.z + arm]), false, cushionMat);
        solidBox(box([min.x, min.y, max.z - arm], [max.x, armTop, max.z]), false, cushionMat);
        seat = { minX: min.x, maxX: backFront, minZ: min.z + arm, maxZ: max.z - arm, top: seatTop };
        break;
      }
      case "shelf": {
        // backed onto the -x wall, shelves spanning z
        const panel = 0.025;
        solidBox(box([min.x, min.y, min.z], [max.x, max.y, min.z + panel]));
        solidBox(box([min.x, min.y, max.z - panel], [max.x, max.y, max.z]));
        solidBox(box([min.x, min.y, min.z], [min.x + panel, max.y, max.z]));
        for (const top of options.shelfTops) {
          solidBox(box([min.x, top - 0.03, min.z], [max.x, top, max.z]));
        }
        solidBox(box([min.x, max.y - 0.03, min.z], [max.x, max.y, max.z]));
        break;
      }
      case "books": {
        // a hair smaller than the model and a hair up, so it starts resting on its shelf, not in it
        const half = size.clone().multiplyScalar(0.5).subScalar(0.004);
        const centre = min.clone().add(max).multiplyScalar(0.5).add(new THREE.Vector3(0, 0.004, 0));
        const body = new C.Body({
          // light enough that a ball actually shifts a stack rather than bouncing off it
          mass: 0.3,
          material: bookMat,
          shape: new C.Box(new C.Vec3(half.x, half.y, half.z)),
          position: new C.Vec3(centre.x, centre.y, centre.z),
          allowSleep: true,
          sleepSpeedLimit: 0.08,
          sleepTimeLimit: 0.4,
          linearDamping: 0.05,
          angularDamping: 0.2,
        });
        world.addBody(body);
        // asleep until something hits it, so the stacks stay put on their shelves
        body.sleep();
        const origin = object.getWorldPosition(new THREE.Vector3());
        books.push({
          body,
          object,
          offset: origin.sub(centre),
          baseQuat: object.getWorldQuaternion(new THREE.Quaternion()),
          homePos: object.position.clone(),
          homeQuat: object.quaternion.clone(),
          start: centre.clone(),
          knocked: false,
        });
        break;
      }
    }
  });

  const ball = new C.Body({
    mass: BALL_MASS,
    material: ballMat,
    shape: new C.Sphere(BALL_RADIUS),
    position: new C.Vec3(options.ball.x, options.ball.y, options.ball.z),
    linearDamping: 0.06,
    // a little rolling resistance, so it comes to rest instead of creeping for ever
    angularDamping: 0.4,
    allowSleep: false,
  });
  world.addBody(ball);

  const feet = new C.Body({
    mass: 0,
    type: C.Body.KINEMATIC,
    material: roomMat,
    shape: new C.Sphere(0.22),
    position: new C.Vec3(0, -5, 0),
  });
  world.addBody(feet);

  return { world, ball, floor, ceiling, switchPad, lampShade, feet, books, seat };
}

const scratchPos = new THREE.Vector3();
const scratchQuat = new THREE.Quaternion();
const parentQuat = new THREE.Quaternion();

/** Puts a book stack's model where its body is. */
export function syncBook(book: Book) {
  const { body, object } = book;
  const parent = object.parent;
  if (!parent) return;
  scratchQuat.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w);
  scratchPos.copy(book.offset).applyQuaternion(scratchQuat);
  scratchPos.x += body.position.x;
  scratchPos.y += body.position.y;
  scratchPos.z += body.position.z;
  parent.updateWorldMatrix(true, false);
  object.position.copy(parent.worldToLocal(scratchPos));
  parent.getWorldQuaternion(parentQuat).invert();
  object.quaternion.copy(parentQuat.multiply(scratchQuat.multiply(book.baseQuat)));
}

/** Back on the shelf, exactly as it was. */
export function restoreBook(book: Book) {
  book.object.position.copy(book.homePos);
  book.object.quaternion.copy(book.homeQuat);
}

const up = new THREE.Vector3();
const tilt = new THREE.Quaternion();

/**
 * Whether a stack has been hit: shoved 3cm, or tipped more than 12 degrees,
 * at any moment. The shelves are backed onto the wall, so a stack hit from
 * the front is pushed back and settles again rather than falling off; the
 * check runs every frame, so the shove itself is what counts.
 */
export function isKnocked(book: Book) {
  const p = book.body.position;
  const moved = Math.hypot(p.x - book.start.x, p.y - book.start.y, p.z - book.start.z);
  const q = book.body.quaternion;
  up.set(0, 1, 0).applyQuaternion(tilt.set(q.x, q.y, q.z, q.w));
  return moved > 0.03 || up.y < Math.cos(THREE.MathUtils.degToRad(12));
}
