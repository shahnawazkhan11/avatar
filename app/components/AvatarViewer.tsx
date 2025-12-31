"use client";

import { useRef, useEffect, useState, Suspense } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";

// MediaPipe types
declare global {
  interface Window {
    FaceMesh: any;
    Camera: any;
  }
}

interface FaceData {
  // Head rotation
  headRotation: { x: number; y: number; z: number };
  // Blendshapes for Ready Player Me avatars
  mouthSmile: number;
  mouthOpen: number;
  browInnerUp: number;
  browOuterUp: number;
  eyeBlinkLeft: number;
  eyeBlinkRight: number;
  eyeWideLeft: number;
  eyeWideRight: number;
  jawOpen: number;
  mouthPucker: number;
}

// Helper to calculate distance between two points
function distance(
  p1: { x: number; y: number; z?: number },
  p2: { x: number; y: number; z?: number }
): number {
  return Math.sqrt(
    Math.pow(p2.x - p1.x, 2) +
      Math.pow(p2.y - p1.y, 2) +
      Math.pow((p2.z || 0) - (p1.z || 0), 2)
  );
}

// Process MediaPipe landmarks to get face data
function processLandmarks(landmarks: any[]): FaceData {
  // Key landmark indices for MediaPipe Face Mesh
  // Reference: https://github.com/google/mediapipe/blob/master/mediapipe/modules/face_geometry/data/canonical_face_model_uv_visualization.png

  // Eye landmarks
  const leftEyeTop = landmarks[159];
  const leftEyeBottom = landmarks[145];
  const leftEyeInner = landmarks[133];
  const leftEyeOuter = landmarks[33];

  const rightEyeTop = landmarks[386];
  const rightEyeBottom = landmarks[374];
  const rightEyeInner = landmarks[362];
  const rightEyeOuter = landmarks[263];

  // Mouth landmarks
  const upperLip = landmarks[13];
  const lowerLip = landmarks[14];
  const mouthLeft = landmarks[61];
  const mouthRight = landmarks[291];
  const upperLipTop = landmarks[0];
  const lowerLipBottom = landmarks[17];

  // Eyebrow landmarks
  const leftBrowInner = landmarks[107];
  const leftBrowOuter = landmarks[70];
  const rightBrowInner = landmarks[336];
  const rightBrowOuter = landmarks[300];

  // Nose tip for head pose estimation
  const noseTip = landmarks[1];
  const foreHead = landmarks[10];
  const chin = landmarks[152];
  const leftCheek = landmarks[234];
  const rightCheek = landmarks[454];

  // Calculate eye aspect ratios (for blink detection)
  const leftEyeHeight = distance(leftEyeTop, leftEyeBottom);
  const leftEyeWidth = distance(leftEyeInner, leftEyeOuter);
  const leftEAR = leftEyeHeight / (leftEyeWidth + 0.001);

  const rightEyeHeight = distance(rightEyeTop, rightEyeBottom);
  const rightEyeWidth = distance(rightEyeInner, rightEyeOuter);
  const rightEAR = rightEyeHeight / (rightEyeWidth + 0.001);

  // Blink detection (inverted - lower EAR means more closed)
  const eyeBlinkLeft = Math.max(0, Math.min(1, 1 - leftEAR * 4));
  const eyeBlinkRight = Math.max(0, Math.min(1, 1 - rightEAR * 4));

  // Eye wide (opposite of blink)
  const eyeWideLeft = Math.max(0, Math.min(1, (leftEAR - 0.2) * 3));
  const eyeWideRight = Math.max(0, Math.min(1, (rightEAR - 0.2) * 3));

  // Mouth open detection
  const mouthHeight = distance(upperLip, lowerLip);
  const mouthWidth = distance(mouthLeft, mouthRight);
  const mouthRatio = mouthHeight / (mouthWidth + 0.001);
  const jawOpen = Math.max(0, Math.min(1, mouthRatio * 2));
  const mouthOpen = jawOpen;

  // Smile detection - mouth corners relative to center
  const mouthCenter = {
    x: (mouthLeft.x + mouthRight.x) / 2,
    y: (mouthLeft.y + mouthRight.y) / 2,
  };

  // When smiling, mouth corners go up and out
  const smileLeft = upperLip.y - mouthLeft.y;
  const smileRight = upperLip.y - mouthRight.y;
  const smileAvg = (smileLeft + smileRight) / 2;
  const mouthSmile = Math.max(0, Math.min(1, smileAvg * 15 + 0.2));

  // Pucker detection (lips pushed forward)
  const mouthPucker = Math.max(
    0,
    Math.min(1, 1 - mouthWidth * 3 + mouthHeight * 2)
  );

  // Eyebrow detection
  const leftBrowHeight = leftEyeTop.y - leftBrowInner.y;
  const rightBrowHeight = rightEyeTop.y - rightBrowInner.y;
  const browInnerUp = Math.max(
    0,
    Math.min(1, ((leftBrowHeight + rightBrowHeight) / 2 - 0.02) * 10)
  );

  const leftBrowOuterHeight = leftEyeOuter.y - leftBrowOuter.y;
  const rightBrowOuterHeight = rightEyeOuter.y - rightBrowOuter.y;
  const browOuterUp = Math.max(
    0,
    Math.min(1, ((leftBrowOuterHeight + rightBrowOuterHeight) / 2 - 0.02) * 10)
  );

  // Head rotation estimation
  // Pitch (nodding) - based on nose tip relative to forehead/chin axis
  const faceHeight = distance(foreHead, chin);
  const noseToForehead = distance(noseTip, foreHead);
  const pitch = ((noseToForehead / faceHeight - 0.5) * 2 - 0.3) * Math.PI * 0.5;

  // Yaw (turning) - based on nose position relative to cheeks
  const leftDist = distance(noseTip, leftCheek);
  const rightDist = distance(noseTip, rightCheek);
  const yaw =
    ((rightDist - leftDist) / (leftDist + rightDist + 0.001)) * Math.PI * 0.8;

  // Roll (tilting) - based on eye positions
  const eyeAngle = Math.atan2(
    rightEyeInner.y - leftEyeInner.y,
    rightEyeInner.x - leftEyeInner.x
  );
  const roll = eyeAngle * 0.5;

  return {
    headRotation: { x: pitch, y: yaw, z: roll },
    mouthSmile,
    mouthOpen,
    browInnerUp,
    browOuterUp,
    eyeBlinkLeft,
    eyeBlinkRight,
    eyeWideLeft,
    eyeWideRight,
    jawOpen,
    mouthPucker,
  };
}

// Avatar model component
function AvatarModel({
  url,
  faceData,
}: {
  url: string;
  faceData: FaceData | null;
}) {
  const { scene } = useGLTF(url);
  const modelRef = useRef<THREE.Group>(null);
  const headBoneRef = useRef<THREE.Bone | null>(null);
  const meshesWithMorphs = useRef<THREE.SkinnedMesh[]>([]);

  // Find head bone and meshes with morph targets on load
  useEffect(() => {
    scene.traverse((child) => {
      if (child instanceof THREE.Bone && child.name === "Head") {
        headBoneRef.current = child;
      }
      if (
        child instanceof THREE.SkinnedMesh &&
        child.morphTargetDictionary &&
        child.morphTargetInfluences
      ) {
        meshesWithMorphs.current.push(child);
        console.log("Found mesh with morphs:", child.name);
        console.log(
          "Available blendshapes:",
          Object.keys(child.morphTargetDictionary)
        );
      }
    });
  }, [scene]);

  // Apply face data every frame
  useFrame(() => {
    if (!faceData) return;

    // Apply head rotation
    if (headBoneRef.current) {
      headBoneRef.current.rotation.x = THREE.MathUtils.lerp(
        headBoneRef.current.rotation.x,
        faceData.headRotation.x,
        0.3
      );
      headBoneRef.current.rotation.y = THREE.MathUtils.lerp(
        headBoneRef.current.rotation.y,
        faceData.headRotation.y,
        0.3
      );
      headBoneRef.current.rotation.z = THREE.MathUtils.lerp(
        headBoneRef.current.rotation.z,
        faceData.headRotation.z,
        0.3
      );
    }

    // Apply blendshapes to all meshes that have morph targets
    meshesWithMorphs.current.forEach((mesh) => {
      const dict = mesh.morphTargetDictionary;
      const influences = mesh.morphTargetInfluences;
      if (!dict || !influences) return;

      // Ready Player Me blendshape mappings
      const blendshapeMap: { [key: string]: number } = {
        // Mouth
        mouthSmile: faceData.mouthSmile,
        mouthSmileLeft: faceData.mouthSmile,
        mouthSmileRight: faceData.mouthSmile,
        mouthOpen: faceData.mouthOpen,
        jawOpen: faceData.jawOpen,
        mouthPucker: faceData.mouthPucker,
        // Eyes
        eyeBlinkLeft: faceData.eyeBlinkLeft,
        eyeBlinkRight: faceData.eyeBlinkRight,
        eyeWideLeft: faceData.eyeWideLeft,
        eyeWideRight: faceData.eyeWideRight,
        // Brows
        browInnerUp: faceData.browInnerUp,
        browOuterUpLeft: faceData.browOuterUp,
        browOuterUpRight: faceData.browOuterUp,
        // ARKit compatible names (Ready Player Me uses these)
        mouthSmile_L: faceData.mouthSmile,
        mouthSmile_R: faceData.mouthSmile,
        eyeBlink_L: faceData.eyeBlinkLeft,
        eyeBlink_R: faceData.eyeBlinkRight,
        browInnerUp_L: faceData.browInnerUp,
        browInnerUp_R: faceData.browInnerUp,
        jawOpen: faceData.jawOpen,
      };

      // Apply each blendshape with smoothing
      Object.entries(blendshapeMap).forEach(([name, value]) => {
        if (dict[name] !== undefined) {
          const index = dict[name];
          influences[index] = THREE.MathUtils.lerp(
            influences[index],
            value,
            0.4
          );
        }
      });
    });
  });

  return (
    <primitive
      ref={modelRef}
      object={scene}
      position={[0, -1.5, 0]}
      scale={1.5}
    />
  );
}

// Loading component
function LoadingAvatar() {
  return (
    <mesh>
      <sphereGeometry args={[0.5, 32, 32]} />
      <meshStandardMaterial color="#6366f1" wireframe />
    </mesh>
  );
}

// Main component
export default function AvatarViewer({
  avatarUrl,
  onClose,
}: {
  avatarUrl: string;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [faceData, setFaceData] = useState<FaceData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const faceMeshRef = useRef<any>(null);
  const cameraRef = useRef<any>(null);

  useEffect(() => {
    let mounted = true;

    async function initFaceTracking() {
      try {
        // Load MediaPipe scripts dynamically
        await loadScript(
          "https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js"
        );
        await loadScript(
          "https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/face_mesh.js"
        );

        if (!mounted) return;

        // Initialize FaceMesh
        const faceMesh = new window.FaceMesh({
          locateFile: (file: string) => {
            return `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`;
          },
        });

        faceMesh.setOptions({
          maxNumFaces: 1,
          refineLandmarks: true,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });

        faceMesh.onResults((results: any) => {
          if (results.multiFaceLandmarks && results.multiFaceLandmarks[0]) {
            const landmarks = results.multiFaceLandmarks[0];
            const data = processLandmarks(landmarks);
            setFaceData(data);
          }
        });

        faceMeshRef.current = faceMesh;

        // Get webcam
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480 },
        });

        if (!mounted) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();

          // Start camera processing
          const camera = new window.Camera(videoRef.current, {
            onFrame: async () => {
              if (faceMeshRef.current && videoRef.current) {
                await faceMeshRef.current.send({ image: videoRef.current });
              }
            },
            width: 640,
            height: 480,
          });

          cameraRef.current = camera;
          camera.start();
          setIsLoading(false);
        }
      } catch (err) {
        console.error("Face tracking error:", err);
        setError(
          "Failed to initialize face tracking. Please allow camera access."
        );
        setIsLoading(false);
      }
    }

    initFaceTracking();

    return () => {
      mounted = false;
      if (cameraRef.current) {
        cameraRef.current.stop();
      }
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  // Helper to load scripts
  function loadScript(src: string): Promise<void> {
    return new Promise((resolve, reject) => {
      // Check if already loaded
      if (document.querySelector(`script[src="${src}"]`)) {
        resolve();
        return;
      }
      const script = document.createElement("script");
      script.src = src;
      script.onload = () => resolve();
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100vw",
        height: "100vh",
        backgroundColor: "#0a0a0a",
        zIndex: 1000,
      }}
    >
      {/* Hidden video for face tracking */}
      <video
        ref={videoRef}
        style={{
          position: "absolute",
          width: 200,
          height: 150,
          bottom: 20,
          right: 20,
          borderRadius: 8,
          border: "2px solid #333",
          objectFit: "cover",
          zIndex: 10,
        }}
        playsInline
        muted
      />

      {/* Status bar */}
      <div
        style={{
          position: "absolute",
          top: 20,
          left: 20,
          zIndex: 10,
          display: "flex",
          gap: 10,
          alignItems: "center",
        }}
      >
        <button
          onClick={onClose}
          style={{
            padding: "10px 20px",
            backgroundColor: "#dc2626",
            color: "#fff",
            border: "none",
            borderRadius: 8,
            cursor: "pointer",
            fontSize: 14,
            fontWeight: 500,
          }}
        >
          ← Back
        </button>
        <div
          style={{
            padding: "10px 20px",
            backgroundColor: faceData ? "#22c55e" : "#666",
            color: "#fff",
            borderRadius: 8,
            fontSize: 14,
          }}
        >
          {isLoading
            ? "Loading..."
            : faceData
            ? "🟢 Face Detected"
            : "⚪ No Face"}
        </div>
      </div>

      {/* Error display */}
      {error && (
        <div
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            color: "#dc2626",
            fontSize: 18,
            textAlign: "center",
            zIndex: 10,
          }}
        >
          {error}
        </div>
      )}

      {/* 3D Canvas */}
      <Canvas
        camera={{ position: [0, 0, 3], fov: 50 }}
        style={{ width: "100%", height: "100%" }}
      >
        <ambientLight intensity={0.6} />
        <directionalLight position={[5, 5, 5]} intensity={1} />
        <directionalLight position={[-5, 5, -5]} intensity={0.5} />

        <Suspense fallback={<LoadingAvatar />}>
          <AvatarModel url={avatarUrl} faceData={faceData} />
        </Suspense>

        <OrbitControls
          enablePan={false}
          minDistance={2}
          maxDistance={5}
          target={[0, 0, 0]}
        />
      </Canvas>

      {/* Debug info */}
      {faceData && (
        <div
          style={{
            position: "absolute",
            bottom: 20,
            left: 20,
            padding: 15,
            backgroundColor: "rgba(0,0,0,0.8)",
            borderRadius: 8,
            color: "#fff",
            fontSize: 12,
            fontFamily: "monospace",
            zIndex: 10,
          }}
        >
          <div>Smile: {(faceData.mouthSmile * 100).toFixed(0)}%</div>
          <div>Mouth Open: {(faceData.jawOpen * 100).toFixed(0)}%</div>
          <div>Blink L: {(faceData.eyeBlinkLeft * 100).toFixed(0)}%</div>
          <div>Blink R: {(faceData.eyeBlinkRight * 100).toFixed(0)}%</div>
          <div>Head Y: {(faceData.headRotation.y * 57.3).toFixed(0)}°</div>
        </div>
      )}
    </div>
  );
}
