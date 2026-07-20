import { useCallback, useEffect, useRef, useState } from 'react';
import { getPoseLandmarker, detectForVideo, POSE_CONNECTIONS } from '../lib/poseLandmarker';
import { computeAngles } from '../lib/angles';
import { classify } from '../lib/postureRules';
import type { ClassificationResult, Point3D } from '../types/posture';

export type CameraStatus = 'idle' | 'loading-model' | 'requesting-camera' | 'live' | 'error';

interface UsePostureDetectionResult {
  videoRef: React.RefObject<HTMLVideoElement>;
  canvasRef: React.RefObject<HTMLCanvasElement>;
  status: CameraStatus;
  errorMessage: string | null;
  result: ClassificationResult | null;
  fps: number;
  start: () => Promise<void>;
  stop: () => void;
}

/**
 * Drives the whole real-time pipeline: opens the webcam, runs MediaPipe Pose
 * (WASM, GPU-delegated) on every video frame in the browser, computes
 * ergonomic joint angles, classifies posture against the rule engine, and
 * draws a color-coded skeleton overlay. Nothing here is ever uploaded —
 * only the derived numeric angles are sent to the backend (see useSession).
 */
export function usePostureDetection(onFrame?: (r: ClassificationResult) => void): UsePostureDetectionResult {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number>(performance.now());
  const fpsHistoryRef = useRef<number[]>([]);
  const onFrameRef = useRef(onFrame);
  onFrameRef.current = onFrame;

  const [status, setStatus] = useState<CameraStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<ClassificationResult | null>(null);
  const [fps, setFps] = useState(0);

  const drawSkeleton = useCallback(
    (landmarks: Point3D[], isCorrect: boolean) => {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      if (!canvas || !video) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const color = isCorrect ? '#22C55E' : '#EF4444';
      const px = (p: Point3D) => ({ x: p.x * canvas.width, y: p.y * canvas.height });

      ctx.lineWidth = 3;
      ctx.strokeStyle = color;
      for (const [a, b] of POSE_CONNECTIONS) {
        const pa = landmarks[a];
        const pb = landmarks[b];
        if (!pa || !pb) continue;
        const pa2 = px(pa);
        const pb2 = px(pb);
        ctx.beginPath();
        ctx.moveTo(pa2.x, pa2.y);
        ctx.lineTo(pb2.x, pb2.y);
        ctx.stroke();
      }

      ctx.fillStyle = '#2DD4BF';
      for (const idx of [0, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) {
        const p = landmarks[idx];
        if (!p) continue;
        const p2 = px(p);
        ctx.beginPath();
        ctx.arc(p2.x, p2.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    [],
  );

  const loop = useCallback(async () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) {
      rafRef.current = requestAnimationFrame(loop);
      return;
    }
    try {
      const landmarker = await getPoseLandmarker();
      const now = performance.now();
      const detection = detectForVideo(landmarker, video, now);

      if (detection.landmarks && detection.landmarks.length > 0) {
        const landmarks = detection.landmarks[0] as Point3D[];
        const { angles, postureState } = computeAngles(landmarks);
        const classification = classify(angles, postureState);
        drawSkeleton(landmarks, classification.isCorrect);
        setResult(classification);
        onFrameRef.current?.(classification);
      }

      const delta = now - lastFrameTimeRef.current;
      lastFrameTimeRef.current = now;
      const instantFps = delta > 0 ? 1000 / delta : 0;
      fpsHistoryRef.current.push(instantFps);
      if (fpsHistoryRef.current.length > 20) fpsHistoryRef.current.shift();
      const avgFps = fpsHistoryRef.current.reduce((a, b) => a + b, 0) / fpsHistoryRef.current.length;
      setFps(Math.round(avgFps));
    } catch (err) {
      console.error('Pose detection error', err);
    }
    rafRef.current = requestAnimationFrame(loop);
  }, [drawSkeleton]);

  const start = useCallback(async () => {
    setErrorMessage(null);
    try {
      setStatus('loading-model');
      await getPoseLandmarker();

      setStatus('requesting-camera');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: false,
      });
      streamRef.current = stream;

      const video = videoRef.current;
      if (!video) throw new Error('Video element not ready');
      video.srcObject = stream;
      await video.play();

      setStatus('live');
      rafRef.current = requestAnimationFrame(loop);
    } catch (err) {
      console.error(err);
      setStatus('error');
      setErrorMessage(
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Camera access was denied. Please allow camera permissions and try again.'
          : 'Could not start the camera or pose model. Check your webcam and connection.',
      );
    }
  }, [loop]);

  const stop = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setStatus('idle');
  }, []);

  useEffect(() => () => stop(), [stop]);

  return { videoRef, canvasRef, status, errorMessage, result, fps, start, stop };
}
