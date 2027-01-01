/**
 * Field-guide thumbnails: each species is rendered once into a small image
 * so the guide shows the actual plant rather than an icon.
 */
import * as THREE from 'three';

export function makeThumbnails(variantGeometries, size = 128) {
  const out = {};
  let renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'low-power',
    });
  } catch (e) {
    return out;
  }
  if (!renderer) return out;

  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const key = new THREE.DirectionalLight('#fff2dd', 3.4);
  key.position.set(2.6, 4.2, 3.4);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#bcd6ff', 1.1);
  rim.position.set(-3, 1.6, -2.6);
  scene.add(rim);
  scene.add(new THREE.HemisphereLight('#cfe0f5', '#4b5a34', 1.1));

  const cam = new THREE.PerspectiveCamera(34, 1, 0.02, 60);
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide,
  });

  for (const [id, geo] of variantGeometries) {
    try {
      const mesh = new THREE.Mesh(geo, material);
      scene.add(mesh);
      const box = new THREE.Box3().setFromObject(mesh);
      const size3 = box.getSize(new THREE.Vector3());
      const centre = box.getCenter(new THREE.Vector3());
      const extent = Math.max(size3.x, size3.y, size3.z) || 1;
      const dir = new THREE.Vector3(0.72, 0.52, 1).normalize();
      cam.position.copy(centre).add(dir.multiplyScalar(extent * 2.05));
      cam.lookAt(centre);
      cam.updateProjectionMatrix();
      renderer.render(scene, cam);
      out[id] = renderer.domElement.toDataURL('image/png');
      scene.remove(mesh);
    } catch (e) { /* one bad thumbnail must not break the guide */ }
  }

  renderer.dispose();
  material.dispose();
  return out;
}
