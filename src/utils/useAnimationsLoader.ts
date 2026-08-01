import { useFBX, useAnimations } from "@react-three/drei";
import { MutableRefObject } from "react";

type AnimationData = {
  filePath: string;
  name: string;
};

// Resolve a public-asset path against Vite's BASE_URL, regardless of
// whether filePath was written with or without a leading slash.
// e.g. base "./" + "/animations/Dancing.fbx" -> "./animations/Dancing.fbx"
function resolveAssetPath(filePath: string) {
  return `${import.meta.env.BASE_URL}${filePath.replace(/^\/+/, "")}`;
}

export function useAnimationsLoader(
  animationsData: AnimationData[],
  groupRef: MutableRefObject<any>
) {
  const animations = animationsData.map((data) => {
    const { animations: loadedAnimations } = useFBX(
      resolveAssetPath(data.filePath)
    );
    loadedAnimations[0].name = data.name;
    return loadedAnimations[0];
  });

  const { actions } = useAnimations(animations, groupRef);

  return { animations, actions };
}