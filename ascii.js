import * as THREE from "https://unpkg.com/three@0.160.0/build/three.module.js";

const video = document.getElementById("v");
video.playbackRate = 0.5;
await video.play();

const renderer = new THREE.WebGLRenderer({ canvas: c, alpha: true });
renderer.setPixelRatio(devicePixelRatio);

const scene = new THREE.Scene();
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const vTex = new THREE.VideoTexture(video);
vTex.needsUpdate = true;
vTex.minFilter = THREE.LinearFilter;
vTex.magFilter = THREE.LinearFilter;
vTex.generateMipmaps = false;

// ---- ASCII ATLAS (1 ROW) ----
const CHARS = "@#%*+=-:. ";
const N = CHARS.length;

const atlas = document.createElement("canvas");
atlas.width = N * 32;
atlas.height = 32;
const ctx = atlas.getContext("2d");
ctx.imageSmoothingEnabled = false;
ctx.font = "30px monospace";
ctx.fillStyle = "black";
ctx.fillRect(0, 0, atlas.width, 32);
ctx.fillStyle = "white";
ctx.font = "28px monospace";
ctx.textAlign = "center";
ctx.textBaseline = "middle";
CHARS.split("").forEach((c, i) => {
  ctx.fillText(c, i * 32 + 16, 16);
});

const aTex = new THREE.CanvasTexture(atlas);
aTex.magFilter = THREE.NearestFilter;
aTex.minFilter = THREE.NearestFilter;

const mat = new THREE.ShaderMaterial({
  transparent: true,
  uniforms: {
    vTex: { value: vTex },
    aTex: { value: aTex },
    res: { value: new THREE.Vector2() },
    cell: { value: 8.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main(){
      vUv = uv;   // ✅ FIXED
      gl_Position = vec4(position.xy,0.,1.);
    }
  `,
  fragmentShader: `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D vTex;
    uniform sampler2D aTex;
    uniform vec2 res;
    uniform float cell;

    float luma(vec3 c){
      return dot(c, vec3(0.2126,0.7152,0.0722));
    }

    void main(){
      vec2 px = vUv * res;
      vec2 cellPx = floor(px / cell) * cell + cell * 0.5;
      vec2 suv = cellPx / res;

      vec3 col = texture2D(vTex, suv).rgb;
      float b = clamp(luma(col),0.,1.);

      float idx = floor((1.0 - b) * float(${N - 1}));

      vec2 glyphUV = fract(px / cell);
      glyphUV = floor(glyphUV * 32.0) / 32.0; // lock to glyph pixels

      vec2 aUv = vec2(
        (idx + 0.5) / float(${N}) + (glyphUV.x - 0.5) / float(${N}),
        glyphUV.y
      );

      float g = texture2D(aTex, aUv).r;

      // original video color at this cell
      vec3 asciiColor = col;

      // optional contrast boost (comment out if unwanted)
      asciiColor = pow(asciiColor, vec3(0.9));

      gl_FragColor = vec4(asciiColor * g, g);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  mat.uniforms.res.value.set(innerWidth, innerHeight);
}
resize();
addEventListener("resize", resize);

function loop() {
  vTex.needsUpdate = true;
  renderer.render(scene, cam);
  requestAnimationFrame(loop);
}
loop();
