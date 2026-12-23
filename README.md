# MIDI to Jukebox — WorldEdit JSON

GitHub Pages에 올려 Android/PC/iOS 브라우저에서 사용하는 MIDI 변환 도구입니다. Python, CDN, 별도 서버가 필요하지 않습니다. MIDI와 MP3 입력을 지원합니다.

## 배포
1. GitHub에 Public 저장소 생성.
2. ZIP을 풀고 index.html, style.css, converter.js, zip.js, app.js 등 파일을 저장소 최상위에 업로드합니다.
3. Settings → Pages → Deploy from a branch → main / (root) → Save.
4. 배포 완료 후 https://YOUR-USERNAME.github.io/REPOSITORY/ 에 접속합니다.

## 사용
1. MIDI(.mid/.midi)를 선택하고 제목/파일명을 지정합니다.
2. BPM은 MIDI에서 비우면 원본 템포를 사용합니다(정수 반올림). MP3는 자동 템포 감지가 없으며 기본 120 또는 직접 입력한 BPM을 사용합니다. 고급 설정은 필요한 경우 수정합니다.
3. 변환을 누르면 선택 채널 JSON 또는 여러 채널을 담은 ZIP을 다운로드할 수 있습니다.

## 출력 규격
```json
{"format":"worldedit-jukebox-v1","title":"Test — 채널 1","bpm":120,"pitches":[8,12,13,0,0,0,0,0,0,0,0,0],"events":[5,0,2,0]}
```
- pitches: 12개 정수, 값은 0~24. 사용하지 않는 칸은 0.
- events: 0~4095의 12비트 정수. 각 비트는 해당 pitches 인덱스의 음표 시작을 나타냅니다. 0은 무음, 5는 인덱스 0과 2를 동시에 연주합니다.
- 12개 이상의 서로 다른 음높이가 필요한 경우 12개 단위로 분리합니다. 모든 채널은 동일한 시간축을 사용합니다. 각 채널 파일은 별도 JSON입니다.
- 기본적으로 모든 MIDI 트랙/채널을 합치며, 선택하면 MIDI 채널별로 분리합니다.
- MIDI 기준 F#3(54)을 노트블록 pitch 0으로 가정합니다. 0~24를 벗어나면 옥타브 보정합니다. 타악기 채널은 기본 제외합니다.
- 고정 1박당 4 스텝(16분음표, 120 BPM이면 125ms)을 가정합니다. 앱과 동일하게 60~160 BPM만 허용합니다. JSON에는 스텝 분할을 추가로 저장하지 않습니다.
- MIDI 템포 변화는 절대 시간으로 계산한 후 단일 출력 BPM 격자로 반올림합니다.
- 음표 시작만 저장하고 길이/velocity/악기/컨트롤 이벤트는 저장하지 않습니다. 같은 스텝과 음높이에 겹친 음은 하나의 비트로 합쳐집니다.
- SMF 0, 1 및 PPQ만 지원합니다. 최대 입력 20MB, 파일당 최대 8192스텝입니다.

앱의 worldedit-jukebox-v1 검증 조건에 맞춥니다. 앱은 한 번에 한 JSON만 재생합니다. 분리된 파일은 동시에 재생하지 않으며, 11~12번 음은 에메랄드 음색입니다.

## 테스트
`node --test tests.cjs`

## MP3 입력

브라우저 Web Audio에서 MP3를 디코딩하고, Web Worker에서 단일 기본 주파수를 추정합니다. 최대 20MB·5분입니다. 파일은 업로드하지 않으며 스피커로 재생하지 않습니다. 취소 버튼은 분석 작업을 종료합니다(진행 중인 브라우저 디코딩은 반환 후 취소됩니다).

이 기능은 주선율의 근사 추정입니다. 반주·보컬이 섞인 완성곡의 정확한 채보, 동시음 분리, 동일 음의 레가토 재타격 복원은 보장하지 않습니다. 단독 악기/보컬 입력에서 더 적합합니다. MP3 유래 JSON도 기존 앱의 ‘곡 JSON 가져오기’에서 읽습니다. 앱이 MP3 자체를 디코딩하는 기능은 아닙니다.

Web Audio 참고: https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/decodeAudioData
