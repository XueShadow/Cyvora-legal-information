# APK Release Process

Build only an authorized signed release artifact. Verify application ID,
version name/code, SDK levels, APK hash, install startup, upgrade behavior,
and signing certificate. Upload the artifact to the official GitHub release
only after explicit approval.

Never publish a debug APK or fabricate checksum/signing values. Use
`npm run validate:release` only to inspect public GitHub metadata; it does not
independently verify an APK.
