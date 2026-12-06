// Trimmed Three.js r187 for Sakhi Cloth House. See the bottom of this file to rebuild.
export { ACESFilmicToneMapping,Box3,BoxGeometry,BufferAttribute,BufferGeometry,CanvasTexture,Color,CylinderGeometry,DirectionalLight,DoubleSide,ExtrudeGeometry,Float32BufferAttribute,Group,HemisphereLight,LatheGeometry,MathUtils,Mesh,MeshBasicMaterial,MeshPhysicalMaterial,MeshStandardMaterial,PerspectiveCamera,PlaneGeometry,RepeatWrapping,SRGBColorSpace,Scene,Shape,Sphere,TextureLoader,TorusGeometry,Vector2,Vector3,WebGLRenderer } from 'three';
export { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// How to rebuild js/vendor/three.min.js (only needed if a developer changes viewer3d.js):
//   npm install three@0.187.0 esbuild
//   npx esbuild tools/three-entry.js --bundle --format=esm --minify --legal-comments=eof --outfile=js/vendor/three.min.js
