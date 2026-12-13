# Credits and redistribution

The [MIT license](LICENSE) covers this project's own code and arrangements, and any rights we hold in the accompanying artwork. NOËL was developed with AI assistance. The two aurora landscapes and three sample photos were generated for the project. The previews are captures of this scene. No rights in user imports or third-party material are granted by that license.

| Component | Terms and source |
| --- | --- |
| Three.js 0.180.0 | [MIT](https://github.com/mrdoob/three.js/blob/r180/LICENSE) |
| MediaPipe Tasks Vision 0.10.34 | [Apache 2.0](site/vendor/licenses/apache-2.0.txt) · [Google AI Edge](https://github.com/google-ai-edge/mediapipe) |
| Mediabunny 1.66.5 | MPL 2.0 · [Exact unmodified source package](https://registry.npmjs.org/mediabunny/-/mediabunny-1.66.5.tgz) |
| Great Vibes and Cormorant Garamond via Fontsource 5.3.0 | SIL Open Font License 1.1 · [Great Vibes](https://github.com/google/fonts/tree/main/ofl/greatvibes) · [Cormorant Garamond](https://github.com/google/fonts/tree/main/ofl/cormorantgaramond) |
| VCSL and VSCO 2 Community Edition by Versilian Studios | [CC0](site/vendor/licenses/cc0.txt) · [Note-by-note sample credits](site/vendor/licenses/versilian.txt) |
| esbuild 0.28.2 (build tool) | [MIT](https://github.com/evanw/esbuild/blob/master/LICENSE.md) |

The build includes runtime notices in `vendor/licenses/`. Keep them with distributed builds. If you distribute Mediabunny, preserve access to its corresponding source under the MPL.

Google's [Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) model is separate. Local builds retrieve [float16, revision 1](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task) and verify SHA-256. The Pages build fetches it on demand with an integrity check. Review applicable model terms before redistributing a local or portable build.

The app performs arrangements of *We Wish You a Merry Christmas* and *Silent Night* and includes original music. Commercial recordings appear as links to Apple Music. Check your rights before sharing any imported photos or audio.
