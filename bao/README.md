# 바오랑 산책

강아지 바오와 노는 3D 웹앱(PWA)입니다. 빌드 과정 없이 이 폴더를 통째로 올리면 됩니다.

- GitHub Pages: 저장소의 `gh-pages` 브랜치에 `bao/` 폴더로 넣고 push
- Netlify, Cloudflare Pages: 이 폴더를 끌어다 놓기
- 로컬 확인: `python3 -m http.server` 실행 후 http://localhost:8000

주소는 https 여야 설치와 오프라인 실행이 됩니다. 파일을 직접 고쳤다면 `index.html`, `sw.js`, `version.json`에 있는 버전 값(열 글자)을 모두 같은 새 값으로 바꾸세요. 켜 둔 사람의 화면은 `version.json`을 보고 새 판으로 바뀝니다.

카카오톡 공유 미리보기 그림을 쓰려면 `index.html`의 `og:image`를 `https://내주소/icons/og.jpg`처럼 전체 주소로 바꾸세요.

최고 기록, 모험 진행과 장비, 친구 친밀도, 소리 설정은 각자의 기기에만 저장되고, 서버로 보내는 정보는 없습니다.

Three.js 0.159.0(MIT), Jua 글꼴(SIL OFL 1.1)을 포함합니다.

킁킁 소식에 쓴 글과 사진도 각자의 기기에만 저장됩니다. 다른 강아지들의 글과 답글은 AI가 미리 쓴 글이고, 프로필과 사진(`av.webp`, `ph.webp`)은 게임 화면으로 만들었습니다.
