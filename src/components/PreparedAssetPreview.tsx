import { AlertTriangle, Box, Image as ImageIcon, LoaderCircle, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { disposeThreeSceneGraph } from '../animation/activeProject';
import { AssetPipelineManager } from '../animation/assetPipeline';
import type { PreparedAsset } from '../animation/preparedProject';

export interface PreparedAssetPreviewProps {
  asset: PreparedAsset;
  fileUrl: string | null;
  thumbnailUrl: string | null;
  onClose: () => void;
}

const IMAGE_FORMATS = new Set(['png', 'jpg', 'jpeg', 'webp', 'avif']);
const MODEL_FORMATS = new Set(['glb', 'gltf']);

export function PreparedAssetPreview({
  asset,
  fileUrl,
  thumbnailUrl,
  onClose,
}: PreparedAssetPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [dimensions, setDimensions] = useState<[number, number, number] | null>(null);
  const [clips, setClips] = useState<string[]>([]);
  const format = asset.format.toLowerCase().replace(/^\./, '');
  const isImage = IMAGE_FORMATS.has(format);
  const isModel = MODEL_FORMATS.has(format);
  const previewUrl = fileUrl ?? thumbnailUrl;
  const previewImage = isImage ? previewUrl : !isModel ? thumbnailUrl : null;

  useEffect(() => {
    if (!isModel || !previewUrl || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x11161e);
    const camera = new THREE.PerspectiveCamera(45, 1, 0.02, 500);
    const hemi = new THREE.HemisphereLight(0xe8f2ff, 0x333b2f, 1.5);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff2da, 2.2);
    key.position.set(4, 8, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xa9c7ff, 0.9);
    rim.position.set(-6, 3, -6);
    scene.add(rim);
    const grid = new THREE.GridHelper(20, 20, 0x4a5568, 0x2a3340);
    scene.add(grid);

    const manager = new AssetPipelineManager();
    let model: THREE.Object3D | null = null;
    let disposed = false;
    let frameId = 0;
    let yaw = 0.7;
    let pitch = 0.26;
    let distance = 4;
    const target = new THREE.Vector3(0, 1, 0);
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const resize = () => {
      const width = canvas.clientWidth || 640;
      const height = canvas.clientHeight || 420;
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const updateCamera = () => {
      const horizontal = Math.cos(pitch) * distance;
      camera.position.set(
        target.x + horizontal * Math.sin(yaw),
        target.y + Math.sin(pitch) * distance,
        target.z + horizontal * Math.cos(yaw),
      );
      camera.lookAt(target);
    };
    updateCamera();

    const render = () => {
      if (disposed) return;
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(render);
    };
    frameId = requestAnimationFrame(render);

    const onPointerDown = (event: PointerEvent) => {
      dragging = true;
      lastX = event.clientX;
      lastY = event.clientY;
      canvas.setPointerCapture(event.pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!dragging) return;
      yaw -= (event.clientX - lastX) * 0.008;
      pitch = THREE.MathUtils.clamp(pitch + (event.clientY - lastY) * 0.006, -0.25, 1.2);
      lastX = event.clientX;
      lastY = event.clientY;
      updateCamera();
    };
    const onPointerUp = (event: PointerEvent) => {
      dragging = false;
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    };
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      distance = THREE.MathUtils.clamp(distance * (1 + event.deltaY * 0.0012), 0.6, 80);
      updateCamera();
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    setLoading(true);
    setError(null);
    setWarnings([]);
    void manager
      .loadGlbFromUrl(previewUrl, {
        addOutlines: true,
        edgeThresholdAngle: 32,
        groundToZero: true,
      })
      .then(({ gltf }) => {
        if (disposed) {
          disposeThreeSceneGraph(gltf.scene);
          return;
        }
        model = gltf.scene;
        scene.add(model);
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        box.getSize(size);
        const center = new THREE.Vector3();
        box.getCenter(center);
        target.copy(center);
        distance = Math.max(2.4, size.length() * 1.55);
        updateCamera();
        setDimensions([size.x, size.y, size.z]);
        setClips(gltf.animations.map((clip) => clip.name || 'Unnamed clip'));

        let untextured = 0;
        let vertexColored = 0;
        model.traverse((child) => {
          if (!(child instanceof THREE.Mesh)) return;
          const materials = Array.isArray(child.material) ? child.material : [child.material];
          for (const material of materials) {
            if (!(material instanceof THREE.MeshStandardMaterial)) continue;
            if (material.map) continue;
            if (material.vertexColors) vertexColored++;
            else untextured++;
          }
        });
        const nextWarnings: string[] = [];
        if (untextured > 0) {
          nextWarnings.push(
            `${untextured} material${untextured === 1 ? '' : 's'} have no texture map. Verify that flat colours are intentional or add the missing texture.`,
          );
        }
        if (vertexColored > 0) {
          nextWarnings.push(`${vertexColored} material${vertexColored === 1 ? '' : 's'} use vertex colours.`);
        }
        setWarnings(nextWarnings);
      })
      .catch((err: unknown) => {
        if (!disposed) {
          setError(err instanceof Error ? err.message : String(err));
        }
      })
      .finally(() => {
        if (!disposed) setLoading(false);
      });

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      observer.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      disposeThreeSceneGraph(scene);
      manager.dispose();
      renderer.dispose();
      renderer.getContext()?.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, [isModel, previewUrl]);

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div
        className="w-full max-w-4xl max-h-[92vh] overflow-hidden rounded-2xl border border-[#2A303C] bg-[#10151D] shadow-2xl flex flex-col"
        data-testid="prepared-asset-preview"
      >
        <header className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[#242C39]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-[#8D98AA]">
              <Box className="w-3.5 h-3.5" />
              <span>{asset.category}</span>
              <span>·</span>
              <span>{asset.format}</span>
              <span>·</span>
              <span>{asset.status}</span>
            </div>
            <h2 className="mt-1 text-lg font-semibold text-[#EDE7DB] truncate">
              {asset.id} — {asset.name}
            </h2>
            <p className="mt-0.5 text-xs text-[#98A3B3]">
              {asset.origin_type} · {asset.creator || 'Creator not declared'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg border border-[#2A303C] text-[#A7B1C0] hover:text-white hover:border-[#3B4658]"
            aria-label="Close asset preview"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto">
          {!previewUrl ? (
            <div className="p-10 text-center text-sm text-[#F0A36B]">
              This asset has no local file. Check the manifest path and import summary.
            </div>
          ) : isImage ? (
            <div className="p-5">
              <div className="rounded-xl border border-[#28303C] bg-[#0B0F15] p-3 flex items-center justify-center min-h-[320px]">
                <img
                  src={previewImage ?? ''}
                  alt={asset.name}
                  className="max-h-[58vh] max-w-full object-contain rounded-lg"
                />
              </div>
            </div>
          ) : isModel ? (
            <div className="relative">
              <canvas ref={canvasRef} className="block w-full h-[58vh] min-h-[340px] cursor-grab" />
              {loading && (
                <div className="absolute inset-0 flex items-center justify-center bg-[#0B0F15]/55">
                  <span className="inline-flex items-center gap-2 text-sm text-[#DCE4EE]">
                    <LoaderCircle className="w-4 h-4 animate-spin" /> Loading GLB / GLTF…
                  </span>
                </div>
              )}
              {error && (
                <div className="absolute inset-0 flex items-center justify-center bg-[#0B0F15]/90 p-8">
                  <div className="max-w-lg text-center">
                    <AlertTriangle className="w-7 h-7 text-[#F0A36B] mx-auto" />
                    <h3 className="mt-2 text-sm font-semibold text-[#F3E9DA]">Model could not be loaded</h3>
                    <p className="mt-1 text-xs text-[#F0A36B] break-words">{error}</p>
                    <p className="mt-2 text-xs text-[#98A3B3]">
                      The file may be corrupt, reference missing textures/buffers, or use an unsupported extension.
                    </p>
                  </div>
                </div>
              )}
              <p className="absolute bottom-2 left-3 text-[10px] text-[#7D8999]">
                Drag to orbit · scroll to zoom · neutral studio lighting
              </p>
            </div>
          ) : (
            <div className="p-10 text-center">
              <ImageIcon className="w-8 h-8 text-[#758195] mx-auto" />
              <p className="mt-3 text-sm text-[#DCE4EE]">
                Preview is not available for .{format || 'unknown'} files in the browser.
              </p>
              <a
                href={previewUrl}
                download
                className="mt-3 inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#344052] text-xs text-[#E9BE72] hover:border-[#E9BE72]"
              >
                Download source file
              </a>
            </div>
          )}

          <div className="grid gap-3 px-5 py-4 md:grid-cols-2 border-t border-[#242C39]">
            <div className="rounded-xl border border-[#28303C] bg-[#0D1219] p-4">
              <h3 className="text-[10px] uppercase tracking-[0.18em] text-[#8D98AA]">File & dimensions</h3>
              <dl className="mt-2 space-y-1 text-xs">
                <div className="flex justify-between gap-4"><dt className="text-[#8D98AA]">Path</dt><dd className="text-[#DCE4EE] text-right break-all">{asset.file}</dd></div>
                {dimensions && (
                  <div className="flex justify-between gap-4"><dt className="text-[#8D98AA]">Bounds</dt><dd className="text-[#DCE4EE]">{dimensions.map((v) => v.toFixed(2)).join(' × ')} m</dd></div>
                )}
                <div className="flex justify-between gap-4"><dt className="text-[#8D98AA]">Declared axes</dt><dd className="text-[#DCE4EE]">fwd {asset.forward_axis ?? '—'} / up {asset.up_axis ?? '—'}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-[#8D98AA]">Pivot</dt><dd className="text-[#DCE4EE] text-right">{asset.pivot_notes ?? 'Not declared'}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-[#8D98AA]">Clips</dt><dd className="text-[#DCE4EE] text-right">{clips.length ? clips.join(', ') : 'None'}</dd></div>
              </dl>
            </div>
            <div className="rounded-xl border border-[#28303C] bg-[#0D1219] p-4">
              <h3 className="text-[10px] uppercase tracking-[0.18em] text-[#8D98AA]">License & provenance</h3>
              <dl className="mt-2 space-y-1 text-xs">
                <div className="flex justify-between gap-4"><dt className="text-[#8D98AA]">License</dt><dd className="text-[#DCE4EE] text-right">{asset.license}{asset.license_version ? ` ${asset.license_version}` : ''}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-[#8D98AA]">Commercial</dt><dd className={asset.commercial_use === true ? 'text-[#8FD7A4]' : 'text-[#F0A36B]'}>{asset.commercial_use === true ? 'Declared verified' : 'Not verified'}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-[#8D98AA]">Modification</dt><dd className="text-[#DCE4EE]">{asset.modification_allowed === true ? 'Allowed' : 'Not allowed / unknown'}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-[#8D98AA]">Evidence</dt><dd className="text-[#DCE4EE] text-right break-all">{asset.evidence_file ?? 'None recorded'}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-[#8D98AA]">Shots</dt><dd className="text-[#DCE4EE] text-right">{asset.target_shots.join(', ') || 'None'}</dd></div>
              </dl>
            </div>
          </div>

          {warnings.length > 0 && (
            <div className="mx-5 mb-5 rounded-xl border border-[#5A4628] bg-[#211A10] p-4">
              <h3 className="text-[10px] uppercase tracking-[0.18em] text-[#E9BE72]">Preview checks</h3>
              <ul className="mt-2 space-y-1 text-xs text-[#E8CFA8]">
                {warnings.map((warning) => <li key={warning}>• {warning}</li>)}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
