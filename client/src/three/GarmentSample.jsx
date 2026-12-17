import { useEffect, useMemo } from 'react';
import { BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';

// TODO: replace with Draco-compressed .glb when a photographed collection piece has a matching model.
// Each cross section describes height, half width, half depth and pleat depth in studio coordinates.
const skirt = [
  [-1.04, 0.60, 0.46, 0.12], [-0.99, 0.59, 0.45, 0.12], [-0.79, 0.55, 0.41, 0.105],
  [-0.53, 0.47, 0.35, 0.09], [-0.24, 0.37, 0.27, 0.07], [0.04, 0.265, 0.192, 0.04],
  [0.16, 0.218, 0.154, 0.015], [0.20, 0.217, 0.152, 0.01],
];
const bodice = [
  [0.18, 0.217, 0.153, 0.01], [0.24, 0.221, 0.155, 0.01], [0.37, 0.242, 0.166, 0.008],
  [0.51, 0.29, 0.190, 0.008], [0.65, 0.308, 0.15, 0], [0.72, 0.317, 0.124, 0],
  [0.765, 0.235, 0.111, 0], [0.78, 0.141, 0.105, 0],
];
const sleeve = [
  [-0.18, 0.122, 0.108, 0.025], [-0.15, 0.122, 0.11, 0.025], [-0.04, 0.138, 0.125, 0.03],
  [0.065, 0.138, 0.124, 0.02], [0.13, 0.093, 0.09, 0.005], [0.16, 0.056, 0.051, 0],
];

function tailoredPanel(sections, segments) {
  const positions = [], uvs = [], indices = [];
  const bottom = sections[0][0], length = sections.at(-1)[0] - bottom;
  sections.forEach(([height, width, depth, pleat], row) => {
    for (let column = 0; column <= segments; column += 1) {
      const u = column / segments;
      const v = (height - bottom) / length;
      const angle = (u - 0.5) * Math.PI * 2;
      const front = Math.cos(angle);
      const fold = 1 + pleat * Math.cos(16 * angle + 0.7 * v);
      const neckline = sections === bodice && row >= sections.length - 2
        ? Math.abs(front) ** 2 * (front > 0 ? 0.125 : 0.07) * (row === sections.length - 1 ? 1 : 0.4) : 0;
      const hem = sections === skirt ? (1 - v) ** 3 * 0.012 * Math.cos(8 * angle) : 0;
      positions.push(width * fold * Math.sin(angle), height - neckline + hem, depth * fold * front);
      uvs.push(u, v);
      if (row > 0 && column < segments) {
        const a = (row - 1) * (segments + 1) + column;
        const b = a + segments + 1;
        indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  });
  const geometry = new BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

// Draw the brocade once. The repeating leaves and woven borders follow the fabric through every fold.
function brocade() {
  const tile = document.createElement('canvas');
  tile.width = 1024;
  tile.height = 512;
  const ink = tile.getContext('2d');
  ink.fillStyle = '#7c2940';
  ink.fillRect(0, 0, tile.width, tile.height);
  ink.strokeStyle = '#d8ac69';
  ink.lineWidth = 2;
  for (let row = 0; row < 7; row += 1) {
    for (let col = -1; col < 16; col += 1) {
      const x = 64 * col + (row % 2 ? 32 : 0), y = 40 + row * 60;
      ink.beginPath();
      ink.moveTo(x, y + 8);
      ink.bezierCurveTo(x - 11, y + 1, x - 6, y - 9, x + 4, y - 12);
      ink.bezierCurveTo(x + 9, y - 4, x + 9, y + 1, x, y + 8);
      ink.moveTo(x - 2, y + 10);
      ink.lineTo(x + 3, y - 6);
      ink.stroke();
    }
  }
  ink.fillStyle = '#e2be82';
  for (const [y, height] of [[0, 6], [10, 2], [462, 2], [468, 5], [497, 3], [506, 6]]) {
    ink.fillRect(0, y, tile.width, height);
  }
  for (let x = 0; x < tile.width; x += 32) {
    ink.beginPath();
    ink.moveTo(x, 484);
    ink.lineTo(x + 16, 475);
    ink.lineTo(x + 32, 484);
    ink.lineTo(x + 16, 493);
    ink.closePath();
    ink.stroke();
  }
  return tile;
}

export function GarmentSample() {
  const silk = useMemo(() => {
    const map = new CanvasTexture(brocade());
    map.colorSpace = SRGBColorSpace;
    map.wrapS = RepeatWrapping;
    return new MeshStandardMaterial({ map, roughness: 0.7, metalness: 0.08, side: DoubleSide });
  }, []);
  const panels = useMemo(() => ({
    skirt: tailoredPanel(skirt, 128),
    bodice: tailoredPanel(bodice, 64),
    sleeve: tailoredPanel(sleeve, 48),
  }), []);
  useEffect(() => () => {
    Object.values(panels).forEach((geometry) => geometry.dispose());
    silk.map.dispose();
    silk.dispose();
  }, [panels, silk]);
  return <>
    <mesh geometry={panels.skirt} material={silk} />
    <mesh geometry={panels.bodice} material={silk} />
    {[-1, 1].map((side) => <mesh key={side} geometry={panels.sleeve}
      position={[side * 0.32, 0.585, 0]} rotation={[0, 0, side * 0.58]} material={silk} />)}
  </>;
}
