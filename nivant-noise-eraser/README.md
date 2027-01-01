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
- `CleanAudioProcessor`: puts the mixer in a Media3 audio chain. `NivantPlayerView` (ExoPlayer) and
  `ExportService` (Media3 Transformer) use the same one, so the copy sounds like the preview.
- Saving copies the picture as it is and encodes new AAC sound, in a foreground service.

## Limits

- Two groups, voice and background, not Samsung's six. Music counts as background: lower **Noise
  removal** to keep songs.
- A saved copy has stereo sound, the first audio track and no subtitles.
- Sound the phone itself can't decode (often DTS) can't be cleaned.
- Saving needs free space of twice the file's size plus 200 MB for a moment.
- Android 15 and later stop background work of this kind after six hours a day.

## Develop

    npm ci
    npm run engine        # downloads the library and model, checksum-checked (build time only)
    npx expo run:android

`npm test`, `npm run lint` and `npm run typecheck` cover the screens; `npm run build` makes a web
preview with a stand-in for the engine. `./gradlew :nivant-audio:testDebugUnitTest` tests the
mixer. `e2e/device.sh <apk>` saves a cleaned three-minute video on an emulator and checks it.

## Credits

DPDFNet by Ceva (Apache-2.0), sherpa-onnx (Apache-2.0), ONNX Runtime (MIT), AndroidX Media3
(Apache-2.0).
