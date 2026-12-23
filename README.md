# MIDI to Jukebox

Android Chrome, iOS Safari, PC 브라우저에서 실행하는 정적 웹사이트입니다.

## GitHub Pages 배포
1. GitHub에서 공개(Public) 저장소를 생성합니다. 예: `midi-to-jukebox`.
2. 압축을 풀고 **index.html이 저장소 최상위에 있도록** 모든 파일을 업로드합니다.
3. Settings → Pages → Build and deployment → Source: Deploy from a branch → main, / (root) → Save.
4. 배포 완료 후 `https://YOUR-USERNAME.github.io/midi-to-jukebox/` 주소를 열면 됩니다.

일반 변환은 서버, CDN, API 키, Python 설치가 필요하지 않습니다.
Python 모드는 Pyodide CDN 및 패키지 다운로드에 인터넷 연결이 필요합니다.

## 기존 Jukebox 규격 그대로 사용하기 (권장)
원본 `midi_to_jukebox.py`가 제공되지 않았으므로 일반 JSON은 기존 Jukebox 규격과의 호환성을 보장하지 않습니다.
원본 파일을 사이트와 같은 폴더에 넣고 업로드하면 사이트가 자동 감지하여 Python 변환 모드를 기본 선택합니다.
또는 사이트의 변환 방식에서 기존 Python 스크립트를 선택한 후 .py 파일을 직접 선택하세요.
기본 설치 패키지는 mido입니다. 원본 스크립트에 맞게 패키지를 변경하거나 추가하세요.
실행 인수는 다음과 동일합니다.

```sh
python3 midi_to_jukebox.py /input.mid --title "곡 제목" --output /output.json
```

브라우저의 Python은 일반 OS의 Python과 다릅니다. OS 전용 라이브러리, subprocess, 외부 실행 파일, Pyodide 미지원 네이티브 패키지는 동작하지 않을 수 있습니다.
신뢰할 수 있는 코드만 실행하세요. 원본 Python을 공개 저장소에 넣으면 누구나 볼 수 있습니다.

## 일반 JSON 규격
- SMF 형식 0, 1 및 PPQ 시간 기반.
- 다중 트랙, 템포 변화, running status, Note On/Off 및 채널별 프로그램 번호.
- 음표 시작 시간, 지속 시간, MIDI 음높이, velocity 및 틱 단위 기록.
- 포맷 2, SMPTE, 서스테인 페달에 따른 실제 음향 지속, 피치 벤드/기타 컨트롤 이벤트의 표현은 지원하지 않습니다.
- 끝나지 않은 음표는 트랙 끝으로 종료하고 unclosedNotes 카운트에 포함합니다.
- 파일이 서버로 전송되지 않습니다. 단, 사용자 선택 Python 코드 자체가 네트워크를 사용할 수 있습니다.

## 로컬 테스트
일반 변환은 index.html을 브라우저로 열어 사용할 수 있습니다.
Python 모드 및 번들 스크립트 자동 감지는 HTTP 환경에서 사용하세요.
```sh
python3 -m http.server 8000
```
http://localhost:8000
파서 자동 테스트: `node --test tests.cjs`
