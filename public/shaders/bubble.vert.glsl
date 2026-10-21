// Three.js ShaderMaterial supplies the camera/model matrices and position attribute.
out vec3 vWorldPosition;

void main() {
  vWorldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
  // A smooth sphere: no displacement and no perturbed surface normals.
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
