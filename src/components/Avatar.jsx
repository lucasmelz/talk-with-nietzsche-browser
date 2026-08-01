import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import React, { useEffect, useRef, useState } from "react";
import { useAnimationsLoader } from "../utils/useAnimationsLoader";
import { animationsData } from "../constants/animationData";
import { VISEMES } from "wawa-lipsync";

import * as THREE from "three";
import { useChat } from "../hooks/useChat";

export function Avatar(props) {
  const { loading, message, action, setAction, audioRef, lipsyncManagerRef } =
    useChat();
  const morphTargetSmoothing = 0.3;

  const group = useRef();
    const { nodes, materials, scene } = useGLTF(
    `${import.meta.env.BASE_URL}models/nietzsche.glb`
  );
  const { actions } = useAnimationsLoader(animationsData, group);

  // Helper to lerp a morph target across all skinned meshes
  const lerpMorphTarget = (target, value, speed = 0.1) => {
    scene.traverse((child) => {
      if (child.isSkinnedMesh && child.morphTargetDictionary) {
        const index = child.morphTargetDictionary[target];
        if (
          index === undefined ||
          child.morphTargetInfluences[index] === undefined
        ) {
          return;
        }
        child.morphTargetInfluences[index] = THREE.MathUtils.lerp(
          child.morphTargetInfluences[index],
          value,
          speed
        );
      }
    });
  };

  // Real-time lip sync via wawa-lipsync
  useFrame(() => {
    if (!lipsyncManagerRef?.current) return;

    const lipsync = lipsyncManagerRef.current;
    lipsync.processAudio();

    const currentViseme = lipsync.viseme;
    const state = lipsync.state;

    // Lerp to the active viseme
    if (currentViseme) {
      lerpMorphTarget(
        currentViseme,
        1,
        state === "vowel" ? 0.2 : 0.4
      );
    }

    // Lerp all other visemes to 0
    Object.values(VISEMES).forEach((visemeName) => {
      if (visemeName === currentViseme) return;
      lerpMorphTarget(
        visemeName,
        0,
        state === "vowel" ? 0.1 : 0.2
      );
    });
  });

  // Play Idle on mount
  const idleStarted = useRef(false);
  useEffect(() => {
    if (idleStarted.current || !actions["Idle"]) return;
    idleStarted.current = true;
    actions["Idle"].reset().fadeIn(0.5).play();
  }, [actions]);

  // Read these through refs so they don't re-trigger the effect
  const actionsRef = useRef(actions);
  const actionNameRef = useRef(action);
  actionsRef.current = actions;
  actionNameRef.current = action;

  const FADE_IN = 0.4;
  const FADE_OUT = 0.8;

  useEffect(() => {
    if (!message) return;

    const audio = audioRef?.current;
    const current = actionsRef.current[actionNameRef.current];
    const idle = actionsRef.current["Idle"];
    if (!current || !audio || !audio.src) return;

    let started = false;

    const startGesture = () => {
      if (started) return;
      started = true;
      current.reset();
      current.setLoop(THREE.LoopRepeat, Infinity);
      current.clampWhenFinished = false;
      current.fadeIn(FADE_IN).play();
      idle?.fadeOut(FADE_IN);
    };

    const backToIdle = () => {
      if (!started) return;      // never started → nothing to unwind, no flash
      started = false;
      if (idle) {
        idle.enabled = true;
        idle.play();
        idle.fadeIn(FADE_OUT);
      }
      current.fadeOut(FADE_OUT);
    };

    audio.addEventListener("playing", startGesture);
    audio.addEventListener("ended", backToIdle);
    audio.addEventListener("error", backToIdle);

    audio.currentTime = 0;
    audio.play().catch((err) => console.warn("Audio playback failed:", err));

    return () => {
      audio.removeEventListener("playing", startGesture);
      audio.removeEventListener("ended", backToIdle);
      audio.removeEventListener("error", backToIdle);
      backToIdle();
    };
  }, [message, audioRef]);

  return (
    <group {...props} dispose={null} ref={group}>
      <primitive object={nodes.Hips} />
      <skinnedMesh
        geometry={nodes.Wolf3D_Body.geometry}
        material={materials.Wolf3D_Body}
        skeleton={nodes.Wolf3D_Body.skeleton}
      />
      <skinnedMesh
        geometry={nodes.Wolf3D_Outfit_Bottom.geometry}
        material={materials.Wolf3D_Outfit_Bottom}
        skeleton={nodes.Wolf3D_Outfit_Bottom.skeleton}
      />
      <skinnedMesh
        geometry={nodes.Wolf3D_Outfit_Footwear.geometry}
        material={materials.Wolf3D_Outfit_Footwear}
        skeleton={nodes.Wolf3D_Outfit_Footwear.skeleton}
      />
      <skinnedMesh
        geometry={nodes.Wolf3D_Outfit_Top.geometry}
        material={materials.Wolf3D_Outfit_Top}
        skeleton={nodes.Wolf3D_Outfit_Top.skeleton}
      />
      <skinnedMesh
        geometry={nodes.Wolf3D_Hair.geometry}
        material={materials.Wolf3D_Hair}
        skeleton={nodes.Wolf3D_Hair.skeleton}
      />
      <skinnedMesh
        name="EyeLeft"
        geometry={nodes.EyeLeft.geometry}
        material={materials.Wolf3D_Eye}
        skeleton={nodes.EyeLeft.skeleton}
        morphTargetDictionary={nodes.EyeLeft.morphTargetDictionary}
        morphTargetInfluences={nodes.EyeLeft.morphTargetInfluences}
      />
      <skinnedMesh
        name="EyeRight"
        geometry={nodes.EyeRight.geometry}
        material={materials.Wolf3D_Eye}
        skeleton={nodes.EyeRight.skeleton}
        morphTargetDictionary={nodes.EyeRight.morphTargetDictionary}
        morphTargetInfluences={nodes.EyeRight.morphTargetInfluences}
      />
      <skinnedMesh
        name="Wolf3D_Head"
        geometry={nodes.Wolf3D_Head.geometry}
        material={materials.Wolf3D_Skin}
        skeleton={nodes.Wolf3D_Head.skeleton}
        morphTargetDictionary={nodes.Wolf3D_Head.morphTargetDictionary}
        morphTargetInfluences={nodes.Wolf3D_Head.morphTargetInfluences}
      />
      <skinnedMesh
        name="Wolf3D_Beard"
        geometry={nodes.Wolf3D_Beard.geometry}
        material={materials.Wolf3D_Beard}
        skeleton={nodes.Wolf3D_Beard.skeleton}
        morphTargetDictionary={nodes.Wolf3D_Beard.morphTargetDictionary}
        morphTargetInfluences={nodes.Wolf3D_Beard.morphTargetInfluences}
      />

      <skinnedMesh
        name="Wolf3D_Teeth"
        geometry={nodes.Wolf3D_Teeth.geometry}
        material={materials.Wolf3D_Teeth}
        skeleton={nodes.Wolf3D_Teeth.skeleton}
        morphTargetDictionary={nodes.Wolf3D_Teeth.morphTargetDictionary}
        morphTargetInfluences={nodes.Wolf3D_Teeth.morphTargetInfluences}
      />
    </group>
  );
}

useGLTF.preload(`${import.meta.env.BASE_URL}models/nietzsche.glb`);
