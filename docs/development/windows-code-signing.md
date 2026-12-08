# Windows Authenticode Code Signing for G-Browser

To eliminate the **"Windows protected your PC" (Microsoft Defender SmartScreen)** warning for end users installing `G-Browser-Setup-x64.exe`, the installer must be signed with an Authenticode certificate trusted by Microsoft.

`.github/workflows/auto_upstream_sync.yml` Stage 5 already supports automatic signing with zero extra code changes once secrets are added under **Repository Settings → Secrets and variables → Actions**.

## Option 1: Microsoft Trusted Signing (Recommended — Instant SmartScreen Trust)

Microsoft Trusted Signing (Azure Artifact Signing) issues short-lived certificates from Microsoft's own CA, giving immediate SmartScreen reputation from the first release.

Configure these GitHub Actions Secrets:

- `AZURE_CLIENT_ID`
- `AZURE_TENANT_ID`
- `AZURE_CLIENT_SECRET`
- `TRUSTED_SIGNING_ENDPOINT` (for example `https://weu.codesigning.azure.net/`)
- `TRUSTED_SIGNING_ACCOUNT`
- `TRUSTED_SIGNING_PROFILE`

## Option 2: Standard EV / OV Code Signing PFX Certificate

Configure these GitHub Actions Secrets:

- `WINDOWS_CODESIGN_PFX_BASE64`: Base64-encoded `.pfx` file (`[Convert]::ToBase64String([IO.File]::ReadAllBytes("cert.pfx"))`)
- `WINDOWS_CODESIGN_PFX_PASSWORD`: Certificate password

Stage 5 signs `G-Browser-Setup-x64.exe` with SHA-256 and an RFC 3161 DigiCert timestamp, verifies `Get-AuthenticodeSignature == Valid`, and then generates `SHA256SUMS.txt`.

## Option 3: SignPath Foundation (Free for Open-Source Projects)

Open-source repositories can apply for free trusted code signing via https://signpath.org/ and connect the SignPath GitHub Action to sign release artifacts before publishing.
