import {
  Group,
  HalfFloatType,
  Mesh,
  MeshBasicMaterial,
  MeshDepthMaterial,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  type WebGLRenderer,
} from "three";

/** The tight dark line where an object touches the paper. Looks up from the floor and blurs what it sees. */
export class ContactShadow extends Group {
  private targets: WebGLRenderTarget[];
  private camera: OrthographicCamera;
  private depth = new MeshDepthMaterial();
  private blur: ShaderMaterial;
  private quadScene = new Scene();
  private quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private floor: Mesh;

  constructor(size: number, reach: number, opacity = 0.75, private softness = 0.012) {
    super();
    this.targets = [0, 1].map(() => new WebGLRenderTarget(256, 256, { type: HalfFloatType }));
    this.camera = new OrthographicCamera(-size / 2, size / 2, size / 2, -size / 2, 0, reach);
    this.camera.rotation.x = Math.PI / 2;
    this.add(this.camera);

    this.depth.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        /gl_FragColor = vec4\( vec3\( 1\.0 - fragCoordZ \), opacity \);/,
        "gl_FragColor = vec4( vec3( 0.0 ), pow( 1.0 - fragCoordZ, 2.0 ) );",
      );
    };

    this.blur = new ShaderMaterial({
      uniforms: { map: { value: null }, direction: { value: new Vector2() } },
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }",
      fragmentShader: `
        uniform sampler2D map; uniform vec2 direction; varying vec2 vUv;
        void main() {
          float sum = 0.0; float total = 0.0;
          for ( int i = -6; i <= 6; i ++ ) {
            float w = exp( -float( i * i ) / 14.0 );
            sum += texture2D( map, vUv + direction * float( i ) ).a * w; total += w;
          }
          gl_FragColor = vec4( 0.0, 0.0, 0.0, sum / total );
        }`,
      depthTest: false,
      depthWrite: false,
      blending: 0,
    });
    this.quadScene.add(new Mesh(new PlaneGeometry(2, 2), this.blur));

    this.floor = new Mesh(
      new PlaneGeometry(size, size),
      new MeshBasicMaterial({ map: this.targets[0].texture, transparent: true, opacity, depthWrite: false, toneMapped: false }),
    );
    // The camera looks up, so its picture is mirrored when seen from above.
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.scale.y = -1;
    this.floor.renderOrder = -1;
    (this.floor.material as MeshBasicMaterial).side = 2;
    this.add(this.floor);
  }

  render(renderer: WebGLRenderer, scene: Scene, hidden: Mesh[]) {
    const all = [...hidden, this.floor];
    all.forEach((mesh) => (mesh.visible = false));
    const environment = scene.environment;
    scene.environment = null;
    scene.overrideMaterial = this.depth;
    const autoUpdate = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.targets[0]);
    renderer.clear();
    renderer.render(scene, this.camera);
    scene.overrideMaterial = null;
    scene.environment = environment;
    renderer.shadowMap.autoUpdate = autoUpdate;
    all.forEach((mesh) => (mesh.visible = true));

    for (const spread of [this.softness, this.softness * 0.45]) {
      for (const [from, to, x, y] of [[0, 1, 1, 0], [1, 0, 0, 1]]) {
        this.blur.uniforms.map.value = this.targets[from].texture;
        this.blur.uniforms.direction.value.set((x * spread) / 3, (y * spread) / 3);
        renderer.setRenderTarget(this.targets[to]);
        renderer.clear();
        renderer.render(this.quadScene, this.quadCamera);
      }
    }
    renderer.setRenderTarget(null);
  }

  dispose() {
    this.targets.forEach((target) => target.dispose());
    this.depth.dispose();
    this.blur.dispose();
  }
}
