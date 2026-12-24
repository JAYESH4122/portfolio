import { BoxGeometry, Float32BufferAttribute, Mesh, Vector3, type Material } from "three";

/** The full stop of the name, free to move: a block that turns into a ball. Both are one unit wide. */
export function createRedDot(material: Material) {
  const geometry = new BoxGeometry(1, 1, 1, 14, 14, 14);
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const [ball, turn]: number[][] = [[], []];
  const point = new Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    // Evenly spread over the ball instead of crowded at the corners.
    const [x, y, z] = [point.x * 2, point.y * 2, point.z * 2];
    point.set(
      x * Math.sqrt(1 - y * y / 2 - z * z / 2 + (y * y * z * z) / 3),
      y * Math.sqrt(1 - z * z / 2 - x * x / 2 + (z * z * x * x) / 3),
      z * Math.sqrt(1 - x * x / 2 - y * y / 2 + (x * x * y * y) / 3),
    ).normalize();
    ball.push(point.x / 2 - position.getX(i), point.y / 2 - position.getY(i), point.z / 2 - position.getZ(i));
    turn.push(point.x - normal.getX(i), point.y - normal.getY(i), point.z - normal.getZ(i));
  }
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = [new Float32BufferAttribute(ball, 3)];
  geometry.morphAttributes.normal = [new Float32BufferAttribute(turn, 3)];
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.visible = false;
  mesh.updateMorphTargets();
  return {
    mesh,
    /** 0 = the block, 1 = the ball. */
    set round(value: number) {
      mesh.morphTargetInfluences![0] = value;
    },
    dispose: () => geometry.dispose(),
  };
}
