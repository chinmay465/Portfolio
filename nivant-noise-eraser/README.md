# Nivant (निवांत)

Plays any video or audio file with the background noise taken out as it plays, and saves a cleaned
copy. Expo (React Native) app for Android 10 and later, with a Kotlin audio engine.

It exists because Samsung's Audio Eraser wasn't offered for a long video, only for a trimmed piece
of it. Nivant works on files of any length: sound goes through in small pieces, so a film needs no
more memory than a clip.

## Use

1. Install `nivant-apk` from the latest run of the Nivant workflow.
2. Press **Open video**, or choose Nivant from **Open with** in My Files or Gallery.
3. Move **Noise removal** and **Voice boost** while it plays; flip **Original / Cleaned** to compare.
4. **Save cleaned copy** writes a new file to `Movies/Nivant` (`Music/Nivant` for audio). It goes on
   with the screen off. The original file is never changed.

## Offline

The model is inside the APK and the app has no `INTERNET` permission, so Android refuses any
connection the app or a library in it might try. `scripts/privacy-check.sh` reads the permissions of
the built APK in CI and fails the build if network access ever appears.

## How it works

`modules/nivant-audio/android`:

- `SherpaVoiceEngine`: [DPDFNet](https://github.com/ceva-ip/DPDFNet) (48 kHz speech enhancement) run
  by [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) on the phone's CPU, 10 ms at a time.
- `VoiceMixer`: gives the model one mono mix, lines its voice up with the original (it comes out
  40 ms late), and treats what is left of each side as background. The sliders set the two gains.
- `NivantPlayerView`: plays the file with ExoPlayer, with the mixer in its audio chain
  (`CleanAudioProcessor`). The controls over it are in `src/ui/PlayerControls.tsx`.
- `ExportService` saves in three steps, in a foreground service:
  1. `SoundCleaner` takes the sound out and decodes it.
  2. `ParallelVoiceEngine` cleans several parts of it at once, one per core, each with a run-up so
     the joins can't be heard, and the result is encoded to AAC. Reading, mixing and encoding run
     side by side. There are two models:
     [DeepFilterNet3](https://github.com/Rikorose/DeepFilterNet) (`DeepFilterCleaner`, "Fast") takes
     many seconds of sound in one go and is over ten times faster; DPDFNet ("Better") removes a
     little more noise. "Auto" times the phone for a moment and takes Better if it would finish in
     a few minutes. Playing uses Better unless Fast is chosen.
  3. `Reattacher` writes the new sound beside the original picture, copied packet by packet. There
     is no video encoder in the app, so the picture can't lose quality. `PixelShape` notes down
     pixels that aren't square.
- `SkippableExtractors` and `MkvIndex`: an MKV without an index (cut short, or badly made) can't
  normally be skipped through, so the player makes the index itself.

## Limits

- Two groups, voice and background, not Samsung's six. Music counts as background: lower **Noise
  removal** to keep songs.
- A saved copy has stereo sound, the audio track chosen in the player and no subtitles.
- A picture format that an MP4 can't hold as it is can't be saved; the picture is never re-encoded.
- Sound the phone itself can't decode (often DTS) can't be cleaned.
- Saving needs free space of the file's size plus 200 MB.
- Android 15 and later stop background work of this kind after six hours a day.

## Develop

    npm ci
    npm run engine        # downloads the library and model, checksum-checked (build time only)
    npx expo run:android

`npm test`, `npm run lint` and `npm run typecheck` cover the screens; `npm run build` makes a web
preview with a stand-in for the engine. `./gradlew :nivant-audio:testDebugUnitTest` tests the
mixer. `e2e/device.sh <apk>` saves a cleaned three-minute video on an emulator and checks it.

## Credits

DPDFNet by Ceva (Apache-2.0), DeepFilterNet3 by Hendrik Schröter (MIT or Apache-2.0), sherpa-onnx (Apache-2.0), ONNX Runtime (MIT), AndroidX Media3
(Apache-2.0).
