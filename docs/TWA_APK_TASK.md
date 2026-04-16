# Animal Merge → Google Play APK 생성 작업 지시서

> PWA manifest 추가 + Bubblewrap TWA로 APK/AAB 빌드.
> 구글플레이 내부 테스트 트랙 업로드용.

---

## Step 1: PWA 아이콘 생성

기존 앱 로고(public/ 또는 프로젝트 내 이미지)를 기반으로 아이콘 생성.
이미지 편집이 불가하면 단색 배경 + 텍스트로 대체.

```
public/icon-192.png   (192x192)
public/icon-512.png   (512x512)
```

아이콘 파일이 이미 있으면 리사이즈만 한다.
없으면 sharp 또는 canvas로 생성:

```bash
npm install sharp --save-dev
```

```js
// scripts/generate-icons.js
const sharp = require('sharp');
const src = 'public/icon-512.png'; // 또는 가장 큰 로고 파일
sharp(src).resize(192, 192).toFile('public/icon-192.png');
sharp(src).resize(512, 512).toFile('public/icon-512.png');
```

## Step 2: public/manifest.json 생성

```json
{
  "name": "동물합치기",
  "short_name": "동물합치기",
  "start_url": "/",
  "scope": "/",
  "display": "standalone",
  "orientation": "portrait",
  "background_color": "#f5f0e6",
  "theme_color": "#FF6B35",
  "icons": [
    {
      "src": "/icon-192.png",
      "sizes": "192x192",
      "type": "image/png",
      "purpose": "any"
    },
    {
      "src": "/icon-512.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "any maskable"
    }
  ]
}
```

## Step 3: index.html에 manifest 링크 추가

`<head>` 안에 추가 (이미 있으면 스킵):

```html
<link rel="manifest" href="/manifest.json" />
<meta name="theme-color" content="#FF6B35" />
```

## Step 4: Vercel 배포

```bash
git add public/manifest.json public/icon-192.png public/icon-512.png
git add index.html
git commit -m "feat: add PWA manifest and icons for TWA"
git push
```

배포 후 확인:
```bash
curl -I https://animal-merge.vercel.app/manifest.json
# 200 OK 확인
```

## Step 5: Bubblewrap 설치 및 초기화

```bash
npm install -g @bubblewrap/cli
```

별도 디렉토리에서 작업 (animal-merge 프로젝트 밖):

```bash
mkdir ../animal-merge-twa
cd ../animal-merge-twa

bubblewrap init --manifest https://animal-merge.vercel.app/manifest.json
```

init 시 인터랙티브 프롬프트 답변:
- **Application name**: 동물합치기
- **Short name**: 동물합치기
- **Application ID**: com.animalmege.twa
- **Display mode**: standalone
- **Status bar color**: #FF6B35
- **Splash screen color**: #f5f0e6
- **Key store location**: ./android.keystore (기본값)
- **Key name**: android (기본값)

JDK/Android SDK 설치 묻는 프롬프트 → Y (자동 설치)
Signing Key 생성 묻는 프롬프트 → Y (새로 생성)

> 키스토어 비밀번호는 반드시 기록해둘 것. 이후 업데이트 시 같은 키가 필요하다.

## Step 6: 빌드

```bash
bubblewrap build
```

빌드 완료 시 생성되는 파일:
- `app-release-signed.apk` — 테스트용
- `app-release-bundle.aab` — **구글플레이 업로드용**

## Step 7: Digital Asset Links (선택 — 나중에 해도 됨)

TWA가 풀스크린으로 동작하려면 도메인 소유 검증이 필요.
`public/.well-known/assetlinks.json` 파일 생성:

```json
[{
  "relation": ["delegate_permission/common.handle_all_urls"],
  "target": {
    "namespace": "android_app",
    "package_name": "com.animalmerge.twa",
    "sha256_cert_fingerprints": ["__빌드_후_SHA256_지문_입력__"]
  }
}]
```

SHA256 지문 확인:
```bash
keytool -list -v -keystore ./android.keystore -alias android
# SHA256 값 복사
```

이 파일을 Vercel에 배포하면 앱에서 주소창 없이 풀스크린 동작.
**내부 테스트 단계에서는 필수 아님** — 주소창이 보여도 등급 취득에는 문제없다.

---

## 완료 기준

- [ ] public/manifest.json 생성됨
- [ ] public/icon-192.png, icon-512.png 존재
- [ ] index.html에 manifest 링크 추가
- [ ] Vercel 배포 후 manifest.json 접근 가능
- [ ] bubblewrap init + build 성공
- [ ] app-release-bundle.aab 파일 생성됨

## 완료 후 사람이 할 것

1. Play Console → 내부 테스트 → 새 버전 만들기 → `app-release-bundle.aab` 업로드
2. 테스터 이메일 목록 추가 → 테스트 링크 공유
3. 키스토어 파일(android.keystore)과 비밀번호를 안전한 곳에 보관
