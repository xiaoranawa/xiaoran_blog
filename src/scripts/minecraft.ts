// 在小画布上正交投影方块。一个单位对应皮肤的一个像素，原点在头顶中央。
type Point = [number, number];
type Size = [number, number, number];
type Texture = { image: HTMLImageElement; shade: HTMLCanvasElement };

export async function loadTexture(url: string): Promise<Texture> {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.referrerPolicy = 'no-referrer';
  image.src = url;
  await image.decode();

  // 侧面略暗，保留帽子、外套等第二层的透明像素。
  const shade = document.createElement('canvas');
  shade.width = image.width;
  shade.height = image.height;
  const ctx = shade.getContext('2d')!;
  ctx.drawImage(image, 0, 0);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = 'rgba(19, 18, 42, 0.21)';
  ctx.fillRect(0, 0, shade.width, shade.height);
  return { image, shade };
}

export interface Pose {
  neck: number; // 相对身体的转角
  pitch: number;
  body: number;
  cape: number;
}

const { sin, cos, PI } = Math;
const view = 0.14; // 视角略微俯视
const reverse = ([x, y]: Point): Point => [-x, -y];

export function renderPlayer(
  ctx: CanvasRenderingContext2D,
  skin: Texture,
  cape: Texture | undefined,
  slim: boolean,
  pose: Pose,
) {
  const { body, neck, pitch } = pose;
  const unit = ctx.canvas.height / 40;
  ctx.setTransform(unit, 0, 0, unit, ctx.canvas.width / 2, 4 * unit);
  ctx.clearRect(-15, -4, 30, 40);
  ctx.beginPath();
  ctx.ellipse(0, 32, 7.6, 1.5, 0, 0, 2 * PI);
  ctx.fillStyle = 'rgba(18, 20, 36, 0.18)';
  ctx.fill();

  // 按肩、髋等关节定位，先俯仰再转身。每个面沿投影后的两条轴绘制。
  function box(
    texture: Texture, uv: Point, size: Size, pivot: Size,
    offset: number, yaw: number, tilt: number, expand = 0,
  ) {
    const [u, v] = uv;
    const [w, h, d] = size;
    const [px, py, pz] = pivot;
    const x: Point = [cos(yaw), -sin(yaw) * sin(view)];
    const y: Point = [sin(tilt) * sin(yaw), cos(tilt) * cos(view) + sin(tilt) * cos(yaw) * sin(view)];
    const z: Point = [cos(tilt) * sin(yaw), -sin(tilt) * cos(view) + cos(tilt) * cos(yaw) * sin(view)];
    const cx = px * cos(body) + pz * sin(body) + offset * y[0];
    const cy = py * cos(view) + (pz * cos(body) - px * sin(body)) * sin(view) + offset * y[1];

    function face(
      a: Point, b: Point, normal: Point, s: number, t: number,
      width: number, height: number, depth: number, dark: boolean,
    ) {
      if (a[0] * b[1] <= a[1] * b[0]) return; // 背面不可见
      const left = (normal[0] * (depth + expand) - a[0] * (width + expand) - b[0] * (height + expand)) / 2;
      const top = (normal[1] * (depth + expand) - a[1] * (width + expand) - b[1] * (height + expand)) / 2;
      ctx.save();
      ctx.transform(a[0], a[1], b[0], b[1], cx + left, cy + top);
      ctx.drawImage(dark ? texture.shade : texture.image, s, t, width, height, 0, 0, width + expand, height + expand);
      ctx.restore();
    }

    // 展开图从左到右依次是侧面、正面、另一侧、背面，顶面和底面在上方。
    face(z, y, reverse(x), u, v + d, d, h, w, true);
    face(x, y, z, u + d, v + d, w, h, d, false);
    face(reverse(z), y, x, u + d + w, v + d, d, h, w, true);
    face(reverse(x), y, reverse(z), u + 2 * d + w, v + d, w, h, d, false);
    face(x, z, reverse(y), u + d, v, w, d, h, false);
    face(x, reverse(z), y, u + d + w, v, w, d, h, true);
  }

  function part(base: Point, outer: Point, size: Size, pivot: Size, tilt: number, yaw = body) {
    const isHead = size[1] === 8;
    // 头从脖子向上延伸，其他部位从关节向下延伸。
    const offset = isHead ? -size[1] / 2 : size[1] / 2;
    box(skin, base, size, pivot, offset, yaw, tilt);
    box(skin, outer, size, pivot, offset, yaw, tilt, isHead ? 1 : 0.5);
  }

  const armWidth = slim ? 3 : 4;
  function arm(side: number) {
    const base: Point = side < 0 ? [40, 16] : [32, 48];
    const outer: Point = side < 0 ? [40, 32] : [48, 48];
    part(base, outer, [armWidth, 12, 4], [side * (4 + armWidth / 2), 8, 0], -side * 0.13);
  }
  function leg(side: number) {
    const base: Point = side < 0 ? [0, 16] : [16, 48];
    const outer: Point = side < 0 ? [0, 32] : [0, 48];
    part(base, outer, [4, 12, 4], [side * 2, 20, 0], side * 0.09);
  }

  const far = sin(body) >= 0 ? 1 : -1;
  const cloak = () => cape && box(cape, [0, 0], [10, 16, 1], [0, 8, -2.7], 8, body + PI, pose.cape);
  if (cos(body) >= 0) cloak();
  arm(far);
  leg(far);
  leg(-far);
  part([16, 16], [16, 32], [8, 12, 4], [0, 8, 0], 0);
  arm(-far);
  if (cos(body) < 0) cloak();
  part([0, 0], [32, 0], [8, 8, 8], [0, 8, 0], pitch, body + neck);
}
