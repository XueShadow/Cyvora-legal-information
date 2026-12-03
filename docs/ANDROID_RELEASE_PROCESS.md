# Android Release Process

Status: **Operator procedure — no automatic publishing**

1. Build an authorized release APK/AAB using the protected signing environment.
2. Never build or substitute a local debug APK for a public release.
3. Verify the application ID (`applicationId`) in the Android build.
4. Record the exact version name and version code.
5. Record minimum and target SDK values.
6. Verify the APK and AAB with `apksigner verify -v --print-certs` or the
   project-approved validator.
7. Confirm the signing-certificate SHA-256 fingerprint against the owner-
   authorized production certificate.
8. Calculate the APK SHA-256 and publish it only with verified artifact evidence.
9. Install on a representative supported device and test startup.
10. Test upgrade compatibility from the previous authorized version.
11. Upload only the approved artifact to `XueShadow/Cyvora` GitHub Releases.
12. Verify the asset URL, size, tag, release name, stable/prerelease state, and
   repository ownership.
13. Run `npm run validate:release` and review its result.
14. Update release notes and website metadata only after independent verification.

Never commit or print keystore files, passwords, signing passwords, service-role
keys, or API keys. Publishing requires explicit operator authorization.
