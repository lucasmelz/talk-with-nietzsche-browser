# Talk with Nietzsche (browser edition)

A 3D Nietzsche you can talk to. You type or say something, he answers in character, out loud, with his mouth moving and a gesture that fits what he said.

![Nietzsche standing on a bridge, with the chat box below](screenshot.png)

The first version needed two things running next to the frontend: Mistral 7B in LM Studio for the text, and a small Python server that made the audio with SpeechT5 and the mouth shapes with Rhubarb. This one has no backend at all. The language model, the voice and the lip-sync all run in your browser, so the whole thing is a static site on GitHub Pages:

https://lucasmelz.github.io/talk-with-nietzsche-browser/

The catch is that it needs a recent Chrome and a fairly beefy machine (see [Requirements](#requirements)).

## How it works

When you send a message, this happens:

1. Your text goes to Chrome's built-in Prompt API (`LanguageModel`), which runs Gemini Nano on your device. The session is created with a system prompt that tells it to answer as Nietzsche, keep it under 400 characters, and reply with JSON only: `{ "message": "...", "action": "..." }`.
2. The reply is parsed. If the model wraps the JSON in extra text, the first `{...}` block is pulled out; if that fails too, he says "Parsing error!" and stays idle.
3. `message` goes to [Kokoro](https://github.com/hexgrad/kokoro) through `kokoro-js` (`onnx-community/Kokoro-82M-v1.0-ONNX`, voice `am_michael`). It runs on WebGPU at fp32 when `navigator.gpu` exists, and falls back to WASM with the q8 model otherwise. The raw samples are turned into a WAV blob and played through an `<audio>` element.
4. That audio element is connected to `wawa-lipsync`, which picks a viseme every frame. The avatar lerps the matching morph targets on the head, beard and teeth.
5. `action` picks the body animation. It has to be one of Idle, Dancing, NodInAgreement, ShakeHeadInDisagreement, Explaining, Greeting, Talking, TalkingCasually, Laughing or TalkingEmphatically, each of which is an FBX clip in `public/animations/`. Anything else falls back to Idle. The clip loops while the audio plays and fades back to Idle when it ends.

The prompt also asks him to start with "Hah, huh huh" whenever he picks Laughing, so the laugh is actually audible.

For speech input there's a mic button that uses the Web Speech API (`webkitSpeechRecognition` in Chrome). It stops on its own after a pause and leaves the transcript in the text box, so you can fix it before sending. Be aware that Chrome sends the mic audio to Google for recognition, so this is the one part that isn't on-device. Typing works without it.

The rest is the usual stuff:

- React 18 + Vite 4
- `@react-three/fiber` 8, `@react-three/drei` and three 0.153 for the scene. The avatar is `public/models/nietzsche.glb`, lit by an HDR environment map (`public/textures/little_paris_under_tower_8k.hdr`) that also serves as the background.
- Tailwind CSS 3 for the UI

The interesting code is in `src/hooks/`: `useAIServices.jsx` loads both models and tracks their download progress, `useChat.jsx` runs the request flow above, and `useSpeechRecognition.jsx` wraps the mic. The animation and lip-sync side is in `src/components/Avatar.jsx`.

## Requirements

- Chrome 138 or newer, with the Prompt API available. If `LanguageModel` isn't defined, the app shows an error and won't load.
- At least 22 GB free on the drive that holds your Chrome profile. Chrome checks for this before downloading Gemini Nano, and deletes the model again if free space drops below about 10 GB.
- A GPU with more than 4 GB of VRAM, or at least 16 GB of RAM.
- A GPU with WebGPU support helps Kokoro a lot. It works on WASM, just slower.

The first load downloads Gemini Nano (through Chrome) and the Kokoro weights (from Hugging Face). After that both are cached and it starts much faster.

## Running it locally

```bash
yarn
yarn dev
```

Then open the URL Vite prints in Chrome. To try a production build:

```bash
yarn build
yarn preview
```

## Deploying

`.github/workflows/deploy.yml` builds the site with yarn on Node 20 and deploys `dist/` to GitHub Pages on every push to `main`. You can also run it by hand from the Actions tab. For this to work, the repo's Pages source has to be set to "GitHub Actions" in Settings → Pages.

`vite.config.js` sets `base: './'` and assets are loaded relative to `import.meta.env.BASE_URL`, so the build works under the `/talk-with-nietzsche-browser/` subpath without any extra config.

## Troubleshooting

**The model never starts downloading.** Chrome only starts the Gemini Nano download from a user gesture, like a click. Right now the app asks for the model as soon as the page loads, so on a machine that doesn't have it yet nothing happens. I'm adding a "Download model" button to fix that. Once Chrome has the model, this stops mattering.

**I want to see what Chrome is doing with the model.** Open `chrome://on-device-internals`. It shows whether the model is downloaded, the download progress, and why it might be unavailable (not enough disk, unsupported hardware, and so on).

**The model disappeared after it worked before.** Probably disk space. Chrome removes Gemini Nano when free space falls below about 10 GB, and needs 22 GB free to download it again.

**`yarn` fails while building `sharp`.** `sharp` comes in through `kokoro-js` → `@huggingface/transformers`. If you have libvips installed with Homebrew, sharp tries to build against it and that often fails. Tell it to ignore the global one:

```bash
SHARP_IGNORE_GLOBAL_LIBVIPS=1 yarn
```

**The console says some nodes were not assigned to the preferred execution providers.** That's onnxruntime noting that a few ops in the Kokoro model run on the CPU instead of WebGPU. It's harmless and the voice still works.
